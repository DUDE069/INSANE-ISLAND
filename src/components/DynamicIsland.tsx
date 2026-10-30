import { useState, useRef, useEffect, type FC } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppSettings, IslandState, MonitorInfo, TabType } from '../types';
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
  const leaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Live Clock update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Global Ctrl+K listener to trigger Command Palette (Feature 46)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIslandState('expanded');
        setActiveTab('launcher');
        setIgnoreCursorEvents(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setIgnoreCursorEvents]);

  // Handle Fullscreen auto-hide (Feature 44)
  if (settings.fullscreen_autohide && isFullscreen) {
    return null;
  }

  // Mouse Enter: activate pointer events on window
  const handleMouseEnter = async () => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    // Enable interaction
    await setIgnoreCursorEvents(false);
  };

  // Mouse Leave: auto-collapse after delay and restore passthrough
  const handleMouseLeave = () => {
    leaveTimerRef.current = setTimeout(async () => {
      setIslandState('idle');
      // Pass-through cursor clicks when collapsed
      await setIgnoreCursorEvents(true);
    }, settings.auto_collapse_ms);
  };

  // Theme Class Resolver
  const getThemeClasses = () => {
    switch (settings.theme) {
      case 'acrylic':
        return 'bg-zinc-950/80 backdrop-blur-2xl border-white/20 shadow-[0_16px_40px_rgba(0,0,0,0.6)]';
      case 'midnight':
        return 'bg-[#080d1a]/95 backdrop-blur-2xl border-sky-500/30 shadow-[0_16px_40px_rgba(8,13,26,0.8)]';
      case 'light':
        return 'bg-white/95 backdrop-blur-2xl border-zinc-300 text-zinc-900 shadow-[0_16px_40px_rgba(0,0,0,0.15)]';
      case 'oled':
      default:
        return 'bg-black border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.8)]';
    }
  };

  // Animation variants with tuned spring physics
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
          if (islandState === 'idle') setIslandState('expanded');
        }}
        style={{
          borderRadius: islandState === 'expanded' ? 28 : settings.border_radius,
          marginTop: settings.offset_y,
        }}
        className={`relative overflow-hidden cursor-pointer border transition-colors ${getThemeClasses()} ${
          islandState === 'expanded'
            ? 'w-[580px] h-[450px] cursor-default'
            : islandState === 'status'
            ? 'w-[320px] h-[38px]'
            : `w-[${settings.notch_width}px] h-[${settings.notch_height}px]`
        }`}
      >
        {/* State: IDLE CAPSULE */}
        {islandState === 'idle' && (
          <motion.div
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full h-full px-3.5 flex items-center justify-between text-white text-xs font-medium"
            style={{ width: settings.notch_width, height: settings.notch_height }}
          >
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

            {/* Right: Battery */}
            <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium shrink-0">
              <Battery className="w-3.5 h-3.5" />
              <span>88%</span>
            </div>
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
      </motion.div>
    </div>
  );
};
