import { useState, useRef, useEffect, type FC } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppSettings, IslandAlert, IslandState, MonitorInfo, TabType } from '../types';
import { HomePanel } from './HomePanel';
import { SettingsPanel } from './SettingsPanel';
import { UtilitiesHub } from './utilities/UtilitiesHub';
import { SystemMonitorHub } from './system/SystemMonitorHub';
import { MediaHub } from './media/MediaHub';
import { AiHub } from './ai/AiHub';
import { ConnectHub } from './connectivity/ConnectHub';
import { CommandPalette } from './launcher/CommandPalette';
import { 
  Home, 
  Settings, 
  ChevronUp, 
  Sparkles, 
  Battery, 
  Clock,
  Wrench,
  Activity,
  Music,
  Bot,
  Share2,
  Search,
  Zap,
  CheckCheck,
  AlertTriangle,
  Volume2,
  Bell
} from 'lucide-react';

interface DynamicIslandProps {
  settings: AppSettings;
  monitors: MonitorInfo[];
  isFullscreen: boolean;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  setIgnoreCursorEvents: (ignore: boolean) => Promise<void>;
}

export const DynamicIsland: FC<DynamicIslandProps> = ({
  settings,
  monitors,
  isFullscreen,
  onUpdateSettings,
  setIgnoreCursorEvents,
}) => {
  const [islandState, setIslandState] = useState<IslandState>('idle');
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [activeAlert, setActiveAlert] = useState<IslandAlert | null>(null);
  const [mediaPlaying, setMediaPlaying] = useState<{ isPlaying: boolean; title: string; artist: string }>({
    isPlaying: false,
    title: 'Starboy',
    artist: 'The Weeknd',
  });
  const [batteryInfo, setBatteryInfo] = useState<{ percent: number; charging: boolean }>({
    percent: 88,
    charging: true,
  });
  const leaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Live Clock update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Real-time Event Listener for Dynamic Island Alerts (charging, battery, clipboard, media)
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<IslandAlert>('island-alert', (event) => {
          const alert = event.payload;
          setActiveAlert(alert);
          setIslandState((prev) => {
            if (prev !== 'expanded') {
              import('@tauri-apps/api/core').then(({ invoke }) => {
                invoke('set_window_size', { width: 380, height: 56 }).catch(() => {});
              });
              return 'alert';
            }
            return 'expanded';
          });

          const timeout = setTimeout(() => {
            setActiveAlert((curr) => (curr?.id === alert.id ? null : curr));
            setIslandState((prev) => {
              if (prev === 'alert') {
                import('@tauri-apps/api/core').then(({ invoke }) => {
                  invoke('set_window_size', { width: 260, height: 48 }).catch(() => {});
                });
                return 'idle';
              }
              return prev;
            });
          }, alert.durationMs || 3500);

          return () => clearTimeout(timeout);
        }).then((u) => {
          unlisten = u;
        });
      });
    }
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  // Real-time Media & Hardware Telemetry Polling
  useEffect(() => {
    const pollRealtime = async () => {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          // Media state
          const media = await invoke<any>('get_media_state');
          if (media) {
            setMediaPlaying({
              isPlaying: media.is_playing,
              title: media.title,
              artist: media.artist,
            });
          }
          // Hardware metrics
          const metrics = await invoke<any>('get_system_metrics');
          if (metrics) {
            setBatteryInfo({
              percent: metrics.battery_percent ?? 88,
              charging: metrics.battery_charging,
            });
          }
        } catch {}
      }
    };
    pollRealtime();
    const interval = setInterval(pollRealtime, 1500);
    return () => clearInterval(interval);
  }, []);

  // Global Ctrl+K listener to trigger Command Palette (Feature 46)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIslandState('expanded');
        setActiveTab('launcher');
        if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
          import('@tauri-apps/api/core').then(({ invoke }) => {
            invoke('set_window_size', { width: 640, height: 480 }).catch(() => {});
          });
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handle Fullscreen auto-hide (Feature 44)
  if (settings.fullscreen_autohide && isFullscreen) {
    return null;
  }

  // Mouse Enter: expand notch and adapt window size
  const handleMouseEnter = async () => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setIslandState('expanded');
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('set_window_size', { width: 640, height: 480 });
      } catch {}
    }
  };

  // Mouse Leave: auto-collapse after delay and shrink window
  const handleMouseLeave = () => {
    leaveTimerRef.current = setTimeout(async () => {
      setIslandState('idle');
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('set_window_size', { width: 260, height: 48 });
        } catch {}
      }
    }, settings.auto_collapse_ms);
  };

  // Theme Class Resolver
  const getThemeClasses = () => {
    switch (settings.theme) {
      case 'acrylic':
        return 'bg-zinc-950/85 backdrop-blur-2xl border-white/20';
      case 'midnight':
        return 'bg-[#080d1a]/95 backdrop-blur-2xl border-sky-500/30';
      case 'light':
        return 'bg-white/95 backdrop-blur-2xl border-zinc-300 text-zinc-900';
      case 'oled':
      default:
        return 'bg-black border-white/15';
    }
  };

  // Alert icon resolver
  const getAlertIcon = (iconType: string) => {
    switch (iconType) {
      case 'Zap':
      case 'charging':
        return <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400/40" />;
      case 'Battery':
      case 'battery':
        return <Battery className="w-3.5 h-3.5 text-emerald-400" />;
      case 'ClipboardCheck':
      case 'clipboard':
        return <CheckCheck className="w-3.5 h-3.5 text-sky-400" />;
      case 'AlertTriangle':
        return <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />;
      case 'Volume2':
      case 'volume':
        return <Volume2 className="w-3.5 h-3.5 text-cyan-400" />;
      case 'Music':
      case 'media':
        return <Music className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <Bell className="w-3.5 h-3.5 text-sky-400" />;
    }
  };

  const getAlertBg = (type: string) => {
    switch (type) {
      case 'charging':
        return 'bg-amber-500/25 border border-amber-400/40 text-amber-300';
      case 'battery':
        return 'bg-emerald-500/25 border border-emerald-400/40 text-emerald-300';
      case 'clipboard':
        return 'bg-sky-500/25 border border-sky-400/40 text-sky-300';
      case 'media':
        return 'bg-purple-500/25 border border-purple-400/40 text-purple-300';
      default:
        return 'bg-white/10 border border-white/20 text-white';
    }
  };

  // Animation variants with tuned spring physics (60 FPS liquid morphology)
  const springTransition = {
    type: 'spring' as const,
    stiffness: 450,
    damping: 32,
    mass: 0.8,
  };

  return (
    <div className="w-full flex justify-center pt-0 select-none">
      <motion.div
        layout
        transition={springTransition}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={() => {
          if (islandState === 'idle' || islandState === 'alert') {
            setIslandState('expanded');
            if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
              import('@tauri-apps/api/core').then(({ invoke }) => {
                invoke('set_window_size', { width: 640, height: 480 }).catch(() => {});
              });
            }
          }
        }}
        style={{
          borderRadius: islandState === 'expanded' ? 28 : settings.border_radius,
          marginTop: settings.offset_y,
          width:
            islandState === 'expanded'
              ? 580
              : islandState === 'alert'
              ? 360
              : islandState === 'status'
              ? 320
              : settings.notch_width,
          height:
            islandState === 'expanded'
              ? 450
              : islandState === 'alert'
              ? 44
              : islandState === 'status'
              ? 38
              : settings.notch_height,
        }}
        className={`relative group overflow-hidden cursor-pointer shadow-[0_8px_30px_rgba(0,0,0,0.8),0_0_20px_rgba(56,189,248,0.2)] hover:shadow-[0_12px_45px_rgba(0,0,0,0.9),0_0_35px_rgba(168,85,247,0.35)] transition-shadow ${
          islandState === 'expanded' ? 'cursor-default' : ''
        }`}
      >
        {/* Continuous Moving Radiant Glowing Light Beam */}
        <div className="absolute -inset-[2px] rounded-[inherit] overflow-hidden pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
          <div className="absolute inset-[-150%] animate-border-beam bg-[conic-gradient(from_0deg,#38bdf8_0deg,#a855f7_90deg,#ec4899_180deg,#10b981_270deg,#38bdf8_360deg)] opacity-70 blur-[1px]" />
        </div>

        {/* Inner Mask matching theme background */}
        <div className={`absolute inset-[1.5px] rounded-[inherit] ${getThemeClasses()} pointer-events-none`} />

        {/* Dynamic Content Layers */}
        <div className="relative z-10 w-full h-full">
          {/* State: REAL-TIME NOTIFICATION ALERT */}
          {islandState === 'alert' && activeAlert && (
            <motion.div
              key="alert"
              initial={{ opacity: 0, scale: 0.92, y: -2 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -2 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className="w-full h-full px-3.5 flex items-center justify-between text-white text-xs"
            >
              <div className="flex items-center gap-2.5 truncate">
                <div className={`p-1.5 rounded-full ${getAlertBg(activeAlert.type)} shrink-0`}>
                  {getAlertIcon(activeAlert.icon || activeAlert.type)}
                </div>
                <div className="truncate">
                  <div className="font-semibold text-[11px] text-white/95 leading-tight">{activeAlert.title}</div>
                  <div className="text-[10px] text-white/60 truncate">{activeAlert.subtitle}</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 pl-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
                </span>
                <span className="text-[10px] font-mono text-sky-400 font-medium">REA</span>
              </div>
            </motion.div>
          )}

          {/* State: IDLE CAPSULE (Shows standard or Now-Playing media) */}
          {islandState === 'idle' && (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full px-3.5 flex items-center justify-between text-white text-xs font-medium"
              style={{ width: settings.notch_width, height: settings.notch_height }}
            >
              {mediaPlaying.isPlaying ? (
                /* Dynamic Island Now-Playing Mode */
                <div className="w-full flex items-center justify-between gap-2 truncate">
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center animate-[spin_4s_linear_infinite]">
                      <Music className="w-2.5 h-2.5 text-emerald-400" />
                    </div>
                  </div>

                  <div className="truncate text-center text-[10px] text-white/90 font-medium px-1">
                    {mediaPlaying.title}
                  </div>

                  {/* 4-bar dynamic audio equalizer */}
                  <div className="flex items-end gap-0.5 h-3 shrink-0">
                    <span className="w-0.5 bg-emerald-400 rounded-full animate-wave-1" />
                    <span className="w-0.5 bg-sky-400 rounded-full animate-wave-2" />
                    <span className="w-0.5 bg-purple-400 rounded-full animate-wave-3" />
                    <span className="w-0.5 bg-emerald-400 rounded-full animate-wave-4" />
                  </div>
                </div>
              ) : (
                /* Dynamic Island Telemetry Mode */
                <>
                  {/* Left: Cyan Status Dot & Logo */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
                    </span>
                    <span className="font-semibold text-[11px] tracking-wide text-white/90">REA</span>
                  </div>

                  {/* Middle: Subtle Time */}
                  <div className="flex items-center gap-1 font-mono text-[11px] text-white/70">
                    <Clock className="w-3 h-3 text-white/40" />
                    <span>
                      {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Right: Live Battery & Charging Status */}
                  <div className={`flex items-center gap-1 text-[10px] font-medium shrink-0 ${batteryInfo.charging ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {batteryInfo.charging ? (
                      <Zap className="w-3 h-3 text-amber-400 fill-amber-400/50" />
                    ) : (
                      <Battery className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    <span>{batteryInfo.percent}%</span>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* State: EXPANDED DASHBOARD */}
          {islandState === 'expanded' && (
          <motion.div
            key="expanded"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="w-full h-full p-3.5 flex flex-col justify-between"
          >
            {/* Top Bar: Island Logo, Navigation Tabs & Collapse Button */}
            <div className="flex items-center justify-between pb-2 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <span className="font-bold text-xs tracking-wide text-white">REA Dynamic Island</span>
              </div>

              {/* Navigation Pill Tabs */}
              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
                <button
                  onClick={() => setActiveTab('launcher')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'launcher'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                  title="Command Palette (Ctrl+K)"
                >
                  <Search className="w-3 h-3 text-sky-400" />
                  <span>Launch</span>
                </button>

                <button
                  onClick={() => setActiveTab('home')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'home'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Home className="w-3 h-3" />
                  <span>Home</span>
                </button>

                <button
                  onClick={() => setActiveTab('system')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'system'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Activity className="w-3 h-3" />
                  <span>System</span>
                </button>

                <button
                  onClick={() => setActiveTab('utilities')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'utilities'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Wrench className="w-3 h-3" />
                  <span>Utilities</span>
                </button>

                <button
                  onClick={() => setActiveTab('media')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'media'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Music className="w-3 h-3" />
                  <span>Media</span>
                </button>

                <button
                  onClick={() => setActiveTab('ai' as any)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'ai'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Bot className="w-3 h-3" />
                  <span>AI</span>
                </button>

                <button
                  onClick={() => setActiveTab('connect')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'connect'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Share2 className="w-3 h-3" />
                  <span>Connect</span>
                </button>

                <button
                  onClick={() => setActiveTab('settings')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    activeTab === 'settings'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Settings className="w-3 h-3" />
                  <span>Settings</span>
                </button>
              </div>

              {/* Collapse Trigger */}
              <button
                onClick={async () => {
                  setIslandState('idle');
                  await setIgnoreCursorEvents(true);
                }}
                className="p-1 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition"
                title="Collapse Notch"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Center Content Area */}
            <div className="flex-1 overflow-y-auto my-2 pr-1">
              <AnimatePresence mode="wait">
                {activeTab === 'launcher' && (
                  <motion.div
                    key="tab-launcher"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                    className="h-full"
                  >
                    <CommandPalette
                      onNavigateTab={(tab) => setActiveTab(tab)}
                      onClose={() => setActiveTab('home')}
                    />
                  </motion.div>
                )}

                {activeTab === 'home' && (
                  <motion.div
                    key="tab-home"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <HomePanel />
                  </motion.div>
                )}

                {activeTab === 'system' && (
                  <motion.div
                    key="tab-system"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <SystemMonitorHub minimalMode={settings.minimal_resource_mode} />
                  </motion.div>
                )}

                {activeTab === 'utilities' && (
                  <motion.div
                    key="tab-utilities"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <UtilitiesHub />
                  </motion.div>
                )}

                {activeTab === 'media' && (
                  <motion.div
                    key="tab-media"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <MediaHub />
                  </motion.div>
                )}

                {(activeTab as string) === 'ai' && (
                  <motion.div
                    key="tab-ai"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <AiHub />
                  </motion.div>
                )}

                {activeTab === 'connect' && (
                  <motion.div
                    key="tab-connect"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <ConnectHub />
                  </motion.div>
                )}

                {activeTab === 'settings' && (
                  <motion.div
                    key="tab-settings"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <SettingsPanel
                      settings={settings}
                      monitors={monitors}
                      onUpdateSettings={onUpdateSettings}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Status / Milestone Indicator */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-white/40 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>REA Notch Production Ready · 60 FPS Fluid Springs</span>
              </div>
              <div className="font-mono">Tauri 2 + React 19</div>
            </div>
          </motion.div>
        )}
        </div>
      </motion.div>
    </div>
  );
};
