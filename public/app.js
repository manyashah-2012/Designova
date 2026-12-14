const $ = s => document.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const RATIOS = { '1:1': [1, 1], '4:5': [4, 5], '3:4': [3, 4], '16:9': [16, 9], '9:16': [9, 16], '3:2': [3, 2] };
const POP = ['instagram-portrait-post', 'instagram-reel-story', 'instagram-square-post', 'youtube-video-thumbnail', 'facebook-landscape-post', 'linkedin-landscape-post', 'pinterest-standard-pin', 'x-landscape-post', 'tiktok-video-cover', 'website-open-graph-image'];
const S = { ref: null, sel: new Map(), groups: [], status: null, busy: false };
const showErr = m => { const e = $('#error'); e.textContent = m || ''; e.hidden = !m; };
const fileSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';

/* status */
fetch('/api/status').then(r => r.json()).then(s => {
  S.status = s; const b = $('#badge');
  if (s.demo) { b.textContent = 'Demo mode: placeholder images, not AI'; b.classList.add('demo'); }
  else b.textContent = s.t2i === 'gemini' ? 'Gemini ready' : s.t2i === 'cloudflare' ? 'Cloudflare AI ready' : 'Free AI ready' + (s.i2i ? '' : ' (add a Gemini key to edit images)');
  hint();
}).catch(() => { $('#badge').textContent = 'Server not reachable'; showErr('Cannot reach the server. Start it with: npm start'); });
function hint() {
  $('#hint').textContent = S.ref && S.status && !S.status.i2i && !S.status.demo ? 'Editing an image needs your free Cloudflare keys' : 'Generating can take 10 to 60 seconds.';
}

/* reference image */
function setRef(f) {
  showErr('');
  if (f) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) return showErr('Please choose a PNG, JPG or WebP image.');
    const max = (S.status?.maxUploadMB || 8) * 1048576;
    if (f.size > max) return showErr(`That file is ${fileSize(f.size)}. The limit is ${fileSize(max)}.`);
    $('#refimg').src = URL.createObjectURL(f); $('#refname').textContent = `${f.name} · ${fileSize(f.size)}`;
  }
  S.ref = f || null; S.refDims = null; if (f) { const im = new Image(); im.onload = () => { S.refDims = [im.naturalWidth, im.naturalHeight]; }; im.src = $('#refimg').src; } $('#ref').hidden = !f; $('#pres').hidden = !f;
  $('#prompt').placeholder = f ? 'What should change? e.g. Make the background a sunset beach' : 'A cosy coffee shop at sunrise, warm light through the window…';
  hint();
}
$('#file').onchange = e => { setRef(e.target.files[0]); e.target.value = ''; };
$('#refx').onclick = () => setRef(null);
const box = $('#box');
['dragover', 'dragenter'].forEach(v => box.addEventListener(v, e => { e.preventDefault(); box.classList.add('over'); }));
['dragleave', 'drop'].forEach(v => box.addEventListener(v, e => { e.preventDefault(); box.classList.remove('over'); }));
box.addEventListener('drop', e => setRef(e.dataTransfer.files[0]));
$('#enhance').onclick = () => {
  const p = $('#prompt').value.trim(); if (!p) return showErr('Write a short description first.');
  showErr(''); const add = 'balanced composition, rich detail, soft natural lighting';
  if (!p.includes(add)) $('#prompt').value = `${p.replace(/[.\s]+$/, '')}, ${add}`;
};

/* formats */
function pill(p) {
  const b = el('button', 'pill', `${p.platform} ${p.name}`); b.type = 'button'; b.append(el('small', '', `${p.w}×${p.h}`));
  b.setAttribute('aria-pressed', S.sel.has(p.id));
  b.onclick = () => { S.sel.has(p.id) ? S.sel.delete(p.id) : S.sel.set(p.id, p); renderPills(); };
  return b;
}
function renderPills() {
  const pop = $('#popular'), all = $('#all'), q = $('#search').value.toLowerCase().trim();
  pop.innerHTML = all.innerHTML = '';
  POP.map(id => PRESETS.find(p => p.id === id)).filter(Boolean).forEach(p => pop.append(pill(p)));
  const list = PRESETS.filter(p => !q || `${p.platform} ${p.name} ${p.category} ${p.w}x${p.h}`.toLowerCase().includes(q));
  if (!list.length) all.append(el('p', 'sub', 'No formats match your search.'));
  list.forEach(p => all.append(pill(p)));
}
$('#search').oninput = renderPills;

/* sizes + drawing (never stretches) */
function dims() {
  const v = $('#ratio').value, f = S.sel.values().next().value;
  const [a, b] = v === 'auto' ? (S.ref && S.refDims ? S.refDims : f ? [f.w, f.h] : [1, 1]) : RATIOS[v], k = Math.sqrt(1048576 / (a * b));
  const r = x => Math.max(256, Math.min(1536, Math.round(x * k / 64) * 64));
  return [r(a), r(b)];
}
function draw(o) {
  const im = o.base, p = o.preset, c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
  const g = c.getContext('2d'), iw = im.naturalWidth, ih = im.naturalHeight, cover = Math.max(p.w / iw, p.h / ih);
  if (o.method === 'fit') {
    g.filter = 'blur(40px)'; const b = cover * 1.15; g.drawImage(im, (p.w - iw * b) / 2, (p.h - ih * b) / 2, iw * b, ih * b); g.filter = 'none';
    const s = Math.min(p.w / iw, p.h / ih); g.drawImage(im, (p.w - iw * s) / 2, (p.h - ih * s) / 2, iw * s, ih * s);
  } else g.drawImage(im, (p.w - iw * cover) / 2, (p.h - ih * cover) / 2, iw * cover, ih * cover);
  return c;
}
function toBlob(o) {
  const t = $('#fmt').value, ext = t === 'jpeg' ? 'jpg' : t;
  let c, name;
  if (o.preset) { c = draw(o); name = `designova-${o.preset.platform}-${o.preset.name}-${o.preset.w}x${o.preset.h}.${ext}`; }
  else { c = el('canvas'); c.width = o.base.naturalWidth; c.height = o.base.naturalHeight; c.getContext('2d').drawImage(o.base, 0, 0); name = `designova-ai-${c.width}x${c.height}.${ext}`; }
  return new Promise(r => c.toBlob(b => r({ blob: b, name: name.toLowerCase().replace(/\s+/g, '-'), w: c.width }), 'image/' + t, 0.92));
}
async function download(o) {
  const f = await toBlob(o); if (f.w !== (o.preset ? o.preset.w : o.base.naturalWidth)) return showErr('Size check failed. Please try again.');
  const a = el('a'); a.href = URL.createObjectURL(f.blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function zip(g, btn) {
  if (typeof JSZip === 'undefined') return showErr('ZIP library could not load. Check your internet connection.');
  btn.disabled = true; const z = new JSZip(), used = new Set();
  for (const b of g.bases) for (const o of [{ base: b.img }, ...b.outs]) {
    const f = await toBlob(o); let n = f.name, i = 2; while (used.has(n)) n = f.name.replace(/(\.\w+)$/, `-${i++}$1`); used.add(n); z.file(n, f.blob);
  }
  const a = el('a'); a.href = URL.createObjectURL(await z.generateAsync({ type: 'blob' })); a.download = 'designova-export.zip'; a.click(); btn.disabled = false;
}

/* results */
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('The generated image could not be displayed.')); i.src = src; });
function btn(label, fn, cls = 'btn sm') { const b = el('button', cls, label); b.type = 'button'; b.onclick = () => fn(b); return b; }
function render() {
  const root = $('#results'); root.innerHTML = '';
  S.groups.forEach(g => {
    const w = el('div', 'group'), h = el('div', 'ghead'), acts = el('div');
    h.append(el('span', '', `${g.prompt.slice(0, 70)}${g.prompt.length > 70 ? '…' : ''}`));
    acts.append(btn('Download all (ZIP)', b => zip(g, b)), btn('Try again', () => { $('#prompt').value = g.prompt; generate(); })); h.append(acts); w.append(h);
    if (g.demo) w.append(el('p', 'note', 'Demo mode: these are placeholders, not AI-generated images.'));
    const gal = el('div', 'gallery');
    g.bases.forEach(b => {
      const it = el('div', 'item'), pic = el('div', 'pic'), im = el('img'); im.src = b.src; im.alt = g.prompt; pic.append(im);
      const m = el('div', 'meta'); m.append(el('b', '', 'Original'), el('span', '', `${b.img.naturalWidth} × ${b.img.naturalHeight} px`));
      const r = el('div', 'bar'); r.append(btn('Download', () => download({ base: b.img })), btn('Edit this image', async () => {
        const bl = await (await fetch(b.src)).blob(); setRef(new File([bl], 'generated.png', { type: bl.type.startsWith('image/svg') ? 'image/png' : bl.type })); scrollTo({ top: 0, behavior: 'smooth' }); $('#prompt').value = ''; $('#prompt').focus();
      }));
      it.append(pic, m, r); gal.append(it);
      b.outs.forEach(o => {
        const x = el('div', 'item'), p = el('div', 'pic'); p.append(draw(o));
        const mm = el('div', 'meta'); mm.append(el('b', '', `${o.preset.platform} ${o.preset.name}`), el('span', '', `${o.preset.w} × ${o.preset.h} px · ${o.method === 'fit' ? 'blurred background' : 'cropped'}`));
        const rr = el('div', 'bar'); rr.append(btn('Download', () => download(o))); x.append(p, mm, rr); gal.append(x);
      });
    });
    w.append(gal); root.append(w);
  });
}

/* generate */
async function generate() {
  if (S.busy) return; showErr('');
  const prompt = $('#prompt').value.trim();
  if (!prompt) return showErr(S.ref ? 'Tell me what to change in your image.' : 'Please describe the image you want.');
  const [w, h] = dims(), n = +$('#n').value, fd = new FormData(), mode = S.ref ? 'i2i' : 't2i';
  Object.entries({ mode, prompt, style: $('#style').value, quality: 'standard', n, width: w, height: h, preserve: $('#preserve').checked }).forEach(([k, v]) => fd.append(k, v));
  if (S.ref) fd.append('image', S.ref);
  S.busy = true; const go = $('#go'); go.disabled = true; go.textContent = 'Generating…';
  const root = $('#results'); root.innerHTML = ''; const sk = el('div', 'gallery'); for (let i = 0; i < n; i++) sk.append(el('div', 'skel'));
  root.append(el('p', 'sub', 'Waiting for the AI service. This can take up to a minute.'), sk); root.scrollIntoView({ behavior: 'smooth' });
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 120000);
    const r = await fetch('/api/generate', { method: 'POST', body: fd, signal: ctl.signal }); clearTimeout(to);
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Generation failed. Please try again.');
    const method = $('#method').value, bases = [];
    for (const i of j.images) { const img = await loadImg(i.src); bases.push({ src: i.src, img, outs: [...S.sel.values()].map(p => ({ base: img, preset: p, method })) }); }
    S.groups.unshift({ prompt, provider: j.provider, demo: j.demo, bases });
    if (j.failed) showErr(`${j.failed} of ${n} images could not be made (the free service may be busy).`);
  } catch (e) { showErr(e.name === 'AbortError' ? 'The request took too long. Try again.' : e.message); }
  finally { S.busy = false; go.disabled = false; go.textContent = 'Generate image'; render(); }
}
$('#go').onclick = generate;
renderPills(); hint();
