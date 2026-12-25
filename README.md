# ClipForge

Full-stack video-to-clips app (React + Vite, Express, SQLite) with async job polling, custom music export modes, and Python/FFmpeg processing.

## Tech Stack
- **Frontend:** React, Vite, TypeScript
- **Backend:** Node.js, Express, SQLite3, Multer
- **AI / Media:** Python (`faster-whisper`), FFmpeg

## Prerequisites
- Node.js (v18+ recommended)
- Python 3.10+
- `ffmpeg` installed and available in `PATH` (do not commit `ffmpeg.exe` to Git)

### Install FFmpeg (Windows CMD)
```cmd
winget install Gyan.FFmpeg
ffmpeg -version