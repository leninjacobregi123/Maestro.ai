import os
import shutil
import logging
from typing import List
from moviepy import VideoFileClip, concatenate_videoclips
import app.config as config
from app.services.manim_service import render_one_scene
from app.services.llm_service import call_llm, DIRECTOR_PROMPT, DIRECTOR_SYSTEM, MANIM_SCENE_PROMPT, CODER_SYSTEM
from app.utils.helpers import parse_scene_plan, sanitize_scene_plan, clean_code

def run_pipeline(render_id: str, scene_plan: dict, scene_codes: List[str]):
    """Main pipeline: render each scene, then concatenate."""
    def upd(stage, msg, progress):
        config.render_status[render_id] = {
            "status": "processing", "stage": stage,
            "message": msg, "progress": progress,
            "per_scene": config.render_status[render_id].get("per_scene", {})
        }
        logging.info(f"[{render_id}] {msg}")

    scenes = scene_plan.get("scenes", [])
    n = len(scenes)
    config.render_status[render_id] = {
        "status": "processing", "stage": "init",
        "message": f"Starting {n}-scene pipeline...",
        "progress": 0,
        "per_scene": {str(s['id']): "queued" for s in scenes}
    }

    scene_videos = []

    for i, scene in enumerate(scenes):
        sid = scene['id']
        code = scene_codes[i] if i < len(scene_codes) else ""
        out_video = os.path.join(config.ASSETS_DIR, f"{render_id}_scene{sid}.mp4")
        out_audio = os.path.join(config.ASSETS_DIR, f"{render_id}_scene{sid}.mp3")

        progress = 10 + int((i / n) * 80)
        upd("rendering", f"Scene {sid}/{n}: '{scene['title']}'...", progress)
        config.render_status[render_id]["per_scene"][str(sid)] = "rendering"

        try:
            render_one_scene(render_id, scene, code, out_video, out_audio)
            scene_videos.append(out_video)
            config.render_status[render_id]["per_scene"][str(sid)] = "done"
            upd("rendering", f"Scene {sid}/{n} complete.", progress + 5)
        except Exception as e:
            logging.error(f"[{render_id}] Scene {sid} failed: {e}", exc_info=True)
            config.render_status[render_id]["per_scene"][str(sid)] = "error"

    if not scene_videos:
        config.render_status[render_id] = {
            "status": "error", "stage": "error",
            "message": "All scenes failed to render.", "progress": 0, "per_scene": {}
        }
        return

    # Concatenate scenes
    upd("concatenating", "Stitching all scenes together...", 90)
    final_path = os.path.join(config.ASSETS_DIR, f"{render_id}_final_video.mp4")

    if len(scene_videos) == 1:
        shutil.copy2(scene_videos[0], final_path)
    else:
        clips = [VideoFileClip(p) for p in scene_videos]
        final = concatenate_videoclips(clips, method="compose")
        final.write_videofile(final_path, fps=24, codec='libx264',
                              audio_codec='aac', logger=None, threads=8)
        for c in clips:
            c.close()
        final.close()

    config.render_status[render_id] = {
        "status": "completed", "stage": "complete",
        "message": f"All {n} scenes rendered and merged successfully!",
        "progress": 100,
        "per_scene": {str(s['id']): "done" for s in scenes},
        "video_filename": f"{render_id}_final_video.mp4"
    }
    logging.info(f"[{render_id}] Pipeline complete → {final_path}")


def run_unified_visualize(render_id: str, topic: str):
    """Unified background task: plan scenes, generate code, render videos."""
    def upd(stage, msg, progress):
        config.render_status[render_id] = {
            "status": "processing", "stage": stage,
            "message": msg, "progress": progress,
            "per_scene": config.render_status[render_id].get("per_scene", {})
        }
        logging.info(f"[{render_id}] {msg}")
        
    try:
        # Step 1: Plan Scenes
        upd("planning", "Agent 1: Planning visual scenes...", 10)
        plan_str = call_llm(
            prompt=DIRECTOR_PROMPT.format(topic=topic),
            model=config.DIRECTOR_MODEL,
            system=DIRECTOR_SYSTEM,
            temperature=0.3
        )
        try:
            plan_data = parse_scene_plan(plan_str)
        except Exception as e:
            logging.error(f"Failed to parse scene plan JSON: {e}. Raw response: {plan_str}")
            raise Exception("Tutor failed to create scene plan JSON structure. Please try again.")
            
        scene_plan = sanitize_scene_plan(plan_data, topic)
        scenes = scene_plan.get("scenes", [])
        if not scenes:
            raise Exception("Tutor generated an empty scene plan.")
            
        # Step 2: Generate Manim Code
        upd("scripting", "Agent 2: Generating Manim scripts...", 30)
        scene_codes = []
        for scene in scenes:
            logging.info(f"Generating code for Scene {scene['id']}: {scene['title']}")
            prompt = MANIM_SCENE_PROMPT.format(
                scene_id=scene['id'],
                scene_title=scene['title'],
                visual=scene['visual'],
                duration=scene['duration']
            )
            code_reply = call_llm(
                prompt=prompt,
                model=config.CODER_MODEL,
                system=CODER_SYSTEM,
                temperature=0.3
            )
            code = clean_code(code_reply)
            if not code:
                expected_class = f"Scene{scene['id']}"
                code = f"""from manim import *
class {expected_class}(Scene):
    def construct(self):
        title = Text("{scene['title']}", font_size=44, color=BLUE)
        self.play(Write(title))
        self.wait(2)
        self.play(FadeOut(title))
"""
            scene_codes.append(code)
            
        # Step 3: Run pipeline rendering
        upd("rendering", "Compiling scenes on GPU...", 50)
        run_pipeline(render_id, scene_plan, scene_codes)
        
    except Exception as e:
        logging.error(f"Unified visualization failed: {e}")
        config.render_status[render_id] = {
            "status": "error",
            "stage": "failed",
            "message": f"Error: {str(e)}",
            "progress": 0
        }
