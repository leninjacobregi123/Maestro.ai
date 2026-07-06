# Maestro Studio 🎬

**An enterprise-grade, GPU-accelerated AI video production pipeline that automatically designs, scripts, narrates, and renders educational videos from simple natural language prompts.**

[![License: MIT](https://img.shields.io/badge/License-MIT-purple.svg)](LICENSE)
[![Python 3.12](https://img.shields.io/badge/python-3.12-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100.0%2B-emerald.svg)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.0-cyan.svg)](https://react.dev/)
[![Manim](https://img.shields.io/badge/Manim-Community%20v0.18.0-pink.svg)](https://www.manim.community/)

---

## 🎯 Project Executive Summary

Maestro Studio is an autonomous multi-agent video generation platform. By converting simple user prompts into complete animated lecture videos, it solves the cold-start problem of digital content creation. The platform chains deep reasoning models for planning, Python code generation for rendering mathematical assets, text-to-speech engines for synchronized narration, and GPU-driven composition engines into a single automated pipeline.

---

## 🏗️ Core Architecture & Concept Flow

Maestro is designed with a decoupled **Modular Service Architecture** to ensure clean separation of concerns, scalability, and code maintainability.

### System Architecture Diagram
```mermaid
graph TD
    subgraph Client [Frontend App]
        React[React & Vite Single-Page App]
        Monaco[Monaco Code Editor]
        Player[Custom HTML5 Video Player]
        Dash[Pipeline Progress Dashboard]
    end
    
    subgraph Server [FastAPI Backend]
        API[FastAPI Router - app/api/endpoints.py]
        Config[Global Config - app/config.py]
        
        subgraph Services [Services Layer]
            LLMS[LLM Router Service - llm_service.py]
            TTSS[TTS Narration Service - tts_service.py]
            ManimS[Manim Compilation Service - manim_service.py]
            VideoS[Concatenation & Stitching - video_service.py]
        end
    end
    
    subgraph Engines [External Engines]
        Ollama[Ollama Local Inference Engine]
        CloudLLM[OpenAI-Compatible Campus API Cluster]
        ManimCLI[Manim Community Animation Engine]
        FFmpeg[GPU-Accelerated FFmpeg & MoviePy]
        gTTS[Google Text-to-Speech Engine]
    end
    
    React -->|REST API Requests| API
    API -->|Dynamic Settings| Config
    API -->|Delegates to| Services
    
    LLMS -->|Local Inference| Ollama
    LLMS -->|Cloud/Campus Endpoint| CloudLLM
    ManimS -->|Compiles python scripts| ManimCLI
    VideoS -->|Stitches clips with audio| FFmpeg
```

---

## 🔁 End-to-End Pipeline Execution Flow

When a user requests a concept visualization, the system initiates an asynchronous, chained pipeline that moves sequentially from abstract topic down to finished video files:

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Client as Frontend (React UI)
    participant API as FastAPI API Router
    participant LLM as LLM Orchestration Service
    participant TTS as TTS Service
    participant Manim as Manim Compiler Engine
    participant Video as MoviePy Stitching Engine
    
    User->>Client: Input topic & click "Visualize Concept"
    Client->>API: POST /visualize { topic }
    API->>API: Spawn background task & return render_id
    API-->>Client: Return render_id (202 Accepted)
    
    rect rgb(15, 10, 30)
        note right of API: Background Task Execution
        API->>LLM: Step 1: Request storyboard scene outline
        LLM-->>API: Return JSON scene plan (4 scenes)
        API->>Client: (Polling) /render_status/render_id -> 25% (Planning complete)
        
        API->>LLM: Step 2: Request Manim Python scripts (for each scene)
        LLM-->>API: Return Python source codes
        API->>Client: (Polling) /render_status/render_id -> 50% (Scripting complete)
        
        loop For Each Scene (1 to 4)
            API->>TTS: Generate scene narration mp3
            TTS-->>API: Save audio file
            API->>Manim: Compile Manim script (attempt with auto-repair if fails)
            Manim-->>API: Save scene mp4
            API->>Video: Merge scene mp4 + narration mp3 with exact duration
        end
        API->>Client: (Polling) /render_status/render_id -> 80% (Scenes compiled)
        
        API->>Video: Step 3: Stitch all 4 scene videos & audio together
        Video-->>API: Save final stitched final_video.mp4
    end
    
    API->>Client: (Polling) /render_status/render_id -> 100% (Completed)
    Client->>User: Play completed video in Custom Preview Player
```

---

## 📂 Project Structure & Layout

This repository follows standard package structures for Python backends and modular React apps:

```
maestro-studio/
├── backend/                  # FastAPI Application
│   ├── app/                  # Main Application Modules
│   │   ├── __init__.py       # Package Init
│   │   ├── main.py           # FastAPI Server Instantiation & Middleware
│   │   ├── config.py         # OS Environment variables & GPU hardware checks
│   │   ├── models/           # Request/Response Validation Schemas
│   │   │   ├── __init__.py
│   │   │   └── schemas.py
│   │   ├── utils/            # Shared Utilities
│   │   │   ├── __init__.py
│   │   │   └── helpers.py    # Code cleanups & JSON extraction
│   │   ├── services/         # Core Pipelines (Business Logic)
│   │   │   ├── __init__.py
│   │   │   ├── llm_service.py   # Ollama / OpenAI request router
│   │   │   ├── manim_service.py # Subprocess executor & code repair
│   │   │   └── video_service.py # Stitching & composition runner
│   │   └── api/              # API Endpoints
│   │       ├── __init__.py
│   │       └── endpoints.py  # REST path routers
│   ├── main.py               # Uvicorn wrapper entrypoint
│   ├── requirements.txt      # Python dependencies list
│   ├── generated_assets/     # Temporary assets, scripts, and compiled videos
│   └── .env                  # Secrets configuration
└── frontend/                 # React UI (Vite)
    ├── src/
    │   ├── App.jsx           # Main App Interface (Gemini UI theme)
    │   ├── index.css         # Glassmorphic Styling and Gradient Shimmer
    │   └── main.jsx          # Entrypoint rendering
    ├── package.json
    └── vite.config.js
```

---

## 🛠️ Installation & Execution

### Prerequisites
* **Python 3.12+**
* **Node.js 18+**
* **FFmpeg** (installed on system path)
* **Manim Community Edition** (installed on system path)
* **NVIDIA GPU & CUDA** (optional, recommended for accelerated renders)

---

### Backend Setup

1. **Clone the Repository and Navigate to Backend:**
   ```bash
   cd backend
   ```

2. **Create and Activate a Virtual Environment:**
   ```bash
   python -m venv .venv
   source .venv/bin/activate   # On Windows: .venv\Scripts\activate
   ```

3. **Install Dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure Environment Variables (`.env`):**
   Create a `.env` file inside the `backend/` directory:
   ```env
   # Backend Server Port Configuration
   OLLAMA_URL=http://localhost:11434
   API_MODE=cloud                        # Use "local" for Ollama, "cloud" for OpenAI-compatible APIs
   API_BASE_URL=https://api.openai.com/v1 # Endpoint base URL
   OPENAI_API_KEY=your_key_here          # API Authentication Key
   DIRECTOR_MODEL=gpt-4o-mini            # Planning model
   CODER_MODEL=gpt-4o-mini               # Coding model
   ```

5. **Launch the FastAPI Server:**
   ```bash
   python main.py
   ```
   The backend will start listening at **`http://localhost:8000`**.

---

### Frontend Setup

1. **Navigate to the Frontend Directory:**
   ```bash
   cd ../frontend
   ```

2. **Install Package Dependencies:**
   ```bash
   npm install
   ```

3. **Launch Vite Development Server:**
   ```bash
   npm run dev
   ```
   Open **`http://localhost:5173`** in your browser to interact with the system.

---

## 🧪 Robust Testing & GPU Acceleration

### GPU Rendering Acceleration
Maestro Studio automatically queries for CUDA-enabled GPUs on start-up. If `nvidia-smi` is found:
* It leverages multi-threaded compilation.
* Employs GPU-accelerated video codecs (`h264_nvenc` / `aac`) for zero-lag merging and stitching.
* Fallbacks gracefully to CPU multi-threading if no hardware card is present.

### Code Auto-Repair Loop
If a generated Manim Python script fails validation or throws an exception during compilation:
1. The compiler catches the specific `stderr` output (e.g. `NameError`, `AttributeError`).
2. Packages the trace with the broken code and dispatches a healing prompt to the Coder Agent.
3. Automatically re-compiles the script. Fallbacks to a generic, styled animated backup screen only if all three repair cycles are exhausted.

---

## 📄 License
This project is licensed under the MIT License - see the `LICENSE` file for details.