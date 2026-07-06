import time
import requests
import logging
from fastapi import HTTPException
import app.config as config

# ── prompts and instructions ──────────────────────────────────
DIRECTOR_SYSTEM = """You are a video DIRECTOR AI. You plan educational math/science animation videos.
You MUST output ONLY valid JSON — no markdown, no explanation, no extra text.
Every response must be a single JSON object.

CRITICAL VISUAL RULES:
- All visual scenes MUST be described using simple geometric shapes (Circle, Square, Rectangle, Line, Arrow, Dot) and MathTex equations.
- NEVER plan complex plots, coordinate axes, function graphs, custom curves, or plotting curves. The code generator (Agent 2) cannot write code for them and will fail.
- Explain concepts using blocks, circles, text labels, lists, and equations. Keep layout structures simple and direct."""

DIRECTOR_PROMPT = """Plan an educational animation video about: {topic}

Create exactly 4 scenes. Each scene covers ONE concept that can be animated with simple math shapes, labels, and equations.

Output this exact JSON structure (no other text, just the JSON):
{{
  "topic": "{topic}",
  "scenes": [
    {{
      "id": 1,
      "title": "Short scene title",
      "duration": 15,
      "narration": "2-3 simple sentences explaining this concept, spoken aloud.",
      "visual": "Describe what to animate using simple shapes (circle, square, line, arrow), labels, and equations. Be specific about colors and positions. Do NOT request coordinate axes or function plots."
    }},
    {{
      "id": 2,
      "title": "Second scene title",
      "duration": 15,
      "narration": "2-3 sentences.",
      "visual": "Simple visual description using basic shapes and equations."
    }},
    {{
      "id": 3,
      "title": "Third scene title",
      "duration": 15,
      "narration": "2-3 sentences.",
      "visual": "Simple visual description using basic shapes and equations."
    }},
    {{
      "id": 4,
      "title": "Fourth scene title",
      "duration": 15,
      "narration": "2-3 sentences.",
      "visual": "Simple visual description using basic shapes and equations."
    }}
  ]
}}

Remember: ONLY the JSON, nothing else."""

CODER_SYSTEM = """You are a Python code generator that writes Manim animation scripts.
You output ONLY Python code inside a ```python code block. No explanations."""

MANIM_SCENE_PROMPT = """Write a Manim animation script for this scene.

SCENE {scene_id}: {scene_title}
WHAT TO SHOW: {visual}
TARGET DURATION: ~{duration} seconds

RULES:
1. Start with: from manim import *
2. Class name MUST be: Scene{scene_id}
3. Class must inherit from Scene
4. Implement construct(self) method
5. NO external files, NO images, NO audio
6. Use self.play() for animations and self.wait() for pauses
7. Use these Manim objects: Circle, Square, Rectangle, Arrow, Dot, Line, Text, MathTex, Axes, NumberLine, VGroup
8. Use these animations: Create, Write, FadeIn, FadeOut, Transform, GrowFromCenter, DrawBorderThenFill
9. Colors: RED, BLUE, GREEN, YELLOW, WHITE, ORANGE, PURPLE, TEAL, GOLD, PINK
10. Positioning: UP, DOWN, LEFT, RIGHT, ORIGIN, UL, UR, DL, DR
11. For LaTeX use raw strings: MathTex(r"E = mc^2")
12. End with self.play(FadeOut(*self.mobjects)) to clean up

CRITICAL WARNINGS:
- NEVER call .animate on animations (e.g. NEVER do Create(obj).animate.set_width() or FadeIn(obj).animate.move_to()). Pass the raw animation to self.play(), or use obj.animate on the object itself.
- NEVER use invalid methods like .grow_from_center(), .set_size(), or .set_end_point(). Use GrowFromCenter(obj), .scale(factor), or specify points directly in constructor (e.g. Line(start, end)).
- NEVER use become() inside an animate wrapper (e.g. obj.animate.become()). Use Transform(obj, other) or obj.become(other).

EXAMPLE:
```python
from manim import *

class Scene1(Scene):
    def construct(self):
        title = Text("Hello World", font_size=48, color=BLUE)
        self.play(Write(title))
        self.wait(1)

        circle = Circle(radius=1.5, color=YELLOW, fill_opacity=0.3)
        circle.next_to(title, DOWN, buff=0.5)
        self.play(Create(circle))
        self.wait(1)

        eq = MathTex(r"A = \\pi r^2", font_size=40, color=WHITE)
        eq.next_to(circle, DOWN, buff=0.3)
        self.play(Write(eq))
        self.wait(2)

        self.play(FadeOut(*self.mobjects))
```

Now write the code for Scene{scene_id}. Output ONLY the code in a ```python block:"""

CODE_REPAIR_PROMPT = """This Manim code has an error. Fix it.

ERROR MESSAGE:
{error}

BROKEN CODE:
```python
{code}
```

CRITICAL REPAIR RULES:
1. Fix the error in the error message above.
2. Class name MUST be Scene{scene_id} and inherit from Scene.
3. Use Create() not ShowCreation().
4. NEVER call .animate on animations (e.g. NEVER do Create(obj).animate... or FadeIn(obj).animate...).
5. NEVER use invalid methods like .grow_from_center(), .set_size(), or .set_end_point(). Use GrowFromCenter(obj), .scale(factor), or specify points in class constructors (e.g. Line(start_point, end_point)).
6. All variables must be defined before use.
7. Use raw strings for LaTeX: MathTex(r"\\frac{{a}}{{b}}").

Output ONLY the fixed code in a ```python block:"""

TUTOR_SYSTEM = """You are a brilliant, friendly, and patient AI Tutor in math and science.
Your goal is to explain complex concepts in an intuitive, engaging, and clear manner.
Break down complex ideas into simple steps, use analogies, and encourage the student to ask questions.
Keep your responses relatively brief (2-4 paragraphs) to keep them readable in a chat format.
If you explain a concept that has strong visual components (like geometry, waves, calculus, physics, vectors, etc.), suggest that the student can visualize it by clicking the "Visualize Concept" button under your message."""


def call_ollama(prompt: str, model: str = None, system: str = None,
                temperature: float = 0.3, max_retries: int = 2) -> str:
    """Call Ollama API with retries and timeout handling."""
    model = model or config.DIRECTOR_MODEL

    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": temperature,
            "num_predict": 4096,
            "top_p": 0.9,
            "repeat_penalty": 1.1
        }
    }
    if system:
        payload["system"] = system

    for attempt in range(max_retries + 1):
        try:
            logging.info(f"Ollama call [{model}] attempt {attempt+1}...")
            r = requests.post(
                f"{config.OLLAMA_BASE}/api/generate",
                json=payload,
                timeout=300
            )
            if r.status_code == 200:
                data = r.json()
                response = data.get("response", "")
                if response.strip():
                    logging.info(f"Ollama [{model}] responded ({len(response)} chars)")
                    return response
                else:
                    logging.warning(f"Ollama returned empty response, retrying...")
            else:
                error = r.text[:500]
                logging.error(f"Ollama error {r.status_code}: {error}")
                if "requires more system memory" in error:
                    raise HTTPException(status_code=503,
                        detail=f"Model '{model}' requires more memory than available. "
                               f"Try a smaller model or free up RAM.")
        except requests.exceptions.Timeout:
            logging.warning(f"Ollama timeout on attempt {attempt+1}")
        except HTTPException:
            raise
        except Exception as e:
            logging.error(f"Ollama request error: {e}")

        if attempt < max_retries:
            time.sleep(2)

    raise HTTPException(status_code=500,
        detail=f"Ollama failed after {max_retries+1} attempts with model '{model}'")


def fetch_openai_models(api_key: str) -> list:
    """Fetch available models from OpenAI-compatible API."""
    import os
    # Fetch base URL from config
    url = f"{config.API_BASE_URL.rstrip('/')}/models"
    headers = {
        "Authorization": f"Bearer {api_key}"
    }
    try:
        r = requests.get(url, headers=headers, timeout=10)
        if r.status_code == 200:
            models_data = r.json().get("data", [])
            chat_models = []
            for m in models_data:
                mid = m.get("id", "")
                if "embed" in mid.lower() or "moderation" in mid.lower():
                    continue
                chat_models.append(mid)
            return sorted(chat_models)
    except Exception as e:
        logging.error(f"Failed to fetch models from API: {e}")
    return ["gpt-4o-mini", "gpt-4o", "gpt-3.5-turbo"]


def call_openai(prompt: str, model: str, system: str = None,
                temperature: float = 0.3) -> str:
    """Call OpenAI-compatible Chat Completions API using requests."""
    import os
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=400, detail="API Key is not configured in backend/.env")
    
    url = f"{config.API_BASE_URL.rstrip('/')}/chat/completions"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}"
    }
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})
    
    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature
    }
    
    try:
        logging.info(f"API call [{model}] to {url}...")
        r = requests.post(url, headers=headers, json=payload, timeout=300)
        if r.status_code == 200:
            data = r.json()
            response = data['choices'][0]['message']['content']
            logging.info(f"OpenAI [{model}] responded ({len(response)} chars)")
            return response
        else:
            error_msg = r.text[:500]
            logging.error(f"OpenAI API Error {r.status_code}: {error_msg}")
            raise HTTPException(status_code=r.status_code, detail=f"OpenAI API Error: {error_msg}")
    except requests.exceptions.RequestException as e:
        logging.error(f"OpenAI connection failed: {e}")
        raise HTTPException(
            status_code=503, 
            detail=f"Failed to connect to API server at {config.API_BASE_URL}. Please check your VPN or network connection."
        )
    except Exception as e:
        if isinstance(e, HTTPException):
            raise
        logging.error(f"OpenAI request failed: {e}")
        raise HTTPException(status_code=500, detail=f"OpenAI request failed: {e}")


def call_llm(prompt: str, model: str, system: str = None,
             temperature: float = 0.3, max_retries: int = 2) -> str:
    """Generic LLM call router supporting both Ollama and OpenAI-compatible models."""
    if config.API_MODE == "cloud" or model.startswith("gpt-"):
        return call_openai(prompt, model=model, system=system, temperature=temperature)
    else:
        return call_ollama(prompt, model=model, system=system, temperature=temperature, max_retries=max_retries)
