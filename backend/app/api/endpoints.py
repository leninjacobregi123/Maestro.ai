import os
import re
import uuid
import json
import logging
import requests
from fastapi import APIRouter, BackgroundTasks, HTTPException
from fastapi.responses import FileResponse

import app.config as config
from app.models.schemas import (
    TopicRequest, RenderRequest, VisualizeRequest, 
    SelectModelsRequest, ApiKeyRequest, ChatRequest
)
from app.utils.helpers import parse_scene_plan, sanitize_scene_plan, clean_code
from app.services.llm_service import (
    call_llm, fetch_openai_models, DIRECTOR_PROMPT, 
    DIRECTOR_SYSTEM, MANIM_SCENE_PROMPT, CODER_SYSTEM, 
    TUTOR_SYSTEM
)
from app.services.video_service import run_pipeline, run_unified_visualize

router = APIRouter()

@router.get("/")
def root():
    return {
        "message": "Maestro Studio v4 — Local AI Pipeline",
        "gpu": config.GPU_AVAILABLE,
        "ollama": config.OLLAMA_OK,
        "director_model": config.DIRECTOR_MODEL,
        "coder_model": config.CODER_MODEL
    }

@router.get("/models")
def list_models():
    """List available Ollama and OpenAI models."""
    ollama_models = []
    openai_models = []
    
    # Try fetching Ollama models
    try:
        r = requests.get(f"{config.OLLAMA_BASE}/api/tags", timeout=3)
        if r.status_code == 200:
            models = r.json().get('models', [])
            ollama_models = [{"name": m['name'], "size": m.get('size', 0)} for m in models]
    except Exception as e:
        logging.warning(f"Ollama not reachable during models listing: {e}")
        
    # Fetch OpenAI models if API key is configured
    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        try:
            cloud_models = fetch_openai_models(openai_key)
            openai_models = [{"name": name, "size": 0} for name in cloud_models]
        except Exception as e:
            logging.error(f"Failed to fetch cloud models: {e}")
            
    active_models = openai_models if config.API_MODE == "cloud" else ollama_models
    
    return {
        "models": active_models,
        "ollama_models": ollama_models,
        "openai_models": openai_models,
        "director_model": config.DIRECTOR_MODEL,
        "coder_model": config.CODER_MODEL,
        "api_mode": config.API_MODE,
        "api_base": config.API_BASE_URL,
        "openai_key_configured": bool(openai_key)
    }

@router.post("/select_models")
def select_models(req: SelectModelsRequest):
    # Simple validation list
    allowed_models = []
    
    # Try fetching Ollama models
    try:
        r = requests.get(f"{config.OLLAMA_BASE}/api/tags", timeout=3)
        if r.status_code == 200:
            available = [m['name'] for m in r.json().get('models', [])]
            allowed_models.extend(available)
            allowed_models.extend([name.split(':')[0] for name in available])
    except Exception as e:
        logging.warning(f"Could not connect to Ollama during model selection validation: {e}")
        
    # Add OpenAI models if configured
    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        try:
            cloud_models = fetch_openai_models(openai_key)
            allowed_models.extend(cloud_models)
        except Exception as e:
            logging.warning(f"Could not fetch OpenAI models during validation: {e}")
            allowed_models.extend(["gpt-4o-mini", "gpt-4o"])
            
    # Check model compatibility
    if req.director_model not in allowed_models:
        raise HTTPException(status_code=400, detail=f"Director model '{req.director_model}' is not available")
    if req.coder_model not in allowed_models:
        raise HTTPException(status_code=400, detail=f"Coder model '{req.coder_model}' is not available")
        
    if req.api_mode not in ("local", "cloud"):
        raise HTTPException(status_code=400, detail="Invalid api_mode. Must be 'local' or 'cloud'.")
        
    # Update configuration state
    config.API_MODE = req.api_mode
    config.DIRECTOR_MODEL = req.director_model
    config.CODER_MODEL = req.coder_model
    
    # Save values to .env
    try:
        env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
        lines = []
        if os.path.exists(env_path):
            with open(env_path, "r") as f:
                lines = f.readlines()
        
        updates = {
            "API_MODE": config.API_MODE,
            "DIRECTOR_MODEL": config.DIRECTOR_MODEL,
            "CODER_MODEL": config.CODER_MODEL
        }
        
        for key, val in updates.items():
            key_found = False
            new_line = f"{key}={val}\n"
            for i, line in enumerate(lines):
                if line.strip().startswith(f"{key}="):
                    lines[i] = new_line
                    key_found = True
                    break
            if not key_found:
                lines.append("\n" + new_line)
                
        with open(env_path, "w") as f:
            f.writelines(lines)
            
    except Exception as e:
        logging.error(f"Failed to save settings to .env: {e}")
        
    logging.info(f"Updated settings: Director={config.DIRECTOR_MODEL}, Coder={config.CODER_MODEL}, Mode={config.API_MODE}")
    return {
        "message": "Models and API Mode updated successfully",
        "director_model": config.DIRECTOR_MODEL,
        "coder_model": config.CODER_MODEL,
        "api_mode": config.API_MODE
    }

@router.post("/save_api_key")
def save_api_key(req: ApiKeyRequest):
    try:
        env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
        lines = []
        if os.path.exists(env_path):
            with open(env_path, "r") as f:
                lines = f.readlines()
        
        base_url = req.api_base or "https://api.openai.com/v1"
        
        updates = {
            "OPENAI_API_KEY": req.api_key,
            "API_BASE_URL": base_url
        }
        
        for key, val in updates.items():
            key_found = False
            new_line = f"{key}={val}\n"
            for i, line in enumerate(lines):
                if line.strip().startswith(f"{key}="):
                    lines[i] = new_line
                    key_found = True
                    break
            if not key_found:
                lines.append("\n" + new_line)
                
        with open(env_path, "w") as f:
            f.writelines(lines)
            
        os.environ["OPENAI_API_KEY"] = req.api_key
        os.environ["API_BASE_URL"] = base_url
        config.API_BASE_URL = base_url
        
        logging.info("API Key and Base URL updated dynamically.")
        return {"status": "success", "message": "Settings saved successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/plan_scenes")
async def plan_scenes(req: TopicRequest):
    """Agent 1: Topic → structured JSON scene plan via LLM."""
    logging.info(f"Agent 1 [{config.DIRECTOR_MODEL}] planning scenes for: {req.topic}")
    prompt = DIRECTOR_PROMPT.format(topic=req.topic)
    raw = call_llm(prompt, model=config.DIRECTOR_MODEL, system=DIRECTOR_SYSTEM,
                   temperature=0.4)
    try:
        plan = parse_scene_plan(raw)
        sanitized = sanitize_scene_plan(plan, req.topic)
        return {"scene_plan": sanitized}
    except Exception as e:
        logging.error(f"Scene plan parse/sanitize failed. Raw output:\n{raw[:500]}")
        raise HTTPException(status_code=500,
            detail=f"Scene plan parse failed: {e}\nRaw model output: {raw[:300]}")

@router.post("/generate_all_code")
async def generate_all_code(req: dict):
    """Agent 2: Each scene → dedicated Manim Python script via LLM."""
    scene_plan = req.get("scene_plan", {})
    scenes = scene_plan.get("scenes", [])
    if not scenes:
        raise HTTPException(status_code=400, detail="No scenes in plan")

    codes = []
    for scene in scenes:
        visual_desc = scene.get('visual', '')
        if isinstance(visual_desc, dict):
            visual_desc = ", ".join([f"{k}: {v}" for k, v in visual_desc.items() if v])
        elif isinstance(visual_desc, list):
            visual_desc = ", ".join([str(v) for v in visual_desc if v])

        prompt = MANIM_SCENE_PROMPT.format(
            scene_id=scene['id'],
            scene_title=scene['title'],
            visual=visual_desc,
            duration=scene.get('duration', 15)
        )
        raw = call_llm(prompt, model=config.CODER_MODEL, system=CODER_SYSTEM,
                       temperature=0.2)
        code = clean_code(raw)

        # Validate the code has the right class name
        expected_class = f"Scene{scene['id']}"
        if expected_class not in code:
            code = re.sub(r'class\s+\w+\(Scene\)', f'class {expected_class}(Scene)', code)
            if expected_class not in code:
                code = f"""from manim import *

class {expected_class}(Scene):
    def construct(self):
        title = Text("{scene['title']}", font_size=44, color=BLUE)
        self.play(Write(title))
        self.wait(2)
        self.play(FadeOut(title))
"""
        codes.append(code)
        logging.info(f"Agent 2 [{config.CODER_MODEL}]: code generated for Scene {scene['id']}")

    return {"scene_codes": codes}

@router.post("/render_video")
async def render_video(req: RenderRequest, background_tasks: BackgroundTasks):
    render_id = str(uuid.uuid4())[:8]
    config.render_status[render_id] = {"status": "processing", "stage": "queued",
                                 "message": "Queued.", "progress": 0, "per_scene": {}}
    background_tasks.add_task(run_pipeline, render_id, req.scene_plan, req.scene_codes)
    return {"render_id": render_id, "status_endpoint": f"/render_status/{render_id}",
            "video_filename": f"{render_id}_final_video.mp4"}

@router.post("/visualize")
async def visualize(req: VisualizeRequest, background_tasks: BackgroundTasks):
    render_id = str(uuid.uuid4())[:8]
    config.render_status[render_id] = {"status": "processing", "stage": "queued",
                                 "message": "Queued.", "progress": 0, "per_scene": {}}
    background_tasks.add_task(run_unified_visualize, render_id, req.topic)
    return {"render_id": render_id, "status_endpoint": f"/render_status/{render_id}",
            "video_filename": f"{render_id}_final_video.mp4"}

@router.get("/render_status/{render_id}")
async def get_status(render_id: str):
    if render_id not in config.render_status:
        raise HTTPException(status_code=404, detail="Render not found")
    info = config.render_status[render_id]
    resp = {**info, "render_id": render_id}
    if info.get("status") == "completed":
        resp["video_url"] = f"/videos/{info['video_filename']}"
    return resp

@router.get("/videos/{filename}")
async def serve_video(filename: str):
    path = os.path.join(config.ASSETS_DIR, filename)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Video not found")
    return FileResponse(path, media_type="video/mp4")

@router.post("/chat")
async def chat(req: ChatRequest):
    """Conversational AI Tutor endpoint."""
    prompt_messages = []
    for msg in req.messages:
        prompt_messages.append({"role": msg.role, "content": msg.content})
        
    if config.API_MODE == "cloud":
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise HTTPException(status_code=400, detail="API Key is not configured in backend/.env")
        
        url = f"{config.API_BASE_URL.rstrip('/')}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        full_messages = [{"role": "system", "content": TUTOR_SYSTEM}] + prompt_messages
        payload = {
            "model": config.DIRECTOR_MODEL,
            "messages": full_messages,
            "temperature": 0.6
        }
        
        try:
            r = requests.post(url, headers=headers, json=payload, timeout=300)
            if r.status_code == 200:
                response_text = r.json()['choices'][0]['message']['content']
                return {"response": response_text}
            else:
                error_body = r.text
                logging.error(f"Tutor API error {r.status_code}: {error_body}")
                raise HTTPException(status_code=r.status_code, detail=f"API Error: {error_body}")
        except requests.exceptions.RequestException as e:
            logging.error(f"Tutor API connection failed: {e}")
            raise HTTPException(
                status_code=503, 
                detail=f"Failed to connect to API server at {config.API_BASE_URL}. Please check your VPN or network connection."
            )
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    else:
        # Local Ollama chat
        payload = {
            "model": config.DIRECTOR_MODEL,
            "messages": [{"role": "system", "content": TUTOR_SYSTEM}] + prompt_messages,
            "stream": False,
            "options": {"temperature": 0.6}
        }
        try:
            r = requests.post(f"{config.OLLAMA_BASE}/api/chat", json=payload, timeout=120)
            if r.status_code == 200:
                response_text = r.json().get("message", {}).get("content", "")
                return {"response": response_text}
            else:
                raise HTTPException(status_code=r.status_code, detail=f"Ollama Error: {r.text}")
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
