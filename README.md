<div align="center">

# 🌟 UMEED

<a href="https://umeed.prathamh.com">
  <img src="https://img.shields.io/badge/Live_Demo-umeed.prathamh.com-2563EB?style=for-the-badge&logo=google-cardboard&logoColor=white" alt="Live Demo - umeed.prathamh.com" />
</a>

### **Watch. Experience. Apply. Reflect.**
*An AI and WebXR social-learning platform helping children with special needs navigate everyday social situations through personalized video stories and culturally familiar VR.*

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.x-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/FastAPI-Python-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/A--Frame-WebXR-EF2D5E?style=flat-square&logo=aframe&logoColor=white" alt="A-Frame WebXR" />
  <img src="https://img.shields.io/badge/FaceFusion-AI_Pipeline-0F172A?style=flat-square" alt="FaceFusion" />
</p>

<p>
  <a href="#-what-is-umeed">🎯 About</a> •
  <a href="#-core-modules">✨ Modules</a> •
  <a href="#-quick-start">🚀 Quick Start</a> •
  <a href="#-documentation">📖 Documentation</a> •
  <a href="#%EF%B8%8F-tech-stack">🛠️ Tech Stack</a> •
  <a href="#%EF%B8%8F-roadmap">🗺️ Roadmap</a>
</p>

</div>

---

## 🎯 What is UMEED?

For many children with **Autism Spectrum Disorder (ASD)**, **ADHD**, **Cerebral Palsy**, or developmental and communication differences, ordinary outings—walking into a classroom, visiting a barber shop, or attending a birthday party—can feel unpredictable and overwhelming. Traditional social stories often rely on static text or generic cartoons, while most VR training tools are expensive and built around Western contexts.

**UMEED** (*"Hope"*) bridges that gap with two complementary modules designed to **supplement** professional therapy and special education:
1. **Watch** a personalized AI social-story video featuring a realistic representation of the child navigating an everyday situation.
2. **Experience** a similar scenario inside a calm, controller-free, Indian-context WebXR environment on an everyday smartphone or browser.

<table>
  <tr>
    <td width="50%">
      <h4>👦 For Children</h4>
      Practice unfamiliar social moments at your own pace—with zero on-screen subtitle clutter, clear visual cues, and a sensory-friendly dock to pause, repeat, or take a calm break anytime.
    </td>
    <td width="50%">
      <h4>👨‍👩‍👧 For Parents & Caregivers</h4>
      Accessible on existing smartphones with low-cost Cardboard-style VR viewers (₹350–₹1,000) or standard desktop browsers—no expensive dedicated VR headset required.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h4>🩺 For Therapists & Educators</h4>
      Structured, repeatable social narratives and deterministic VR scenarios that reinforce real-world skills alongside occupational, behavioral, and speech therapy.
    </td>
    <td width="50%">
      <h4>🌍 Built for Indian Contexts</h4>
      Culturally familiar Indian classrooms, peer names, and code-mixed <strong>Hinglish</strong> + regional-language audio so children practice in environments that feel like their own.
    </td>
  </tr>
</table>

---

## ✨ Core Modules

### 🎬 Module 1: AI-Powered Personalized Social-Story Videos
Instead of showing an unfamiliar cartoon character, UMEED personalizes realistic social-story videos so children can see themselves navigating everyday moments:
- **Stage 1 — Scenario Template:** Generates or prepares a reusable generic target video for everyday situations (e.g., birthday parties, shopping malls).
- **Stage 2 — Identity Personalization:** Runs an asynchronous **FaceFusion** pipeline (`face_swapper`, `expression_restorer`, `face_enhancer`, `frame_enhancer`) orchestrated via **FastAPI**, **PostgreSQL**, **Redis**, and **ARQ** workers.

### 🥽 Module 2: Hinglish & Multilingual WebXR Simulations
Browser-based 3D simulations built with **A-Frame**, **Three.js**, and custom **Blender (`.glb`)** environments:
- **Controller-Free Gaze Interaction:** Head-directed raycasting with enlarged hitboxes and a configurable **1800 ms gaze-dwell** timer—no handheld controllers needed.
- **Audio-First & Zero Subtitles:** Dialogue is spoken aloud via **Neural Indian TTS** (`edge-tts`) with pre-warmed audio caching, browser **Web Speech** fallback, and watchdog timers so sessions never stall.
- **Sensory-Conscious Controls:** Built-in gaze dock for **Pause / Resume**, **Repeat**, **Calm Break**, and **Safe Exit**, plus seated viewpoints and gentle audio chimes.
- **Scenarios:**
  - `vr-classroom/` — A 5-act interactive English lesson with a virtual teacher, 6 animated classmates, blackboard-to-desk notebook copying, and turn-taking practice.
  - `vr-barbershop/` — A sensory-aware haircut familiarization experience (in active development).

<details>
<summary>🗣️ Supported Speech & Locale Options (click to expand)</summary>

| Code | Language / Mode | Notes |
| :--- | :--- | :--- |
| `hinglish` | **Hinglish** *(default)* | Code-mixed Hindi + English classroom terms (`Noun`, `Raise Hand`, `Please`) |
| `en` | **English (India)** | `en-IN` neural voice |
| `hi` | **Hindi** | `hi-IN` neural voice |
| `pa` | **Punjabi** | Currently mapped to `hi-IN` speech infrastructure |
| `mr` | **Marathi** | `mr-IN` neural voice |
| `ta` | **Tamil** | `ta-IN` neural voice |
| `te` | **Telugu** | `te-IN` neural voice |
| `bn` | **Bengali** | `bn-IN` neural voice |
| `gu` | **Gujarati** | `gu-IN` neural voice |
| `kn` | **Kannada** | `kn-IN` neural voice |

</details>

---

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/prathamhanda/Umeed-VR.git
cd Umeed-VR
```

### 2. Run the Frontend & WebXR Experience
```bash
cd frontend
npm install
npm run dev
```
Open the local Vite URL shown in your terminal (typically `http://localhost:5173`).

### 3. Run the Backend API & AI Worker *(Optional for local AI/TTS)*
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload
```
To process FaceFusion video jobs asynchronously with Redis, start the ARQ worker in a separate terminal:
```bash
arq worker.WorkerSettings
```

<details>
<summary>📋 Prerequisites (click to expand)</summary>

| Component | Requirement |
| :--- | :--- |
| **Frontend** | Node.js 18+ and npm |
| **Backend** | Python 3.10+, FFmpeg |
| **Async Jobs & DB** | PostgreSQL & Redis *(backend falls back to in-process tasks if Redis is unavailable)* |
| **VR Testing** | Any modern desktop or mobile WebXR-compatible browser |

</details>

---

## 📖 Documentation

<details>
<summary>🗂️ Project Structure</summary>

```text
Umeed-VR/
├── api/
│   └── tts.py                  # Serverless Neural TTS function for Vercel
├── backend/
│   ├── facefusion/             # Vendored FaceFusion pipeline
│   ├── db.py                   # Async SQLAlchemy & Redis settings
│   ├── main.py                 # FastAPI app, CORS, static mounts & health check
│   ├── models.py               # PostgreSQL job & video models
│   ├── pipeline.py             # FaceFusion headless CLI wrapper
│   ├── video_pipeline.py       # Scenario video generation pipeline
│   ├── routes.py               # REST endpoints (/assets, /uploads, /jobs, /videos)
│   ├── tts.py                  # /api/tts & /api/tts/warm endpoints (edge-tts)
│   ├── worker.py               # ARQ background worker
│   └── .env.example            # Environment variable template
├── frontend/
│   ├── src/                    # React + TypeScript + Tailwind UI & VR launch flow
│   ├── package.json
│   └── vite.config.ts
├── vr-classroom/               # Standalone A-Frame WebXR Classroom module
│   ├── js/                     # app.js, config.js, scenario.js, locales.js, speech.js, vr-controls.js, mobile-vr-gate.js
│   ├── models/                 # classroom_environment.glb, teacher.glb, student_male.glb, student_female.glb
│   └── index.html
├── vr-barbershop/              # WebXR Barber-Shop scenario (in development)
└── vercel.json                 # Vercel deployment & VR asset routing config
```

</details>

<details>
<summary>📡 API Reference</summary>

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health, DB & Redis queue mode |
| `GET` | `/assets` | List available source/target media assets |
| `POST` | `/uploads` | Upload source face or target video |
| `GET` | `/jobs` | List FaceFusion personalization jobs |
| `POST` | `/jobs` | Queue a new FaceFusion job (`202 Accepted`) |
| `GET` | `/jobs/{job_id}` | Poll job status and output URL |
| `GET` | `/videos` | List story video generation jobs |
| `POST` | `/videos` | Submit a new story video job (`202 Accepted`) |
| `GET` | `/videos/{job_id}` | Retrieve story video job status |
| `POST` | `/videos/callback` | Async video pipeline completion callback |
| `GET` | `/api/tts/languages` | List supported TTS languages |
| `POST` | `/api/tts` | Synthesize neural speech audio |
| `POST` | `/api/tts/warm` | Pre-warm session dialogue audio cache |

</details>

<details>
<summary>🔐 Environment Variables</summary>

Copy `backend/.env.example` to `backend/.env` and configure your database, Redis, CORS origins, and pipeline keys as needed.

</details>

---

## 🛠️ Tech Stack

| Frontend & WebXR | Backend & AI Pipeline | Deployment & Audio |
| :--- | :--- | :--- |
| React 19 + TypeScript | Python + FastAPI + Uvicorn | Vercel (`vercel.json` + `api/tts.py`) |
| Vite 8 + Tailwind CSS 4 | PostgreSQL + SQLAlchemy + asyncpg | `edge-tts` Neural Indian Voices |
| A-Frame + Three.js (WebXR) | Redis + ARQ Async Workers | Web Speech API Fallback |
| Blender (`.glb` / GLTF 3D Assets) | FaceFusion + ONNX Runtime + OpenCV + FFmpeg | — |

---

## 🗺️ Roadmap

| Status | Milestone |
| :---: | :--- |
| ✅ | FaceFusion-based personalized video pipeline & async FastAPI/ARQ backend |
| ✅ | Interactive 5-act WebXR Classroom (`vr-classroom/`) with 6 animated NPCs |
| ✅ | Controller-free 1800 ms gaze-dwell interaction & Hinglish/multilingual TTS |
| ✅ | React frontend integration & live Vercel deployment (`umeed.prathamh.com`) |
| 🚧 | Barber-Shop sensory VR scenario (`vr-barbershop/`) refinement |
| 🚧 | Coherent 60-second Stage 1 social-story template generation |
| 🔜 | Hardware-backed child-data privacy via Trusted Execution Environments (AWS Nitro Enclaves) |
| 🔜 | Formal clinical & usability evaluation with therapists and special educators |

---

## 👥 Team & Acknowledgements

Developed as Final-Year Capstone Project (**CPG-213**) at **Thapar Institute of Engineering and Technology (TIET), Patiala**:

- **Lakshay Sawhney** — Ideation, Backend, DevOps, System Architecture & Strategy
- **Armaan Jagirdaar** — AI Engineering & Personalized Video Pipeline
- **Pratham Handa** — Full-Stack Development & WebXR Module
- **Vansh Gupta** — UI/UX, Blender 3D Environments & VR Development
- **Priyanshi** — Full-Stack Development, Research, Patents & Coordination

<div align="center">
  <br />
  <p>Built with care for inclusive, accessible learning.</p>
  <a href="#-umeed">⬆ Back to top</a>
</div>
