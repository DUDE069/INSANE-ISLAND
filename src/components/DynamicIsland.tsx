import { useState, useRef, useEffect, type FC } from 'react';
import { motion } from 'framer-motion';
import { AppSettings, IslandAlert, IslandState, MonitorInfo, PopoverType, TabType } from '../types';
import { HomePanel } from './HomePanel';
import { SettingsPanel } from './SettingsPanel';
import { UtilitiesHub } from './utilities/UtilitiesHub';
import { ClipboardWidget } from './utilities/ClipboardWidget';
import { FileShelfWidget } from './utilities/FileShelfWidget';
import { NotesWidget } from './utilities/NotesWidget';
import { AppsWidget } from './utilities/AppsWidget';
import { SystemMonitorHub } from './system/SystemMonitorHub';
import { MediaHub } from './media/MediaHub';
import { AiHub } from './ai/AiHub';
import { ConnectHub } from './connectivity/ConnectHub';
import { CommandPalette } from './launcher/CommandPalette';
import { 
  Home, 
  Settings, 
  ChevronUp, 
  Battery, 
  Clipboard,
  FolderDown,
  Grid,
  FileText,
  Activity,
  Music,
  Bot,
  Share2,
  Search,
  Zap,
  CheckCheck,
  AlertTriangle,
  Volume2,
  VolumeX,
  Bell,
  Maximize2,
  Pin,
  X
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
}) => {
  const [islandState, setIslandState] = useState<IslandState>('idle');
  const [activePopover, setActivePopover] = useState<PopoverType>(null);
  const [isPinned, setIsPinned] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [activeAlert, setActiveAlert] = useState<IslandAlert | null>(null);
  const [mediaPlaying, setMediaPlaying] = useState<{ isPlaying: boolean; title: string; artist: string; source: string }>({
    isPlaying: false,
    title: '',
    artist: '',
    source: '',
  });
  const [batteryInfo, setBatteryInfo] = useState<{ percent: number; charging: boolean; plugged?: boolean }>({
    percent: 98,
    charging: true,
    plugged: true,
  });
  const leaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Live Clock update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Real-time Event Listener for Dynamic Island Alerts
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<IslandAlert>('island-alert', (event) => {
          const alert = event.payload;
          setActiveAlert(alert);
          setIslandState((prev) => {
            if (prev !== 'expanded' && prev !== 'popover') {
              import('@tauri-apps/api/core').then(({ invoke }) => {
                invoke('set_window_size', { width: 380, height: 56 }).catch(() => {});
              });
              return 'alert';
            }
            return prev;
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

  // Real-time Media & Hardware Telemetry Polling (GSMTC)
  useEffect(() => {
    const pollRealtime = async () => {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          // Real Windows Media state
          const media = await invoke<any>('get_media_state');
          if (media) {
            setMediaPlaying({
              isPlaying: Boolean(
                media.is_playing &&
                media.title &&
                media.title.trim().length > 0 &&
                media.title !== 'No Media Playing'
              ),
              title: media.title || '',
              artist: media.artist || '',
              source: media.source_app || '',
            });
          }
          // Hardware metrics
          const metrics = await invoke<any>('get_system_metrics');
          if (metrics) {
            setBatteryInfo({
              percent: metrics.battery_percent ?? 98,
              charging: metrics.battery_charging,
              plugged: metrics.battery_plugged,
            });
          }
        } catch {}
      }
    };
    pollRealtime();
    const interval = setInterval(pollRealtime, 1200);
    return () => clearInterval(interval);
  }, []);

  // Global Ctrl+K listener to trigger Command Palette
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

  // Handle Fullscreen auto-hide
  if (settings.fullscreen_autohide && isFullscreen) {
    return null;
  }

  // Mouse Enter: expand to Horizontal Quick Island Dock (NOT full window!)
  const handleMouseEnter = async () => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (islandState === 'idle' || islandState === 'alert') {
      setIslandState('dock');
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('set_window_size', { width: 500, height: 50 });
        } catch {}
      }
    }
  };

  // Mouse Leave: instantly collapse after slight buffer
  const handleMouseLeave = () => {
    if (islandState === 'expanded' && isPinned) return; // Keep open if pinned
    leaveTimerRef.current = setTimeout(async () => {
      setIslandState('idle');
      setActivePopover(null);
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('set_window_size', { width: 260, height: 48 });
        } catch {}
      }
    }, islandState === 'expanded' ? 300 : (settings.auto_collapse_ms || 100));
  };

  // Open specific popover
  const handleOpenPopover = async (type: PopoverType) => {
    setActivePopover(type);
    setIslandState('popover');
    let width = 400;
    let height = 360;
    if (type === 'clipboard') { width = 380; height = 400; }
    else if (type === 'fileshelf') { width = 440; height = 280; }
    else if (type === 'apps') { width = 380; height = 230; }
    else if (type === 'notes') { width = 380; height = 320; }
    else if (type === 'media') { width = 380; height = 240; }

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('set_window_size', { width, height });
      } catch {}
    }
  };

  // Open full expanded dashboard
  const handleOpenDashboard = async (tab: TabType = 'home') => {
    setActiveTab(tab);
    setIslandState('expanded');
    setActivePopover(null);
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('set_window_size', { width: 640, height: 480 });
      } catch {}
    }
  };

  // Close back to idle
  const handleCloseToIdle = async () => {
    setIslandState('idle');
    setActivePopover(null);
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('set_window_size', { width: 260, height: 48 });
      } catch {}
    }
  };

  // Theme Class Resolver
  const getThemeClasses = () => {
    switch (settings.theme) {
      case 'acrylic':
        return 'bg-zinc-950/90 backdrop-blur-2xl border-white/20';
      case 'midnight':
        return 'bg-[#080d1a]/95 backdrop-blur-2xl border-sky-500/30';
      case 'light':
        return 'bg-white/95 backdrop-blur-2xl border-zinc-300 text-zinc-900';
      case 'oled':
      default:
        return 'bg-black border-white/15';
    }
  };

  // Ambient Border Glow Resolver
  const getGlowGradient = () => {
    switch (settings.border_glow) {
      case 'cyan_purple':
        return 'bg-[conic-gradient(from_0deg,#06b6d4_0deg,#8b5cf6_90deg,#ec4899_180deg,#3b82f6_270deg,#06b6d4_360deg)]';
      case 'emerald':
        return 'bg-[conic-gradient(from_0deg,#10b981_0deg,#059669_90deg,#14b8a6_180deg,#84cc16_270deg,#10b981_360deg)]';
      case 'sunset':
        return 'bg-[conic-gradient(from_0deg,#f97316_0deg,#ec4899_90deg,#e11d48_180deg,#fbbf24_270deg,#f97316_360deg)]';
      case 'electric_blue':
        return 'bg-[conic-gradient(from_0deg,#38bdf8_0deg,#2563eb_90deg,#60a5fa_180deg,#1d4ed8_270deg,#38bdf8_360deg)]';
      case 'white':
        return 'bg-[conic-gradient(from_0deg,rgba(255,255,255,0.8)_0deg,rgba(255,255,255,0.2)_180deg,rgba(255,255,255,0.8)_360deg)]';
      case 'off':
        return 'hidden';
      case 'rainbow':
      default:
        return 'bg-[conic-gradient(from_0deg,#38bdf8_0deg,#a855f7_90deg,#ec4899_180deg,#10b981_270deg,#38bdf8_360deg)]';
    }
  };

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
      case 'VolumeX':
        return <VolumeX className="w-3.5 h-3.5 text-rose-400" />;
      case 'Music':
      case 'media':
        return <Music className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <Bell className="w-3.5 h-3.5 text-sky-400" />;
    }
  };

  const isBezel = (settings.notch_style || 'bezel') === 'bezel';

  const springTransition = {
    type: 'spring' as const,
    stiffness: 500,
    damping: 34,
    mass: 0.7,
  };

  const earSize = 12;
  const cornerRadius = settings.border_radius || 14;
  const neonThickness = settings.neon_thickness || 1.8;
  const glowIntensity = settings.neon_glow_intensity || 3.0;
  const currentWidth =
    islandState === 'expanded'
      ? 580
      : islandState === 'popover'
      ? activePopover === 'fileshelf' ? 420 : 360
      : islandState === 'dock'
      ? 460
      : islandState === 'alert'
      ? 360
      : settings.notch_width;

  const currentHeight =
    islandState === 'expanded'
      ? 450
      : islandState === 'popover'
      ? activePopover === 'clipboard' ? 380 : activePopover === 'fileshelf' ? 260 : 220
      : islandState === 'dock'
      ? 38
      : islandState === 'alert'
      ? 44
      : settings.notch_height;

  const isBezelMode = isBezel && (islandState === 'idle' || islandState === 'dock');
  const totalSvgWidth = currentWidth + 2 * earSize;

  // Unified Bezel Notch (C1 Continuous Path: Left Ear -> Left Side -> Bottom Left Curve -> Bottom -> Bottom Right Curve -> Right Side -> Right Ear)
  const bezelBodyPath = `M 0,0 C 6.6,0 12,5.4 12,12 L 12,${currentHeight - cornerRadius} A ${cornerRadius} ${cornerRadius} 0 0 0 ${12 + cornerRadius},${currentHeight} L ${12 + currentWidth - cornerRadius},${currentHeight} A ${cornerRadius} ${cornerRadius} 0 0 0 ${12 + currentWidth},${currentHeight - cornerRadius} L ${12 + currentWidth},12 C ${12 + currentWidth},5.4 ${12 + currentWidth + 5.4},0 ${totalSvgWidth},0 L 0,0 Z`;

  // Exposed screen border path (NO top edge glow, ONLY ears, sides and bottom!)
  const bezelBorderPath = `M 0,0 C 6.6,0 12,5.4 12,12 L 12,${currentHeight - cornerRadius} A ${cornerRadius} ${cornerRadius} 0 0 0 ${12 + cornerRadius},${currentHeight} L ${12 + currentWidth - cornerRadius},${currentHeight} A ${cornerRadius} ${cornerRadius} 0 0 0 ${12 + currentWidth},${currentHeight - cornerRadius} L ${12 + currentWidth},12 C ${12 + currentWidth},5.4 ${12 + currentWidth + 5.4},0 ${totalSvgWidth},0`;

  return (
    <div className="w-full flex justify-center pt-0 select-none">
      <motion.div
        layout
        transition={springTransition}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          borderRadius:
            islandState === 'expanded'
              ? 28
              : islandState === 'popover'
              ? 22
              : isBezel
              ? `0 0 ${cornerRadius}px ${cornerRadius}px`
              : cornerRadius,
          marginTop: (islandState === 'idle' || islandState === 'dock') ? (settings.offset_y ?? 0) : 0,
          width: currentWidth,
          height: currentHeight,
        }}
        className={`relative group overflow-visible cursor-pointer transition-shadow ${
          isBezelMode ? 'bg-transparent' : 'shadow-[0_8px_30px_rgba(0,0,0,0.8)]'
        } ${islandState === 'expanded' || islandState === 'popover' ? 'cursor-default' : ''}`}
      >
        {/* Unified Laptop Bezel Blend + Continuous Animated Neon Border Glow */}
        {isBezelMode ? (
          <svg
            className="absolute -left-3 top-0 pointer-events-none overflow-visible z-0"
            width={totalSvgWidth}
            height={currentHeight + 2}
            viewBox={`0 0 ${totalSvgWidth} ${currentHeight + 2}`}
          >
            <defs>
              <linearGradient id="bezel-neon-glow" x1="0%" y1="0%" x2="100%" y2="0%">
                <animate attributeName="x1" values="0%;100%;0%" dur="4s" repeatCount="indefinite" />
                <animate attributeName="x2" values="100%;0%;100%" dur="4s" repeatCount="indefinite" />
                <animate attributeName="y1" values="0%;100%;0%" dur="6s" repeatCount="indefinite" />
                <animate attributeName="y2" values="100%;0%;100%" dur="6s" repeatCount="indefinite" />
                {settings.border_glow === 'emerald' ? (
                  <>
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="50%" stopColor="#22c55e" />
                    <stop offset="100%" stopColor="#10b981" />
                  </>
                ) : settings.border_glow === 'rainbow' ? (
                  <>
                    <stop offset="0%" stopColor="#ec4899" />
                    <stop offset="35%" stopColor="#a855f7" />
                    <stop offset="70%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#10b981" />
                  </>
                ) : settings.border_glow === 'sunset' ? (
                  <>
                    <stop offset="0%" stopColor="#f97316" />
                    <stop offset="50%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </>
                ) : settings.border_glow === 'electric_blue' ? (
                  <>
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#38bdf8" />
                  </>
                ) : settings.border_glow === 'white' ? (
                  <>
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="50%" stopColor="#94a3b8" />
                    <stop offset="100%" stopColor="#ffffff" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#06b6d4" />
                    <stop offset="50%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#06b6d4" />
                  </>
                )}
              </linearGradient>
            </defs>

            {/* Pitch Black OLED Body filling notch + ears in ONE unified seamless shape */}
            <path d={bezelBodyPath} fill="#050507" />

            {/* Neon Ambient Outer Glow (soft blurred dynamic gradient along ears and bottom) */}
            {settings.border_glow !== 'off' && (
              <path
                d={bezelBorderPath}
                fill="none"
                stroke="url(#bezel-neon-glow)"
                strokeWidth={neonThickness * 2.2}
                strokeLinecap="round"
                opacity="0.75"
                style={{ filter: `blur(${glowIntensity}px)` }}
              />
            )}

            {/* Neon Crisp Core Stroke (clean hairline along ears and bottom) */}
            {settings.border_glow !== 'off' && (
              <path
                d={bezelBorderPath}
                fill="none"
                stroke="url(#bezel-neon-glow)"
                strokeWidth={neonThickness}
                strokeLinecap="round"
                opacity="0.95"
              />
            )}
          </svg>
        ) : (
          <>
            {/* Floating Pill / Expanded Dashboard: standard container border beam */}
            {settings.border_glow !== 'off' && (
              <div className="absolute -inset-[1.5px] rounded-[inherit] overflow-hidden pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity z-0">
                <div className={`absolute inset-[-150%] animate-border-beam ${getGlowGradient()} opacity-70 blur-[1px]`} />
              </div>
            )}
            <div className={`absolute inset-[1px] rounded-[inherit] ${getThemeClasses()} pointer-events-none z-10`} />
          </>
        )}

        {/* Dynamic Content Layers */}
        <div className="relative z-20 w-full h-full">

          {/* 1. STATE: REAL-TIME NOTIFICATION ALERT */}
          {islandState === 'alert' && activeAlert && (
            <motion.div
              key="alert"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="w-full h-full px-3.5 flex items-center justify-between text-white text-xs"
            >
              <div className="flex items-center gap-2.5 truncate">
                <div className="p-1.5 rounded-full bg-white/10 border border-white/20 shrink-0">
                  {getAlertIcon(activeAlert.icon || activeAlert.type)}
                </div>
                <div className="truncate">
                  <div className="font-semibold text-[11px] text-white/95 leading-tight">{activeAlert.title}</div>
                  <div className="text-[10px] text-white/60 truncate">{activeAlert.subtitle}</div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0 pl-2">
                <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">INSANE</span>
              </div>
            </motion.div>
          )}

          {/* 2. STATE: RESTING BEZEL NOTCH (Matching Image 1) */}
          {islandState === 'idle' && (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full px-3 flex items-center justify-between text-white text-xs font-medium"
            >
              {/* Left: Digital Clock matching Image 1 */}
              <div className="font-mono text-[11px] font-medium tracking-tight text-white/90 shrink-0">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
              </div>

              {/* Middle: Media ticker or INSANE branding */}
              {mediaPlaying.isPlaying ? (
                <div className="flex items-center gap-1.5 truncate max-w-[110px] px-1 text-[10px] text-white/80">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="truncate">{mediaPlaying.title}</span>
                  <div className="flex items-end gap-0.5 h-2 shrink-0">
                    <span className="w-0.5 bg-emerald-400 rounded-full animate-wave-1" />
                    <span className="w-0.5 bg-sky-400 rounded-full animate-wave-2" />
                    <span className="w-0.5 bg-purple-400 rounded-full animate-wave-3" />
                  </div>
                </div>
              ) : (
                <div className="text-[9px] tracking-widest font-bold text-white/40 uppercase">
                  INSANE
                </div>
              )}

              {/* Right: Green charging bolt (blinking when actively charging, static cyan when on bypass AC power, hidden when on battery) + Battery capsule with fill + percentage number matching Image 1 */}
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-white/90 shrink-0">
                {batteryInfo.charging ? (
                  <span title="Actively Charging">
                    <Zap className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400 animate-pulse" />
                  </span>
                ) : batteryInfo.plugged ? (
                  <span title="Smart Bypass AC Power (Plugged In)">
                    <Zap className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400" />
                  </span>
                ) : null}
                <div className="relative w-5 h-2.5 rounded-[3px] border border-white/50 p-[1px] flex items-center">
                  <div
                    className={`h-full rounded-[1px] ${
                      batteryInfo.charging
                        ? 'bg-emerald-400'
                        : batteryInfo.plugged
                        ? 'bg-cyan-400'
                        : batteryInfo.percent > 20
                        ? 'bg-emerald-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(Math.max(batteryInfo.percent, 10), 100)}%` }}
                  />
                  <div className="absolute -right-[3px] top-[2px] w-[2px] h-[4px] bg-white/50 rounded-r-[1px]" />
                </div>
                <span className="font-semibold text-white/95">{batteryInfo.percent}</span>
              </div>
            </motion.div>
          )}

          {/* 3. STATE: HORIZONTAL QUICK ISLAND DOCK (On Hover) */}
          {islandState === 'dock' && (
            <motion.div
              key="dock"
              initial={{ opacity: 0, scaleX: 0.8 }}
              animate={{ opacity: 1, scaleX: 1 }}
              exit={{ opacity: 0, scaleX: 0.8 }}
              className="w-full h-full px-2.5 flex items-center justify-between text-white"
            >
              {/* Left Logo & Clock */}
              <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-white/80">
                <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">INSANE</span>
                <span className="text-white/40">·</span>
                <span>{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
              </div>

              {/* Center Quick Action Buttons */}
              <div className="flex items-center gap-1 bg-white/10 p-0.5 rounded-lg border border-white/10">
                <button
                  onClick={() => handleOpenPopover('clipboard')}
                  className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-sky-300 transition"
                  title="Searchable Clipboard History"
                >
                  <Clipboard className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleOpenPopover('fileshelf')}
                  className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-yellow-300 transition"
                  title="File Parking Shelf (Drag & Drop)"
                >
                  <FolderDown className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleOpenPopover('apps')}
                  className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-emerald-300 transition"
                  title="Frequently Used Apps"
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleOpenPopover('notes')}
                  className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-purple-300 transition"
                  title="Quick Notes Scratchpad"
                >
                  <FileText className="w-3.5 h-3.5" />
                </button>
                {mediaPlaying.isPlaying && (
                  <button
                    onClick={() => handleOpenPopover('media')}
                    className="p-1 rounded-md bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition flex items-center gap-1"
                    title={mediaPlaying.title}
                  >
                    <Music className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => handleOpenDashboard('home')}
                  className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-white transition"
                  title="Expand Full Dashboard"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleOpenDashboard('settings')}
                  className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-white transition"
                  title="Personalization & Settings"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Right: Battery */}
              <div className="flex items-center gap-1 font-mono text-[11px] text-white/80 shrink-0">
                {batteryInfo.charging ? (
                  <Zap className="w-3 h-3 text-emerald-400 fill-emerald-400 animate-pulse" />
                ) : batteryInfo.plugged ? (
                  <Zap className="w-3 h-3 text-cyan-400 fill-cyan-400" />
                ) : null}
                <span>{batteryInfo.percent}%</span>
              </div>
            </motion.div>
          )}

          {/* 4. STATE: SPECIFIC TOOL POPOVER */}
          {islandState === 'popover' && (
            <motion.div
              key="popover"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="w-full h-full p-3 flex flex-col justify-between overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-2 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-white uppercase tracking-wider">
                    {activePopover === 'clipboard' && 'Clipboard History'}
                    {activePopover === 'fileshelf' && 'File Parking Shelf'}
                    {activePopover === 'apps' && 'Recent Applications'}
                    {activePopover === 'notes' && 'Quick Scratchpad'}
                    {activePopover === 'media' && 'Now Playing'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenDashboard(activePopover === 'notes' ? 'notes' : 'home')}
                    className="p-1 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition"
                    title="Open Full Dashboard"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleCloseToIdle}
                    className="p-1 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition"
                    title="Close"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto mt-2 pr-0.5">
                {activePopover === 'clipboard' && <ClipboardWidget />}
                {activePopover === 'fileshelf' && <FileShelfWidget />}
                {activePopover === 'apps' && <AppsWidget onClose={handleCloseToIdle} />}
                {activePopover === 'notes' && <NotesWidget />}
                {activePopover === 'media' && <MediaHub />}
              </div>
            </motion.div>
          )}

          {/* 5. STATE: EXPANDED FULL DASHBOARD (Matching Image 2) */}
          {islandState === 'expanded' && (
            <motion.div
              key="expanded"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full p-3.5 flex flex-col justify-between"
            >
              {/* Top Bar: Brand, Active Tab Info, Battery, Settings & Close matching Image 2 */}
              <div className="flex items-center justify-between pb-2 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400 font-bold text-xs">
                    I
                  </div>
                  <span className="font-bold text-sm tracking-wide text-white capitalize">{activeTab}</span>
                  <span className="text-white/30">|</span>
                  <span className="text-xs text-white/50 font-medium">
                    {currentTime.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Battery Pill */}
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 font-mono text-[11px] text-white/90">
                    <span>{batteryInfo.percent}%</span>
                    <div className="relative w-4 h-2 rounded-[2px] border border-white/40 p-[0.5px]">
                      <div
                        className={`h-full rounded-[1px] ${
                          batteryInfo.charging
                            ? 'bg-emerald-400'
                            : batteryInfo.plugged
                            ? 'bg-cyan-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{ width: `${batteryInfo.percent}%` }}
                      />
                    </div>
                    {batteryInfo.charging ? (
                      <Zap className="w-3 h-3 text-emerald-400 fill-emerald-400 animate-pulse" />
                    ) : batteryInfo.plugged ? (
                      <Zap className="w-3 h-3 text-cyan-400 fill-cyan-400" />
                    ) : null}
                  </div>

                  <button
                    onClick={() => setIsPinned(!isPinned)}
                    className={`p-1.5 rounded-lg border transition ${
                      isPinned
                        ? 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                        : 'border-white/10 bg-white/5 text-white/60 hover:text-white'
                    }`}
                    title={isPinned ? 'Unpin Dashboard (Auto-Collapses on mouse leave)' : 'Pin Dashboard Open'}
                  >
                    <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-amber-300' : ''}`} />
                  </button>

                  <button
                    onClick={() => setActiveTab('settings')}
                    className={`p-1.5 rounded-lg border transition ${
                      activeTab === 'settings'
                        ? 'bg-sky-500/20 text-sky-300 border-sky-400/30'
                        : 'border-white/10 bg-white/5 text-white/60 hover:text-white'
                    }`}
                    title="Settings & Personalization"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={handleCloseToIdle}
                    className="p-1.5 rounded-lg border border-white/10 bg-white/5 text-white/60 hover:text-white hover:bg-rose-500/20 hover:border-rose-400/30 transition"
                    title="Minimize Notch"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Main Content Area */}
              <div className="flex-1 overflow-y-auto my-2.5 pr-1">
                {activeTab === 'home' && <HomePanel />}
                {activeTab === 'launcher' && (
                  <CommandPalette
                    onClose={handleCloseToIdle}
                    onNavigateTab={(tab) => setActiveTab(tab as TabType)}
                  />
                )}
                {activeTab === 'system' && <SystemMonitorHub />}
                {activeTab === 'utilities' && <UtilitiesHub />}
                {activeTab === 'media' && <MediaHub />}
                {activeTab === 'notes' && <NotesWidget />}
                {activeTab === 'ai' && <AiHub />}
                {activeTab === 'connect' && <ConnectHub />}
                {activeTab === 'settings' && (
                  <SettingsPanel
                    settings={settings}
                    monitors={monitors}
                    onUpdateSettings={onUpdateSettings}
                  />
                )}
              </div>

              {/* Bottom Dock Navigation matching Image 2 */}
              <div className="pt-2 border-t border-white/10 shrink-0 flex items-center justify-center">
                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-2xl border border-white/10 max-w-full overflow-x-auto">
                  {[
                    { id: 'home', icon: Home, label: 'Home' },
                    { id: 'utilities', icon: Clipboard, label: 'Clipboard' },
                    { id: 'system', icon: Activity, label: 'System' },
                    { id: 'media', icon: Music, label: 'Media' },
                    { id: 'notes', icon: FileText, label: 'Notes' },
                    { id: 'ai', icon: Bot, label: 'AI' },
                    { id: 'connect', icon: Share2, label: 'Connect' },
                    { id: 'launcher', icon: Search, label: 'Launch' },
                    { id: 'settings', icon: Settings, label: 'Settings' },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as TabType)}
                        className={`relative p-2 rounded-xl transition ${
                          isActive
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                            : 'text-white/50 hover:text-white hover:bg-white/5 border border-transparent'
                        }`}
                        title={tab.label}
                      >
                        <Icon className="w-4 h-4" />
                        {isActive && (
                          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-sky-400" />
                        )}
                      </button>
                    );
                  })}
                  <div className="w-[1px] h-4 bg-white/10 mx-0.5" />
                  <button
                    onClick={handleCloseToIdle}
                    className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/5 transition"
                    title="Minimize"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

        </div>
      </motion.div>
    </div>
  );
};
