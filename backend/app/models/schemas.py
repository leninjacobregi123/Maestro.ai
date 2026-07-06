from pydantic import BaseModel
from typing import List, Optional

class TopicRequest(BaseModel):
    topic: str

class Scene(BaseModel):
    id: int
    title: str
    duration: int
    narration: str
    visual: str

class ScenePlan(BaseModel):
    topic: str
    scenes: List[Scene]

class RenderRequest(BaseModel):
    scene_plan: dict
    scene_codes: List[str]

class VisualizeRequest(BaseModel):
    topic: str

class SelectModelsRequest(BaseModel):
    director_model: str
    coder_model: str
    api_mode: str

class ApiKeyRequest(BaseModel):
    api_key: str
    api_base: Optional[str] = None

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
