import { useState, useRef, useEffect, useCallback, type FC } from 'react';
import { motion } from 'framer-motion';
import { AppSettings, IslandAlert, IslandState, MonitorInfo, PopoverType, TabType, SystemActivityType, MediaMultiState } from '../types';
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
import { ConsoleTab } from './ConsoleTab';
import { EqualizerBars } from './EqualizerBars';
import { AssistantEyes, AssistantWave, AssistantWidgetChip } from './AssistantFace';
import { useBatterySync } from '../hooks/useBatterySync';
import { useInsaneBridge } from '../hooks/useInsaneBridge';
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
  Plug,
  CheckCheck,
  AlertTriangle,
  Volume2,
  VolumeX,
  Bell,
  Clock,
  Maximize2,
  Pin,
  X,
  Power,
  Sun,
  Mic,
  Camera,
  MapPin,
  Flame,
  Cpu,
  BookOpen,
  CheckCircle2,
  Trash2,
  Copy,
  Check,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ExternalLink,
  Radio,
  Tv,
  Disc,
  Terminal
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
  const assistant = useInsaneBridge();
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
  const [mediaMulti, setMediaMulti] = useState<MediaMultiState>({
    active_session_id: null,
    sessions: [],
    title: '',
    artist: '',
    album: '',
    is_playing: false,
    position_secs: 0,
    duration_secs: 180,
    source_app: 'Windows',
    available_sources: [],
  });
  const [isAudioActive, setIsAudioActive] = useState<boolean>(false);
  const isMouseInsideRef = useRef<boolean>(false);
  const [hoveredSessionId, setHoveredSessionId] = useState<string | null>(null);
  const [hoverDropdownLeft, setHoverDropdownLeft] = useState<number>(10);
  const [hoverScrubPosition, setHoverScrubPosition] = useState<number>(0);
  const [isHoverScrubbing, setIsHoverScrubbing] = useState<boolean>(false);
  const isHoverScrubbingRef = useRef<boolean>(false);
  const hoverScrubPositionRef = useRef<number>(0);
  const [hoverVolume, setHoverVolume] = useState<number>(75);
  const isHoverVolumeSlidingRef = useRef<boolean>(false);
  const hoverLeaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const volumeThrottleRef = useRef<NodeJS.Timeout | null>(null);

  // Active Persistent Privacy & System Indicators (Microphone, Camera, Location, USB)
  const [activePrivacyBadges, setActivePrivacyBadges] = useState<
    Array<{ capability: string; app_name: string; title: string }>
  >([]);

  // Dedicated Hardware HUD State for Physical Volume & Brightness Keys (With Anti-Flap Debounce)
  const [hardwareHud, setHardwareHud] = useState<{
    type: 'volume' | 'brightness';
    level: number;
    isMuted?: boolean;
  } | null>(null);
  const hardwareHudTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [batteryInfo, setBatteryInfo] = useState<{ percent: number; charging: boolean; plugged?: boolean }>({
    percent: 98,
    charging: true,
    plugged: true,
  });
  // Live power telemetry pushed by Battery Health Checker over the named pipe.
  const batterySync = useBatterySync();
  // The checker publishes the debounced "charging / bypassing / discharging"
  // verdict. Prefer it over the local hardware reading so the notch indicator
  // is exactly what the checker calculated; fall back when BHC is not running.
  const liveBattery = batterySync.payload;
  const batteryView = liveBattery
    ? {
        percent:
          liveBattery.soc_percent != null
            ? Math.round(liveBattery.soc_percent)
            : batteryInfo.percent,
        state: String(liveBattery.power_state),
        watts: Math.abs(liveBattery.wattage_w || 0),
        plugged: liveBattery.is_plugged_in,
      }
    : {
        percent: batteryInfo.percent,
        state: batteryInfo.charging
          ? 'charging'
          : batteryInfo.plugged
          ? 'ac_bypass'
          : 'discharging',
        watts: 0,
        plugged: !!batteryInfo.plugged,
      };
  const batteryIsCritical =
    batteryView.state === 'critical' ||
    (batteryView.state === 'discharging' && batteryView.percent <= 20);
  const batteryLabel =
    batteryView.state === 'charging'
      ? 'Charging'
      : batteryView.state === 'ac_bypass'
      ? 'AC bypass (adapter connected, not charging)'
      : batteryView.state === 'critical'
      ? 'Battery critical'
      : batteryView.state === 'no_battery'
      ? 'No battery detected'
      : batteryView.plugged
      ? 'Plugged in'
      : 'Discharging';
  const batteryTitle =
    `Battery Health Checker (${liveBattery ? 'live sync' : 'local fallback'}) · ` +
    `${batteryView.percent}% · ${batteryLabel}` +
    (batteryView.watts >= 0.05 ? ` · ${batteryView.watts.toFixed(1)} W` : '');
  const [activeActivity, setActiveActivity] = useState<{
    type: SystemActivityType;
    direction?: 'inside_to_outside' | 'outside_to_inside';
    level?: number;
    timestamp: number;
  } | null>(null);
  const [isDragOverNotch, setIsDragOverNotch] = useState(false);
  const [notificationInbox, setNotificationInbox] = useState<IslandAlert[]>([]);
  const [isInboxOpen, setIsInboxOpen] = useState(false);
  const [copiedInboxId, setCopiedInboxId] = useState<string | null>(null);
  const leaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const enterTimerRef = useRef<NodeJS.Timeout | null>(null);
  const activityTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Focus Mode state (synced globally from HomePanel)
  const [focusInfo, setFocusInfo] = useState<{ isRunning: boolean; seconds: number }>({
    isRunning: false,
    seconds: 25 * 60,
  });

  // Middle Zone: Alternates between Media and Focus timer every 15 seconds when both active
  const [middleCycleTab, setMiddleCycleTab] = useState<'media' | 'focus'>('media');

  // Shortcut state: FN key (or F8 / Pause) complete disappearance toggle
  const [isFnDisappeared, setIsFnDisappeared] = useState(false);

  const islandRef = useRef<HTMLDivElement | null>(null);

  // Active concurrent media sessions filter
  const activeMediaSessions = (mediaMulti.sessions || []).filter(
    (s) => s.is_playing || (s.title && s.title.trim().length > 0 && s.title !== 'No Media Playing')
  );
  const hasMultipleMedia = activeMediaSessions.length >= 2;
  const isMediaActive = activeMediaSessions.length > 0 || mediaPlaying.isPlaying || isAudioActive;

  // Geometric layout dimensions for strictly minimal OS window bounds (Zero invisible overhang!)
  const isBezel = (settings.notch_style || 'bezel') === 'bezel';
  const earSize = settings.ear_size ?? 12;
  const cornerRadius = settings.border_radius || 14;

  const hasAssistantWidget = Boolean(
    assistant.connected &&
      assistant.widgets &&
      (assistant.widgets.thermal?.alert ||
        assistant.widgets.timer ||
        assistant.widgets.alarm ||
        assistant.widgets.volume_pct !== undefined)
  );
  const hasAssistantStatus = Boolean(
    assistant.connected &&
      (assistant.state === 'acting' || assistant.state === 'error') &&
      assistant.statusText.trim().length > 0
  );
  const hasCenterChip =
    activePrivacyBadges.length > 0 ||
    focusInfo.isRunning ||
    mediaPlaying.isPlaying ||
    isAudioActive ||
    hasAssistantStatus ||
    hasAssistantWidget;

  const baseIdleWidth = Math.max(220, settings.notch_width || 220);
  const lockedIdleHeight = Math.max(28, Math.min(44, settings.notch_height || 32));
  const idleNotchWidth = assistant.connected
    ? hasCenterChip
      ? Math.max(baseIdleWidth, 356)
      : Math.max(baseIdleWidth, 304)
    : hasCenterChip
    ? Math.max(baseIdleWidth, 296)
    : baseIdleWidth;

  // Generous transparent window bounds (minimum 520x72) so bezel ears, neon glow,
  // and connected AssistantEyes/AssistantWave never clip against Tauri window edges.
  const idleWinWidth = Math.max(
    520,
    Math.round(Math.max(idleNotchWidth, 360) + (isBezel ? 2 * earSize : 0) + 64)
  );
  const idleWinHeight = Math.max(72, Math.round(lockedIdleHeight + 28));
  const dockWinWidth = hasMultipleMedia ? 580 : isMediaActive ? 560 : 488;
  const dockWinHeight = 48;

  // Inline assistant face (eyes + 5-bar wave) renders inside the existing idle
  // bar whenever the Python bridge is connected; it never resizes or replaces it.

  // Check if user is actively focused on typing (Notepad, Notes, Checklist, Search inputs)
  const isTypingActive = useCallback(() => {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    if (!active) return false;
    const tag = active.tagName.toLowerCase();
    return tag === 'textarea' || tag === 'input' || (active as HTMLElement).isContentEditable;
  }, []);

  // Synchronize OS Window Size to strictly match current Island state (Zero transparent overhang!)
  const applyWindowSize = useCallback(async (width: number, height: number) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('set_window_size', { width: Math.round(width), height: Math.round(height) });
      } catch (e) {
        console.warn('Failed to resize window:', e);
      }
    }
  }, []);

  const updateWindowSize = useCallback(async (width: number, height: number) => {
    await applyWindowSize(width, height);
  }, [applyWindowSize]);

  // Close back to idle (reset OS window to exact minimal resting notch bounds)
  const handleCloseToIdle = useCallback(async () => {
    console.info('[Island] State transition -> idle');
    setIslandState('idle');
    setActivePopover(null);
    await updateWindowSize(idleWinWidth, idleWinHeight);
  }, [idleWinWidth, idleWinHeight, updateWindowSize]);

  // Ensure window stays at the minimal resting notch bounds while idle.
  useEffect(() => {
    if (islandState === 'idle') {
      updateWindowSize(idleWinWidth, idleWinHeight);
    }
  }, [islandState, idleWinWidth, idleWinHeight, updateWindowSize]);

  // Auto-collapse and shrink window when user clicks or focuses any other window
  useEffect(() => {
    const handleWindowBlur = () => {
      if (isTypingActive() || isHoverVolumeSlidingRef.current || isHoverScrubbingRef.current) return;
      if (islandState === 'expanded' || islandState === 'popover' || islandState === 'dock') {
        handleCloseToIdle();
      }
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => window.removeEventListener('blur', handleWindowBlur);
  }, [islandState, handleCloseToIdle, isTypingActive]);

  // Live Clock update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Listen for Focus Mode sync event from HomePanel and Windows Native Focus Sessions
  useEffect(() => {
    const handleFocusSync = (e: Event) => {
      const custom = e as CustomEvent<{ isRunning: boolean; seconds: number }>;
      if (custom.detail) {
        setFocusInfo(custom.detail);
      }
    };
    window.addEventListener('focus-timer-sync', handleFocusSync);

    let unlistenFocus: (() => void) | undefined;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<boolean>('windows-focus-changed', (event) => {
          const isFocus = event.payload;
          setFocusInfo((prev) => ({
            isRunning: isFocus,
            seconds: isFocus ? (prev.seconds > 0 ? prev.seconds : 25 * 60) : 25 * 60,
          }));
        }).then((u) => { unlistenFocus = u; });
      }).catch(() => {});
    }

    return () => {
      window.removeEventListener('focus-timer-sync', handleFocusSync);
      if (unlistenFocus) unlistenFocus();
    };
  }, []);

  // Real-time Global Countdown for Focus Session in Notch
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (focusInfo.isRunning) {
      timer = setInterval(() => {
        setFocusInfo((prev) => {
          if (!prev.isRunning) return prev;
          if (prev.seconds <= 1) {
            return { isRunning: false, seconds: 0 };
          }
          return { ...prev, seconds: prev.seconds - 1 };
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [focusInfo.isRunning]);

  // Middle Zone Alternating Cycle: Every 15 seconds between Media & Focus timer
  useEffect(() => {
    if (!focusInfo.isRunning || !mediaPlaying.isPlaying) return;
    const interval = setInterval(() => {
      setMiddleCycleTab((prev) => (prev === 'media' ? 'focus' : 'media'));
    }, 15000);
    return () => clearInterval(interval);
  }, [focusInfo.isRunning, mediaPlaying.isPlaying]);

  // Global dragover & drop handler to prevent cursor blocking (circle-with-slash) anywhere on the window
  useEffect(() => {
    const handleDragPrevent = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };
    window.addEventListener('dragover', handleDragPrevent);
    window.addEventListener('dragenter', handleDragPrevent);
    return () => {
      window.removeEventListener('dragover', handleDragPrevent);
      window.removeEventListener('dragenter', handleDragPrevent);
    };
  }, []);

  // Global Keyboard shortcut listener for FN / F8 / F6 / Pause / ScrollLock / Ctrl+Alt+H complete disappearance toggle
  useEffect(() => {
    const handleFnToggle = (e: KeyboardEvent) => {
      if (
        e.key === 'Fn' ||
        e.key === 'F8' ||
        e.key === 'F6' ||
        e.code === 'Pause' ||
        e.code === 'ScrollLock' ||
        (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'h')
      ) {
        setIsFnDisappeared((prev) => {
          const next = !prev;
          setIgnoreCursorEvents(next).catch(() => {});
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleFnToggle);
    return () => window.removeEventListener('keydown', handleFnToggle);
  }, [setIgnoreCursorEvents]);

  // Central alert processor (handles both local custom DOM events and Tauri IPC events)
  const processAlert = async (alert: IslandAlert) => {
    console.info(`[Island] Alert (${alert.type}): ${alert.title}${alert.subtitle ? ` — ${alert.subtitle}` : ''}`);
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/core').then(({ invoke }) => {
        invoke('log_debug', { msg: `[FRONTEND-ALERT] id=${alert.id} type=${alert.type} title=${alert.title}` });
      }).catch(() => {});
    }
    setActiveAlert(alert);
    setNotificationInbox((prev) => [alert, ...prev.filter((a) => a.id !== alert.id).slice(0, 49)]);

    const alertLen = Math.max(alert.title?.length || 0, alert.subtitle?.length || 0);
    const alertW = Math.min(Math.max(380, 280 + alertLen * 5), 520) + (isBezel ? 2 * earSize : 0) + 16;
    await updateWindowSize(alertW, 54);
    setIslandState('alert');

    // Context-aware lighting & activity indicators
    if (alert.direction) {
      setActiveActivity({
        type: alert.type as SystemActivityType,
        direction: alert.direction,
        level: alert.level,
        timestamp: Date.now(),
      });
    } else if (
      alert.type === 'microphone' ||
      alert.type === 'camera' ||
      alert.type === 'location' ||
      alert.type === 'thermal_warning' ||
      alert.type === 'cpu_alert' ||
      alert.type === 'gpu_alert' ||
      alert.type === 'download' ||
      alert.type === 'download_complete' ||
      alert.type === 'quick_note'
    ) {
      setActiveActivity({
        type: alert.type as SystemActivityType,
        direction: alert.direction || 'inside_to_outside',
        timestamp: Date.now(),
      });
    }

    if (activityTimerRef.current) clearTimeout(activityTimerRef.current);
    activityTimerRef.current = setTimeout(() => {
      setActiveActivity((curr) => (curr?.type === alert.type ? null : curr));
    }, alert.durationMs || 4500);

    setTimeout(() => {
      setActiveAlert((curr) => (curr?.id === alert.id ? null : curr));
      setIslandState((prev) => {
        if (prev === 'alert') {
          updateWindowSize(idleWinWidth, idleWinHeight);
          return 'idle';
        }
        return prev;
      });
    }, alert.durationMs || 4500);
  };

  // Real-time Event Listener for Dynamic Island Alerts & Unified Activity Engine (Features 1, 4, 6, 8)
  useEffect(() => {
    // 1. In-process DOM Custom Event listener for instant notification reaction
    const handleLocalAlert = (e: Event) => {
      const custom = e as CustomEvent<IslandAlert>;
      if (custom.detail) {
        processAlert(custom.detail);
      }
    };
    window.addEventListener('island-alert-local', handleLocalAlert);

    // 1b. In-process DOM Custom Event listener for instant privacy indicator reaction (Mic, Camera, Location)
    const handleLocalPrivacy = (e: Event) => {
      const custom = e as CustomEvent<{ capability: string; status: string }>;
      if (custom.detail) {
        const { capability, status } = custom.detail;
        if (status === 'active') {
          setActiveActivity({
            type: capability as SystemActivityType,
            timestamp: Date.now(),
          });
          setTimeout(() => {
            setActiveActivity((curr) => (curr?.type === capability ? null : curr));
          }, 5000);
        } else {
          setActiveActivity((curr) => (curr?.type === capability ? null : curr));
        }
      }
    };
    window.addEventListener('privacy-activity-local', handleLocalPrivacy);

    let unlistenAlert: (() => void) | undefined;
    let unlistenVolume: (() => void) | undefined;
    let unlistenBrightness: (() => void) | undefined;
    let unlistenPrivacy: (() => void) | undefined;
    let unlistenDownload: (() => void) | undefined;
    let unlistenDragDrop: (() => void) | undefined;

    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      // 1b. Pre-populate currently active privacy & system indicators
      import('@tauri-apps/api/core').then(({ invoke }) => {
        invoke<Array<{ capability: string; app_name: string; title: string; status: string }>>(
          'get_active_privacy_indicators'
        ).then((indicators) => {
          if (indicators && indicators.length > 0) {
            setActivePrivacyBadges(
              indicators
                .filter((i) => i.status === 'active')
                .map((i) => ({ capability: i.capability, app_name: i.app_name, title: i.title }))
            );
          }
        }).catch(() => {});
      }).catch(() => {});

      // 1c. Top-level Tauri Native Drag-Drop Bridge for parking files
      import('@tauri-apps/api/webview').then(({ getCurrentWebview }) => {
        getCurrentWebview().onDragDropEvent((event) => {
          const payload = event.payload;
          if (payload.type === 'enter' || payload.type === 'over') {
            setIsDragOverNotch(true);
          } else if (payload.type === 'leave') {
            setIsDragOverNotch(false);
          } else if (payload.type === 'drop') {
            setIsDragOverNotch(false);
            if (payload.paths && payload.paths.length > 0) {
              try {
                let existing: any[] = [];
                try {
                  const saved = localStorage.getItem('insane_notch_fileshelf');
                  if (saved) existing = JSON.parse(saved);
                } catch {}

                const newItems = payload.paths.map((filePath: string) => {
                  const parts = filePath.split(/[/\\]/);
                  const name = parts[parts.length - 1] || 'File';
                  const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : 'file';
                  return {
                    id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                    name,
                    path: filePath,
                    size: 'Ready',
                    type: ext || 'file',
                  };
                });

                localStorage.setItem('insane_notch_fileshelf', JSON.stringify([...newItems, ...existing]));
                window.dispatchEvent(new CustomEvent('fileshelf-refresh'));

                const count = payload.paths.length;
                processAlert({
                  id: `file-parked-${Date.now()}`,
                  type: 'download_complete',
                  title: count === 1 ? 'File Parked to Shelf' : `${count} Files Parked`,
                  subtitle: newItems[0]?.name || '',
                  icon: 'FolderDown',
                  direction: 'outside_to_inside',
                  durationMs: 3000,
                });
              } catch (err) {
                console.error('Failed to park dropped files:', err);
              }
            }
          }
        }).then((u) => { unlistenDragDrop = u; });
      }).catch(() => {});

      import('@tauri-apps/api/event').then(({ listen }) => {
        // 2. Tauri IPC Island Alert Listener
        listen<IslandAlert>('island-alert', (event) => {
          const alert = event.payload;
          if (alert.type === 'charging' || alert.type === 'battery') {
            import('@tauri-apps/api/core').then(({ invoke }) => {
              invoke<any>('get_system_metrics').then((metrics) => {
                if (metrics) {
                  setBatteryInfo({
                    percent: metrics.battery_percent ?? 98,
                    charging: metrics.battery_charging,
                    plugged: metrics.battery_plugged,
                  });
                }
              }).catch(() => {});
            }).catch(() => {});
          }
          processAlert(alert);
        }).then((u) => {
          unlistenAlert = u;
        }).catch(() => {});

        // 2. Real-Time Volume Directional Lighting & Hardware HUD (Anti-Flap Debounce 2200ms)
        listen<{ level: number; is_muted: boolean; direction: 'inside_to_outside' | 'outside_to_inside'; delta: number }>(
          'volume-changed',
          (event) => {
            const { level, is_muted, direction, delta } = event.payload;
            setHoverVolume(level);
            setActiveActivity({
              type: delta >= 0 ? 'volume_up' : 'volume_down',
              direction,
              level,
              timestamp: Date.now(),
            });
            if (activityTimerRef.current) clearTimeout(activityTimerRef.current);
            activityTimerRef.current = setTimeout(() => {
              setActiveActivity(null);
            }, 2200);

            // Trigger Sleek Hardware HUD Pill inside Notch (Stable, zero vertical jumping!)
            if (hardwareHudTimerRef.current) clearTimeout(hardwareHudTimerRef.current);
            setHardwareHud({
              type: 'volume',
              level,
              isMuted: is_muted,
            });
            const hudWidth = Math.round(280 + (isBezel ? 2 * earSize : 0) + 12);
            updateWindowSize(hudWidth, idleWinHeight);

            hardwareHudTimerRef.current = setTimeout(() => {
              setHardwareHud(null);
              if (islandState === 'idle') {
                updateWindowSize(idleWinWidth, idleWinHeight);
              }
            }, 2200);
          }
        ).then((u) => {
          unlistenVolume = u;
        }).catch(() => {});

        // 3. Real-Time Brightness Directional Lighting & Hardware HUD (Anti-Flap Debounce 2200ms)
        listen<{ level: number; direction: 'inside_to_outside' | 'outside_to_inside'; delta: number }>(
          'brightness-changed',
          (event) => {
            const { level, direction, delta } = event.payload;
            setActiveActivity({
              type: delta >= 0 ? 'brightness_up' : 'brightness_down',
              direction,
              level,
              timestamp: Date.now(),
            });
            if (activityTimerRef.current) clearTimeout(activityTimerRef.current);
            activityTimerRef.current = setTimeout(() => {
              setActiveActivity(null);
            }, 2200);

            // Trigger Sleek Hardware HUD Pill inside Notch
            if (hardwareHudTimerRef.current) clearTimeout(hardwareHudTimerRef.current);
            setHardwareHud({
              type: 'brightness',
              level,
            });
            const hudWidth = Math.round(280 + (isBezel ? 2 * earSize : 0) + 12);
            updateWindowSize(hudWidth, idleWinHeight);

            hardwareHudTimerRef.current = setTimeout(() => {
              setHardwareHud(null);
              if (islandState === 'idle') {
                updateWindowSize(idleWinWidth, idleWinHeight);
              }
            }, 2200);
          }
        ).then((u) => {
          unlistenBrightness = u;
        }).catch(() => {});

        // 4. Real-Time Privacy Activity (Microphone, Camera, Location, USB)
        listen<{ capability: string; status: string; app_name: string; title: string; subtitle: string; timestamp_ms: number }>(
          'privacy-activity',
          (event) => {
            const { capability, status, app_name, title } = event.payload;
            console.info(`[Privacy] ${capability} ${status} (${app_name})`);
            if (status === 'active') {
              setActivePrivacyBadges((prev) => {
                const filtered = prev.filter((b) => b.capability !== capability || b.app_name !== app_name);
                return [...filtered, { capability, app_name, title }];
              });
              setActiveActivity({
                type: capability as SystemActivityType,
                timestamp: Date.now(),
              });
            } else {
              setActivePrivacyBadges((prev) =>
                prev.filter((b) => !(b.capability === capability && (b.app_name === app_name || !app_name)))
              );
              setActiveActivity((curr) => (curr?.type === capability ? null : curr));
            }
          }
        ).then((u) => {
          unlistenPrivacy = u;
        }).catch(() => {});

        // 5. Real-Time Download Activity (Feature 6)
        listen<{ status: string; file_name: string; bytes_downloaded: number; app_name: string; title: string; subtitle: string }>(
          'download-activity',
          (event) => {
            const { status, file_name } = event.payload;
            console.info(`[Download] ${status}: ${file_name || 'file'}`);
            if (status === 'started') {
              setActiveActivity({
                type: 'download',
                timestamp: Date.now(),
              });
            } else if (status === 'completed') {
              setActiveActivity({
                type: 'download_complete',
                timestamp: Date.now(),
              });
              setTimeout(() => {
                setActiveActivity((curr) => curr?.type === 'download_complete' ? null : curr);
              }, 3000);
            }
          }
        ).then((u) => {
          unlistenDownload = u;
        }).catch(() => {});
      }).catch(() => {});
    }

    return () => {
      window.removeEventListener('island-alert-local', handleLocalAlert);
      window.removeEventListener('privacy-activity-local', handleLocalPrivacy);
      if (unlistenAlert) unlistenAlert();
      if (unlistenVolume) unlistenVolume();
      if (unlistenBrightness) unlistenBrightness();
      if (unlistenPrivacy) unlistenPrivacy();
      if (unlistenDownload) unlistenDownload();
      if (unlistenDragDrop) unlistenDragDrop();
    };
  }, []);

  // Real-time Event-Driven GSMTC & Audio Telemetry Engine (Eliminating Polling!)
  useEffect(() => {
    let unlistenMedia: (() => void) | undefined;
    let unlistenVisualizer: (() => void) | undefined;
    let active = true;

    async function initListeners() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const { listen } = await import('@tauri-apps/api/event');

          // Initial state load
          const media = await invoke<MediaMultiState>('get_media_state');
          if (media && active) {
            setMediaMulti(media);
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

          const metrics = await invoke<any>('get_system_metrics');
          if (metrics && active) {
            setBatteryInfo({
              percent: metrics.battery_percent ?? 98,
              charging: metrics.battery_charging,
              plugged: metrics.battery_plugged,
            });
          }

          // GSMTC WinRT push updates
          unlistenMedia = await listen<MediaMultiState>('media-state-changed', (event) => {
            if (!active) return;
            const m = event.payload;
            setMediaMulti(m);
            setMediaPlaying({
              isPlaying: Boolean(
                m.is_playing &&
                m.title &&
                m.title.trim().length > 0 &&
                m.title !== 'No Media Playing'
              ),
              title: m.title || '',
              artist: m.artist || '',
              source: m.source_app || '',
            });
          });

          // WASAPI audio active stream (low-frequency state transition)
          unlistenVisualizer = await listen<boolean>('audio-active-changed', (event) => {
            if (!active) return;
            setIsAudioActive(event.payload);
          });
        } catch (e) {
          console.warn('Real-time listeners setup error:', e);
        }
      }
    }

    initListeners();

    // Gentle hardware poll (every 5 seconds, < 0.05% CPU)
    const metricsTimer = setInterval(async () => {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const metrics = await invoke<any>('get_system_metrics');
          if (metrics && active) {
            setBatteryInfo({
              percent: metrics.battery_percent ?? 98,
              charging: metrics.battery_charging,
              plugged: metrics.battery_plugged,
            });
          }
        } catch {}
      }
    }, 5000);

    return () => {
      active = false;
      clearInterval(metricsTimer);
      if (unlistenMedia) unlistenMedia();
      if (unlistenVisualizer) unlistenVisualizer();
    };
  }, []);

  // Global Ctrl+K listener to trigger Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIslandState('expanded');
        setActiveTab('launcher');
        updateWindowSize(660, 500);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [updateWindowSize]);

  // Global Escape key listener to close expanded dashboard or popover
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (islandState === 'expanded' || islandState === 'popover') {
          handleCloseToIdle();
        }
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [islandState, handleCloseToIdle]);

  // Fullscreen Auto-Hide state (smoothly animated without unmounting)
  const isHiddenByFullscreen = Boolean(settings.fullscreen_autohide && isFullscreen);

  // Mouse Enter: expand to Horizontal Quick Island Dock with 140ms debounce to prevent flick expansion
  const handleMouseEnter = () => {
    isMouseInsideRef.current = true;
    if (isFnDisappeared || isHiddenByFullscreen) return;
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (enterTimerRef.current) {
      clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }

    // Debounce delay: cursor must linger on notch body to open dock
    enterTimerRef.current = setTimeout(async () => {
      // Must STILL be hovering inside
      if (!isMouseInsideRef.current) return;
      if (islandState === 'idle' || islandState === 'alert') {
        await updateWindowSize(dockWinWidth, dockWinHeight);
        if (isMouseInsideRef.current) {
          setIslandState('dock');
        } else {
          // Cursor exited during async window resize - revert immediately
          await updateWindowSize(idleWinWidth, idleWinHeight);
          setIslandState('idle');
        }
      }
    }, 140);
  };

  // Mouse Leave: NEVER collapse while user is writing/typing; NEVER collapse full dashboard on cursor exit
  const handleMouseLeave = () => {
    isMouseInsideRef.current = false;
    if (enterTimerRef.current) {
      clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }

    // 1. Guard: If user is actively typing in Notepad / Notes / search, or sliding volume/scrubber, do NOT minimize!
    if (isTypingActive() || isHoverVolumeSlidingRef.current || isHoverScrubbingRef.current) return;

    // 2. Guard: Full Expanded Dashboard or Tool Popover stays open until clicked outside or closed explicitly
    if (islandState === 'expanded' || islandState === 'popover') {
      return;
    }

    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }

    // 3. Small Quick Dock auto-collapses smoothly and immediately shrinks OS window
    leaveTimerRef.current = setTimeout(async () => {
      if (isMouseInsideRef.current || isTypingActive() || isHoverVolumeSlidingRef.current || isHoverScrubbingRef.current) return;
      setIslandState('idle');
      setActivePopover(null);
      await updateWindowSize(idleWinWidth, idleWinHeight);
    }, settings.auto_collapse_ms || 100);
  };

  // Document-level mouse leave safety net: ensures notch collapses if cursor leaves window bounds
  useEffect(() => {
    const handleDocumentMouseLeave = (e: MouseEvent) => {
      if (!e.relatedTarget && (e.clientY <= 0 || e.clientX <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight)) {
        isMouseInsideRef.current = false;
        if (enterTimerRef.current) {
          clearTimeout(enterTimerRef.current);
          enterTimerRef.current = null;
        }
        if (islandState === 'dock' && !isTypingActive() && !isHoverVolumeSlidingRef.current && !isHoverScrubbingRef.current) {
          setIslandState('idle');
          setActivePopover(null);
          updateWindowSize(idleWinWidth, idleWinHeight);
        }
      }
    };

    document.addEventListener('mouseleave', handleDocumentMouseLeave);
    return () => document.removeEventListener('mouseleave', handleDocumentMouseLeave);
  }, [islandState, idleWinWidth, idleWinHeight, isTypingActive, updateWindowSize]);

  // Backdrop click handler: Closes expanded/popover when clicking empty space outside the notch
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && (islandState === 'expanded' || islandState === 'popover')) {
      if (!isTypingActive()) {
        handleCloseToIdle();
      }
    }
  };

  // Open specific popover (resize OS window to fit popover cleanly)
  const handleOpenPopover = async (type: PopoverType) => {
    console.info(`[Island] State transition -> popover (${type})`);
    setActivePopover(type);
    let height = 360;
    let popoverWidth = 420;
    if (type === 'clipboard') { height = 420; popoverWidth = 460; }
    else if (type === 'fileshelf') { height = 300; popoverWidth = 440; }
    else if (type === 'apps') { height = 240; popoverWidth = 380; }
    else if (type === 'notes') { height = 340; popoverWidth = 420; }
    else if (type === 'media') { height = 260; popoverWidth = 420; }

    await updateWindowSize(popoverWidth, height);
    setIslandState('popover');
  };

  // Open full expanded dashboard
  const handleOpenDashboard = async (tab: TabType = 'home') => {
    console.info(`[Island] State transition -> expanded (tab=${tab})`);
    setActiveTab(tab);
    setActivePopover(null);
    await updateWindowSize(660, 500);
    setIslandState('expanded');
  };

  // Source icon resolver
  const getSourceIcon = (source: string) => {
    const lower = (source || '').toLowerCase();
    if (lower.includes('spotify')) return <Disc className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    if (lower.includes('chrome') || lower.includes('edge') || lower.includes('brave') || lower.includes('firefox'))
      return <Radio className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    if (lower.includes('youtube')) return <Tv className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
    return <Music className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
  };

  const formatTimeSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Localized Hover Context Handlers
  const handleContainerHover = (sessionId: string, e?: React.MouseEvent) => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    setHoveredSessionId(sessionId);
    const sess = mediaMulti.sessions.find((s) => s.session_id === sessionId);
    if (sess && typeof sess.volume === 'number' && sess.volume < 100) {
      setHoverVolume(sess.volume);
    } else {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        import('@tauri-apps/api/core').then(({ invoke }) => {
          invoke<[number, boolean]>('get_system_volume').then(([vol]) => {
            setHoverVolume(vol);
          }).catch(() => {
            if (sess && typeof sess.volume === 'number') setHoverVolume(sess.volume);
          });
        }).catch(() => {});
      } else if (sess && typeof sess.volume === 'number') {
        setHoverVolume(sess.volume);
      }
    }
    if (e?.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      const islandRect = islandRef.current?.getBoundingClientRect();
      if (islandRect) {
        const offset = rect.left - islandRect.left;
        setHoverDropdownLeft(Math.min(Math.max(8, offset), (currentWidth || 520) - 328));
      }
    }
  };

  const handleContainerLeave = () => {
    if (isHoverVolumeSlidingRef.current || isHoverScrubbingRef.current) return;
    if (hoverLeaveTimerRef.current) clearTimeout(hoverLeaveTimerRef.current);
    hoverLeaveTimerRef.current = setTimeout(() => {
      if (isHoverVolumeSlidingRef.current || isHoverScrubbingRef.current) return;
      setHoveredSessionId(null);
    }, 220);
  };

  const handleDropdownMouseEnter = () => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  };

  const handleDropdownMouseLeave = () => {
    if (isHoverVolumeSlidingRef.current || isHoverScrubbingRef.current) return;
    handleContainerLeave();
  };

  // Synchronize OS window height during localized hover expansion
  useEffect(() => {
    if (islandState === 'dock') {
      const targetH = hoveredSessionId ? 215 : dockWinHeight;
      updateWindowSize(dockWinWidth, targetH);
    }
  }, [hoveredSessionId, islandState, dockWinWidth, dockWinHeight, updateWindowSize]);

  // Sync hoverScrubPosition with active session position when user is not actively scrubbing
  useEffect(() => {
    if (!isHoverScrubbing) {
      const sess = mediaMulti.sessions.find((s) => s.session_id === hoveredSessionId) || activeMediaSessions[0];
      if (sess) {
        setHoverScrubPosition(sess.position_secs);
        hoverScrubPositionRef.current = sess.position_secs;
      }
    }
  }, [mediaMulti.sessions, hoveredSessionId, isHoverScrubbing, activeMediaSessions]);

  // Smooth local progression every 1 second when media is playing
  useEffect(() => {
    if (!mediaPlaying.isPlaying || isHoverScrubbing) return;
    const ticker = setInterval(() => {
      setMediaMulti((prev) => {
        if (!prev.is_playing) return prev;
        const dur = Math.max(prev.duration_secs || 180, 1);
        if (prev.position_secs >= dur) return prev;
        return {
          ...prev,
          position_secs: prev.position_secs + 1,
          sessions: prev.sessions.map((s) =>
            s.is_playing && s.position_secs < (s.duration_secs || 180)
              ? { ...s, position_secs: s.position_secs + 1 }
              : s
          ),
        };
      });
    }, 1000);
    return () => clearInterval(ticker);
  }, [mediaPlaying.isPlaying, isHoverScrubbing]);

  // Per-session control commands
  const handleSessionPlayPause = async (sessionId?: string | null, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const targetId = sessionId || mediaMulti.active_session_id;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('media_play_pause', { sessionId: targetId });
      } catch {}
    } else {
      setMediaPlaying((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
    }
  };

  const handleSessionNext = async (sessionId?: string | null, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const targetId = sessionId || mediaMulti.active_session_id;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('media_next', { sessionId: targetId });
      } catch {}
    }
  };

  const handleSessionPrevious = async (sessionId?: string | null, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const targetId = sessionId || mediaMulti.active_session_id;
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('media_previous', { sessionId: targetId });
      } catch {}
    }
  };

  const handleHoverSeekCommit = async (sessionId: string, targetPos?: number) => {
    setIsHoverScrubbing(false);
    isHoverScrubbingRef.current = false;
    const posToSeek = Math.round(targetPos !== undefined ? targetPos : hoverScrubPosition);
    setMediaMulti((prev) => ({
      ...prev,
      position_secs: posToSeek,
      sessions: prev.sessions.map((s) =>
        s.session_id === sessionId ? { ...s, position_secs: posToSeek } : s
      ),
    }));
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('media_seek', {
          sessionId,
          positionSecs: posToSeek,
        });
      } catch {}
    }
  };

  const handleHoverPointerDown = (e: React.PointerEvent<HTMLInputElement>, totalDur: number) => {
    setIsHoverScrubbing(true);
    isHoverScrubbingRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const newPos = Math.round(ratio * totalDur);
    setHoverScrubPosition(newPos);
    hoverScrubPositionRef.current = newPos;
  };

  const handleHoverSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setHoverScrubPosition(val);
    hoverScrubPositionRef.current = val;
  };

  // Global pointerup listener for hover scrubber & volume slider (catches pointer releases anywhere)
  useEffect(() => {
    const handleGlobalHoverPointerUp = () => {
      if (isHoverVolumeSlidingRef.current) {
        isHoverVolumeSlidingRef.current = false;
      }
      if (isHoverScrubbingRef.current) {
        isHoverScrubbingRef.current = false;
        setIsHoverScrubbing(false);
        const targetSessionId = hoveredSessionId || mediaMulti.active_session_id;
        if (targetSessionId) {
          handleHoverSeekCommit(targetSessionId, hoverScrubPositionRef.current);
        }
      }
    };
    window.addEventListener('pointerup', handleGlobalHoverPointerUp);
    return () => window.removeEventListener('pointerup', handleGlobalHoverPointerUp);
  }, [hoveredSessionId, mediaMulti.active_session_id]);

  const handleHoverVolumeChange = (newVol: number, sessionId: string) => {
    setHoverVolume(newVol);
    if (volumeThrottleRef.current) clearTimeout(volumeThrottleRef.current);
    volumeThrottleRef.current = setTimeout(async () => {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('media_set_volume', {
            sessionId,
            volume: Math.round(newVol),
          });
        } catch {}
      }
    }, 40);
  };

  const handleSourceSelect = async (sourceApp: string) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('media_switch_source', { source: sourceApp });
      } catch {}
    }
  };

  // Media playback controls for Minimal Dashboard Hover Dock
  const handleMediaPlayPause = async (e?: React.MouseEvent) => {
    await handleSessionPlayPause(mediaMulti.active_session_id, e);
  };

  const handleMediaNext = async (e?: React.MouseEvent) => {
    await handleSessionNext(mediaMulti.active_session_id, e);
  };

  const handleMediaPrevious = async (e?: React.MouseEvent) => {
    await handleSessionPrevious(mediaMulti.active_session_id, e);
  };

  // Theme Class Resolver
  const getThemeClasses = () => {
    switch (settings.theme) {
      case 'liquid_glass':
        return 'bg-gradient-to-b from-white/[0.28] via-white/[0.12] to-sky-950/[0.30] backdrop-blur-3xl border border-white/50 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.7),inset_0_-1px_1px_rgba(255,255,255,0.2),0_16px_50px_rgba(0,0,0,0.35)]';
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
      case 'aurora':
        return 'bg-[conic-gradient(from_0deg,#10b981_0deg,#06b6d4_90deg,#6366f1_180deg,#10b981_270deg,#10b981_360deg)]';
      case 'cyberpunk':
        return 'bg-[conic-gradient(from_0deg,#ff007f_0deg,#00f0ff_120deg,#ffe600_240deg,#ff007f_360deg)]';
      case 'cosmic_violet':
        return 'bg-[conic-gradient(from_0deg,#7c3aed_0deg,#c084fc_90deg,#38bdf8_180deg,#8b5cf6_270deg,#7c3aed_360deg)]';
      case 'solar_fire':
        return 'bg-[conic-gradient(from_0deg,#f59e0b_0deg,#ef4444_90deg,#ea580c_180deg,#f97316_270deg,#f59e0b_360deg)]';
      case 'white':
        return 'bg-[conic-gradient(from_0deg,rgba(255,255,255,0.8)_0deg,rgba(255,255,255,0.2)_180deg,rgba(255,255,255,0.8)_360deg)]';
      case 'custom':
        return `bg-[conic-gradient(from_0deg,${settings.neon_primary_color || '#00f0ff'}_0deg,${settings.neon_secondary_color || '#ff007f'}_180deg,${settings.neon_primary_color || '#00f0ff'}_360deg)]`;
      case 'off':
        return 'hidden';
      case 'rainbow':
      default:
        return 'bg-[conic-gradient(from_0deg,#38bdf8_0deg,#a855f7_90deg,#ec4899_180deg,#10b981_270deg,#38bdf8_360deg)]';
    }
  };

  // Typography font family resolver
  const getFontFamilyStyle = () => {
    switch (settings.font_family) {
      case 'system':
        return '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      case 'orbitron':
        return '"Orbitron", "Copperplate", "Arial Black", sans-serif';
      case 'inter':
        return '"Inter", -apple-system, sans-serif';
      case 'serif':
        return 'Georgia, Cambria, "Times New Roman", serif';
      case 'mono':
      default:
        return '"SF Mono", "JetBrains Mono", Consolas, "Fira Code", monospace';
    }
  };

  const getActivityColors = () => {
    if (!activeActivity) return null;
    switch (activeActivity.type) {
      case 'volume_up':
      case 'volume_down':
        return {
          primary: '#00e5ff',
          secondary: '#0070f3',
          glow: 'rgba(0, 229, 255, 0.85)',
        };
      case 'brightness_up':
      case 'brightness_down':
        return {
          primary: '#ffb703',
          secondary: '#fb8500',
          glow: 'rgba(255, 183, 3, 0.85)',
        };
      case 'microphone':
        return {
          primary: '#ff9f0a',
          secondary: '#ff453a',
          glow: 'rgba(255, 159, 10, 0.9)',
        };
      case 'camera':
        return {
          primary: '#30d158',
          secondary: '#00ff88',
          glow: 'rgba(48, 209, 88, 0.9)',
        };
      case 'location':
        return {
          primary: '#5e5ce6',
          secondary: '#00e5ff',
          glow: 'rgba(94, 92, 230, 0.9)',
        };
      case 'download':
        return {
          primary: '#0a84ff',
          secondary: '#5e5ce6',
          glow: 'rgba(10, 132, 255, 0.85)',
        };
      case 'download_complete':
        return {
          primary: '#34c759',
          secondary: '#30d158',
          glow: 'rgba(52, 199, 89, 0.95)',
        };
      case 'thermal_warning':
        return {
          primary: '#ff3b30',
          secondary: '#ff453a',
          glow: 'rgba(255, 59, 48, 0.95)',
        };
      case 'cpu_alert':
      case 'gpu_alert':
        return {
          primary: '#ff2d55',
          secondary: '#af52de',
          glow: 'rgba(255, 45, 85, 0.9)',
        };
      case 'quick_note':
        return {
          primary: '#fbbf24',
          secondary: '#f59e0b',
          glow: 'rgba(251, 191, 36, 0.9)',
        };
      default:
        return null;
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
      case 'Sun':
      case 'brightness':
        return <Sun className="w-3.5 h-3.5 text-amber-400" />;
      case 'Mic':
      case 'microphone':
        return <Mic className="w-3.5 h-3.5 text-amber-400" />;
      case 'Camera':
      case 'camera':
        return <Camera className="w-3.5 h-3.5 text-emerald-400" />;
      case 'MapPin':
      case 'location':
        return <MapPin className="w-3.5 h-3.5 text-indigo-400" />;
      case 'FolderDown':
      case 'download':
        return <FolderDown className="w-3.5 h-3.5 text-sky-400" />;
      case 'CheckCircle2':
      case 'download_complete':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />;
      case 'Flame':
      case 'thermal_warning':
        return <Flame className="w-3.5 h-3.5 text-rose-500 animate-pulse" />;
      case 'Cpu':
      case 'cpu_alert':
      case 'gpu_alert':
        return <Cpu className="w-3.5 h-3.5 text-rose-400" />;
      case 'BookOpen':
      case 'quick_note':
        return <BookOpen className="w-3.5 h-3.5 text-amber-300" />;
      case 'Music':
      case 'media':
        return <Music className="w-3.5 h-3.5 text-purple-400" />;
      case 'Clock':
      case 'focus':
        return <Clock className="w-3.5 h-3.5 text-amber-400" />;
      default:
        return <Bell className="w-3.5 h-3.5 text-sky-400" />;
    }
  };

  const handleDropOnNotch = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverNotch(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      try {
        let existing: any[] = [];
        try {
          const saved = localStorage.getItem('insane_notch_fileshelf');
          if (saved) existing = JSON.parse(saved);
        } catch {}

        const newItems = Array.from(e.dataTransfer.files).map((f) => {
          const filePath = (f as any).path || f.name;
          const ext = f.name.includes('.') ? f.name.split('.').pop()?.toLowerCase() : 'file';
          return {
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: f.name,
            path: filePath,
            size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
            type: ext || 'file',
          };
        });

        localStorage.setItem('insane_notch_fileshelf', JSON.stringify([...newItems, ...existing]));
        window.dispatchEvent(new CustomEvent('fileshelf-refresh'));

        const count = newItems.length;
        processAlert({
          id: `file-parked-${Date.now()}`,
          type: 'download_complete',
          title: count === 1 ? 'File Parked to Shelf' : `${count} Files Parked`,
          subtitle: newItems[0]?.name || '',
          icon: 'FolderDown',
          direction: 'outside_to_inside',
          durationMs: 3000,
        });
        return;
      } catch (err) {
        console.error('Failed to park files from drop:', err);
      }
    }

    const text = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list');
    if (!text || !text.trim()) return;

    const trimmed = text.trim();
    const firstLine = trimmed.split('\n')[0].trim();
    const title = firstLine.length > 32 ? firstLine.slice(0, 32) + '...' : firstLine || 'Quick Note';

    try {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('create_quick_note', { title, content: trimmed });
      }
    } catch (err) {
      console.error('Failed to create quick note from drop:', err);
    }

    // Feature 3.1: Synchronize text to clipboard after saving note
    try {
      await navigator.clipboard.writeText(trimmed);
    } catch {}

    // Dispatch custom event so any active NotesWidget reloads immediately
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('notes-refresh'));
    }

    // Trigger instant alert and golden inside-to-outside border animation
    const alert: IslandAlert = {
      id: `quick-note-${Date.now()}`,
      type: 'quick_note',
      title: 'Saved to Quick Notes',
      subtitle: title,
      icon: 'BookOpen',
      direction: 'inside_to_outside',
      durationMs: 3500,
    };
    processAlert(alert);
  };

  const activityColors = getActivityColors();
  const showBorderGlow = settings.border_glow !== 'off' || activeActivity !== null;
  const activeStrokeUrl = activeActivity
    ? activeActivity.direction === 'inside_to_outside'
      ? 'url(#bezel-dynamic-inside-out)'
      : activeActivity.direction === 'outside_to_inside'
      ? 'url(#bezel-dynamic-outside-in)'
      : 'url(#bezel-dynamic-activity)'
    : 'url(#bezel-neon-glow)';

  const springTransition = {
    type: 'spring' as const,
    stiffness: 240,
    damping: 28,
    mass: 0.8,
  };

  const neonThickness = settings.neon_thickness || 1.8;
  const glowIntensity = settings.neon_glow_intensity || 3.0;
  const neonSpeed = settings.neon_speed || 3.5;
  const neonAnim = settings.neon_animation || 'orbit';
  const alertTextLen = Math.max(
    (activeAlert?.title?.length || 0),
    (activeAlert?.subtitle?.length || 0)
  );
  const dynamicAlertWidth = Math.min(Math.max(380, 280 + alertTextLen * 5), 520);

  const isHardwareHudActive = hardwareHud !== null && islandState === 'idle';

  const currentWidth =
    islandState === 'expanded'
      ? 580
      : islandState === 'popover'
      ? activePopover === 'fileshelf' ? 420 : 360
      : islandState === 'dock'
      ? (hasMultipleMedia ? 560 : isMediaActive ? 520 : 460)
      : islandState === 'alert'
      ? dynamicAlertWidth
      : isHardwareHudActive
      ? 288
      : idleNotchWidth;

  const currentHeight =
    islandState === 'expanded'
      ? 450
      : islandState === 'popover'
      ? activePopover === 'clipboard' ? 380 : activePopover === 'fileshelf' ? 260 : 220
      : islandState === 'dock'
      ? (isMediaActive ? 40 : 38)
      : islandState === 'alert'
      ? 46
      : lockedIdleHeight;

  const isBezelMode = isBezel && (islandState === 'idle' || islandState === 'dock' || islandState === 'alert');
  const totalSvgWidth = currentWidth + 2 * earSize;

  // Smooth continuous organic bezel curve: eliminates flat vertical segments, sharp corner steps, and rectangular notch etches
  const E = earSize;
  const W = currentWidth;
  const H = currentHeight;
  const R = Math.min(cornerRadius, H * 0.62, W * 0.38);
  const midY = H * 0.48;

  const bezelBorderPath = `M 0,0 C ${(E * 0.45).toFixed(2)},0 ${(E * 0.85).toFixed(2)},${(midY * 0.4).toFixed(2)} ${E.toFixed(2)},${midY.toFixed(2)} C ${E.toFixed(2)},${(H - R * 0.4).toFixed(2)} ${(E + R * 0.35).toFixed(2)},${H.toFixed(2)} ${(E + R).toFixed(2)},${H.toFixed(2)} L ${(E + W - R).toFixed(2)},${H.toFixed(2)} C ${(E + W - R * 0.35).toFixed(2)},${H.toFixed(2)} ${(E + W).toFixed(2)},${(H - R * 0.4).toFixed(2)} ${(E + W).toFixed(2)},${midY.toFixed(2)} C ${(E + W + E * 0.15).toFixed(2)},${(midY * 0.4).toFixed(2)} ${(totalSvgWidth - E * 0.45).toFixed(2)},0 ${totalSvgWidth.toFixed(2)},0`;

  const bezelBodyPath = `${bezelBorderPath} L 0,0 Z`;

  const isCompletelyHidden = isHiddenByFullscreen || isFnDisappeared;

  return (
    <div
      className="w-full h-full flex items-start justify-center pt-0 select-none overflow-hidden"
      onClick={handleBackdropClick}
      style={{
        opacity: isCompletelyHidden ? 0 : 1,
        transform: isHiddenByFullscreen ? 'translateY(-100%)' : isFnDisappeared ? 'scale(0.85)' : 'translateY(0)',
        pointerEvents: isCompletelyHidden ? 'none' : (islandState === 'expanded' || islandState === 'popover' ? 'auto' : 'none'),
        transition: 'opacity 0.25s ease, transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <motion.div
        ref={islandRef}
        animate={{ width: currentWidth, height: currentHeight }}
        transition={springTransition}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (!isDragOverNotch) setIsDragOverNotch(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragOverNotch(false);
          }
        }}
        onDrop={handleDropOnNotch}
        style={{
          pointerEvents: isCompletelyHidden ? 'none' : 'auto',
          borderRadius:
            islandState === 'expanded'
              ? 28
              : islandState === 'popover'
              ? 22
              : islandState === 'idle'
              ? isBezelMode
                ? `0 0 ${Math.round(currentHeight / 2)}px ${Math.round(currentHeight / 2)}px`
                : Math.round(currentHeight / 2)
              : isBezelMode
              ? `0 0 ${Math.max(16, cornerRadius)}px ${Math.max(16, cornerRadius)}px`
              : islandState === 'alert'
              ? 24
              : islandState === 'dock'
              ? 24
              : Math.max(16, cornerRadius),
          marginTop: (islandState === 'idle' || islandState === 'dock' || islandState === 'alert') ? (settings.offset_y ?? 0) : 0,
        }}
        className={`relative group overflow-visible cursor-pointer transition-shadow ${
          isBezelMode ? 'bg-transparent' : 'shadow-[0_8px_30px_rgba(0,0,0,0.8)]'
        } ${islandState === 'expanded' || islandState === 'popover' ? 'cursor-default' : ''}`}
      >
        {/* Unified Laptop Bezel Blend + Continuous Animated Neon Border Glow */}
        {isBezelMode ? (
          <svg
            className="absolute top-0 pointer-events-none overflow-visible z-0"
            style={{ left: `-${earSize}px` }}
            width={totalSvgWidth}
            height={currentHeight + 2}
            viewBox={`0 0 ${totalSvgWidth} ${currentHeight + 2}`}
          >
            <defs>
              {/* Dynamic Feature 1: Inside-to-Outside Directional Gradient (Volume / Brightness Increase) */}
              <linearGradient id="bezel-dynamic-inside-out" x1="50%" y1="0%" x2="50%" y2="0%">
                <animate attributeName="x1" values="50%;0%" dur="1.6s" repeatCount="indefinite" />
                <animate attributeName="x2" values="50%;100%" dur="1.6s" repeatCount="indefinite" />
                <stop offset="0%" stopColor={activityColors?.primary || '#00e5ff'} stopOpacity="0.25" />
                <stop offset="35%" stopColor={activityColors?.primary || '#00e5ff'} stopOpacity="1" />
                <stop offset="65%" stopColor={activityColors?.secondary || '#0070f3'} stopOpacity="1" />
                <stop offset="100%" stopColor={activityColors?.secondary || '#0070f3'} stopOpacity="0.25" />
              </linearGradient>

              {/* Dynamic Feature 1: Outside-to-Inside Directional Gradient (Volume / Brightness Decrease) */}
              <linearGradient id="bezel-dynamic-outside-in" x1="0%" y1="0%" x2="100%" y2="0%">
                <animate attributeName="x1" values="0%;50%" dur="1.6s" repeatCount="indefinite" />
                <animate attributeName="x2" values="100%;50%" dur="1.6s" repeatCount="indefinite" />
                <stop offset="0%" stopColor={activityColors?.secondary || '#0070f3'} stopOpacity="0.25" />
                <stop offset="35%" stopColor={activityColors?.secondary || '#0070f3'} stopOpacity="1" />
                <stop offset="65%" stopColor={activityColors?.primary || '#00e5ff'} stopOpacity="1" />
                <stop offset="100%" stopColor={activityColors?.primary || '#00e5ff'} stopOpacity="0.25" />
              </linearGradient>

              {/* Dynamic Feature 1 & 4: Context-Aware Activity Aura (Mic, Camera, Location, Download, Thermal, CPU, Note) */}
              <linearGradient id="bezel-dynamic-activity" x1="0%" y1="0%" x2="100%" y2="0%">
                <animate attributeName="x1" values="0%;100%;0%" dur={activeActivity?.type === 'thermal_warning' ? '0.6s' : '1.8s'} repeatCount="indefinite" />
                <animate attributeName="x2" values="100%;0%;100%" dur={activeActivity?.type === 'thermal_warning' ? '0.6s' : '1.8s'} repeatCount="indefinite" />
                <stop offset="0%" stopColor={activityColors?.primary || '#38bdf8'} />
                <stop offset="50%" stopColor={activityColors?.secondary || '#ec4899'} />
                <stop offset="100%" stopColor={activityColors?.primary || '#38bdf8'} />
              </linearGradient>

              <linearGradient id="bezel-neon-glow" x1="0%" y1="0%" x2="100%" y2="0%">
                {neonAnim === 'orbit' && (
                  <>
                    <animate attributeName="x1" values="0%;100%;0%" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                    <animate attributeName="x2" values="100%;0%;100%" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                    <animate attributeName="y1" values="0%;100%;0%" dur={`${neonSpeed * 1.5}s`} repeatCount="indefinite" />
                    <animate attributeName="y2" values="100%;0%;100%" dur={`${neonSpeed * 1.5}s`} repeatCount="indefinite" />
                  </>
                )}
                {neonAnim === 'pulse' && (
                  <>
                    <animate attributeName="x1" values="0%;35%;0%" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                    <animate attributeName="x2" values="100%;65%;100%" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                  </>
                )}
                {neonAnim === 'wave' && (
                  <>
                    <animate attributeName="x1" values="0%;80%;20%;100%;0%" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                    <animate attributeName="x2" values="100%;20%;80%;0%;100%" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                  </>
                )}
                {neonAnim === 'chroma' && (
                  <>
                    <animate attributeName="x1" values="0%;100%;0%" dur={`${neonSpeed * 0.8}s`} repeatCount="indefinite" />
                    <animate attributeName="x2" values="100%;0%;100%" dur={`${neonSpeed * 0.8}s`} repeatCount="indefinite" />
                  </>
                )}
                {neonAnim === 'strobe' && (
                  <>
                    <animate attributeName="x1" values="0%;100%;50%;0%" dur={`${neonSpeed * 0.4}s`} repeatCount="indefinite" />
                    <animate attributeName="x2" values="100%;0%;50%;100%" dur={`${neonSpeed * 0.4}s`} repeatCount="indefinite" />
                  </>
                )}
                {settings.border_glow === 'custom' ? (
                  <>
                    <stop offset="0%" stopColor={settings.neon_primary_color || '#00f0ff'} />
                    <stop offset="50%" stopColor={settings.neon_secondary_color || '#ff007f'} />
                    <stop offset="100%" stopColor={settings.neon_primary_color || '#00f0ff'} />
                  </>
                ) : settings.border_glow === 'emerald' ? (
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
                ) : settings.border_glow === 'aurora' ? (
                  <>
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="50%" stopColor="#06b6d4" />
                    <stop offset="100%" stopColor="#6366f1" />
                  </>
                ) : settings.border_glow === 'cyberpunk' ? (
                  <>
                    <stop offset="0%" stopColor="#ff007f" />
                    <stop offset="50%" stopColor="#00f0ff" />
                    <stop offset="100%" stopColor="#ffe600" />
                  </>
                ) : settings.border_glow === 'cosmic_violet' ? (
                  <>
                    <stop offset="0%" stopColor="#7c3aed" />
                    <stop offset="50%" stopColor="#c084fc" />
                    <stop offset="100%" stopColor="#38bdf8" />
                  </>
                ) : settings.border_glow === 'solar_fire' ? (
                  <>
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="50%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#f97316" />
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

              {/* Liquid Glass Theme Refractive Specular Gradient */}
              <linearGradient id="liquid-glass-body" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.45)" />
                <stop offset="12%" stopColor="rgba(200, 220, 255, 0.22)" />
                <stop offset="50%" stopColor="rgba(35, 48, 72, 0.35)" />
                <stop offset="85%" stopColor="rgba(20, 28, 48, 0.50)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0.35)" />
              </linearGradient>
            </defs>

            {/* Seamless Bezel Body filling notch + ears in ONE continuous squircle shape */}
            <path
              d={bezelBodyPath}
              fill={
                settings.theme === 'liquid_glass'
                  ? 'url(#liquid-glass-body)'
                  : settings.theme === 'light'
                  ? '#f8fafc'
                  : settings.theme === 'midnight'
                  ? '#080d1a'
                  : settings.theme === 'acrylic'
                  ? 'rgba(18, 20, 26, 0.85)'
                  : '#050507'
              }
            />

            {/* Neon Ambient Outer Glow (soft blurred dynamic gradient along ears and bottom) */}
            {showBorderGlow && (
              <path
                d={bezelBorderPath}
                fill="none"
                stroke={activeStrokeUrl}
                strokeWidth={activeActivity ? neonThickness * 2.8 : neonThickness * 2.2}
                strokeLinecap="round"
                strokeDasharray={neonAnim === 'beam' ? '65 250' : neonAnim === 'bubble' ? '14 36 8 38 20 44' : undefined}
                opacity={activeActivity ? 0.95 : 0.75}
                style={{ filter: `blur(${activeActivity ? glowIntensity * 1.3 : glowIntensity}px)` }}
              >
                {neonAnim === 'beam' && !activeActivity && (
                  <animate attributeName="stroke-dashoffset" from="315" to="0" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                )}
                {neonAnim === 'bubble' && !activeActivity && (
                  <animate attributeName="stroke-dashoffset" from="320" to="0" dur={`${neonSpeed * 1.25}s`} repeatCount="indefinite" />
                )}
                {neonAnim === 'blink' && !activeActivity && (
                  <animate attributeName="opacity" values="0.15;0.98;0.15" dur={`${neonSpeed * 0.75}s`} repeatCount="indefinite" />
                )}
                {neonAnim === 'pulse' && !activeActivity && (
                  <animate attributeName="opacity" values="0.35;0.95;0.35" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                )}
                {neonAnim === 'strobe' && !activeActivity && (
                  <animate attributeName="opacity" values="0.95;0.1;0.95;0.95;0.15;0.95" dur={`${neonSpeed * 0.4}s`} repeatCount="indefinite" />
                )}
              </path>
            )}

            {/* Neon Crisp Core Stroke (clean hairline along ears and bottom) */}
            {showBorderGlow && (
              <path
                d={bezelBorderPath}
                fill="none"
                stroke={activeStrokeUrl}
                strokeWidth={activeActivity ? neonThickness * 1.4 : neonThickness}
                strokeLinecap="round"
                strokeDasharray={neonAnim === 'beam' ? '65 250' : neonAnim === 'bubble' ? '14 36 8 38 20 44' : undefined}
                opacity="0.98"
              >
                {neonAnim === 'beam' && !activeActivity && (
                  <animate attributeName="stroke-dashoffset" from="315" to="0" dur={`${neonSpeed}s`} repeatCount="indefinite" />
                )}
                {neonAnim === 'bubble' && !activeActivity && (
                  <animate attributeName="stroke-dashoffset" from="320" to="0" dur={`${neonSpeed * 1.25}s`} repeatCount="indefinite" />
                )}
                {neonAnim === 'blink' && !activeActivity && (
                  <animate attributeName="opacity" values="0.25;1.0;0.25" dur={`${neonSpeed * 0.75}s`} repeatCount="indefinite" />
                )}
              </path>
            )}
          </svg>
        ) : (
          <>
            {/* Floating Pill / Expanded Dashboard: standard container border beam */}
            {showBorderGlow && (
              <div className="absolute -inset-[1.5px] rounded-[inherit] overflow-hidden pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity z-0">
                <div
                  className={`absolute inset-[-150%] ${
                    activeActivity ? 'animate-pulse' : 'animate-border-beam'
                  } ${
                    activeActivity && activityColors ? '' : getGlowGradient()
                  } opacity-80 blur-[1px]`}
                  style={
                    activeActivity && activityColors
                      ? {
                          background: `conic-gradient(from 0deg, ${activityColors.primary} 0deg, ${activityColors.secondary} 180deg, ${activityColors.primary} 360deg)`,
                        }
                      : undefined
                  }
                />
              </div>
            )}
            <div className={`absolute inset-[1px] rounded-[inherit] ${getThemeClasses()} pointer-events-none z-10`} />
          </>
        )}

        {/* Dynamic Content Layers */}
        <div className="relative z-20 w-full h-full">
          <>
          {/* Drag-Over Visual Highlight for Drop to Quick Notes */}
          {isDragOverNotch && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-950/95 rounded-[inherit] border-2 border-dashed border-amber-400 animate-pulse text-amber-300 font-bold text-xs gap-2 pointer-events-none px-3">
              <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">Drop to save to Quick Notes</span>
            </div>
          )}

          {/* 1. STATE: REAL-TIME NOTIFICATION ALERT (Full Banner with Smooth Right-to-Left Sliding Marquee) */}
          {islandState === 'alert' && activeAlert && (
            <motion.div
              key="alert"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="w-full h-full px-3.5 flex items-center justify-between text-white text-xs overflow-hidden"
              onClick={() => {
                setActiveAlert(null);
                handleCloseToIdle();
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2 overflow-hidden">
                <div className="p-1.5 rounded-full bg-white/10 border border-white/20 shrink-0">
                  {getAlertIcon(activeAlert.icon || activeAlert.type)}
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[11px] text-white/95 leading-tight truncate">
                      {activeAlert.title}
                    </span>
                    <span className="text-[8px] font-mono px-1.5 py-0.2 rounded bg-white/10 text-white/60 uppercase">
                      Alert
                    </span>
                  </div>
                  {/* Clear, readable subtitle with instant visibility */}
                  <div className="text-[10px] text-white/80 font-normal leading-tight truncate mt-0.5" title={activeAlert.subtitle}>
                    {activeAlert.subtitle}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 pl-1">
                <span className="text-[9px] font-mono text-emerald-400 font-bold uppercase tracking-wider">
                  INSANE
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveAlert(null);
                    handleCloseToIdle();
                  }}
                  className="p-1 rounded-full hover:bg-white/20 text-white/40 hover:text-white transition"
                  title="Dismiss Alert"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          )}

          {/* 2. STATE: RESTING BEZEL NOTCH (Matching Image 1) OR HARDWARE HUD */}
          {islandState === 'idle' && (
            isHardwareHudActive && hardwareHud ? (
              <motion.div
                key="hardware-hud"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full h-full px-3.5 flex items-center justify-between gap-2.5 text-white select-none"
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  {hardwareHud.type === 'volume' ? (
                    hardwareHud.isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                    )
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span className="text-[10px] font-medium text-white/70">
                    {hardwareHud.type === 'volume' ? (hardwareHud.isMuted ? 'Muted' : 'Volume') : 'Brightness'}
                  </span>
                </div>

                {/* Sleek Progress Bar */}
                <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden relative">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ease-out ${
                      hardwareHud.type === 'volume'
                        ? hardwareHud.isMuted
                          ? 'bg-rose-500'
                          : 'bg-gradient-to-r from-sky-400 to-emerald-400 shadow-[0_0_8px_rgba(56,189,248,0.5)]'
                        : 'bg-gradient-to-r from-amber-400 to-orange-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                    }`}
                    style={{ width: `${hardwareHud.level}%` }}
                  />
                </div>

                {/* Percentage */}
                <span className="text-[11px] font-mono font-bold text-white/90 w-8 text-right shrink-0">
                  {hardwareHud.level}%
                </span>
              </motion.div>
            ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              style={{ height: lockedIdleHeight, maxHeight: lockedIdleHeight }}
              className="w-full px-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-white text-xs font-medium whitespace-nowrap overflow-hidden"
            >
              {/* Left cluster: inline LED eyes (when connected) + Digital Clock */}
              <div className="flex items-center shrink-0 whitespace-nowrap" style={{ gap: 6 }}>
                {assistant.connected && (
                  <AssistantEyes
                    state={assistant.state}
                    speaker={assistant.speaker}
                    audioLevel={assistant.audioLevel}
                    statusText={assistant.statusText}
                  />
                )}
                <div
                  style={{
                    fontFamily: getFontFamilyStyle(),
                    fontSize: `${settings.font_size || 11}px`,
                    fontWeight: settings.font_weight || '600',
                  }}
                  className="tracking-tight text-white/95 shrink-0 whitespace-nowrap select-none leading-none"
                >
                  {currentTime.toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                    second: settings.show_seconds ? '2-digit' : undefined,
                    hour12: true,
                  })}
                </div>
              </div>

              {/* Center slot: strictly ONE item at a time, overflow-safe */}
              <div className="flex items-center justify-center min-w-0 overflow-hidden whitespace-nowrap">
                {activePrivacyBadges.length > 0 ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setActivePrivacyBadges((prev) => prev.slice(1));
                    }}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] text-amber-300 font-medium select-none animate-pulse min-w-0 max-w-[104px] overflow-hidden whitespace-nowrap cursor-pointer"
                    title={`${activePrivacyBadges[0].title || activePrivacyBadges[0].capability} active${activePrivacyBadges[0].app_name ? ` (${activePrivacyBadges[0].app_name})` : ''} · Click to dismiss`}
                  >
                    {activePrivacyBadges[0].capability === 'microphone' && <Mic className="w-3 h-3 text-amber-400 shrink-0" />}
                    {activePrivacyBadges[0].capability === 'camera' && <Camera className="w-3 h-3 text-emerald-400 shrink-0" />}
                    {activePrivacyBadges[0].capability === 'location' && <MapPin className="w-3 h-3 text-indigo-400 shrink-0" />}
                    {activePrivacyBadges[0].capability === 'usb' && <Zap className="w-3 h-3 text-cyan-400 shrink-0" />}
                    <span className="truncate font-semibold">
                      {activePrivacyBadges[0].app_name ? activePrivacyBadges[0].app_name : `${activePrivacyBadges[0].capability}`}
                    </span>
                  </div>
                ) : focusInfo.isRunning && mediaPlaying.isPlaying ? (
                  middleCycleTab === 'media' ? (
                    <div className="flex items-center gap-1 min-w-0 truncate max-w-[110px] px-1 text-[10px] text-white/90 select-none overflow-hidden whitespace-nowrap">
                      <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                      <span className="truncate font-medium">{mediaPlaying.title || 'Playing'}</span>
                      {settings.show_equalizer !== false && (
                        <EqualizerBars isMediaPlaying={true} />
                      )}
                    </div>
                  ) : (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenDashboard('home');
                      }}
                      onContextMenu={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
                          try {
                            const { invoke } = await import('@tauri-apps/api/core');
                            await invoke('open_focus_session');
                          } catch (err) {
                            console.error('Failed to open clock:', err);
                          }
                        }
                      }}
                      className="flex items-center gap-1 shrink-0 whitespace-nowrap px-1.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-[10px] font-mono text-amber-300 select-none cursor-pointer transition leading-none"
                      title="Focus Session Active · Click: Dashboard · Right-Click: Windows Clock Focus"
                    >
                      <span className="text-amber-400">F</span>
                      <span className="font-semibold">
                        {Math.floor(focusInfo.seconds / 60).toString().padStart(2, '0')}:
                        {(focusInfo.seconds % 60).toString().padStart(2, '0')}
                      </span>
                    </div>
                  )
                ) : focusInfo.isRunning ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenDashboard('home');
                    }}
                    onContextMenu={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
                        try {
                          const { invoke } = await import('@tauri-apps/api/core');
                          await invoke('open_focus_session');
                        } catch (err) {
                          console.error('Failed to open clock:', err);
                        }
                      }
                    }}
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-[10px] font-mono text-amber-300 select-none cursor-pointer transition leading-none"
                    title="Focus Session Active · Click: Dashboard · Right-Click: Windows Clock Focus"
                  >
                    <span className="text-amber-400">F</span>
                    <span className="font-semibold">
                      {Math.floor(focusInfo.seconds / 60).toString().padStart(2, '0')}:
                      {(focusInfo.seconds % 60).toString().padStart(2, '0')}
                    </span>
                  </div>
                ) : (mediaPlaying.isPlaying || isAudioActive) ? (
                  <div className="flex items-center gap-1 min-w-0 truncate max-w-[110px] px-1 text-[10px] text-white/90 select-none overflow-hidden whitespace-nowrap">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span className="truncate font-medium">{mediaPlaying.title || 'Playing'}</span>
                    {settings.show_equalizer !== false && (
                      <EqualizerBars isMediaPlaying={true} />
                    )}
                  </div>
                ) : hasAssistantStatus ? (
                  <div
                    className={`px-1.5 py-0.5 rounded-full border text-[9px] font-medium truncate max-w-[92px] leading-none select-none shrink-0 whitespace-nowrap overflow-hidden text-ellipsis ${
                      assistant.state === 'error'
                        ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                        : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                    }`}
                    title={assistant.statusText}
                  >
                    {assistant.statusText.trim().slice(0, 12)}
                  </div>
                ) : hasAssistantWidget ? (
                  <AssistantWidgetChip widgets={assistant.widgets} />
                ) : settings.show_brand_badge !== false ? (
                  <div
                    style={{ fontFamily: getFontFamilyStyle() }}
                    className="text-[9px] tracking-widest font-bold text-white/40 uppercase select-none shrink-0 whitespace-nowrap leading-none"
                  >
                    INSANE
                  </div>
                ) : null}
              </div>

              {/* Right cluster: inline 5-bar sound wave (when connected) + Battery / compact Date */}
              <div className="flex items-center justify-end shrink-0 whitespace-nowrap" style={{ gap: 6 }}>
                {assistant.connected && (
                  <AssistantWave
                    state={assistant.state}
                    speaker={assistant.speaker}
                    audioLevel={assistant.audioLevel}
                    statusText={assistant.statusText}
                  />
                )}
                {activeActivity && (activeActivity.type === 'microphone' || activeActivity.type === 'camera' || activeActivity.type === 'location' || activeActivity.type === 'download') ? (
                  <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/10 border border-white/20 text-[9.5px] font-medium shrink-0 animate-pulse select-none leading-none">
                    {activeActivity.type === 'microphone' && <Mic className="w-2.5 h-2.5 text-amber-400" />}
                    {activeActivity.type === 'camera' && <Camera className="w-2.5 h-2.5 text-emerald-400" />}
                    {activeActivity.type === 'location' && <MapPin className="w-2.5 h-2.5 text-indigo-400" />}
                    {activeActivity.type === 'download' && <FolderDown className="w-2.5 h-2.5 text-sky-400" />}
                    <span className="capitalize text-white/90">{activeActivity.type}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0 select-none leading-none">
                    <div
                      className="flex items-center gap-1 text-[9.5px] font-mono text-white/95"
                      title={batteryTitle}
                    >
                      {batteryView.state === 'charging' ? (
                        <span title="Charging">
                          <Zap className="w-2.5 h-2.5 text-emerald-400 fill-emerald-400 animate-pulse" />
                        </span>
                      ) : batteryView.state === 'ac_bypass' ? (
                        <span title="AC bypass — adapter power, battery not charging">
                          <Plug className="w-2.5 h-2.5 text-sky-400" />
                        </span>
                      ) : batteryIsCritical ? (
                        <span title="Battery critical">
                          <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                        </span>
                      ) : null}
                      <div className="relative w-3.5 h-1.5 rounded-[2px] border border-white/50 p-[0.5px] flex items-center">
                        <div
                          className={`h-full rounded-[1px] ${
                            batteryView.state === 'charging'
                              ? 'bg-emerald-400'
                              : batteryView.state === 'ac_bypass'
                              ? 'bg-sky-400'
                              : batteryIsCritical
                              ? 'bg-rose-500'
                              : 'bg-emerald-400'
                          }`}
                          style={{ width: `${Math.min(Math.max(batteryView.percent, 10), 100)}%` }}
                        />
                        <div className="absolute -right-[2px] top-[1px] w-[1px] h-[2px] bg-white/50 rounded-r-[0.5px]" />
                      </div>
                      {settings.show_battery_pct !== false && (
                        <span className="font-semibold">{batteryView.percent}%</span>
                      )}
                    </div>

                    {!hasCenterChip && (
                      <span className="text-[8px] font-mono font-medium text-white/75">
                        {currentTime.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
            )
          )}

          {/* 3. STATE: HORIZONTAL QUICK ISLAND DOCK (On Hover) */}
          {islandState === 'dock' && (
            <motion.div
              key="dock"
              initial={{ opacity: 0, scaleX: 0.8 }}
              animate={{ opacity: 1, scaleX: 1 }}
              exit={{ opacity: 0, scaleX: 0.8 }}
              className="relative w-full h-full px-2.5 flex items-center justify-between text-white"
            >
              {hasMultipleMedia ? (
                /* Dynamic Media Containers (Side-by-side concurrent sessions with responsive width budgeting) */
                <div className="w-full flex items-center justify-between gap-1.5 overflow-hidden">
                  {/* Left / Center: Independent Curved Pill Containers */}
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    {activeMediaSessions.slice(0, 2).map((s) => (
                      <div
                        key={s.session_id}
                        onMouseEnter={(e) => handleContainerHover(s.session_id, e)}
                        onMouseLeave={handleContainerLeave}
                        onClick={() => handleSourceSelect(s.source_app)}
                        className={`flex-1 min-w-0 max-w-[210px] px-2 py-1 rounded-full border transition-all flex items-center justify-between gap-1.5 cursor-pointer group ${
                          hoveredSessionId === s.session_id
                            ? 'bg-white/20 border-sky-400/50 shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                            : 'bg-white/10 hover:bg-white/15 border-white/10'
                        }`}
                        title={`${s.title} · ${s.artist} (Hover for playback details & sliders)`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
                          {getSourceIcon(s.source_app)}
                          <div className="min-w-0 flex-1 truncate">
                            <div className="text-[9px] font-semibold text-white/95 truncate leading-tight">
                              {s.title}
                            </div>
                            <div className="text-[7.5px] text-white/50 truncate leading-tight">
                              {s.artist || s.source_app}
                            </div>
                          </div>
                        </div>

                        {/* Real-time 3-bar Audio Visualizer */}
                        {s.is_playing ? (
                          <EqualizerBars isMediaPlaying={true} maxHeight={10} className="px-0.5" />
                        ) : null}

                        {/* Dedicated mini play/pause control */}
                        <button
                          onClick={(e) => handleSessionPlayPause(s.session_id, e)}
                          className="p-1 rounded-full bg-white/10 hover:bg-emerald-500/30 text-white/80 hover:text-emerald-300 transition shrink-0"
                          title={s.is_playing ? 'Pause' : 'Play'}
                        >
                          {s.is_playing ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Far Right: Dedicated "Show Menu / Expand" button & quick utility buttons */}
                  <div className="flex items-center gap-0.5 bg-white/10 p-0.5 rounded-lg border border-white/10 shrink-0">
                    <button
                      onClick={() => handleOpenPopover('clipboard')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-sky-300 transition"
                      title="Searchable Clipboard History"
                    >
                      <Clipboard className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenPopover('fileshelf')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-yellow-300 transition"
                      title="File Shelf"
                    >
                      <FolderDown className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenDashboard('settings')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-white transition"
                      title="Settings"
                    >
                      <Settings className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenDashboard('home')}
                      className="p-1 rounded-md hover:bg-sky-500/30 text-sky-300 hover:text-white transition flex items-center gap-1 font-medium"
                      title="Show Menu / Expand Full Dashboard"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ) : isMediaActive ? (
                /* Unified Media Container Pill + Utility Drawer Layout */
                <div className="w-full h-full flex items-center justify-between gap-2 overflow-hidden px-1">
                  {/* Unified Media Container Pill (Contains visualizer, title/artist, and playback buttons) */}
                  <div
                    onMouseEnter={(e) => handleContainerHover(activeMediaSessions[0]?.session_id || mediaMulti.active_session_id || '', e)}
                    onMouseLeave={handleContainerLeave}
                    className={`flex items-center gap-2 px-3 py-1 rounded-full border transition-all cursor-pointer group max-w-[340px] flex-1 min-w-0 ${
                      hoveredSessionId
                        ? 'bg-white/20 border-sky-400/50 shadow-[0_0_12px_rgba(56,189,248,0.25)]'
                        : 'bg-white/10 hover:bg-white/15 border-white/10'
                    }`}
                  >
                    {/* Left Section: Visualizer & Track Info (Click opens Media Hub) */}
                    <div
                      onClick={() => handleOpenPopover('media')}
                      className="flex items-center gap-2 min-w-0 flex-1 truncate"
                    >
                      {/* Real-time 3-bar Audio Visualizer */}
                      <EqualizerBars isMediaPlaying={true} maxHeight={12} />
                      <div className="min-w-0 truncate">
                        <div className="text-[10px] font-semibold text-white/95 truncate leading-tight">
                          {activeMediaSessions[0]?.title || mediaPlaying.title || 'Playing Audio'}
                        </div>
                        <div className="text-[8px] text-white/50 truncate leading-tight">
                          {activeMediaSessions[0]?.artist || mediaPlaying.artist || 'System Media'}
                        </div>
                      </div>
                    </div>

                    {/* Right Section: Media Playback Controls (Inside this container!) */}
                    <div className="flex items-center gap-1 shrink-0 pl-1.5 border-l border-white/10">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMediaPrevious(e);
                        }}
                        className="p-1 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition"
                        title="Previous Track"
                      >
                        <SkipBack className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMediaPlayPause(e);
                        }}
                        className="p-1 rounded-full bg-emerald-500/25 text-emerald-300 hover:bg-emerald-500/40 border border-emerald-400/30 transition"
                        title="Play / Pause"
                      >
                        {mediaPlaying.isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMediaNext(e);
                        }}
                        className="p-1 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition"
                        title="Next Track"
                      >
                        <SkipForward className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Column 3: Right: Quick Switch Tabs (Clipboard, Fileshelf, Apps, Notes, Settings, Expand) */}
                  <div className="justify-self-end flex items-center gap-0.5 bg-white/10 p-0.5 rounded-lg border border-white/10 shrink-0">
                    <button
                      onClick={() => handleOpenPopover('clipboard')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-sky-300 transition"
                      title="Searchable Clipboard History"
                    >
                      <Clipboard className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenPopover('fileshelf')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-yellow-300 transition"
                      title="File Shelf"
                    >
                      <FolderDown className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenPopover('apps')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-emerald-300 transition"
                      title="Quick Apps"
                    >
                      <Grid className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenPopover('notes')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-purple-300 transition"
                      title="Quick Notes"
                    >
                      <FileText className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenDashboard('settings')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-white transition"
                      title="Personalization & Settings"
                    >
                      <Settings className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleOpenDashboard('home')}
                      className="p-1 rounded-md hover:bg-white/15 text-white/70 hover:text-white transition"
                      title="Expand Full Dashboard"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ) : (
                /* Standard Quick Dock when no media is playing */
                <>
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

                  {/* Right: battery state synced from Battery Health Checker */}
                  <div
                    className="flex items-center gap-1 font-mono text-[11px] text-white/80 shrink-0"
                    title={batteryTitle}
                  >
                    {batteryView.state === 'charging' ? (
                      <Zap className="w-3 h-3 text-emerald-400 fill-emerald-400 animate-pulse" />
                    ) : batteryView.state === 'ac_bypass' ? (
                      <Plug className="w-3 h-3 text-sky-400" />
                    ) : batteryIsCritical ? (
                      <AlertTriangle className="w-3 h-3 text-rose-400" />
                    ) : null}
                    <span>{batteryView.percent}%</span>
                    {batteryView.watts >= 0.05 && (
                      <span className="text-white/50 text-[9px]">
                        {batteryView.watts.toFixed(1)}W
                      </span>
                    )}
                  </div>
                </>
              )}

              {/* Localized Hover-Triggered Context Expansion Card */}
              {hoveredSessionId && (() => {
                const currentSession = mediaMulti.sessions.find((s) => s.session_id === hoveredSessionId) || activeMediaSessions[0];
                if (!currentSession) return null;
                const totalDur = Math.max(currentSession.duration_secs || 180, 1);
                const currentPos = isHoverScrubbing ? hoverScrubPosition : currentSession.position_secs;
                const pct = Math.min(Math.max((currentPos / totalDur) * 100, 0), 100);

                return (
                  <motion.div
                    key={`hover-dropdown-${currentSession.session_id}`}
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    onMouseEnter={handleDropdownMouseEnter}
                    onMouseLeave={handleDropdownMouseLeave}
                    className={`absolute top-[44px] z-50 w-[300px] ${
                      settings.theme === 'liquid_glass'
                        ? 'bg-gradient-to-b from-white/[0.22] via-slate-900/[0.70] to-slate-950/[0.88] backdrop-blur-3xl border border-white/40 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.6),0_16px_50px_rgba(0,0,0,0.6)]'
                        : settings.theme === 'light'
                        ? 'bg-white/95 backdrop-blur-2xl border border-zinc-300 text-zinc-900 shadow-[0_16px_50px_rgba(0,0,0,0.15)]'
                        : settings.theme === 'midnight'
                        ? 'bg-[#080d1a]/95 backdrop-blur-2xl border border-sky-500/30 shadow-[0_16px_50px_rgba(0,0,0,0.8)]'
                        : 'bg-zinc-950/95 backdrop-blur-2xl border border-white/15 shadow-[0_16px_50px_rgba(0,0,0,0.9)]'
                    } rounded-2xl p-3 flex flex-col gap-2.5 text-white cursor-default`}
                    style={{ left: `${hoverDropdownLeft}px` }}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {getSourceIcon(currentSession.source_app)}
                        <span className="text-[10.5px] font-semibold text-white/90 truncate">
                          {currentSession.source_app}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setHoveredSessionId(null);
                          handleOpenPopover('media');
                        }}
                        className="p-1 rounded-md hover:bg-white/10 text-white/50 hover:text-sky-300 transition text-[9px] flex items-center gap-1 font-medium shrink-0"
                        title="Open Full Media Hub"
                      >
                        <span>Open Hub</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </button>
                    </div>

                    {/* Track Metadata & Visualizer */}
                    <div className="flex items-center justify-between gap-2 bg-white/5 p-2 rounded-xl border border-white/5">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-white truncate" title={currentSession.title}>
                          {currentSession.title}
                        </div>
                        <div className="text-[9px] text-white/60 truncate" title={currentSession.artist}>
                          {currentSession.artist || currentSession.source_app}
                        </div>
                      </div>
                      {/* Real-time 3-bar Audio Visualizer (Floating, Professional) */}
                      <EqualizerBars isMediaPlaying={true} maxHeight={16} barWidthClass="w-1" gapClass="gap-1" className="px-1" />
                    </div>

                    {/* Interactive Scrub Slider */}
                    <div className="space-y-0.5">
                      <div className="relative flex items-center group py-0.5">
                        <input
                          type="range"
                          min={0}
                          max={totalDur}
                          step={1}
                          value={currentPos}
                          onPointerDown={(e) => handleHoverPointerDown(e, totalDur)}
                          onChange={handleHoverSeekChange}
                          className="w-full h-1 bg-white/15 rounded-full appearance-none cursor-pointer accent-sky-400 focus:outline-none"
                          style={{
                            background: `linear-gradient(to right, rgb(56 189 248) 0%, rgb(192 132 252) ${pct}%, rgba(255, 255, 255, 0.1) ${pct}%, rgba(255, 255, 255, 0.1) 100%)`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[8.5px] font-mono text-white/40 px-0.5">
                        <span>{formatTimeSec(currentPos)}</span>
                        <span>{formatTimeSec(totalDur)}</span>
                      </div>
                    </div>

                    {/* Per-App Volume & Transport Row */}
                    <div className="flex items-center justify-between gap-2.5 pt-0.5">
                      {/* Per-App Volume Slider */}
                      <div className="flex items-center gap-1.5 flex-1 bg-white/5 px-2 py-1 rounded-lg border border-white/5">
                        <Volume2 className="w-3 h-3 text-sky-400 shrink-0" />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={hoverVolume}
                          onPointerDown={(e) => {
                            isHoverVolumeSlidingRef.current = true;
                            try {
                              (e.target as HTMLElement).setPointerCapture(e.pointerId);
                            } catch {}
                          }}
                          onPointerUp={(e) => {
                            isHoverVolumeSlidingRef.current = false;
                            try {
                              (e.target as HTMLElement).releasePointerCapture(e.pointerId);
                            } catch {}
                          }}
                          onLostPointerCapture={() => {
                            isHoverVolumeSlidingRef.current = false;
                          }}
                          onChange={(e) => handleHoverVolumeChange(Number(e.target.value), currentSession.session_id)}
                          className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-sky-400 focus:outline-none"
                          style={{
                            background: `linear-gradient(to right, rgb(56 189 248) 0%, rgb(56 189 248) ${hoverVolume}%, rgba(255, 255, 255, 0.1) ${hoverVolume}%, rgba(255, 255, 255, 0.1) 100%)`,
                          }}
                        />
                        <span className="text-[8.5px] font-mono text-white/50 w-6 text-right shrink-0">
                          {hoverVolume}%
                        </span>
                      </div>

                      {/* Mini Transport Controls */}
                      <div className="flex items-center gap-1 shrink-0 bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
                        <button
                          onClick={(e) => handleSessionPrevious(currentSession.session_id, e)}
                          className="p-1 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition"
                          title="Previous Track"
                        >
                          <SkipBack className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => handleSessionPlayPause(currentSession.session_id, e)}
                          className="p-1 rounded-full bg-emerald-500/25 text-emerald-300 hover:bg-emerald-500/40 border border-emerald-400/30 transition"
                          title={currentSession.is_playing ? 'Pause' : 'Play'}
                        >
                          {currentSession.is_playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        </button>
                        <button
                          onClick={(e) => handleSessionNext(currentSession.session_id, e)}
                          className="p-1 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition"
                          title="Next Track"
                        >
                          <SkipForward className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })()}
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
                            ? 'bg-sky-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{ width: `${batteryInfo.percent}%` }}
                      />
                    </div>
                    {batteryInfo.charging ? (
                      <Zap className="w-3 h-3 text-emerald-400 fill-emerald-400 animate-pulse" />
                    ) : batteryInfo.plugged ? (
                      <Zap className="w-3 h-3 text-sky-400 fill-sky-400" />
                    ) : null}
                  </div>

                  <button
                    onClick={() => setIsInboxOpen(!isInboxOpen)}
                    className={`relative p-1.5 rounded-lg border transition ${
                      isInboxOpen
                        ? 'bg-sky-500/20 text-sky-300 border-sky-400/30'
                        : 'border-white/10 bg-white/5 text-white/60 hover:text-white'
                    }`}
                    title="Notification Inbox"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    {notificationInbox.length > 0 && (
                      <span className="absolute -top-1 -right-1 px-1 min-w-[14px] h-[14px] rounded-full bg-sky-500 text-[9px] font-bold text-white flex items-center justify-center leading-none shadow-sm">
                        {notificationInbox.length > 9 ? '9+' : notificationInbox.length}
                      </span>
                    )}
                  </button>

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
                    className="p-1.5 rounded-lg border border-white/10 bg-white/5 text-white/60 hover:text-white hover:bg-white/15 transition"
                    title="Minimize Notch"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={async () => {
                      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
                        try {
                          const { invoke } = await import('@tauri-apps/api/core');
                          await invoke('terminate_app');
                        } catch {}
                      }
                    }}
                    className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-400 hover:text-white hover:bg-rose-500/40 hover:border-rose-400/50 transition cursor-pointer"
                    title="Terminate &amp; Exit INSANE Notch"
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Notification Inbox Slide-Over Panel (Feature 4.5 & 8) */}
              {isInboxOpen && (
                <div className="absolute inset-x-3.5 top-12 bottom-14 z-50 bg-[#080d1a]/95 backdrop-blur-2xl border border-white/15 rounded-2xl p-3 flex flex-col shadow-2xl">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10 shrink-0">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-sky-400" />
                      <span className="font-bold text-xs text-white">Notification Inbox</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-[10px] text-white/70">
                        {notificationInbox.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {notificationInbox.length > 0 && (
                        <button
                          onClick={() => setNotificationInbox([])}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/20 transition"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clear All</span>
                        </button>
                      )}
                      <button
                        onClick={() => setIsInboxOpen(false)}
                        className="p-1 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition"
                        title="Close Inbox"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 mt-2 pr-1">
                    {notificationInbox.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-white/40 text-xs py-8">
                        <Bell className="w-8 h-8 text-white/20 mb-2 stroke-1" />
                        <span>No notifications yet</span>
                        <span className="text-[10px] text-white/30 mt-0.5 text-center max-w-[240px]">
                          System alerts, privacy activities & hardware alerts will be preserved here
                        </span>
                      </div>
                    ) : (
                      notificationInbox.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition flex items-start justify-between gap-2 group"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="p-1.5 rounded-lg bg-white/10 border border-white/10 shrink-0 mt-0.5">
                              {getAlertIcon(item.icon || item.type)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-white/95 leading-tight truncate">
                                  {item.title}
                                </span>
                                <span className="text-[9px] font-mono text-white/40 uppercase tracking-wider">
                                  {item.type.replace('_', ' ')}
                                </span>
                              </div>
                              <p className="text-[11px] text-white/70 mt-0.5 line-clamp-2">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => {
                                const text = `${item.title}: ${item.subtitle}`;
                                navigator.clipboard.writeText(text);
                                setCopiedInboxId(item.id);
                                setTimeout(() => setCopiedInboxId(null), 1500);
                              }}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/50 hover:text-white transition"
                              title="Copy notification text"
                            >
                              {copiedInboxId === item.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              onClick={() => setNotificationInbox((prev) => prev.filter((n) => n.id !== item.id))}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/40 hover:text-rose-300 transition"
                              title="Dismiss"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Main Content Area */}
              <div className="flex-1 overflow-y-auto my-2.5 pr-1">
                {activeTab === 'home' && (
                  <HomePanel
                    focusSeconds={focusInfo.seconds}
                    isFocusRunning={focusInfo.isRunning}
                    onToggleFocus={() => {
                      setFocusInfo((prev) => ({
                        ...prev,
                        isRunning: !prev.isRunning,
                        seconds: prev.seconds <= 0 ? 25 * 60 : prev.seconds,
                      }));
                    }}
                    onSetFocusSeconds={(secs) => {
                      setFocusInfo((prev) => ({
                        ...prev,
                        seconds: secs,
                      }));
                    }}
                    onOpenClockFocus={async () => {
                      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
                        try {
                          const { invoke } = await import('@tauri-apps/api/core');
                          await invoke('open_focus_session');
                        } catch (err) {
                          console.error('Failed to open focus session:', err);
                        }
                      }
                    }}
                  />
                )}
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
                {activeTab === 'console' && <ConsoleTab />}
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
                    { id: 'console', icon: Terminal, label: 'Console' },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          console.info(`[Island] Tab -> ${tab.id}`);
                          setActiveTab(tab.id as TabType);
                        }}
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
          </>

        </div>
      </motion.div>
    </div>
  );
};
