import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  Search,
  Scissors,
  Activity,
  Terminal,
  FileText,
  Calculator,
  Settings,
  Folder,
  Sliders,
  Sparkles,
  Radio,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  ClipboardList,
} from 'lucide-react';
import { LauncherItem, TabType } from '../../types';

interface CommandPaletteProps {
  onNavigateTab: (tab: TabType) => void;
  onClose?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ onNavigateTab, onClose }) => {
  const [query, setQuery] = useState('');
  const [systemItems, setSystemItems] = useState<LauncherItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    invoke<LauncherItem[]>('get_launcher_items')
      .then(setSystemItems)
      .catch(() => {
        // Fallback items if invocation unavailable
        setSystemItems([
          { id: 'snipping', title: 'Screen Snipping Tool', subtitle: 'Capture screen region', category: 'System Tools', icon: 'Scissors', shortcut: 'Win+Shift+S' },
          { id: 'taskmgr', title: 'Task Manager', subtitle: 'Inspect running processes & CPU', category: 'System Tools', icon: 'Activity', shortcut: 'Ctrl+Shift+Esc' },
          { id: 'terminal', title: 'Terminal / CMD', subtitle: 'Open elevated command shell', category: 'Development', icon: 'Terminal' },
          { id: 'notepad', title: 'Notepad', subtitle: 'Fast plain text editor', category: 'Productivity', icon: 'FileText' },
          { id: 'calculator', title: 'Calculator', subtitle: 'Standard & scientific math', category: 'Productivity', icon: 'Calculator' },
          { id: 'settings', title: 'Windows Settings', subtitle: 'System & device settings', category: 'System Tools', icon: 'Settings', shortcut: 'Win+I' },
          { id: 'explorer', title: 'File Explorer', subtitle: 'Browse drives & folders', category: 'System Tools', icon: 'Folder', shortcut: 'Win+E' },
        ]);
      });
  }, []);

  const internalActions: Array<{
    id: string;
    title: string;
    subtitle: string;
    category: string;
    icon: string;
    shortcut?: string;
    action: () => void;
  }> = [
    { id: 'tab:utilities', title: 'Clipboard History & Tools', subtitle: 'Search clipboard, notes, converters & timers', category: 'Notch Hubs', icon: 'ClipboardList', action: () => onNavigateTab('utilities') },
    { id: 'tab:system', title: 'Live System Telemetry', subtitle: 'CPU, RAM, Disks, Network & Volume controls', category: 'Notch Hubs', icon: 'Activity', action: () => onNavigateTab('system') },
    { id: 'tab:media', title: 'Media Center & Vinyl Player', subtitle: 'Control Spotify, Edge, Chrome playback', category: 'Notch Hubs', icon: 'Radio', action: () => onNavigateTab('media') },
    { id: 'tab:ai', title: 'Local AI & OCR Text Extractor', subtitle: 'Run Ollama, Gemini, summarize & explain code', category: 'Notch Hubs', icon: 'Sparkles', action: () => onNavigateTab('ai') },
    { id: 'tab:connect', title: 'Mobile Peer Drop & LAN Sync', subtitle: 'Direct zero-cloud phone pairing via QR code', category: 'Notch Hubs', icon: 'Radio', action: () => onNavigateTab('connect') },
    { id: 'tab:settings', title: 'Preferences & Themes', subtitle: 'Configure OLED/Mica, offsets, autohide & keys', category: 'Notch Hubs', icon: 'Sliders', action: () => onNavigateTab('settings') },
  ];

  // Combined searchable list
  const combinedList = [
    ...systemItems.map((item) => ({
      ...item,
      isSystem: true,
      action: async () => {
        if (item.id === 'snipping') {
          try {
            await invoke('trigger_snipping_tool');
            setStatusMessage('Windows screen snipping tool activated');
          } catch {
            setStatusMessage('Snipping triggered');
          }
        } else {
          try {
            await invoke('launch_system_target', { target: item.id });
            setStatusMessage(`Launched ${item.title}`);
          } catch (e) {
            setStatusMessage(`Launch error: ${e}`);
          }
        }
      },
    })),
    ...internalActions.map((action) => ({
      ...action,
      isSystem: false,
    })),
  ];

  const filteredItems = combinedList.filter((item) => {
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = filteredItems[selectedIndex];
      if (current) {
        current.action();
      }
    } else if (e.key === 'Escape') {
      if (query) {
        setQuery('');
      } else if (onClose) {
        onClose();
      }
    }
  };

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Scissors':
        return <Scissors className="w-4 h-4 text-emerald-400" />;
      case 'Activity':
        return <Activity className="w-4 h-4 text-cyan-400" />;
      case 'Terminal':
        return <Terminal className="w-4 h-4 text-amber-400" />;
      case 'FileText':
        return <FileText className="w-4 h-4 text-sky-400" />;
      case 'Calculator':
        return <Calculator className="w-4 h-4 text-purple-400" />;
      case 'Settings':
        return <Settings className="w-4 h-4 text-zinc-300" />;
      case 'Folder':
        return <Folder className="w-4 h-4 text-yellow-400" />;
      case 'Sparkles':
        return <Sparkles className="w-4 h-4 text-amber-300" />;
      case 'Radio':
        return <Radio className="w-4 h-4 text-rose-400" />;
      case 'ClipboardList':
        return <ClipboardList className="w-4 h-4 text-blue-400" />;
      case 'Sliders':
        return <Sliders className="w-4 h-4 text-indigo-400" />;
      default:
        return <ExternalLink className="w-4 h-4 text-white/60" />;
    }
  };

  return (
    <div className="flex flex-col h-full text-xs text-white p-2">
      {/* Search Input Bar */}
      <div className="relative mb-2">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="w-4 h-4 text-white/40" />
        </div>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Type to search apps, tools, or notch hubs (Ctrl+K)..."
          className="w-full bg-white/5 border border-white/10 rounded-2xl pl-9 pr-4 py-2.5 text-xs text-white placeholder-white/40 outline-none focus:border-sky-400/50 focus:bg-white/10 transition"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-white/40 hover:text-white/80"
          >
            ✕
          </button>
        )}
      </div>

      {/* Status Toast */}
      {statusMessage && (
        <div className="mb-2 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 flex items-center justify-between text-[11px] animate-fade-in">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>{statusMessage}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="text-white/40 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* Fast Action Row */}
      <div className="grid grid-cols-3 gap-1.5 mb-2">
        <button
          onClick={async () => {
            try {
              await invoke('trigger_snipping_tool');
              setStatusMessage('Windows screen clipping activated');
            } catch {
              setStatusMessage('Screen clipping triggered');
            }
          }}
          className="flex items-center gap-2 p-2 rounded-xl bg-white/5 hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-500/30 text-left transition group"
        >
          <Scissors className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition" />
          <div className="truncate">
            <div className="font-medium text-white/90 text-[11px]">Snip Screen</div>
            <div className="text-[9px] text-white/40">Win+Shift+S</div>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab('ai')}
          className="flex items-center gap-2 p-2 rounded-xl bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-500/30 text-left transition group"
        >
          <Sparkles className="w-4 h-4 text-amber-400 group-hover:scale-110 transition" />
          <div className="truncate">
            <div className="font-medium text-white/90 text-[11px]">Ask AI / OCR</div>
            <div className="text-[9px] text-white/40">Ollama & Gemini</div>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab('system')}
          className="flex items-center gap-2 p-2 rounded-xl bg-white/5 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-500/30 text-left transition group"
        >
          <Activity className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition" />
          <div className="truncate">
            <div className="font-medium text-white/90 text-[11px]">System Status</div>
            <div className="text-[9px] text-white/40">Live hardware</div>
          </div>
        </button>
      </div>

      {/* Filtered Results List */}
      <div className="flex-1 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-white/40">
            <Search className="w-6 h-6 mb-2 opacity-50" />
            <p className="text-[11px]">No matching applications or notch commands</p>
          </div>
        ) : (
          filteredItems.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={item.id}
                onClick={() => item.action()}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`w-full flex items-center justify-between p-2 rounded-xl transition text-left ${
                  isSelected
                    ? 'bg-sky-500/20 border border-sky-400/40 text-white'
                    : 'bg-white/5 hover:bg-white/10 border border-transparent text-white/80'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <div className="p-1.5 rounded-lg bg-black/40 border border-white/10 flex-shrink-0">
                    {getIcon(item.icon)}
                  </div>
                  <div className="truncate">
                    <div className="font-medium text-[11px] text-white flex items-center gap-1.5">
                      <span>{item.title}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-white/10 text-white/50">
                        {item.category}
                      </span>
                    </div>
                    <div className="text-[10px] text-white/50 truncate">{item.subtitle}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {item.shortcut && (
                    <span className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 font-mono text-[9px] text-white/60">
                      {item.shortcut}
                    </span>
                  )}
                  <ChevronRight className="w-3.5 h-3.5 text-white/30" />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Footer Navigation Tip */}
      <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-white/40 px-1">
        <div className="flex items-center gap-3">
          <span>
            <kbd className="px-1 py-0.5 rounded bg-white/10 text-white/70">↑</kbd>{' '}
            <kbd className="px-1 py-0.5 rounded bg-white/10 text-white/70">↓</kbd> Navigate
          </span>
          <span>
            <kbd className="px-1 py-0.5 rounded bg-white/10 text-white/70">Enter</kbd> Open
          </span>
          <span>
            <kbd className="px-1 py-0.5 rounded bg-white/10 text-white/70">Esc</kbd> Dismiss
          </span>
        </div>
        <div className="text-sky-400/80 font-mono">REA Fast Launcher</div>
      </div>
    </div>
  );
};
