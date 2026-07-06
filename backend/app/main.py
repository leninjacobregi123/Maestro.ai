from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import app.config as config
from app.api.endpoints import router as api_router

app = FastAPI(
    title="Maestro Studio — GPU-Accelerated AI Video Production Pipeline",
    description="Automated scene planning, Manim script generation, and GPU video rendering engine.",
    version="4.0.0"
)

# Enable CORS for frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173",
                   "http://localhost:5174", "http://127.0.0.1:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Include the API router endpoints
app.include_router(api_router)
