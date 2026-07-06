# Maestro Studio Backend - Main Entrypoint Wrapper
from app.main import app

# This wrapper allows uvicorn to locate the FastAPI instance 'app' via 'main:app' 
# while maintaining a clean, modular app structure.
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
