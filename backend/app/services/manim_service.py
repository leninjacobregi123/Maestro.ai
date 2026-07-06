import os
import subprocess
import shutil
import logging
import numpy as np
from gtts import gTTS
from moviepy import VideoFileClip, AudioFileClip, VideoClip, concatenate_videoclips
import app.config as config
from app.services.llm_service import call_llm, CODE_REPAIR_PROMPT, CODER_SYSTEM
from app.utils.helpers import clean_code

def render_one_scene(render_id: str, scene: dict, code: str,
                     out_video: str, out_audio: str) -> bool:
    """Render a single scene: TTS + Manim (with repair) → merged MP4."""
    sid = scene['id']
    narration = scene['narration']

    # TTS Generation
    tts = gTTS(narration, lang='en', slow=False)
    tts.save(out_audio)
    audio = AudioFileClip(out_audio)
    duration = audio.duration

    # Manim Script Paths
    script_path = os.path.join(config.ASSETS_DIR, f"{render_id}_s{sid}.py")
    manim_out_dir = os.path.join(config.ASSETS_DIR, f"{render_id}_s{sid}_manim")
    os.makedirs(manim_out_dir, exist_ok=True)

    current_code = code
    # Inject fallback color definitions to prevent NameError compile issues
    extra_defines = "\n# Auto-injected color fallbacks\nCYAN = '#00FFFF'\nMAGENTA = '#FF00FF'\n"
    if "from manim import *" in current_code:
        current_code = current_code.replace("from manim import *", "from manim import *" + extra_defines, 1)
    else:
        current_code = extra_defines + current_code

    manim_success = False

    for attempt in range(4):
        with open(script_path, 'w') as f:
            f.write(current_code)

        cmd = [
            'manim', f'{render_id}_s{sid}.py', f'Scene{sid}',
            '--output_file', f'{render_id}_s{sid}_anim',
            '--media_dir', f'{render_id}_s{sid}_manim',
            '-qm', '--format', 'mp4', '--disable_caching'
        ]
        result = subprocess.run(cmd, capture_output=True, text=True,
                                cwd=config.ASSETS_DIR, timeout=300)

        if result.returncode == 0:
            mp4s = []
            for root, _, files in os.walk(manim_out_dir):
                for f in files:
                    if f.endswith('.mp4'):
                        mp4s.append(os.path.join(root, f))
            if mp4s:
                shutil.copy2(mp4s[0], out_video + '_raw.mp4')
                manim_success = True
                break

        if attempt < 3:
            err = (result.stderr or "") + (result.stdout or "")
            logging.warning(f"[{render_id}] Scene {sid} attempt {attempt+1} failed. Repairing...")
            try:
                repair_prompt = CODE_REPAIR_PROMPT.format(
                    error=err[:1500], code=current_code, scene_id=sid)
                repaired = call_llm(repair_prompt, model=config.CODER_MODEL,
                                    system=CODER_SYSTEM, temperature=0.2)
                current_code = clean_code(repaired)
            except Exception as e:
                logging.error(f"[{render_id}] Scene {sid} repair attempt failed to call LLM: {e}")
                break

    # Fallback animated background if Manim failed to render
    if not manim_success:
        logging.warning(f"[{render_id}] Scene {sid}: using fallback animation.")
        w, h = 1280, 720
        hue = (sid - 1) * 60

        def make_frame(t):
            r = int(15 + 10 * np.sin(t * 0.8 + hue / 60))
            g = int(8 + 8 * np.cos(t * 0.5))
            b = int(35 + 20 * np.sin(t * 0.3))
            frame = np.full((h, w, 3), [r, g, b], dtype=np.uint8)
            cx, cy = w // 2, h // 2
            radius = int(100 + 40 * np.sin(t * 1.5))
            Y, X = np.ogrid[:h, :w]
            mask = (X - cx)**2 + (Y - cy)**2 <= radius**2
            cr = int(80 + 80 * np.sin(t + hue / 30))
            cg = int(50 + 60 * np.cos(t * 0.7))
            cb = int(200 + 50 * np.sin(t * 0.4))
            frame[mask] = [cr, cg, cb]
            return frame

        vc = VideoClip(make_frame, duration=duration)
        vc.write_videofile(out_video + '_raw.mp4', fps=24, codec='libx264', logger=None)

    # Merge audio + video
    raw_path = out_video + '_raw.mp4'
    vid = VideoFileClip(raw_path)

    if vid.duration < duration:
        repeats = int(duration / vid.duration) + 2
        vid = concatenate_videoclips([vid] * repeats).subclipped(0, duration)
    else:
        vid = vid.subclipped(0, duration)

    final = vid.with_audio(audio)
    final.write_videofile(out_video, fps=24, codec='libx264',
                          audio_codec='aac', logger=None, threads=4)
    vid.close()
    audio.close()
    final.close()
    if os.path.exists(raw_path):
        os.remove(raw_path)

    return True
