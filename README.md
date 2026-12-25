# ClipForge

Full-stack video-to-clips app (React + Vite, Express, SQLite) with async job polling, custom music export modes, and Python/FFmpeg processing.

## Tech Stack
- **Frontend:** React, Vite, TypeScript
- **Backend:** Node.js, Express, SQLite3, Multer
- **AI / Media:** GroqAI, Python (`faster-whisper`), FFmpeg

## UI Preview

| Home | Home (Section 2) |
| :---: | :---: |
| ![Home](./docs/screenshots/home.png) | ![Home 2](./docs/screenshots/home2.png) |

| Login | Register |
| :---: | :---: |
| ![Login](./docs/screenshots/login.png) | ![Register](./docs/screenshots/register.png) |

| Dashboard |
| :---: |
| ![Dashboard](./docs/screenshots/dashboard.png) |

## Prerequisites
- Node.js (v18+ recommended)
- Python 3.10+
- `ffmpeg` installed and available in `PATH` (do not commit `ffmpeg.exe` to Git)

### Install FFmpeg (Windows CMD)
```cmd
winget install Gyan.FFmpeg
ffmpeg -version
