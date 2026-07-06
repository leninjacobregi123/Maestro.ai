import re
import json

def clean_code(raw: str) -> str:
    m = re.search(r"```python\n(.*?)```", raw, re.DOTALL)
    if m:
        return m.group(1).strip()
    m = re.search(r"```\n(.*?)```", raw, re.DOTALL)
    if m:
        return m.group(1).strip()
    # If no code block found, try to extract any Python-looking code
    lines = raw.strip().split('\n')
    code_lines = []
    in_code = False
    for line in lines:
        if 'from manim import' in line or 'import manim' in line:
            in_code = True
        if in_code:
            if line.strip().startswith('```'):
                break
            code_lines.append(line)
    if code_lines:
        return '\n'.join(code_lines).strip()
    return raw.strip()

def parse_scene_plan(raw: str) -> dict:
    """Robustly parse JSON from LLM output, handling markdown fences and extra text."""
    # Strip markdown fences
    raw = re.sub(r"```json\n?", "", raw)
    raw = re.sub(r"```", "", raw)
    raw = raw.strip()

    # Escape invalid JSON backslashes (e.g. LaTeX symbols like \omega, \pi)
    raw = re.sub(r'\\(?!")', r'\\\\', raw)

    # Try direct parse
    try:
        return json.loads(raw)
    except:
        pass

    # Find the outermost JSON object
    brace_start = raw.find('{')
    if brace_start == -1:
        raise ValueError("No JSON object found in response")

    # Find matching closing brace
    depth = 0
    for i in range(brace_start, len(raw)):
        if raw[i] == '{':
            depth += 1
        elif raw[i] == '}':
            depth -= 1
        if depth == 0:
            json_str = raw[brace_start:i+1]
            try:
                return json.loads(json_str)
            except json.JSONDecodeError as e:
                # Try fixing common issues
                # Fix trailing commas
                fixed = re.sub(r',\s*}', '}', json_str)
                fixed = re.sub(r',\s*]', ']', fixed)
                try:
                    return json.loads(fixed)
                except:
                    raise ValueError(f"JSON parse failed: {e}\nExtracted: {json_str[:300]}")

    raise ValueError(f"Could not find complete JSON in response: {raw[:300]}")

def sanitize_scene_plan(plan: dict, topic: str) -> dict:
    """Ensure the scene plan matches the expected types exactly."""
    if not isinstance(plan, dict):
        plan = {"scenes": []}
    
    if "scenes" not in plan or not isinstance(plan["scenes"], list):
        plan["scenes"] = []
        
    sanitized_scenes = []
    for i, s in enumerate(plan["scenes"]):
        if not isinstance(s, dict):
            continue
            
        # 1. Normalize ID
        sid = s.get("id")
        try:
            sid = int(sid)
        except (TypeError, ValueError):
            sid = i + 1
            
        # 2. Normalize Title
        title = s.get("title", f"Scene {sid}")
        if isinstance(title, (dict, list)):
            title = json.dumps(title)
        else:
            title = str(title).strip()
            
        # 3. Normalize Duration
        duration = s.get("duration", 15)
        try:
            duration = int(duration)
        except (TypeError, ValueError):
            duration = 15
            
        # 4. Normalize Narration
        narration = s.get("narration", "")
        if isinstance(narration, (dict, list)):
            if isinstance(narration, dict):
                narration = " ".join([str(v) for v in narration.values() if v])
            else:
                narration = " ".join([str(v) for v in narration if v])
        else:
            narration = str(narration).strip()
            
        # 5. Normalize Visual
        visual = s.get("visual", "")
        if isinstance(visual, dict):
            parts = []
            for k, v in visual.items():
                if not v:
                    continue
                if isinstance(v, list):
                    v_str = ", ".join([str(item) for item in v if item])
                elif isinstance(v, dict):
                    v_str = ", ".join([f"{sub_k}: {sub_v}" for sub_k, sub_v in v.items() if sub_v])
                else:
                    v_str = str(v)
                if v_str:
                    parts.append(f"{k.capitalize()}: {v_str}")
            visual = ". ".join(parts) if parts else "No visual description."
        elif isinstance(visual, list):
            visual = ", ".join([str(v) for v in visual if v])
        else:
            visual = str(visual).strip()
            
        sanitized_scenes.append({
            "id": sid,
            "title": title,
            "duration": duration,
            "narration": narration,
            "visual": visual
        })
        
    if not sanitized_scenes:
        for i in range(4):
            sanitized_scenes.append({
                "id": i + 1,
                "title": f"Scene {i+1}",
                "duration": 15,
                "narration": "",
                "visual": ""
            })
            
    return {
        "topic": plan.get("topic", topic) or topic,
        "scenes": sanitized_scenes
    }
