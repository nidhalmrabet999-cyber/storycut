# StoryCut Studio

StoryCut Studio turns comic and manga pages into narrated cinematic previews directly in the browser. Slice pages automatically via gutter detection, draft punchy Herkliz-style narration and camera motion across 100 presets (`1.00x–1.10x` zoom/pan range), generate ElevenLabs voiceover (with browser speech fallback), and preview or export the synced timeline in Remotion.

## Features

- **In-Browser Panel Slicer**: Automatic light/dark gutter detection, manual reorder/remove controls, and RTL/LTR reading order support (up to 100 panels).
- **Herkliz-Style Script & Beat Matching**: Generates concise, high-retention narration with anti-cliché filtering, syntactic burstiness, ElevenLabs cadence markers (`...`, `—`), and Arabic partial Tashkeel support when requested.
- **100 Cinematic Camera Presets**: Smooth `1.00` to `1.10` (`100%–110%`) zoom, pan, tilt, dutch-tilt, pulse, and impact-shake presets with overscan safety and `prefers-reduced-motion` support.
- **Voiceover & Timeline Sync**: ElevenLabs TTS integration with per-beat voice presets, custom audio upload, crossfade-safe playback, and automatic duration padding so voiceover clips never cut off early.
- **Remotion Preview & ZIP Export**: 16:9 / 9:16 aspect ratios, Framed (`contain`) / Fill (`cover`) modes, Word-by-Word / Line / Off captions, and portable `storycut-project.zip` export (`beats.json`, `project.json`, panel images, and MP3 clips).

## Tech Stack

- **Framework**: Next.js 16.5.1 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS 4
- **Video / Timeline**: Remotion (`remotion`, `@remotion/player`)
- **Integrations**: `@google/genai` (panel matching), `@elevenlabs/elevenlabs-js` (voiceover)

## Getting Started

```bash
npm install
cp .env.example .env.local   # On Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Load Sample Comic** to test the full pipeline without uploading artwork.

### Environment Variables

Configure these in `.env.local` (never commit `.env.local`):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For script & panel matching | Google AI Studio API key used by `/api/match-panels` |
| `ELEVENLABS_API_KEY` | Optional | ElevenLabs API key used by `/api/generate-voice` (falls back to Preview Mode / browser speech if omitted) |

## Scripts

```bash
npm test            # Run Node.js test suite
npm run lint        # Run ESLint
npx tsc --noEmit    # Run TypeScript typecheck
npm run build       # Build production bundle
```

## Notes & Boundaries

- No user accounts, cloud storage, or server-side MP4 rendering; exports are client-side ZIP bundles (`storycut-project.zip`).
- Panel images are sent to `/api/match-panels` only when matching is triggered; narration text is sent to `/api/generate-voice` only when voice generation is triggered.
- `/api/generate-voice` includes an in-memory per-IP hourly rate limiter for non-sample requests; use a shared store and trusted proxy headers before multi-instance production deployment.
