import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const E = (status, message) => Object.assign(new Error(message), { status });
const MAX = (+process.env.MAX_UPLOAD_MB || 8) * 1048576;
const OK = ['image/png', 'image/jpeg', 'image/webp'];
const up = multer({
  storage: multer.memoryStorage(), // uploads stay in memory only and are never written to disk
  limits: { fileSize: MAX, files: 1 },
  fileFilter: (q, f, cb) => cb(OK.includes(f.mimetype) ? null : E(400, 'Please upload a PNG, JPG or WebP image.'), OK.includes(f.mimetype)),
});

// small per-IP limiter: 20 requests / minute
const hits = new Map();
const limit = (req, res, next) => {
  const now = Date.now(), k = req.ip, a = (hits.get(k) || []).filter(t => now - t < 60000);
  if (a.length >= 20) return next(E(429, 'Too many requests. Please wait a minute.'));
  a.push(now); hits.set(k, a); next();
};

// ---- provider layer (AI generation only; image resizing happens in the browser) ----
async function call(url, opt) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 90000);
  try {
    const r = await fetch(url, { ...opt, signal: c.signal });
    if (!r.ok) throw E(r.status, 'Provider error ' + r.status);
    return r;
  } catch (e) {
    if (e.name === 'AbortError') throw E(504, 'The AI service took too long. Try again.');
    throw e;
  } finally { clearTimeout(t); }
}
const toUrl = (buf, mime) => `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
const blob = async r => toUrl(await r.arrayBuffer(), (r.headers.get('content-type') || 'image/png').split(';')[0]);

const PROV = {
  async pollinations({ prompt, w, h, seed }) { // free, no key
    const u = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true&model=flux`;
    return blob(await call(u));
  },
  async huggingface({ prompt, w, h, seed }) { // free token
    const m = process.env.HF_MODEL || 'black-forest-labs/FLUX.1-schnell';
    return blob(await call(`https://router.huggingface.co/hf-inference/models/${m}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.HF_TOKEN, 'Content-Type': 'application/json', Accept: 'image/png' },
      body: JSON.stringify({ inputs: prompt, parameters: { width: w, height: h, seed } }),
    }));
  },
    async cloudflare({ prompt, file, w, h, preserve }) {
    const url = m => `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/${m}`;
    const headers = { Authorization: 'Bearer ' + process.env.CF_API_TOKEN, 'Content-Type': 'application/json' };
    if (file) {
      const k = Math.min(1, 768 / Math.max(w, h)), side = v => Math.max(256, Math.round(v * k / 64) * 64);
      const r = await call(url(process.env.CF_I2I_MODEL || '@cf/runwayml/stable-diffusion-v1-5-img2img'), {
        method: 'POST', headers,
        body: JSON.stringify({ prompt: prompt.slice(0, 2000), image_b64: file.buffer.toString('base64'), strength: preserve ? 0.55 : 0.8, num_steps: 20, width: side(w), height: side(h) }),
      });
      if ((r.headers.get('content-type') || '').includes('json')) {
        const j = await r.json(); if (!j.result?.image) throw E(502, 'The AI service returned no image. Try again.');
        return `data:image/png;base64,${j.result.image}`;
      }
      return blob(r);
    }
    const r = await call(url(process.env.CF_MODEL || '@cf/black-forest-labs/flux-1-schnell'), {
      method: 'POST', headers, body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 8 }),
    });
    const j = await r.json(), img = j.result?.image;
    if (!img) throw E(502, 'The AI service returned no image. Try rewording your prompt.');
    return `data:image/jpeg;base64,${img}`;
  },
  async gemini({ prompt, file, w, h }) { // free key, text + reference image -> edited image
    const m = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
    const parts = [{ text: prompt }];
    const AR = { '1:1': 1, '2:3': 2 / 3, '3:2': 1.5, '3:4': 0.75, '4:3': 4 / 3, '4:5': 0.8, '5:4': 1.25, '9:16': 9 / 16, '16:9': 16 / 9, '21:9': 21 / 9 };
    const ar = Object.keys(AR).sort((a, b) => Math.abs(AR[a] - w / h) - Math.abs(AR[b] - w / h))[0];
    if (file) parts.push({ inline_data: { mime_type: file.mimetype, data: file.buffer.toString('base64') } });
    const r = await call(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ar } } }),
    });
    const j = await r.json();
    const p = (j.candidates?.[0]?.content?.parts || []).find(x => (x.inlineData || x.inline_data));
    const d = p && (p.inlineData || p.inline_data);
    if (!d) throw E(502, 'The AI service returned no image. Try rewording your prompt.');
    return `data:${d.mimeType || d.mime_type || 'image/png'};base64,${d.data}`;
  },
  async demo({ prompt, w, h, seed }) { // NOT AI. Clearly watermarked placeholder.
    const hue = seed % 360, esc = s => s.replace(/[<>&"]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},60%,85%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},60%,70%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="46%" font-family="sans-serif" font-size="${Math.round(w / 14)}" font-weight="700" fill="#2B318D" text-anchor="middle">DEMO IMAGE</text><text x="50%" y="54%" font-family="sans-serif" font-size="${Math.round(w / 30)}" fill="#202235" text-anchor="middle">Not AI-generated. Add a key or use free mode.</text><text x="50%" y="62%" font-family="sans-serif" font-size="${Math.round(w / 38)}" fill="#202235" text-anchor="middle">${esc(prompt).slice(0, 60)}</text></svg>`;
    return toUrl(Buffer.from(svg), 'image/svg+xml');
  },
};

const demoOn = () => process.env.DEMO_MODE === 'true';
function pick(mode) {
  if (demoOn()) return 'demo';
  if (mode === 'i2i') {
    if (process.env.GEMINI_API_KEY) return 'gemini';
    throw E(400, 'Image to Image needs a free Gemini API key. Add GEMINI_API_KEY to your .env file (see README).');
  }
     const cf = process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN;
    if (process.env.IMAGE_PROVIDER === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
    if (cf) return 'cloudflare';
    if (process.env.GEMINI_API_KEY) return 'gemini';
    throw E(400, 'Image to Image needs Cloudflare keys (free) or a paid Gemini key. Add them to your .env file.');
  }
  if (process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN) return 'cloudflare';
  return process.env.HF_TOKEN ? 'huggingface' : 'pollinations';
}

const STYLES = {
  photorealistic: 'photorealistic, natural lighting, sharp focus', '3d': '3D render, soft studio lighting', illustration: 'clean digital illustration',
  minimalist: 'minimalist, simple shapes, lots of negative space', anime: 'anime style, vibrant colours', cinematic: 'cinematic, dramatic lighting, film still',
  watercolour: 'watercolour painting, soft washes', 'digital-art': 'detailed digital art', none: '',
};
const clamp = v => Math.max(256, Math.min(1536, Math.round((+v || 1024) / 64) * 64));

app.get('/api/status', (q, res) => res.json({
  demo: demoOn(),
  t2i: demoOn() ? 'demo' : process.env.IMAGE_PROVIDER === 'gemini' ? 'gemini' : (process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN) ? 'cloudflare' : process.env.HF_TOKEN ? 'huggingface' : 'pollinations',
  i2i: demoOn() ? 'demo' : (process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN) ? 'cloudflare' : process.env.GEMINI_API_KEY ? 'gemini' : null,
  maxUploadMB: MAX / 1048576,
}));

app.post('/api/generate', limit, up.single('image'), async (req, res, next) => {
  try {
    const b = req.body, mode = b.mode === 'i2i' ? 'i2i' : 't2i', prompt = (b.prompt || '').trim().slice(0, 1000);
    if (!prompt) throw E(400, 'Please describe the image you want.');
    if (mode === 'i2i' && !req.file) throw E(400, 'Upload a reference image first.');
    const n = [1, 2, 4].includes(+b.n) ? +b.n : 1, w = clamp(b.width), h = clamp(b.height), provider = pick(mode);
    let full = mode === 'i2i' ? `Edit the attached image: ${prompt}.${b.preserve === 'true' ? ' Keep the main subject and overall composition unchanged.' : ''}` : prompt;
    if (STYLES[b.style]) full += `. Style: ${STYLES[b.style]}`;
    if (b.quality === 'high') full += ', highly detailed, high quality';
    if (b.negative) full += `. Avoid: ${String(b.negative).slice(0, 300)}`;
    if (mode === 'i2i') full += `. Aim for a ${w}:${h} composition.`;
     if (provider === 'cloudflare' && mode === 'i2i') full = full.replace(/^Edit the attached image: /, '').replace(' Keep the main subject and overall composition unchanged.', '').replace(/\. Aim for a \d+:\d+ composition\./, '');
    const images = []; let lastErr;
    for (let i = 0; i < n; i++) { // sequential: friendlier to free-tier rate limits
      try { images.push({ src: await PROV[provider]({ prompt: full, w, h, seed: Math.floor(Math.random() * 1e9), file: req.file, preserve: b.preserve === 'true' }) }); }
      catch (e) { lastErr = provider === 'gemini' && e.status === 429 ? E(402, 'Your Gemini key has no image quota. Google does not include image generation in its free tier. Turn on billing in Google AI Studio, or remove IMAGE_PROVIDER to use the free option.') : e; if (e.status === 429) break; }
    }
    if (!images.length) throw lastErr;
    res.json({ provider, demo: provider === 'demo', images, failed: n - images.length, requested: { w, h } });
  } catch (e) { next(e); }
});

app.use(express.static(path.join(dir, '../public')));
app.use((e, q, res, n) => {
  let s = e.status || 500, m = e.message;
  if (e.code === 'LIMIT_FILE_SIZE') { s = 400; m = `That file is too large. The limit is ${MAX / 1048576} MB.`; }
  else if (s === 429) m = 'The free AI service is busy or rate-limited. Wait a minute and try again.';
  else if (s === 401 || s === 403) m = 'The AI service rejected the API key. Check your .env file.';
  else if (s >= 500 && !e.expose && s !== 504 && s !== 502) { console.error(e); m = 'Something went wrong with the AI service. Please try again.'; }
  res.status(s >= 400 && s < 600 ? s : 500).json({ error: m });
});
app.listen(process.env.PORT || 3000, () => console.log(`DESIGNOVA AI running on http://localhost:${process.env.PORT || 3000}`));
