import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import {
  Bot,
  FileCode,
  Clapperboard,
  BrainCircuit,
  Wand2,
  LoaderCircle,
  AlertTriangle,
  Check,
  ArrowRight,
  Download,
  Play,
  Sparkles,
  RefreshCw
} from 'lucide-react';

// --- Main Application Component ---
const App = () => {
  // --- STATE MANAGEMENT ---
  const [appState, setAppState] = useState('idle'); // idle, generatingScript, scriptReady, generatingCode, codeReady, rendering, renderComplete, error
  const [topic, setTopic] = useState('');
  const [script, setScript] = useState('');
  const [code, setCode] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [renderLog, setRenderLog] = useState([]);

  const API_URL = 'http://127.0.0.1:8000';
  const endOfLogsRef = useRef(null);

  // Scroll to the bottom of the logs when new logs are added
  useEffect(() => {
    endOfLogsRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [renderLog]);

  // --- API HANDLERS ---
  const handleGenerateScript = async () => {
    if (!topic) {
      setErrorMessage('Please enter a topic to begin.');
      setAppState('error');
      return;
    }
    setAppState('generatingScript');
    setErrorMessage('');
    setScript('');
    setCode('');
    setVideoUrl('');
    setRenderLog([]);

    try {
      const response = await fetch(`${API_URL}/generate_script`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic }),
      });
      if (!response.ok) throw new Error(`Server error: ${response.status}`);
      const data = await response.json();
      setScript(data.script_blueprint);
      setAppState('scriptReady');
    } catch (error) {
      setErrorMessage(`Failed to generate script. Please ensure the backend is running. Details: ${error.message}`);
      setAppState('error');
    }
  };

  const handleGenerateCode = async () => {
    setAppState('generatingCode');
    try {
      const response = await fetch(`${API_URL}/generate_code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script_blueprint: script }),
      });
      if (!response.ok) throw new Error(`Server error: ${response.status}`);
      const data = await response.json();
      setCode(data.manim_python_code);
      setAppState('codeReady');
    } catch (error) {
      setErrorMessage(`Failed to generate code. Details: ${error.message}`);
      setAppState('error');
    }
  };

  const handleRenderVideo = async () => {
    setAppState('rendering');
    setRenderLog(['[INFO] Initializing render pipeline...']);

    try {
      const response = await fetch(`${API_URL}/render_video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manim_python_code: code, script_blueprint: script }),
      });
      if (!response.ok) throw new Error(`Server error: ${response.status}`);
      const data = await response.json();
      const renderId = data.render_id;
      
      addToLog('[INFO] Render job started. Polling for status updates...');

      // Start polling for status
      const pollInterval = setInterval(async () => {
        try {
          const statusResponse = await fetch(`${API_URL}/render_status/${renderId}`);
          if (!statusResponse.ok) return; // Silently ignore failed polls
          
          const statusData = await statusResponse.json();
          addToLog(`[STATUS] ${statusData.message}`);
          
          if (statusData.status === 'completed') {
            clearInterval(pollInterval);
            addToLog('[SUCCESS] Video generation complete!');
            setVideoUrl(`${API_URL}${statusData.video_url}`);
            setAppState('renderComplete');
          } else if (statusData.status === 'error') {
            clearInterval(pollInterval);
            throw new Error(statusData.message);
          }
        } catch (pollError) {
          // This catch is for polling errors, not render errors
        }
      }, 3000);

    } catch (error) {
      setErrorMessage(`Failed to render video. Details: ${error.message}`);
      setAppState('error');
    }
  };

  const addToLog = (message) => {
    setRenderLog(prevLog => [...prevLog, message]);
  };

  const resetApp = () => {
    setAppState('idle');
    setTopic('');
    setScript('');
    setCode('');
    setVideoUrl('');
    setErrorMessage('');
    setRenderLog([]);
  };

  const getCurrentStep = () => {
    if (appState === 'idle' || appState === 'generatingScript' || appState === 'error') return 0;
    if (appState === 'scriptReady' || appState === 'generatingCode') return 1;
    if (appState === 'codeReady' || appState === 'rendering') return 2;
    if (appState === 'renderComplete') return 3;
    return 0;
  };

  const isLoading = ['generatingScript', 'generatingCode', 'rendering'].includes(appState);

  // --- JSX RENDER ---
  return (
    <div className="bg-slate-900 text-gray-200 min-h-screen font-sans flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl mx-auto">
        
        <Header />
        <Stepper currentStep={getCurrentStep()} />

        <main className="bg-slate-800/50 rounded-2xl shadow-2xl border border-slate-700 p-6 sm:p-8 mt-8">
          {appState === 'error' && <ErrorMessage message={errorMessage} onClear={() => setErrorMessage('')} />}

          {getCurrentStep() === 0 && <TopicStep topic={topic} setTopic={setTopic} onNext={handleGenerateScript} isLoading={isLoading} />}
          {getCurrentStep() === 1 && <ScriptStep script={script} setScript={setScript} onNext={handleGenerateCode} isLoading={isLoading} />}
          {getCurrentStep().toString() === '2' && <CodeStep code={code} setCode={setCode} onNext={handleRenderVideo} isLoading={isLoading} />}
          {getCurrentStep() === 3 && <RenderStep videoUrl={videoUrl} onRestart={resetApp} />}
          
          {isLoading && <Loader state={appState} />}
        </main>
        
        <Footer />
      </div>
    </div>
  );
};

// --- Child Components ---

const Header = () => (
  <header className="text-center mb-8">
    <div className="flex items-center justify-center gap-4 mb-2">
      <BrainCircuit className="w-10 h-10 text-purple-400" />
      <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">Maestro Studio</h1>
    </div>
    <p className="text-lg text-slate-400">Your AI-Powered Video Creation Assistant</p>
  </header>
);

const Stepper = ({ currentStep }) => {
  const steps = ['Topic', 'Script', 'Code', 'Video'];
  return (
    <div className="flex justify-between items-center w-full max-w-2xl mx-auto">
      {steps.map((step, index) => (
        <React.Fragment key={step}>
          <div className="flex flex-col items-center text-center">
            <div
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                index <= currentStep ? 'bg-purple-600 border-purple-500' : 'bg-slate-700 border-slate-600'
              }`}
            >
              {index < currentStep ? <Check className="w-6 h-6 text-white" /> : <span className="text-lg font-bold">{index + 1}</span>}
            </div>
            <p className={`mt-2 text-sm sm:text-base font-medium ${index <= currentStep ? 'text-white' : 'text-slate-400'}`}>{step}</p>
          </div>
          {index < steps.length - 1 && (
            <div className={`flex-1 h-1 mx-2 sm:mx-4 rounded-full transition-all duration-300 ${index < currentStep ? 'bg-purple-600' : 'bg-slate-700'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

const TopicStep = ({ topic, setTopic, onNext, isLoading }) => (
  <div className="animate-fade-in">
    <h2 className="text-2xl font-bold text-white mb-4">1. Start with a Topic</h2>
    <p className="text-slate-400 mb-6">Enter any subject, and our AI will craft a video script for you.</p>
    <div className="flex flex-col sm:flex-row gap-4">
      <input
        type="text"
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        placeholder="e.g., 'The Science of Black Holes'"
        className="flex-grow bg-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-3 border border-slate-600 focus:outline-none focus:ring-2 focus:ring-purple-500"
        disabled={isLoading}
      />
      <ActionButton onClick={onNext} disabled={!topic || isLoading}>
        <Wand2 size={20} />
        Generate Script
      </ActionButton>
    </div>
  </div>
);

const ScriptStep = ({ script, setScript, onNext, isLoading }) => (
  <div className="animate-fade-in">
    <h2 className="text-2xl font-bold text-white mb-4">2. Review Your Script</h2>
    <p className="text-slate-400 mb-6">The AI has generated a script with narration and animation cues. You can edit it below before proceeding.</p>
    <EditorPanel content={script} setContent={setScript} language="markdown" />
    <div className="mt-6 flex justify-end">
      <ActionButton onClick={onNext} disabled={isLoading}>
        <FileCode size={20} />
        Generate Code
      </ActionButton>
    </div>
  </div>
);

const CodeStep = ({ code, setCode, onNext, isLoading }) => (
  <div className="animate-fade-in">
    <h2 className="text-2xl font-bold text-white mb-4">3. Review the Animation Code</h2>
    <p className="text-slate-400 mb-6">This is the Python code for Manim to create the animations. Advanced users can make adjustments.</p>
    <EditorPanel content={code} setContent={setCode} language="python" />
    <div className="mt-6 flex justify-end">
      <ActionButton onClick={onNext} disabled={isLoading}>
        <Clapperboard size={20} />
        Render Video
      </ActionButton>
    </div>
  </div>
);

const RenderStep = ({ videoUrl, onRestart }) => (
  <div className="animate-fade-in text-center">
    <h2 className="text-2xl font-bold text-white mb-4">4. Your Video is Ready!</h2>
    <p className="text-slate-400 mb-6">Watch the generated video below. You can download it or start over.</p>
    <div className="bg-black rounded-lg overflow-hidden border border-slate-700">
      <video key={videoUrl} controls className="w-full" crossOrigin="anonymous">
        <source src={videoUrl} type="video/mp4" />
        Your browser does not support the video tag.
      </video>
    </div>
    <div className="mt-6 flex flex-col sm:flex-row justify-center gap-4">
      <ActionButton onClick={() => window.open(videoUrl, '_blank')} variant="secondary">
        <Download size={20} />
        Download Video
      </ActionButton>
      <ActionButton onClick={onRestart}>
        <RefreshCw size={20} />
        Start New Project
      </ActionButton>
    </div>
  </div>
);

const EditorPanel = ({ content, setContent, language }) => (
  <div className="rounded-lg overflow-hidden border border-slate-700 h-96">
    <Editor
      height="100%"
      language={language}
      theme="vs-dark"
      value={content}
      onChange={(value) => setContent(value || '')}
      options={{
        wordWrap: 'on',
        minimap: { enabled: false },
        fontSize: 14,
        scrollBeyondLastLine: false,
        roundedSelection: false,
      }}
    />
  </div>
);

const Loader = ({ state }) => {
  const messages = {
    generatingScript: 'AI is writing your script...',
    generatingCode: 'Generating Python animation code...',
    rendering: 'Rendering your video, this may take a moment...',
  };
  return (
    <div className="absolute inset-0 bg-slate-800/80 backdrop-blur-sm flex flex-col items-center justify-center rounded-2xl z-10 animate-fade-in">
      <LoaderCircle className="w-12 h-12 animate-spin text-purple-400 mb-4" />
      <p className="text-lg font-medium text-white">{messages[state]}</p>
    </div>
  );
};

const ErrorMessage = ({ message, onClear }) => (
  <div className="bg-red-900/50 border border-red-700 rounded-lg p-4 mb-6 flex items-start gap-3 animate-fade-in">
    <AlertTriangle className="w-6 h-6 text-red-400 flex-shrink-0 mt-1" />
    <div className="flex-grow">
      <h3 className="font-semibold text-red-300">An Error Occurred</h3>
      <p className="text-red-400 text-sm">{message}</p>
    </div>
    <button onClick={onClear} className="text-red-400 hover:text-white">&times;</button>
  </div>
);

const ActionButton = ({ onClick, disabled, children, variant = 'primary' }) => {
  const baseClasses = "flex items-center justify-center gap-2 font-bold py-3 px-6 rounded-lg transition-transform transform hover:scale-105 disabled:scale-100 disabled:cursor-not-allowed";
  const variantClasses = variant === 'primary'
    ? "bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600 text-white"
    : "bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 text-white";
  
  return (
    <button onClick={onClick} disabled={disabled} className={`${baseClasses} ${variantClasses}`}>
      {children}
    </button>
  );
};

const Footer = () => (
  <footer className="text-center mt-8">
    <p className="text-sm text-slate-500">Powered by <Sparkles className="inline w-4 h-4 text-purple-400" /> AI and Manim</p>
  </footer>
);

export default App;