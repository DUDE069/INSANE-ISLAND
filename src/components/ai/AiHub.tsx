import { useState, useEffect, type FC } from 'react';
import { 
  Bot, 
  Sparkles, 
  Key, 
  FileText, 
  Code2, 
  Wand2, 
  ScanText, 
  ShieldCheck, 
  Send, 
  Copy, 
  Check,
  Cpu,
  Cloud,
  Play,
  Loader2
} from 'lucide-react';

export const AiHub: FC = () => {
  const [provider, setProvider] = useState<'ollama' | 'gemini' | 'openai' | 'anthropic'>('ollama');
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isLocalAiActive, setIsLocalAiActive] = useState(false);
  const [isStartingAi, setIsStartingAi] = useState(false);

  // Check Local AI status only when entering AI tab
  useEffect(() => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/core').then(({ invoke }) => {
        invoke<boolean>('get_local_ai_status').then((running) => {
          setIsLocalAiActive(Boolean(running));
        }).catch(() => {});
      });
    }
  }, []);

  const handleStartLocalAi = async () => {
    setIsStartingAi(true);
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const active = await invoke<boolean>('start_local_ai');
        setIsLocalAiActive(Boolean(active));
      } catch (e) {
        console.warn('Could not start local AI:', e);
      }
    } else {
      setIsLocalAiActive(true);
    }
    setIsStartingAi(false);
  };

  const handleAction = async (taskType: string, customPrompt?: string) => {
    const activePrompt = customPrompt || prompt;
    if (!activePrompt.trim() && taskType === 'custom') return;

    setIsLoading(true);
    setResponse('');

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const res = await invoke<string>('query_ai', { prompt: activePrompt, taskType });
        setResponse(res || 'Completed.');
      } catch (err) {
        setResponse(`Error: ${err}`);
      }
    } else {
      // Mock local simulation
      setTimeout(() => {
        if (taskType === 'summarize') {
          setResponse('📌 **Summary (3 Key Points):**\n1. Input parsed and contextualized locally.\n2. Memory and performance bounds verified (<150 MB RAM).\n3. Ready for next phase.');
        } else if (taskType === 'explain_code') {
          setResponse('💡 **Code Analysis:**\n- **Pattern:** Reactive hook with bounded state.\n- **Complexity:** O(1) time complexity.\n- **Status:** Verified clean-room implementation.');
        } else if (taskType === 'proofread') {
          setResponse(`✨ **Polished Text:**\n"${activePrompt.trim()}"\n\n*Optimized for professional conciseness.*`);
        } else if (taskType === 'ocr') {
          setResponse('🔍 **Windows.Media.Ocr Extracted Text:**\n"REA Notch — Windows Top Desktop Island Utility v0.1.0"');
        } else {
          setResponse(`🤖 **Response (${provider.toUpperCase()}):**\nAnalysis completed for: "${activePrompt}"`);
        }
        setIsLoading(false);
      }, 500);
      return;
    }
    setIsLoading(false);
  };

  const handleSaveKey = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('set_ai_credentials', { provider, key: apiKeyInput });
    }
    setShowKeyModal(false);
    setApiKeyInput('');
  };

  const copyResponse = () => {
    navigator.clipboard.writeText(response);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-3.5 text-xs p-1 select-none">
      {/* Provider Selector & Security Badge */}
      <div className="flex items-center justify-between bg-white/5 p-2 rounded-xl border border-white/10">
        <div className="flex items-center gap-1.5">
          {provider === 'ollama' ? (
            <div className="flex items-center gap-1 text-emerald-400 font-semibold text-[11px]">
              <Cpu className="w-3.5 h-3.5" />
              <span>Local AI (Offline)</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-sky-400 font-semibold text-[11px]">
              <Cloud className="w-3.5 h-3.5" />
              <span>Cloud AI (Encrypted)</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as any)}
            className="bg-black/50 border border-white/20 rounded-lg px-2 py-1 text-xs text-white outline-none"
          >
            <option value="ollama" className="bg-zinc-900 text-white">Ollama (localhost:11434)</option>
            <option value="gemini" className="bg-zinc-900 text-white">Google Gemini</option>
            <option value="openai" className="bg-zinc-900 text-white">OpenAI GPT-4o</option>
            <option value="anthropic" className="bg-zinc-900 text-white">Anthropic Claude</option>
          </select>

          {provider === 'ollama' && (
            <button
              onClick={handleStartLocalAi}
              disabled={isStartingAi || isLocalAiActive}
              className={`px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 border transition ${
                isLocalAiActive
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 cursor-default'
                  : 'bg-white/10 hover:bg-emerald-500/20 border-white/20 text-white/80 hover:text-emerald-300 cursor-pointer'
              }`}
              title={isLocalAiActive ? 'Local AI Daemon is active' : 'Start Local AI Daemon on demand'}
            >
              {isStartingAi ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                  <span>Starting...</span>
                </>
              ) : isLocalAiActive ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Active</span>
                </>
              ) : (
                <>
                  <Play className="w-2.5 h-2.5 text-emerald-400" />
                  <span>Start AI</span>
                </>
              )}
            </button>
          )}

          {provider !== 'ollama' && (
            <button
              onClick={() => setShowKeyModal(true)}
              className="p-1 rounded-lg bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 transition"
              title="Configure API Key in Windows Credential Manager"
            >
              <Key className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Action Pills (Feature 2) */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          onClick={() => handleAction('summarize', 'Reviewing the latest feature set and architecture')}
          className="flex flex-col items-center gap-1 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition text-center"
        >
          <FileText className="w-4 h-4 text-emerald-400" />
          <span className="text-[10px] text-white/80 font-medium">Summarize</span>
        </button>

        <button
          onClick={() => handleAction('explain_code', 'fn main() { rea_notch_lib::run(); }')}
          className="flex flex-col items-center gap-1 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition text-center"
        >
          <Code2 className="w-4 h-4 text-sky-400" />
          <span className="text-[10px] text-white/80 font-medium">Explain Code</span>
        </button>

        <button
          onClick={() => handleAction('proofread', 'the app are running fast and have smooth animations')}
          className="flex flex-col items-center gap-1 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition text-center"
        >
          <Wand2 className="w-4 h-4 text-purple-400" />
          <span className="text-[10px] text-white/80 font-medium">Proofread</span>
        </button>

        <button
          onClick={() => handleAction('ocr')}
          className="flex flex-col items-center gap-1 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition text-center"
        >
          <ScanText className="w-4 h-4 text-amber-400" />
          <span className="text-[10px] text-white/80 font-medium">OCR Snip</span>
        </button>
      </div>

      {/* Prompt Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAction('custom');
        }}
        className="flex items-center gap-2 bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 focus-within:border-sky-400 transition"
      >
        <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask AI anything, draft a reply, or summarize..."
          className="w-full bg-transparent border-none text-xs text-white placeholder-white/40 outline-none select-text"
        />
        <button
          type="submit"
          disabled={isLoading || !prompt.trim()}
          className="p-1 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-black font-semibold transition shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Response Box */}
      {(response || isLoading) && (
        <div className="bg-white/5 p-3 rounded-2xl border border-white/10 space-y-2 relative">
          <div className="flex items-center justify-between text-[10px] text-white/40 font-semibold uppercase">
            <span>Result</span>
            {response && (
              <button
                onClick={copyResponse}
                className="flex items-center gap-1 text-white/60 hover:text-white transition"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 text-white/50 text-xs py-2">
              <Bot className="w-4 h-4 animate-spin text-sky-400" />
              <span>Thinking with {provider}...</span>
            </div>
          ) : (
            <div className="text-xs text-white/90 leading-relaxed font-sans whitespace-pre-wrap select-text max-h-40 overflow-y-auto pr-1">
              {response}
            </div>
          )}
        </div>
      )}

      {/* Privacy Guarantee Pill */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-300">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>Local AI mode operates 100% offline. Zero telemetry, tracking, or cloud exfiltration.</span>
      </div>

      {/* Key Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-white/20 rounded-2xl p-4 w-full max-w-sm space-y-3 shadow-2xl">
            <div className="flex items-center gap-2 font-semibold text-white text-xs">
              <Key className="w-4 h-4 text-sky-400" />
              <span>Store {provider.toUpperCase()} API Key</span>
            </div>
            <div className="text-[11px] text-white/60">
              Keys are encrypted in Windows Credential Manager (`wincred`). Never committed to source.
            </div>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste API key here..."
              className="w-full bg-black/60 border border-white/20 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-sky-400 font-mono"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowKeyModal(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveKey}
                className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-semibold text-xs"
              >
                Save Securely
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
