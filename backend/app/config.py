import os
import requests
import subprocess
import logging
from dotenv import load_dotenv

# Load env variables from root/backend/.env
load_dotenv()

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

OLLAMA_BASE = os.getenv("OLLAMA_URL", "http://localhost:11434")
DIRECTOR_MODEL = os.getenv("DIRECTOR_MODEL", "llama3.2")
CODER_MODEL = os.getenv("CODER_MODEL", "llama3.2")
API_MODE = os.getenv("API_MODE", "local")
API_BASE_URL = os.getenv("API_BASE_URL", "https://api.openai.com/v1")

ASSETS_DIR = "generated_assets"
os.makedirs(ASSETS_DIR, exist_ok=True)

render_status = {}

def check_ollama():
    try:
        r = requests.get(f"{OLLAMA_BASE}/api/tags", timeout=5)
        if r.status_code == 200:
            models = [m['name'] for m in r.json().get('models', [])]
            logging.info(f"Ollama connected. Models: {models}")
            return True
    except:
        pass
    logging.warning("Ollama not reachable!")
    return False

def check_gpu():
    try:
        r = subprocess.run(['nvidia-smi'], capture_output=True, text=True, timeout=10)
        if r.returncode == 0:
            logging.info("GPU ready.")
            return True
    except:
        pass
    return False

OLLAMA_OK = check_ollama()
GPU_AVAILABLE = check_gpu()
