import React, { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import {
  BrainCircuit, Wand2, FileCode, Clapperboard, CheckCircle2,
  LoaderCircle, AlertTriangle, Download, RefreshCw,
  Cpu, Zap, Play, Terminal, Bot, ChevronRight,
  Film, Layers, BookOpen, Code2, Server, Wifi, HardDrive,
  Send, Settings, History, Sparkles, X, Plus, Maximize2, Minimize2,
  User, Clock, Video, MessageSquare
} from 'lucide-react';

const API = 'http://127.0.0.1:8000';

const SUGGESTIONS = [
  {
    title: "Fourier Series Harmonics",
    desc: "Learn the frequency domain and harmonics.",
    topic: "Explain Fourier Series",
    icon: <Sparkles size={18} />
  },
  {
    title: "Neural Network Learning",
    desc: "Visualize backpropagation and weights.",
    topic: "How Neural Networks Learn",
    icon: <BrainCircuit size={18} />
  },
  {
    title: "Black Hole Gravity",
    desc: "Simulate space-time bending visually.",
    topic: "Black Hole Gravity",
    icon: <Sparkles size={18} />
  },
  {
    title: "Pythagorean Proof",
    desc: "A geometric proof of a² + b² = c².",
    topic: "Pythagorean Theorem",
    icon: <Sparkles size={18} />
  }
];

const INITIAL_GREETING = "Hello! Ask me to explain any complex mathematical or scientific concept. Whenever you want to generate a visualization, I will provide custom video recommendations right here in the workspace.";

// ── Helpers ──────────────────────────────────────────────────
function logColor(msg) {
  if (msg.includes('complete') || msg.includes('done') || msg.includes('success') || msg.includes('✅')) return 'text-emerald-400';
  if (msg.includes('Repair') || msg.includes('repair') || msg.includes('warn'))    return 'text-amber-400';
  if (msg.includes('fail') || msg.includes('error') || msg.includes('❌'))  return 'text-red-400';
  if (msg.includes('GPU') || msg.includes('CUDA'))    return 'text-cyan-400';
  if (msg.includes('Scene'))                          return 'text-violet-300';
  return 'text-slate-300';
}

function Badge({ icon, label, color = 'violet' }) {
  const c = { 
    violet: 'bg-violet-500/10 border-violet-500/20 text-violet-400',
    cyan:   'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
    emerald:'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    amber:  'bg-amber-500/10 border-amber-500/20 text-amber-400',
    slate:  'bg-white/5 border-white/10 text-slate-400' 
  };
  return (
    <span className={`flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-[10px] font-medium tracking-wide uppercase ${c[color] || c.slate}`}>
      {icon}{label}
    </span>
  );
}

function ErrorBanner({ msg, onClear }) {
  if (!msg) return null;
  return (
    <div className="glass-card border-red-500/20 rounded-xl p-3.5 flex gap-3 items-start animate-fade-up">
      <AlertTriangle size={15} className="text-red-400 shrink-0 mt-0.5" />
      <p className="text-xs text-red-300 flex-1">{msg}</p>
      <button onClick={onClear} className="text-slate-500 hover:text-white text-sm leading-none">&times;</button>
    </div>
  );
}

function Spinner() {
  return <LoaderCircle size={14} className="animate-spin text-violet-400" />;
}

// ── Visual Display Helper ─────────────────────────────────────
function VisualDisplay({ visual }) {
  if (!visual) return <p className="text-xs text-slate-500 italic">No visual description.</p>;
  if (typeof visual === 'string') {
    return <p className="text-xs text-slate-400 leading-relaxed">{visual}</p>;
  }

  return (
    <div className="space-y-1.5 mt-1 font-mono text-[11px]">
      {Object.entries(visual).map(([key, val]) => {
        if (!val || (Array.isArray(val) && val.length === 0) || (typeof val === 'object' && Object.keys(val).length === 0)) {
          return null;
        }

        let displayVal = '';
        if (Array.isArray(val)) {
          displayVal = val.filter(Boolean).join(', ');
        } else if (typeof val === 'object') {
          displayVal = JSON.stringify(val);
        } else {
          displayVal = String(val);
        }

        if (!displayVal) return null;

        return (
          <div key={key} className="flex gap-1.5 items-start">
            <span className="text-cyan-400 font-semibold uppercase tracking-wider shrink-0 text-[9px] bg-cyan-950/40 border border-cyan-800/30 px-1.5 py-0.5 rounded">
              {key}
            </span>
            <span className="text-slate-300 break-all">{displayVal}</span>
          </div>
        );
      })}
    </div>
  );
}

function SectionHead({ icon, title, sub }) {
  return (
    <div className="flex gap-2.5 items-start mb-4">
      <div className="w-7 h-7 rounded-lg bg-violet-500/10 border border-violet-500/15 flex items-center justify-center text-violet-400 shrink-0 mt-0.5">
        {icon}
      </div>
      <div>
        <h3 className="text-xs font-bold text-white leading-none">{title}</h3>
        <p className="text-[10px] text-slate-500 mt-1">{sub}</p>
      </div>
    </div>
  );
}

function GlowBtn({ onClick, disabled, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-[10px] font-semibold px-4 py-2 rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-30 disabled:pointer-events-none hover:shadow-violet-600/25 hover:shadow-lg"
    >
      {children}
    </button>
  );
}

// ── Main App ──────────────────────────────────────────────────
export default function App() {
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: "Hello! Ask me to explain any complex mathematical or scientific concept. Whenever you want to generate a visualization, click the **Visualize Concept** button below my response to open the interactive workspace panel!" }
  ]);
  const [userInput, setUserInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [keyConfigured, setKeyConfigured] = useState(false);
  const [apiMode, setApiMode] = useState('cloud');
  const [apiBase, setApiBase] = useState('https://llm.karunya.ai/v1');
  const [ollamaModels, setOllamaModels] = useState([]);
  const [openaiModels, setOpenaiModels] = useState([]);
  const [serverInfo, setServerInfo] = useState(null);
  const [error, setError] = useState('');

  // Claude-style Right Artifact Panel State
  const [artifact, setArtifact] = useState(null); // { topic, step, scenePlan, sceneCodes, videoUrl, logs, progress, statusData, loading, loadMsg, activeTab }

  const chatEndRef = useRef(null);
  const logsRef = useRef(null);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  // Auto-scroll terminal logs
  useEffect(() => {
    if (logsRef.current) {
      logsRef.current.scrollTo({ top: logsRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [artifact?.logs]);

  // Fetch server info and models list on mount
  useEffect(() => {
    fetch(`${API}/`)
      .then(r => r.json())
      .then(d => setServerInfo(d))
      .catch(() => setServerInfo(null));

    fetch(`${API}/models`)
      .then(r => r.json())
      .then(d => {
        setOllamaModels(d.ollama_models || []);
        setOpenaiModels(d.openai_models || []);
        setKeyConfigured(!!d.openai_key_configured);
        setApiMode(d.api_mode || 'cloud');
        setApiBase(d.api_base || 'https://llm.karunya.ai/v1');
      })
      .catch(() => {});
  }, []);

  async function saveApiKey() {
    if (!apiKey.trim()) return setError('Please enter a valid API key.');
    try {
      const r = await fetch(`${API}/save_api_key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey, api_base: apiBase })
      });
      if (!r.ok) throw new Error(`Server ${r.status}: ${await r.text()}`);
      setKeyConfigured(true);
      setApiKey('');
      setError('');
      
      // Refresh models
      const models_r = await fetch(`${API}/models`);
      const models_d = await models_r.json();
      setOllamaModels(models_d.ollama_models || []);
      setOpenaiModels(models_d.openai_models || []);
    } catch (e) {
      setError(`Failed to save API settings: ${e.message}`);
    }
  }

  async function updateModels(director, coder, mode = apiMode) {
    try {
      const r = await fetch(`${API}/select_models`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ director_model: director, coder_model: coder, api_mode: mode })
      });
      if (!r.ok) throw new Error(`Server ${r.status}: ${await r.text()}`);
      const d = await r.json();
      setServerInfo(prev => ({
        ...prev,
        director_model: d.director_model,
        coder_model: d.coder_model,
        api_mode: d.api_mode
      }));
      setApiMode(d.api_mode);
    } catch (e) {
      setError(`Failed to update models: ${e.message}`);
    }
  }

  function handleModeChange(newMode) {
    let newDir = '';
    let newCod = '';
    if (newMode === 'cloud') {
      newDir = openaiModels[0]?.name || 'meta-llama/Llama-3.1-70B-Instruct';
      newCod = openaiModels[0]?.name || 'meta-llama/Llama-3.1-70B-Instruct';
    } else {
      newDir = ollamaModels[0]?.name || 'llama3.2';
      newCod = ollamaModels[0]?.name || 'llama3.2';
    }
    setApiMode(newMode);
    updateModels(newDir, newCod, newMode);
  }

  // ── Chat Send Message ──────────────────────────────────────
  async function sendChatMessage(text) {
    if (!text.trim() || chatLoading) return;
    const userMsg = { role: 'user', content: text };
    setChatMessages(prev => [...prev, userMsg]);
    setUserInput('');
    setChatLoading(true);
    setError('');

    try {
      const response = await fetch(`${API}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...chatMessages, userMsg] })
      });
      if (!response.ok) throw new Error(`Server returned ${response.status}`);
      const data = await response.json();
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.response }]);
    } catch (e) {
      setError(`Chat error: ${e.message}`);
    } finally {
      setChatLoading(false);
    }
  }

  function cleanTopicTitle(str) {
    return str
      .replace(/explain/i, '')
      .replace(/visually/i, '')
      .replace(/visualize/i, '')
      .replace(/what is/i, '')
      .replace(/how does/i, '')
      .replace(/how do/i, '')
      .replace(/\?/g, '')
      .trim();
  }

  // ── Claude-style Pipeline Execution ────────────────────────
  // ── Claude-style Pipeline Execution ────────────────────────
  async function initVisualization(topicFromMessage) {
    const cleanTopic = cleanTopicTitle(topicFromMessage);
    
    // Open right-hand Workspace Artifact Panel immediately in "Preview" mode with Pipeline Progress showing
    setArtifact({
      topic: cleanTopic,
      step: 'planning', // 'planning' | 'coding' | 'rendering' | 'completed' | 'error'
      scenePlan: null,
      sceneCodes: [],
      videoUrl: "",
      logs: [`Initiated scene planning for "${cleanTopic}"...`],
      progress: 5,
      statusData: null,
      loading: true,
      loadMsg: "Director AI: Storyboarding the concept outline...",
      activeTab: "preview"
    });

    try {
      // ── STEP 1: Plan Scenes ──
      const r1 = await fetch(`${API}/plan_scenes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: cleanTopic })
      });
      if (!r1.ok) throw new Error(`Planning failed with status ${r1.status}`);
      const d1 = await r1.json();
      const plan = d1.scene_plan;

      setArtifact(prev => ({
        ...prev,
        scenePlan: plan,
        step: 'coding',
        progress: 35,
        loadMsg: "Coder AI: Generating Manim Python scripts...",
        logs: [...prev.logs, "✅ Storyboard outline generated successfully.", "Initiated Python code generation..."]
      }));

      // ── STEP 2: Generate Manim Code ──
      const r2 = await fetch(`${API}/generate_all_code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene_plan: plan })
      });
      if (!r2.ok) throw new Error(`Code generation failed with status ${r2.status}`);
      const d2 = await r2.json();
      const codes = d2.scene_codes;

      setArtifact(prev => ({
        ...prev,
        sceneCodes: codes,
        step: 'rendering',
        progress: 65,
        loadMsg: "FastAPI Video Engine: Rendering animations & synthesizing narration...",
        logs: [...prev.logs, "✅ Python code generated successfully.", "Dispatching compile command to render video..."]
      }));

      // ── STEP 3: Render Video ──
      const r3 = await fetch(`${API}/render_video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene_plan: plan, scene_codes: codes })
      });
      if (!r3.ok) throw new Error(`Rendering pipeline failed with status ${r3.status}`);
      const d3 = await r3.json();
      const render_id = d3.render_id;

      // ── STEP 4: Poll Render Status ──
      const poll = setInterval(async () => {
        try {
          const sr = await fetch(`${API}/render_status/${render_id}`);
          if (!sr.ok) return;
          const sd = await sr.json();

          setArtifact(prev => {
            if (!prev) {
              clearInterval(poll);
              return null;
            }

            const updatedLogs = [...prev.logs];
            if (sd.message && !updatedLogs.includes(sd.message)) {
              updatedLogs.push(sd.message);
            }

            let calculatedProgress = 65 + Math.round((sd.progress || 0) * 0.35);

            if (sd.status === 'completed') {
              clearInterval(poll);
              return {
                ...prev,
                step: 'completed',
                videoUrl: `${API}${sd.video_url}`,
                logs: [...updatedLogs, "✅ Rendering successful!", "Concatenating scenes complete. Pipeline done!"],
                progress: 100,
                loading: false,
                loadMsg: ""
              };
            } else if (sd.status === 'error') {
              clearInterval(poll);
              return {
                ...prev,
                step: 'error',
                error: sd.message || "Compilation failed.",
                logs: [...updatedLogs, "❌ Compiling failed."],
                loading: false,
                loadMsg: ""
              };
            } else {
              return {
                ...prev,
                logs: updatedLogs,
                statusData: sd,
                progress: calculatedProgress
              };
            }
          });
        } catch (_) {}
      }, 2500);

    } catch (e) {
      setArtifact(prev => ({
        ...prev,
        step: 'error',
        error: e.message,
        loading: false,
        loadMsg: "",
        logs: [...(prev?.logs || []), `❌ Pipeline error: ${e.message}`]
      }));
    }
  }

  async function generateManimCode() {
    if (!artifact?.scenePlan) return;
    
    setArtifact(prev => ({
      ...prev,
      step: 'coding',
      loading: true,
      loadMsg: "Agent 2: Generating Manim animation scripts...",
      activeTab: "code",
      progress: 35,
      logs: [...prev.logs, "Initiated Python code generation..."]
    }));

    try {
      const r = await fetch(`${API}/generate_all_code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene_plan: artifact.scenePlan })
      });
      if (!r.ok) throw new Error(`Server returned status ${r.status}`);
      const d = await r.json();

      setArtifact(prev => ({
        ...prev,
        sceneCodes: d.scene_codes,
        loading: false,
        loadMsg: "",
        progress: 60,
        logs: [...prev.logs, "✅ Code scripts generated successfully."]
      }));
    } catch (e) {
      setArtifact(prev => ({
        ...prev,
        error: e.message,
        loading: false,
        loadMsg: ""
      }));
    }
  }

  async function compileAndRender() {
    if (!artifact?.scenePlan || !artifact?.sceneCodes.length) return;

    setArtifact(prev => ({
      ...prev,
      step: 'rendering',
      loading: true,
      loadMsg: "Compiling scenes on GPU...",
      logs: [...prev.logs, "Dispatching compilation process...", "Executing Manim..."],
      progress: 65,
      activeTab: "preview"
    }));

    try {
      const r = await fetch(`${API}/render_video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene_plan: artifact.scenePlan, scene_codes: artifact.sceneCodes })
      });
      if (!r.ok) throw new Error(`Server returned status ${r.status}`);
      const { render_id } = await r.json();

      const poll = setInterval(async () => {
        try {
          const sr = await fetch(`${API}/render_status/${render_id}`);
          if (!sr.ok) return;
          const sd = await sr.json();

          setArtifact(prev => {
            if (!prev) {
              clearInterval(poll);
              return null;
            }

            const updatedLogs = [...prev.logs];
            if (sd.message && !updatedLogs.includes(sd.message)) {
              updatedLogs.push(sd.message);
            }

            let calculatedProgress = 65 + Math.round((sd.progress || 0) * 0.35);

            if (sd.status === 'completed') {
              clearInterval(poll);
              return {
                ...prev,
                step: 'completed',
                videoUrl: `${API}${sd.video_url}`,
                logs: [...updatedLogs, "✅ Rendering successful!", "Concatenating scenes complete."],
                progress: 100,
                loading: false,
                loadMsg: ""
              };
            } else if (sd.status === 'error') {
              clearInterval(poll);
              return {
                ...prev,
                step: 'error',
                error: sd.message || "Compilation failed.",
                logs: [...updatedLogs, "❌ Compiling failed."],
                loading: false,
                loadMsg: ""
              };
            } else {
              return {
                ...prev,
                logs: updatedLogs,
                statusData: sd,
                progress: calculatedProgress
              };
            }
          });
        } catch (_) {}
      }, 2500);
    } catch (e) {
      setArtifact(prev => ({
        ...prev,
        error: e.message,
        loading: false
      }));
    }
  }

  function updateSceneCode(sceneIndex, newCode) {
    setArtifact(prev => {
      if (!prev) return null;
      const updatedCodes = [...prev.sceneCodes];
      updatedCodes[sceneIndex] = newCode;
      return {
        ...prev,
        sceneCodes: updatedCodes
      };
    });
  }

  return (
    <div className="relative w-screen h-screen flex overflow-hidden bg-black text-zinc-200 font-sans selection:bg-violet-500/30">
      
      {/* ── LEFT SECTION: Gemini Chatbot Interface (Width 45% or 100%) ── */}
      <div className={`relative z-10 flex flex-col h-full border-r border-white/[0.04] transition-all duration-300 ${artifact ? 'w-full md:w-[45%]' : 'w-full'}`}>
        
        {/* Minimalist Top Nav */}
        <header className="flex items-center justify-between px-6 py-4 border-b border-white/[0.04] bg-black/95 z-20 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#0a0a0c] border border-white/10 flex items-center justify-center shadow-lg">
              <BrainCircuit size={16} className="text-violet-500" />
            </div>
            <h1 className="text-sm font-semibold tracking-wide flex gap-1.5">
              <span className="text-zinc-100">Maestro</span>
              <span className="text-zinc-500 font-normal">Tutor</span>
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowSettings(true)}
              className="w-8 h-8 rounded-lg border border-transparent hover:bg-[#0a0a0c] hover:border-white/10 flex items-center justify-center transition-all duration-200 text-zinc-400 hover:text-zinc-100"
            >
              <Settings size={16} />
            </button>
            {artifact && (
              <button
                onClick={() => setArtifact(null)}
                className="w-8 h-8 rounded-lg border border-white/10 hover:bg-[#0a0a0c] hover:border-violet-500/30 flex items-center justify-center transition-all duration-200 text-zinc-400 hover:text-zinc-100"
                title="Close Workspace"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto w-full relative hide-scrollbar">
          
          {/* Background Grid Accent (Only visible in empty state) */}
          {chatMessages.length === 1 && (
            <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.15] bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-violet-900/20 via-black to-black" />
          )}

          <div className={`max-w-2xl mx-auto w-full flex flex-col pt-6 px-6 relative z-10 ${chatMessages.length === 1 ? 'h-full' : 'min-h-full pb-36'}`}>
            <ErrorBanner msg={error} onClear={() => setError('')} />

            {/* Centered Landing State */}
            {chatMessages.length === 1 && (
              <div className="flex-1 flex flex-col items-start justify-center animate-in fade-in duration-700 w-full max-w-4xl mx-auto mt-12 pb-12">
                
                <h2 className="text-4xl md:text-5xl font-medium tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-purple-300 to-indigo-400 mb-2 text-left w-full pl-2">
                  Hello, Lenin
                </h2>
                <h3 className="text-2xl md:text-3xl font-medium tracking-tight text-zinc-600 mb-10 text-left w-full pl-2">
                  What would you like to explore today?
                </h3>
                
                <div className="text-zinc-400 text-xs md:text-sm leading-relaxed text-left w-full mb-12 flex items-start gap-3 bg-[#0a0a0c]/50 p-4 rounded-xl border border-white/5 pl-2">
                  <MessageSquare size={18} className="text-violet-500 mt-1 flex-shrink-0" />
                  <p>{INITIAL_GREETING}</p>
                </div>

                {/* Gemini style Suggestion Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 w-full">
                  {SUGGESTIONS.map((item, idx) => (
                    <button 
                      key={idx}
                      onClick={() => sendChatMessage(item.topic)}
                      className="group text-left p-5 rounded-2xl bg-[#0d0d11] border border-white/[0.03] hover:border-violet-500/20 hover:bg-[#131318] transition-all duration-300 relative flex flex-col justify-between h-[180px] overflow-hidden"
                    >
                      {/* Subtle hover glow inside card */}
                      <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                      
                      <p className="text-zinc-300 text-xs md:text-sm leading-relaxed relative z-10">{item.desc}</p>
                      <div className="flex justify-between items-center w-full relative z-10 mt-4">
                        <span className="text-[10px] text-zinc-500 font-medium group-hover:text-zinc-400 transition-colors">{item.title}</span>
                        <div className="w-7 h-7 rounded-full bg-black border border-white/5 flex items-center justify-center text-zinc-500 group-hover:bg-violet-600/20 group-hover:text-violet-400 group-hover:border-violet-500/20 transition-all duration-300">
                          {item.icon}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Standardized Professional Chat Thread */}
            {chatMessages.length > 1 && (
              <div className="space-y-12">
                {chatMessages.slice(1).map((msg, index) => {
                  const isUser = msg.role === 'user';
                  
                  return (
                    <div 
                      key={index} 
                      className="flex gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300"
                    >
                      {/* Standardized Avatar Column */}
                      <div className="flex-shrink-0">
                        {isUser ? (
                          <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-white/10 flex items-center justify-center">
                            <User size={16} className="text-zinc-400" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-black border border-violet-500/40 flex items-center justify-center shadow-[0_0_12px_rgba(139,92,246,0.2)]">
                            <BrainCircuit size={16} className="text-violet-400" />
                          </div>
                        )}
                      </div>

                      {/* Content Column (No bubbles, just clean text layout) */}
                      <div className="flex-1 min-w-0 pt-1.5">
                        <div className="font-medium text-zinc-100 mb-2 flex items-center gap-2 text-sm">
                          {isUser ? 'You' : 'Maestro'}
                          {!isUser && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded border border-violet-500/30 text-violet-400 bg-violet-500/10 uppercase tracking-widest font-semibold">AI Assistant</span>
                          )}
                        </div>
                        
                        <div className="text-sm leading-7 text-zinc-300 whitespace-pre-wrap">
                          {msg.content}
                        </div>

                        {/* Visualize Trigger Button */}
                        {!isUser && (
                          <div className="mt-4 flex gap-3">
                            <button
                              onClick={() => initVisualization(msg.content)}
                              className="flex items-center gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-[10px] font-semibold px-3 py-1.5 rounded-xl transition-all shadow-md active:scale-95 shrink-0"
                            >
                              <Sparkles size={11} />
                              Visualize Concept
                            </button>
                          </div>
                        )}

                        {/* Generated Visualizations Card (When video rendering is complete) */}
                        {!isUser && artifact && artifact.videoUrl && cleanTopicTitle(msg.content) === artifact.topic && (
                          <div className="mt-6 mb-2 border border-white/5 rounded-xl bg-[#050505] overflow-hidden max-w-sm animate-fade-up">
                            <div className="px-4 py-2.5 border-b border-white/5 bg-[#0a0a0c] flex items-center gap-2">
                              <Video size={14} className="text-violet-400" />
                              <span className="text-xs font-medium text-zinc-300">Generated Visualizations</span>
                            </div>
                            
                            <div className="p-4 flex gap-4 overflow-x-auto hide-scrollbar">
                              <div 
                                onClick={() => setArtifact(prev => ({ ...prev, activeTab: 'preview' }))}
                                className="group relative flex-shrink-0 w-[220px] rounded-lg border border-white/10 bg-black hover:border-violet-500/50 cursor-pointer transition-all duration-300 flex flex-col overflow-hidden"
                              >
                                <div className="h-[110px] w-full relative flex flex-col items-center justify-center overflow-hidden bg-[#0a0a0c]">
                                  <div className="absolute inset-0 opacity-[0.1]" style={{ backgroundImage: 'linear-gradient(to right, #4f46e5 1px, transparent 1px), linear-gradient(to bottom, #4f46e5 1px, transparent 1px)', backgroundSize: '15px 15px' }}></div>
                                  
                                  <div className="w-10 h-10 rounded-full border border-violet-500/40 bg-black/80 backdrop-blur flex items-center justify-center transform group-hover:scale-105 group-hover:border-violet-400 group-hover:shadow-[0_0_20px_rgba(139,92,246,0.3)] transition-all duration-300 z-10">
                                    <Play size={16} className="text-violet-400 ml-0.5 group-hover:text-violet-300" />
                                  </div>
                                </div>
                                
                                <div className="p-3 bg-[#050505]">
                                  <h4 className="text-xs font-medium text-zinc-100 mb-0.5 group-hover:text-violet-400 transition-colors line-clamp-1">
                                    Visualizing {artifact.topic}
                                  </h4>
                                  <p className="text-[10px] text-zinc-500 line-clamp-1">
                                    Core Concept Video Ready
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Gemini Thinking / Shimmer State */}
            {chatLoading && (
              <div className="flex gap-6 animate-in fade-in duration-300 mt-12 w-full">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-black border border-violet-500/30 flex items-center justify-center shadow-[0_0_12px_rgba(139,92,246,0.15)]">
                  <BrainCircuit size={16} className="text-violet-400 animate-pulse" />
                </div>
                <div className="flex-1 min-w-0 pt-1.5 space-y-3">
                  <div className="font-medium text-zinc-100 text-sm">Maestro</div>
                  <div className="space-y-2.5 w-full">
                    <div className="gemini-shimmer-line h-3 w-[90%]" />
                    <div className="gemini-shimmer-line h-3 w-[75%]" />
                    <div className="gemini-shimmer-line h-3 w-[50%]" />
                  </div>
                </div>
              </div>
            )}
            
            <div ref={chatEndRef} className="h-4" />
          </div>
        </main>

        {/* Floating Centered Input Area */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black to-transparent pt-12 pb-6 px-6 z-20 pointer-events-none">
          <div className="max-w-xl mx-auto relative pointer-events-auto group">
            
            {/* Subtle glow effect behind input when focused */}
            <div className={`absolute -inset-1 bg-gradient-to-r from-violet-600/30 to-purple-600/30 rounded-full blur-md transition-opacity duration-500 ${isFocused ? 'opacity-100' : 'opacity-0'}`}></div>
            
            {/* Main Input Container - Gemini Pill */}
            <div className={`relative flex items-center bg-[#0d0d11] border rounded-full pl-4 pr-2.5 py-2 transition-all duration-300 shadow-2xl ${isFocused ? 'border-violet-500/40 ring-1 ring-violet-500/20' : 'border-white/5'}`}>
              
              {/* Plus icon on the left */}
              <button className="p-1.5 text-zinc-500 hover:text-zinc-300 transition-colors shrink-0">
                <Plus size={16} />
              </button>

              <textarea
                value={userInput}
                onChange={(e) => {
                  setUserInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(128, e.target.scrollHeight)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendChatMessage(userInput);
                  }
                }}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                placeholder="Message Maestro..."
                className="flex-1 bg-transparent text-zinc-100 placeholder-zinc-500 resize-none outline-none py-1.5 px-3 text-xs leading-relaxed max-h-32 hide-scrollbar align-middle"
                rows={1}
                style={{ height: "auto" }}
                disabled={chatLoading}
              />
              
              {/* Send Button inside pill */}
              <div className="flex items-center gap-1 shrink-0">
                <button 
                  onClick={() => sendChatMessage(userInput)}
                  disabled={!userInput.trim() || chatLoading}
                  className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-white disabled:opacity-30 disabled:bg-zinc-800 disabled:text-zinc-500 text-black transition-all duration-300 flex items-center justify-center"
                >
                  <Send size={14} className="ml-0.5" />
                </button>
              </div>
            </div>
            
            <div className="text-center mt-2.5 text-[9px] text-zinc-600 font-medium tracking-wide">
              Maestro can make mistakes. Consider verifying critical information.
            </div>
          </div>
        </div>

      </div>

      {/* ── RIGHT SECTION: Claude-style Workspace Artifacts Panel (Width 55%) ── */}
      {artifact && (
        <div className="relative z-10 w-full md:w-[55%] flex flex-col h-full bg-[#0a0b10] border-l border-white/[0.04] animate-fade-in">
          
          {/* Workspace Header */}
          <div className="flex items-center justify-between px-6 py-3.5 border-b border-white/[0.04] bg-[#0d0e14] shrink-0">
            <div className="min-w-0">
              <span className="text-[10px] text-violet-400 font-bold uppercase tracking-wider">Concept Workspace</span>
              <h2 className="text-xs font-bold text-white leading-tight truncate">{artifact.topic}</h2>
            </div>
            
            {/* Tab Toggles */}
            <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg border border-white/5">
              {[
                { id: 'outline', label: 'Outline', icon: <BookOpen size={11}/> },
                { id: 'code', label: 'Manim Code', icon: <Code2 size={11}/>, disabled: !artifact.sceneCodes.length },
                { id: 'terminal', label: 'Terminal', icon: <Terminal size={11}/> },
                { id: 'preview', label: 'Preview', icon: <Play size={11}/> }
              ].map(tab => (
                <button
                  key={tab.id}
                  disabled={tab.disabled}
                  onClick={() => setArtifact(prev => ({ ...prev, activeTab: tab.id }))}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-semibold transition-all
                    ${artifact.activeTab === tab.id 
                      ? 'bg-violet-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-white disabled:opacity-30'}`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setArtifact(null)}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-white/5 border border-white/5 hover:border-violet-500/30 transition-all shrink-0"
            >
              <X size={13} />
            </button>
          </div>

          {/* Stepper Progress Bar */}
          <div className="px-6 py-2.5 bg-[#0d0e14]/50 border-b border-white/[0.04] shrink-0 flex items-center justify-between gap-4">
            <div className="flex-1 bg-white/5 rounded-full h-1">
              <div className="stage-bar rounded-full" style={{ width: `${artifact.progress}%` }} />
            </div>
            <span className="text-[10px] text-violet-400 font-bold shrink-0">{artifact.progress}%</span>
          </div>

          {/* Workspace Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            
            <ErrorBanner msg={artifact.error} onClear={() => setArtifact(prev => ({ ...prev, error: "" }))} />

            {artifact.loading && artifact.loadMsg && artifact.activeTab !== 'preview' && (
              <div className="glass-card rounded-2xl p-4 flex items-center gap-3 border-violet-500/20 bg-[#101117]/85 animate-fade-up">
                <Spinner />
                <div>
                  <p className="text-xs font-semibold text-slate-200">Executing pipeline...</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{artifact.loadMsg}</p>
                </div>
              </div>
            )}

            {/* TAB: OUTLINE */}
            {artifact.activeTab === 'outline' && artifact.scenePlan && (
              <div className="space-y-4 animate-fade-up">
                <SectionHead icon={<Film size={15}/>} title="Storyboard Outline" sub="Review the educational storyboard structured by Director Agent." />
                
                <div className="space-y-3">
                  {artifact.scenePlan.scenes.map((scene, sIdx) => (
                    <div key={scene.id} className="glass-card rounded-xl overflow-hidden border-white/5 bg-[#101117]/40 p-4 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-md bg-violet-600/30 border border-violet-500/20 flex items-center justify-center text-violet-300 text-[10px] font-bold">
                          {scene.id}
                        </div>
                        <h4 className="text-xs font-bold text-white">{scene.title}</h4>
                        <span className="text-[10px] text-slate-500 ml-auto">~{scene.duration}s</span>
                      </div>
                      <div>
                        <p className="text-[9px] font-semibold text-violet-400 uppercase tracking-wider">Narration</p>
                        <p className="text-xs text-slate-300 leading-relaxed mt-0.5">{scene.narration}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-semibold text-cyan-400 uppercase tracking-wider">Visual</p>
                        <VisualDisplay visual={scene.visual} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-3">
                  <GlowBtn onClick={generateManimCode} disabled={artifact.loading}>
                    <FileCode size={13}/>
                    Generate Python Code (Agent 2)
                  </GlowBtn>
                </div>
              </div>
            )}

            {/* TAB: OUTLINE (Placeholder before plan load) */}
            {artifact.activeTab === 'outline' && !artifact.scenePlan && artifact.loading && (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs italic py-20">
                Planning scene storyboard outline...
              </div>
            )}

            {/* TAB: CODE */}
            {artifact.activeTab === 'code' && artifact.scenePlan && artifact.sceneCodes.length > 0 && (
              <div className="space-y-4 animate-fade-up pb-6">
                <SectionHead icon={<Code2 size={15}/>} title="Manim Python Scripting" sub="Modify or review the Python scripts for each scene. Direct Monaco editing is supported." />
                
                <div className="space-y-4">
                  {artifact.scenePlan.scenes.map((scene, sIdx) => (
                    <div key={scene.id} className="glass-card rounded-xl overflow-hidden border-white/5 bg-[#101117]/30">
                      <div className="flex items-center justify-between px-4 py-2.5 bg-white/3 border-b border-white/5">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-md bg-violet-600/30 border border-violet-500/20 flex items-center justify-center text-violet-300 text-[10px] font-bold">
                            {scene.id}
                          </div>
                          <h4 className="text-xs font-semibold text-white">{scene.title}</h4>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">Scene{scene.id}.py</span>
                      </div>
                      <div className="p-3.5 space-y-3">
                        <div className="rounded-lg overflow-hidden border border-white/10 h-64">
                          <Editor
                            height="100%" language="python" theme="vs-dark"
                            value={artifact.sceneCodes[sIdx] || ''} 
                            onChange={v => updateSceneCode(sIdx, v || '')}
                            options={{ minimap: { enabled: false }, fontSize: 11,
                                       fontFamily: 'JetBrains Mono, monospace', scrollBeyondLastLine: false }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-3">
                  <GlowBtn onClick={compileAndRender} disabled={artifact.loading}>
                    <Play size={13}/>
                    Compile and Render video
                  </GlowBtn>
                </div>
              </div>
            )}

            {/* TAB: TERMINAL */}
            {artifact.activeTab === 'terminal' && (
              <div className="space-y-4 animate-fade-up h-full flex flex-col">
                <SectionHead icon={<Terminal size={15}/>} title="GPU Render Console" sub="Review logs from the compiler execution." />
                
                <div className="glass-card rounded-xl overflow-hidden border-white/5 bg-[#08090f] flex-1 flex flex-col min-h-[300px]">
                  <div className="flex items-center gap-2 px-3.5 py-2 border-b border-white/5 bg-black/25">
                    <Terminal size={11} className="text-slate-400 shrink-0" />
                    <span className="text-[10px] text-slate-400 font-mono">Render terminal</span>
                  </div>
                  <div ref={logsRef} className="flex-1 overflow-y-auto p-4 space-y-1 font-mono text-[10px] leading-relaxed bg-[#05060a]">
                    {artifact.logs.map((l, idx) => (
                      <div key={idx} className={`log-entry ${logColor(l)}`}>&gt; {l}</div>
                    ))}
                    {!artifact.logs.length && <div className="text-slate-600">Console idle. Waiting for render dispatch...</div>}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PREVIEW */}
            {artifact.activeTab === 'preview' && (
              <div className="space-y-6 animate-fade-up text-left">
                
                {artifact.loading ? (
                  <div className="space-y-6">
                    {/* Visual Pipeline Timeline Card */}
                    <div className="glass-card rounded-2xl border-white/5 bg-[#101117]/60 p-6 space-y-6 shadow-xl">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-white tracking-wide uppercase">Pipeline Progress</h3>
                        <span className="text-[10px] text-violet-400 font-mono font-bold bg-violet-400/10 px-2 py-0.5 rounded border border-violet-400/20">
                          {artifact.step === 'planning' && "Director AI active"}
                          {artifact.step === 'coding' && "Coder AI active"}
                          {artifact.step === 'rendering' && "Video Engine rendering"}
                          {!artifact.step && "Starting..."}
                        </span>
                      </div>

                      {/* Horizontal Progress Timeline */}
                      <div className="grid grid-cols-3 gap-2 relative">
                        {/* Background connector line */}
                        <div className="absolute top-4 left-[15%] right-[15%] h-0.5 bg-white/5 z-0" />
                        
                        {/* Step 1: Planning */}
                        <div className="flex flex-col items-center text-center z-10">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-300 ${
                            artifact.step === 'planning' 
                              ? 'bg-violet-600/30 border-violet-500 text-violet-400 shadow-[0_0_15px_rgba(139,92,246,0.3)] animate-pulse'
                              : (artifact.step && artifact.step !== 'planning' 
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                                  : 'bg-zinc-950 border-white/10 text-zinc-600')
                          }`}>
                            {artifact.step && artifact.step !== 'planning' ? <CheckCircle2 size={14} /> : <BrainCircuit size={14} />}
                          </div>
                          <span className={`text-[10px] font-semibold mt-2 ${artifact.step === 'planning' ? 'text-zinc-200' : 'text-zinc-500'}`}>1. Plan Storyboard</span>
                        </div>

                        {/* Step 2: Coding */}
                        <div className="flex flex-col items-center text-center z-10">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-300 ${
                            artifact.step === 'coding'
                              ? 'bg-violet-600/30 border-violet-500 text-violet-400 shadow-[0_0_15px_rgba(139,92,246,0.3)] animate-pulse'
                              : (['rendering', 'completed'].includes(artifact.step)
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                                  : 'bg-zinc-950 border-white/10 text-zinc-600')
                          }`}>
                            {['rendering', 'completed'].includes(artifact.step) ? <CheckCircle2 size={14} /> : <Code2 size={14} />}
                          </div>
                          <span className={`text-[10px] font-semibold mt-2 ${artifact.step === 'coding' ? 'text-zinc-200' : 'text-zinc-500'}`}>2. Generate Script</span>
                        </div>

                        {/* Step 3: Rendering */}
                        <div className="flex flex-col items-center text-center z-10">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-300 ${
                            artifact.step === 'rendering'
                              ? 'bg-violet-600/30 border-violet-500 text-violet-400 shadow-[0_0_15px_rgba(139,92,246,0.3)] animate-pulse'
                              : (artifact.step === 'completed'
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                                  : 'bg-zinc-950 border-white/10 text-zinc-600')
                          }`}>
                            {artifact.step === 'completed' ? <CheckCircle2 size={14} /> : <Play size={14} />}
                          </div>
                          <span className={`text-[10px] font-semibold mt-2 ${artifact.step === 'rendering' ? 'text-zinc-200' : 'text-zinc-500'}`}>3. Compile Video</span>
                        </div>
                      </div>
                      
                      {/* Status message */}
                      <div className="p-4 bg-black/40 border border-white/5 rounded-xl flex items-center gap-3">
                        <LoaderCircle size={16} className="text-violet-500 animate-spin" />
                        <div className="flex-1 min-w-0 text-left">
                          <p className="text-xs font-semibold text-zinc-200 truncate">{artifact.loadMsg || "Executing pipeline..."}</p>
                          <p className="text-[10px] text-zinc-500 truncate">Please wait while the AI pipeline runs...</p>
                        </div>
                      </div>
                    </div>

                    {/* Integrated Console Terminal Logs */}
                    <div className="glass-card rounded-2xl border-white/5 bg-[#05060a] overflow-hidden flex flex-col h-[260px] shadow-lg">
                      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5 bg-[#0a0b10]">
                        <div className="flex items-center gap-2">
                          <Terminal size={12} className="text-zinc-400" />
                          <span className="text-[10px] font-semibold text-zinc-400 font-mono">Render terminal logs</span>
                        </div>
                      </div>
                      <div ref={logsRef} className="flex-1 overflow-y-auto p-4 space-y-1 font-mono text-[9px] leading-relaxed bg-black/80">
                        {artifact.logs.map((l, idx) => (
                          <div key={idx} className={`log-entry ${logColor(l)}`}>&gt; {l}</div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : artifact.videoUrl ? (
                  <div className="space-y-4 text-center">
                    <SectionHead icon={<CheckCircle2 size={15} className="text-emerald-400"/>} title="Render Completed" sub="Compilation success. You can preview or save your video." />
                    
                    <div className="rounded-2xl overflow-hidden border border-white/5 bg-black shadow-2xl">
                      <video key={artifact.videoUrl} controls className="w-full max-h-96" crossOrigin="anonymous" autoPlay loop>
                        <source src={artifact.videoUrl} type="video/mp4" />
                      </video>
                    </div>

                    <div className="flex justify-center gap-3 pt-2">
                      <button
                        onClick={() => window.open(artifact.videoUrl, '_blank')}
                        className="flex items-center gap-1.5 bg-white/3 hover:bg-white/6 text-slate-200 font-semibold text-[10px] px-4 py-2 rounded-xl border border-white/5 transition-all active:scale-95"
                      >
                        <Download size={13} />
                        Download Video
                      </button>
                      <button
                        onClick={() => initVisualization(artifact.topic)}
                        className="flex items-center gap-1.5 bg-white/3 hover:bg-white/6 text-slate-200 font-semibold text-[10px] px-4 py-2 rounded-xl border border-white/5 transition-all active:scale-95"
                      >
                        <RefreshCw size={13} />
                        Regenerate
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center py-20 text-slate-500 text-center">
                    <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-slate-400 mb-3 animate-pulse">
                      <Clapperboard size={18} />
                    </div>
                    <p className="text-xs">No video rendering is active.</p>
                    <p className="text-[10px] text-slate-600 mt-1">Submit a concept visualization to start the render pipeline.</p>
                  </div>
                )}

              </div>
            )}

          </div>

        </div>
      )}

      {/* ── Settings Configuration Modal ── */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="relative glass-card rounded-2xl w-full max-w-md p-5 border-white/5 bg-[#12131a] space-y-4">
            <div className="flex justify-between items-center border-b border-white/5 pb-2">
              <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Server size={14} className="text-violet-400" />
                Configuration & API Credentials
              </h3>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-white p-1">
                <X size={15} />
              </button>
            </div>

            <div className="flex bg-black/40 border border-white/5 rounded-lg p-1">
              <button
                type="button"
                onClick={() => handleModeChange('local')}
                className={`flex-1 text-center py-1.5 text-[11px] font-semibold rounded-md transition-all ${
                  apiMode === 'local'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Local Models
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('cloud')}
                className={`flex-1 text-center py-1.5 text-[11px] font-semibold rounded-md transition-all ${
                  apiMode === 'cloud'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Cloud Models
              </button>
            </div>

            {apiMode === 'cloud' && (
              <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-lg p-3 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-emerald-300 mb-1">
                      API Base URL
                    </label>
                    <input
                      type="text"
                      value={apiBase}
                      onChange={e => setApiBase(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-emerald-300 mb-1 flex justify-between">
                      <span>API Key {keyConfigured ? ' (Configured ✓)' : ''}</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={apiKey}
                        onChange={e => setApiKey(e.target.value)}
                        placeholder={keyConfigured ? '••••••••••••••••••••••••••••' : 'Enter Key (sk-...)'}
                        className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500 transition-colors"
                      />
                      <button
                        onClick={saveApiKey}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-4 py-1.5 rounded-lg text-xs transition-all active:scale-[0.98]"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-violet-300 mb-1">
                  Director Model
                </label>
                <select
                  value={serverInfo?.director_model || ''}
                  onChange={e => updateModels(e.target.value, serverInfo?.coder_model || '')}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500 transition-colors"
                >
                  {(apiMode === 'cloud' ? openaiModels : ollamaModels).map(m => (
                    <option key={m.name} value={m.name} className="bg-slate-900 text-white">
                      {m.name} {m.size > 0 ? `(${Math.round(m.size / 1e9 * 10) / 10} GB)` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-cyan-300 mb-1">
                  Coder Model
                </label>
                <select
                  value={serverInfo?.coder_model || ''}
                  onChange={e => updateModels(serverInfo?.director_model || '', e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500 transition-colors"
                >
                  {(apiMode === 'cloud' ? openaiModels : ollamaModels).map(m => (
                    <option key={m.name} value={m.name} className="bg-slate-900 text-white">
                      {m.name} {m.size > 0 ? `(${Math.round(m.size / 1e9 * 10) / 10} GB)` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowSettings(false)}
                className="bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold px-4.5 py-2 rounded-xl text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}