# CUTE HELPER

> A transparent, always-on-top desktop AI companion that floats on your screen, listens to your voice, reads your screen, and guides you through tasks one step at a time — without touching your mouse or keyboard.

---

## What is this?

Most AI tools do the work for you. CUTE HELPER doesn't.

It sits on your screen as a floating mascot. When you get stuck, you click it and speak your question. It listens, thinks, and tells you exactly what to do next — one step at a time. You stay in control. You learn. You don't become dependent.

This is an MVP in active development. Screen reading, animated character, and memory are coming next.

---

## Features (MVP)

- Transparent, frameless Electron window — lives on your desktop without covering anything
- Always-on-top with full click-through on transparent areas
- Drag to any corner of your screen with edge clamping (never goes off-screen)
- One-click voice input via MediaRecorder API
- Whisper transcription via Groq — fast, accurate, free tier
- LLaMA 3.1 reasoning via Groq — contextual answers, not generic responses
- Responds in the same language you spoke in
- Animated character states — idle, listening, thinking, talking
- Glassmorphism response panel with typewriter animation
- Dynamic panel placement — appears left or right based on available screen space
- Auto-dismisses after response is fully read

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop shell | Electron |
| UI | React + TypeScript + Vite |
| Voice input | MediaRecorder API |
| Speech-to-text | Groq Whisper (`whisper-large-v3-turbo`) |
| LLM | Groq LLaMA (`llama-3.1-8b-instant`) |
| Styling | Inline CSS + CSS animations |
| IPC | Electron contextBridge |

---

## Getting Started

### Prerequisites

- Node.js v18 or higher
- npm
- A [Groq API key](https://console.groq.com) (free)

### Installation

```bash
git clone https://github.com/ShivamSharma6214/CUTE_HELPER.git
cd CUTE_HELPER
npm install
```

### Environment Setup

Create a `.env` file in the project root:

```
VITE_GROQ_API_KEY=your_groq_api_key_here
```

### Run in Development

```bash
npm run dev
```

### Build for Production

```bash
npm run build
```

---

## Project Structure

```
CUTE HELPER/
├── electron/
│   ├── main.ts          # Electron main process — window, IPC handlers
│   └── preload.ts       # Context bridge — exposes APIs to renderer
├── src/
│   ├── App.tsx          # Main UI — mascot, voice input, response panel
│   ├── App.css          # Base styles
│   └── main.tsx         # React entry point
├── public/
├── .env                 # API keys (not committed)
└── package.json
```

---

## Roadmap

### Phase 1 — Floating Voice Assistant ✅
Transparent overlay, voice input, Whisper transcription, LLM response, character states, response panel

### Phase 2 — Screen Reading 🔨
Screenshot via `desktopCapturer`, vision model integration, context-aware responses for whatever is on screen

### Phase 3 — Animated Character
Replace placeholder ball with a rigged 2D character using Rive — expressions, blinking, talking animation

### Phase 4 — Intelligence Layer
Session memory, step-by-step guidance mode, task detection, local model support via Ollama

### Phase 5 — Productisation
Installer, auto-update, settings panel, onboarding, multilingual support

---

## Why Groq?

Groq's free tier provides enough throughput for development and single-user testing without cost. The same API key handles both Whisper transcription and LLaMA chat completions. When screen reading is added, the vision model will be swapped in on the same key.

---

## Known Limitations (MVP)

- Windows only (Linux and macOS untested)
- No persistent memory between sessions yet
- No screen reading yet (Phase 2)
- Character is a placeholder ball — full Rive character coming in Phase 3
- Whisper may hallucinate on music or background noise — speak directly into mic for best results

---

## License

MIT

---

Built by [Shivam Sharma](https://github.com/ShivamSharma6214)