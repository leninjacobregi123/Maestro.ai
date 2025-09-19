# Maestro Studio

**An AI-powered video creation platform that automatically generates educational videos from simple topic inputs.**

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/python-3.8%2B-blue)](https://www.python.org/downloads/)
[![React](https://img.shields.io/badge/react-18.2.0-blue)](https://reactjs.org/)
[![FastAPI](https://img.shields.io/badge/fastapi-0.68.0%2B-blue)](https://fastapi.tiangolo.com/)

Maestro Studio is an innovative AI agent that automates the entire process of creating professional-quality educational videos. From a simple topic input to a fully rendered video with voiceover and animations, Maestro handles every step of the production pipeline using GPU-accelerated rendering.

## 🌟 Key Features

### 🤖 AI-Powered Video Creation
- **Autonomous Workflow**: Input a topic, and Maestro handles everything from scriptwriting to final rendering
- **Gemini Integration**: Uses Google's Gemini AI for intelligent script generation and animation coding
- **Manim Animation Engine**: Generates complex mathematical animations and visualizations
- **Natural Voiceovers**: Text-to-speech synthesis for professional narration

### ⚡ GPU-Accelerated Performance
- **Hardware Optimization**: Automatically detects and utilizes NVIDIA GPU acceleration
- **FFmpeg Integration**: GPU-accelerated video processing for faster render times
- **Scalable Architecture**: Optimized for both CPU and GPU environments

### 🎨 Professional Output
- **High-Quality Videos**: 1080p output with synchronized audio
- **Dynamic Visuals**: Scene-based animations that match the narration
- **Customizable Templates**: Modify scripts and code for specific needs

### 🖥️ Modern Interface
- **React Frontend**: Beautiful, responsive UI with real-time progress tracking
- **Interactive Editors**: Monaco editor for script and code customization
- **Live Preview**: Real-time updates during the creation process
- **Glassmorphism Design**: Modern aesthetic with gradient backgrounds and smooth animations

## 🏗️ Architecture Overview

Maestro Studio consists of two main components:

### Backend (Python/FastAPI)
- **AI Orchestration**: Coordinates Gemini API calls for script and code generation
- **Video Pipeline**: Manages the complete video creation workflow
- **GPU Acceleration**: Implements NVIDIA CUDA and FFmpeg for hardware acceleration
- **Manim Integration**: Executes generated Python code to create animations
- **RESTful API**: Provides endpoints for frontend communication

### Frontend (React/Vite)
- **User Interface**: Clean, modern interface with step-by-step workflow
- **Real-time Updates**: Live progress tracking and status indicators
- **Editing Tools**: Monaco editor for script and code customization
- **Media Handling**: Video player and download functionality

## 🚀 Getting Started

### Prerequisites
- Python 3.8+
- Node.js 16+
- npm or yarn
- NVIDIA GPU (optional, for acceleration)
- FFmpeg (for video processing)

### Backend Setup

1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Create and activate a virtual environment:**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables:**
   Create a `.env` file in the backend directory with your Gemini API key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

5. **Run the backend server:**
   ```bash
   uvicorn main:app --reload
   ```

### Frontend Setup

1. **Navigate to the frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Open in browser:**
   Visit `http://localhost:5173` (or the port shown in your terminal)

### Full System Usage

1. **Enter a topic** in the frontend interface
2. **Generate Script**: AI creates a professional script with scene breakdowns
3. **Generate Code**: AI converts script to Manim Python code
4. **Render Video**: System executes the pipeline to create your final video
5. **Download**: Access your completed video with voiceover and animations

## 🔧 Technology Stack

### Backend
- **FastAPI**: High-performance Python web framework
- **Google Gemini API**: Advanced AI for content generation
- **Manim**: Mathematical animation engine
- **MoviePy**: Video editing and compositing
- **gTTS**: Google Text-to-Speech for voiceovers
- **OpenCV**: Computer vision and image processing
- **FFmpeg**: GPU-accelerated video processing

### Frontend
- **React 18**: Modern component-based UI library
- **Vite**: Fast build tool and development server
- **Tailwind CSS**: Utility-first CSS framework
- **Monaco Editor**: Professional code editing experience
- **Lucide React**: Beautiful SVG icon library

## 🎯 Workflow Process

1. **Topic Input**: User provides any educational topic
2. **Script Generation**: AI creates a structured script with scene cues
3. **Code Generation**: AI translates script cues to Manim Python code
4. **Video Rendering**: 
   - Execute Manim to generate animations
   - Generate voiceover from script text
   - Combine video and audio with GPU acceleration
5. **Output Delivery**: Serve final video for download

## 📁 Project Structure

```
maestro-studio/
├── backend/
│   ├── main.py              # FastAPI application and core logic
│   ├── requirements.txt     # Python dependencies
│   ├── generated_assets/    # Output directory for videos
│   └── .env                 # Environment variables
└── frontend/
    ├── src/                 # React source code
    ├── public/              # Static assets
    ├── package.json         # Node.js dependencies
    └── vite.config.js       # Build configuration
```

## 🛠️ Configuration

### Environment Variables
Create a `.env` file in the backend directory:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### GPU Acceleration
To enable GPU acceleration:
1. Install NVIDIA drivers
2. Install CUDA toolkit
3. Ensure FFmpeg is compiled with CUDA support

The system automatically detects GPU availability and falls back to CPU processing if needed.

## 🔒 Security

- API keys are stored in environment variables
- CORS is configured for secure frontend-backend communication
- Input validation using Pydantic models
- Secure file handling and path validation

## 🧪 Testing

Backend tests can be run with:
```bash
cd backend
python -m pytest
```

Frontend tests can be run with:
```bash
cd frontend
npm run test
```

## 📈 Performance

- **GPU Acceleration**: Up to 5x faster rendering with NVIDIA GPUs
- **Asynchronous Processing**: Non-blocking API endpoints
- **Memory Management**: Efficient resource handling for long-running tasks
- **Caching**: Optimized API responses where applicable

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Google Gemini for AI capabilities
- Manim Community for the animation engine
- FastAPI for the backend framework
- React and Vite for the frontend
- All contributors to the open-source libraries used

---

**Create stunning educational videos in minutes with the power of AI. Welcome to the future of content creation.**