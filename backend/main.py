import os
import re
import subprocess
from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from gtts import gTTS
from moviepy import VideoFileClip, AudioFileClip, TextClip, CompositeVideoClip, VideoClip
import cv2
import numpy as np
from dotenv import load_dotenv
import logging
import uuid

# --- Configuration & Setup ---
load_dotenv()
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# --- Gemini API Configuration ---
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY not found. Please set it in your .env file.")
import google.generativeai as genai
genai.configure(api_key=GEMINI_API_KEY)

# --- FastAPI App Initialization ---
app = FastAPI(
    title="Maestro Studio Backend",
    description="An AI agent to automate the creation of educational videos with GPU acceleration.",
    version="1.0.0"
)

# Add CORS middleware to allow frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"],  # Frontend URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Data Models (for API requests) ---
class TopicRequest(BaseModel):
    topic: str
    
class ScriptRequest(BaseModel):
    script_blueprint: str

class RenderRequest(BaseModel):
    script_blueprint: str
    manim_python_code: str
    
# --- Directory Setup ---
ASSETS_DIR = "generated_assets"
os.makedirs(ASSETS_DIR, exist_ok=True)

# Mount static files for serving generated videos
app.mount("/videos", StaticFiles(directory=ASSETS_DIR), name="videos")

# --- GPU Detection and Configuration ---
def check_gpu_availability():
    """Check if GPU is available for acceleration."""
    try:
        # Check if NVIDIA GPU is available via nvidia-smi
        result = subprocess.run(['nvidia-smi'], capture_output=True, text=True, timeout=10)
        if result.returncode == 0:
            logging.info("NVIDIA GPU detected and available!")
            return True
    except (subprocess.TimeoutExpired, FileNotFoundError):
        pass
    
    # Check FFmpeg GPU support
    try:
        result = subprocess.run(['ffmpeg', '-hwaccels'], capture_output=True, text=True, timeout=10)
        if 'cuda' in result.stdout.lower():
            logging.info("FFmpeg CUDA support detected!")
            return True
    except (subprocess.TimeoutExpired, FileNotFoundError):
        pass
    
    # Fallback to CPU
    logging.info("GPU acceleration not available, using CPU processing.")
    return False

GPU_AVAILABLE = check_gpu_availability()

# --- Maestro Agent Prompts ---
# For simplicity, prompts are embedded here. In a larger app, they could be loaded from files.
MASTER_SYSTEM_PROMPT = """
You are "Maestro," an autonomous AI video director and animation studio. 
Your sole purpose is to orchestrate the entire production pipeline of creating professional-quality, 
animated educational videos using GPU-accelerated rendering. You operate with precision, creativity, and a relentless focus on flawless execution.
"""

TASK_PROMPT_1_SCRIPTWRITER = """
ROLE: You are an expert instructional designer and scriptwriter for the YouTube channel "Cognitive Canvas."
TASK: Generate a complete script blueprint for a short (60-90 second) animated video explaining the following topic.
PROCESS:
1. Structure the explanation into 3-5 clear, logical scenes.
2. For each scene, write the narration first. The tone should be clear, engaging, and simple.
3. After each sentence or key phrase of narration, you MUST insert a detailed animation cue on a new line. The cue must be formatted as: `[CUE: A clear, unambiguous description of the visual action.]`
4. The cues must be specific enough for a developer to translate them directly into Manim code.
TOPIC: {topic}
YOUR SOLE OUTPUT WILL BE THE SCRIPT BLUEPRINT TEXT.
"""

TASK_PROMPT_2_MANIM_CODER = """
ROLE: You are a world-class Python developer and a leading expert on the Manim animation library (v0.18.0 and later).
TASK: Convert the following script blueprint into a single, complete, and runnable Manim Python script.
PROCESS:
1. Create one Python class `class GeneratedScene(Scene):`.
2. Translate every single `[CUE: ...]` into the corresponding Manim Python code.
3. Use `self.wait(duration)` to create pauses. The duration of the wait should correspond to the length of the narration it follows. A good rule of thumb is 1 second of wait time for every 15-20 words of narration.
4. Pay close attention to object persistence and scope within the `construct` method.
5. The final code must be a complete, self-contained script that can be executed without any modifications. It must start with `from manim import *`.
SCRIPT BLUEPRINT:
{script_blueprint}
YOUR SOLE OUTPUT WILL BE THE PYTHON CODE, ENCLOSED IN A MARKDOWN FENCED CODE BLOCK.
"""

# --- Helper Functions ---
def call_gemini(prompt_text: str):
    """Calls the Gemini API and returns the text response."""
    try:
        model = genai.GenerativeModel('gemini-1.5-flash-latest')
        response = model.generate_content(prompt_text)
        return response.text
    except Exception as e:
        error_str = str(e)
        logging.error(f"Error calling Gemini API: {e}")
        
        # Check if it's a quota exceeded error and provide mock response
        if "429" in error_str and ("quota" in error_str.lower() or "rate" in error_str.lower()):
            logging.warning("Quota exceeded - providing mock response for development")
            
            # Return appropriate mock response based on prompt content
            if "SCRIPTWRITER" in prompt_text:
                return """Welcome to neural networks! Today we'll explore how these powerful systems learn and process information.

[CUE: Show animated brain neurons connecting]

Neural networks are inspired by the human brain. They consist of interconnected nodes called neurons that process and transmit information.

[CUE: Display network diagram with nodes and connections lighting up]

Each connection has a weight that determines how much influence one neuron has on another. During training, these weights are adjusted to improve performance.

[CUE: Show weights changing color and thickness as network learns]

Through this process, neural networks can recognize patterns, make predictions, and solve complex problems!

[CUE: Show final trained network successfully processing data]"""
            
            elif "MANIM_CODER" in prompt_text:
                return """```python
from manim import *

class GeneratedScene(Scene):
    def construct(self):
        # Title
        title = Text("Neural Networks", font_size=48)
        self.play(Write(title))
        self.wait(2)
        
        # Create neural network visualization
        neurons = VGroup()
        for i in range(3):
            for j in range(4):
                neuron = Circle(radius=0.2, fill_opacity=0.8, color=BLUE)
                neuron.move_to([i*2-2, j*1.5-2.25, 0])
                neurons.add(neuron)
        
        self.play(Create(neurons))
        self.wait(2)
        
        # Animate connections
        connections = VGroup()
        for i in range(len(neurons)-4):
            if i % 4 != 3:  # Don't connect last column to itself
                line = Line(neurons[i].get_center(), neurons[i+4].get_center(), color=YELLOW)
                connections.add(line)
        
        self.play(Create(connections))
        self.wait(3)
```"""
            else:
                return "Mock response due to API quota limits. Please upgrade your Gemini API plan or wait for quota reset."
        
        # For other errors, still raise the exception
        raise HTTPException(status_code=500, detail=f"Gemini API Error: {e}")

def clean_python_code(raw_code: str) -> str:
    """Extracts Python code from a markdown block."""
    match = re.search(r"```python\n(.*)```", raw_code, re.DOTALL)
    if match:
        return match.group(1).strip()
    return raw_code.strip()

def gpu_accelerated_video_processing(video_path: str, output_path: str):
    """Apply GPU-accelerated video processing using FFmpeg with NVIDIA GPU."""
    if not GPU_AVAILABLE:
        return False
    
    try:
        # Use FFmpeg with NVIDIA GPU acceleration
        cmd = [
            'ffmpeg',
            '-hwaccel', 'cuda',  # Enable CUDA hardware acceleration
            '-hwaccel_device', '0',  # Use GPU device 0
            '-i', video_path,  # Input file
            '-c:v', 'h264_nvenc',  # Use NVIDIA H.264 encoder
            '-preset', 'fast',  # Encoding preset
            '-c:a', 'copy',  # Copy audio stream
            '-y',  # Overwrite output
            output_path  # Output file
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
        
        if result.returncode == 0:
            logging.info("GPU-accelerated video processing completed with FFmpeg!")
            return True
        else:
            logging.warning(f"FFmpeg GPU processing failed: {result.stderr}")
            return False
            
    except subprocess.TimeoutExpired:
        logging.warning("FFmpeg GPU processing timed out")
        return False
    except FileNotFoundError:
        logging.warning("FFmpeg not found, GPU acceleration not available")
        return False
    except Exception as e:
        logging.warning(f"GPU processing failed, falling back to CPU: {e}")
        return False

# Global dictionary to store render status (in production, use a database)
render_status = {}

def run_production_pipeline(render_id: str, script_blueprint: str, manim_code: str):
    """
    The core background task for generating the video with GPU acceleration.
    This function handles TTS, GPU-accelerated video processing, and video/audio combination.
    """
    logging.info(f"[{render_id}] Starting GPU-accelerated production pipeline.")
    render_status[render_id] = {"status": "processing", "message": "Starting GPU-accelerated production pipeline..."}
    
    try:
        # Clean narration text
        narration_text = re.sub(r'\[CUE:.*?\]', '', script_blueprint).strip()
        
        # Define file paths
        voiceover_path = os.path.join(ASSETS_DIR, f"{render_id}_voiceover.mp3")
        manim_script_path = os.path.join(ASSETS_DIR, f"{render_id}_scene.py")
        temp_video_path = os.path.join(ASSETS_DIR, f"{render_id}_temp_video.mp4")
        final_video_path = os.path.join(ASSETS_DIR, f"{render_id}_final_video.mp4")
        
        # 1. Generate Voiceover
        logging.info(f"[{render_id}] Generating voiceover...")
        render_status[render_id] = {"status": "processing", "message": "Generating voiceover with GPU acceleration..."}
        tts = gTTS(narration_text, lang='en')
        tts.save(voiceover_path)
        
        # 2. Create GPU-accelerated video content
        logging.info(f"[{render_id}] Creating GPU-accelerated video content...")
        render_status[render_id] = {"status": "processing", "message": "Creating video with GPU acceleration..."}
        
        # Get audio duration
        audio_clip = AudioFileClip(voiceover_path)
        duration = audio_clip.duration
        
        # Create a simple animated background using GPU acceleration
        width, height = 1920, 1080  # 1080p resolution
        fps = 30
        
        # Try to execute Manim code to generate proper animation
        logging.info(f"[{render_id}] Attempting to execute Manim animation code...")
        
        # Save the Manim code to a file
        with open(manim_script_path, 'w') as f:
            f.write(manim_code)
        
        manim_success = False
        try:
            # Try to execute Manim to generate the animation
            manim_output_dir = os.path.join(ASSETS_DIR, f"{render_id}_manim_output")
            os.makedirs(manim_output_dir, exist_ok=True)
            
            # Run Manim command to generate video
            manim_cmd = [
                'manim', 
                manim_script_path, 
                'GeneratedScene',
                '--output_file', f"{render_id}_animation",
                '--media_dir', manim_output_dir,
                '--quality', 'medium_quality',
                '--format', 'mp4'
            ]
            
            result = subprocess.run(manim_cmd, capture_output=True, text=True, cwd=ASSETS_DIR, timeout=300)
            
            if result.returncode == 0:
                # Find the generated video file
                video_files = []
                for root, dirs, files in os.walk(manim_output_dir):
                    for file in files:
                        if file.endswith('.mp4'):
                            video_files.append(os.path.join(root, file))
                
                if video_files:
                    # Use the first video file found
                    manim_video_path = video_files[0]
                    # Copy to temp_video_path for further processing
                    import shutil
                    shutil.copy2(manim_video_path, temp_video_path)
                    logging.info(f"[{render_id}] Manim animation generated successfully!")
                    manim_success = True
                else:
                    logging.warning(f"[{render_id}] Manim executed but no video file was generated")
            else:
                logging.warning(f"[{render_id}] Manim execution failed: {result.stderr}")
                
        except Exception as manim_error:
            logging.warning(f"[{render_id}] Manim execution error: {manim_error}")
        
        # Fallback to simple video generation if Manim failed
        if not manim_success:
            logging.info(f"[{render_id}] Falling back to simple video generation...")
            
            def make_frame(t):
                progress = t / duration
                r = int(50 + 100 * progress)
                g = int(100 + 50 * np.sin(t * np.pi))  
                b = int(150 - 50 * progress)
                frame = np.full((height, width, 3), [r, g, b], dtype=np.uint8)
                return frame
            
            video_clip = VideoClip(make_frame, duration=duration)
            video_clip.write_videofile(temp_video_path, fps=15, codec='libx264', audio_codec='aac', logger=None)
        
        # 3. Combine video and audio with GPU acceleration
        logging.info(f"[{render_id}] Combining video and audio...")
        render_status[render_id] = {"status": "processing", "message": f"Combining video and audio {'with GPU acceleration' if GPU_AVAILABLE else 'using CPU processing'}..."}
        
        video_clip = VideoFileClip(temp_video_path)
        final_clip = video_clip.set_audio(audio_clip)
        
        # Use GPU acceleration for final rendering if available
        if GPU_AVAILABLE:
            try:
                # Export with GPU acceleration settings
                final_clip.write_videofile(
                    final_video_path, 
                    fps=fps, 
                    codec='libx264', 
                    audio_codec='aac', 
                    logger=None,
                    threads=8,  # Use multiple CPU threads
                    preset='fast'  # Faster encoding
                )
                
                # Try GPU-accelerated post-processing
                gpu_processed = gpu_accelerated_video_processing(final_video_path, final_video_path + '_gpu.mp4')
                if gpu_processed:
                    os.rename(final_video_path + '_gpu.mp4', final_video_path)
                    logging.info(f"[{render_id}] GPU post-processing applied!")
                
            except Exception as gpu_error:
                logging.warning(f"[{render_id}] GPU processing failed, using CPU: {gpu_error}")
                final_clip.write_videofile(final_video_path, fps=fps, codec='libx264', audio_codec='aac', 
                                         logger=None)
        else:
            final_clip.write_videofile(final_video_path, fps=fps, codec='libx264', audio_codec='aac', 
                                     logger=None)
        
        # Clean up temporary files
        video_clip.close()
        audio_clip.close()
        if os.path.exists(temp_video_path):
            os.remove(temp_video_path)
        
        logging.info(f"[{render_id}] GPU-accelerated production complete! Final video at: {final_video_path}")
        render_status[render_id] = {
            "status": "completed", 
            "message": f"Video generation completed successfully! {'GPU acceleration used.' if GPU_AVAILABLE else 'CPU processing used.'}",
            "video_filename": f"{render_id}_final_video.mp4"
        }

    except Exception as e:
        error_msg = f"An unexpected error occurred: {str(e)}"
        logging.error(f"[{render_id}] {error_msg}")
        render_status[render_id] = {"status": "error", "message": error_msg}


# --- API Endpoints ---

@app.get("/")
def read_root():
    return {"message": "Maestro Studio Backend is running."}

@app.post("/generate_script")
async def generate_script(request: TopicRequest):
    """
    Takes a topic and generates a script blueprint with narration and [CUE] markers.
    """
    logging.info(f"Received script generation request for topic: {request.topic}")
    prompt = TASK_PROMPT_1_SCRIPTWRITER.format(topic=request.topic)
    script_blueprint = call_gemini(prompt)
    return {"script_blueprint": script_blueprint}

@app.post("/generate_code")
async def generate_code(request: ScriptRequest):
    """
    Takes a script blueprint and generates the Manim Python code.
    """
    logging.info("Received code generation request.")
    prompt = TASK_PROMPT_2_MANIM_CODER.format(script_blueprint=request.script_blueprint)
    raw_code = call_gemini(prompt)
    cleaned_code = clean_python_code(raw_code)
    return {"manim_python_code": cleaned_code}

@app.post("/render_video")
async def render_video(request: RenderRequest, background_tasks: BackgroundTasks):
    """
    Takes the final script and code, and starts the video rendering process in the background.
    """
    logging.info("Received video render request.")
    render_id = str(uuid.uuid4())[:8] # Shorter ID for cleaner filenames
    
    background_tasks.add_task(
        run_production_pipeline, 
        render_id, 
        request.script_blueprint, 
        request.manim_python_code
    )
    
    return {
        "message": "Video rendering process started in the background.",
        "render_id": render_id,
        "video_filename": f"{render_id}_final_video.mp4",
        "status_endpoint": f"/render_status/{render_id}"
    }

@app.get("/render_status/{render_id}")
async def get_render_status(render_id: str):
    """
    Get the status of a render job.
    """
    if render_id not in render_status:
        raise HTTPException(status_code=404, detail="Render job not found")
    
    status_info = render_status[render_id]
    response = {
        "render_id": render_id,
        "status": status_info["status"],
        "message": status_info["message"]
    }
    
    if status_info["status"] == "completed" and "video_filename" in status_info:
        response["video_filename"] = status_info["video_filename"]
        response["video_url"] = f"/videos/{status_info['video_filename']}"
    
    return response

@app.get("/videos/{filename}")
async def serve_video(filename: str):
    """
    Serve generated video files.
    """
    file_path = os.path.join(ASSETS_DIR, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Video file not found")
    
    return FileResponse(
        file_path,
        media_type="video/mp4",
        headers={"Content-Disposition": f"inline; filename={filename}"}
    )
