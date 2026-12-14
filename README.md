# DESIGNOVA AI: free setup

Frontend: HTML, CSS, vanilla JS. Backend: Node.js + Express. All steps below are free.

## 1. Install
1. Install Node.js 18 or newer from https://nodejs.org
2. In this folder run: `npm install`
3. Copy the settings file: `cp .env.example .env` (Windows: `copy .env.example .env`)

## 2. Text to Image (free, works immediately)
Run `npm start` and open http://localhost:3000. With no key, text-to-image uses Pollinations (free, no signup).
For more reliable results, add a free Hugging Face token:
1. Create an account at https://huggingface.co
2. Settings > Access Tokens > create a token with "Make calls to Inference Providers" permission
3. Put it in `.env` as `HF_TOKEN=...` and restart.

## 3. Image to Image (free key)
1. Open https://aistudio.google.com/apikey and create a free API key
2. Put it in `.env` as `GEMINI_API_KEY=...` and restart.
Free-tier limits and which models are free change over time and by region. If you see a quota or 403 error, check your limits in AI Studio, or change `GEMINI_IMAGE_MODEL`.

## 4. Demo mode
Set `DEMO_MODE=true` to test the interface with clearly watermarked placeholders (not AI).

## 5. Go online for free (optional)
Push to GitHub, then deploy as a Node web service (for example Render's free tier). Add the same variables from `.env` in the host's Environment settings. Never commit `.env`.

## How it works
- `server/server.js`: validates uploads (PNG/JPG/WebP, 8 MB), keeps keys on the server, rate-limits, times out after 90 s, and calls the provider. Uploads stay in memory only and are never saved.
- `public/presets.js`: all format presets. Edit sizes here. `verified: null` means not yet checked against official platform docs, so none are labelled Official.
- `public/app.js`: UI. Each selected format is made from the original image in your browser (smart crop or fit with blurred background). Nothing is stretched, and the original stays untouched.

## Not included yet
Dashboard, Templates, My Creations, Brand Kit, Settings, background removal and AI outpainting. Outpainting is replaced by the blurred-background fit, and the UI says which method was used.
