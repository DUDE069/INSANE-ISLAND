import { useState, useEffect, useRef, useCallback, type FC } from 'react';
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Shuffle, 
  Repeat, 
  Disc, 
  Music2, 
  Radio,
  Volume2,
  VolumeX,
  Volume1
} from 'lucide-react';
import { MediaMultiState } from '../../types';

export const MediaHub: FC = () => {
  const [media, setMedia] = useState<MediaMultiState>({
    active_session_id: null,
    sessions: [],
    title: 'No Media Playing',
    artist: 'Idle',
    album: '',
    is_playing: false,
    position_secs: 0,
    duration_secs: 180,
    source_app: 'Windows',
    available_sources: ['Spotify', 'Google Chrome', 'Microsoft Edge'],
  });

  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);

  // Decoupled Seek Scrubber state (prevents jitter / rubber-banding during scrub)
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPosition, setScrubPosition] = useState(0);

  // Volume state (per-app or master)
  const [volumeLevel, setVolumeLevel] = useState<number>(75);
  const [isMuted, setIsMuted] = useState(false);
  const volumeDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Real-time 3-bar visualizer levels [0..255]
  const [visualizerBars, setVisualizerBars] = useState<[number, number, number]>([0, 0, 0]);

  // Event-Driven GSMTC Real-time state push listener (zero interval polling!)
  useEffect(() => {
    let unlistenMedia: (() => void) | undefined;
    let unlistenVisualizer: (() => void) | undefined;
    let active = true;

    async function initMediaHub() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const { listen } = await import('@tauri-apps/api/event');

          // 1. Initial State Fetch
          const res = await invoke<MediaMultiState>('get_media_state');
          if (res && active) {
            setMedia(res);
            const activeSession = res.sessions?.find((s) => s.session_id === res.active_session_id) || res.sessions?.[0];
            if (activeSession && typeof activeSession.volume === 'number') {
              setVolumeLevel(activeSession.volume);
            }
          }

          // 2. Event-Driven Real-time GSMTC push updates
          unlistenMedia = await listen<MediaMultiState>('media-state-changed', (event) => {
            if (!active) return;
            setMedia(event.payload);
            const activeSession = event.payload.sessions?.find((s) => s.session_id === event.payload.active_session_id) || event.payload.sessions?.[0];
            if (activeSession && typeof activeSession.volume === 'number') {
              setVolumeLevel(activeSession.volume);
            }
          });

          // 3. Real-time 3-Bar Audio Visualizer Stream
          unlistenVisualizer = await listen<[number, number, number]>('audio-visualizer', (event) => {
            if (!active) return;
            setVisualizerBars(event.payload);
          });
        } catch (e) {
          console.warn('MediaHub event listener init failed:', e);
        }
      }
    }

    initMediaHub();

    return () => {
      active = false;
      if (unlistenMedia) unlistenMedia();
      if (unlistenVisualizer) unlistenVisualizer();
    };
  }, []);

  const isScrubbingRef = useRef(false);
  const scrubPositionRef = useRef(0);

  // Update current scrub position when not user-scrubbing
  useEffect(() => {
    if (!isScrubbing) {
      setScrubPosition(media.position_secs);
      scrubPositionRef.current = media.position_secs;
    }
  }, [media.position_secs, isScrubbing]);

  // Smooth local progression every 1 second when media is playing
  useEffect(() => {
    if (!media.is_playing || isScrubbing) return;
    const ticker = setInterval(() => {
      setMedia((prev) => {
        if (!prev.is_playing) return prev;
        const dur = Math.max(prev.duration_secs || 180, 1);
        if (prev.position_secs >= dur) return prev;
        return { ...prev, position_secs: prev.position_secs + 1 };
      });
    }, 1000);
    return () => clearInterval(ticker);
  }, [media.is_playing, isScrubbing]);

  const handlePlayPause = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      const playing = await invoke<boolean>('media_play_pause', { sessionId: media.active_session_id });
      setMedia((prev) => ({ ...prev, is_playing: !!playing }));
    } else {
      setMedia((prev) => ({ ...prev, is_playing: !prev.is_playing }));
    }
  };

  const handleNext = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('media_next', { sessionId: media.active_session_id });
    }
  };

  const handlePrevious = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('media_previous', { sessionId: media.active_session_id });
    }
  };

  const commitSeek = useCallback(async (targetSecs: number) => {
    setMedia((prev) => ({ ...prev, position_secs: targetSecs }));
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('media_seek', {
          sessionId: media.active_session_id,
          positionSecs: Math.round(targetSecs),
        });
      } catch (err) {
        console.warn('Failed to commit seek:', err);
      }
    }
  }, [media.active_session_id]);

  // Seek Scrubber: pointer down and change handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLInputElement>) => {
    setIsScrubbing(true);
    isScrubbingRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetDur = Math.max(media.duration_secs || 180, 1);
    const newPos = Math.round(ratio * targetDur);
    setScrubPosition(newPos);
    scrubPositionRef.current = newPos;
  };

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setScrubPosition(val);
    scrubPositionRef.current = val;
  };

  // Global pointerup listener ensures scrubbing release is ALWAYS caught (even outside element)
  useEffect(() => {
    const handleGlobalPointerUp = () => {
      if (isScrubbingRef.current) {
        isScrubbingRef.current = false;
        setIsScrubbing(false);
        commitSeek(scrubPositionRef.current);
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerUp);
    return () => window.removeEventListener('pointerup', handleGlobalPointerUp);
  }, [commitSeek]);

  // Throttled Per-App Volume slider
  const handleVolumeChange = (newVol: number) => {
    setVolumeLevel(newVol);
    if (newVol > 0 && isMuted) setIsMuted(false);

    if (volumeDebounceRef.current) clearTimeout(volumeDebounceRef.current);
    volumeDebounceRef.current = setTimeout(async () => {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('media_set_volume', {
            sessionId: media.active_session_id,
            volume: Math.round(newVol),
          });
        } catch (e) {
          console.warn('Failed to set per-app volume:', e);
        }
      }
    }, 40); // 40ms throttle
  };

  const handleToggleMute = async () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    const targetVol = nextMute ? 0 : (volumeLevel || 50);
    handleVolumeChange(targetVol);
  };

  const handleSourceSelect = async (sessionIdOrSource: string) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      // If it matches an active session id, activate that session
      const foundSession = media.sessions.find((s) => s.session_id === sessionIdOrSource);
      if (foundSession) {
        await invoke('media_switch_source', { source: foundSession.source_app });
      } else {
        await invoke('media_switch_source', { source: sessionIdOrSource });
      }
    }
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const totalDuration = Math.max(media.duration_secs || 180, 1);
  const displayPosition = isScrubbing ? scrubPosition : media.position_secs;
  const progressPct = Math.min(Math.max((displayPosition / totalDuration) * 100, 0), 100);

  return (
    <div className="space-y-4 text-xs p-1 select-none">
      {/* Session / Audio Source Selector Bar */}
      <div className="flex items-center justify-between bg-white/5 p-2 rounded-xl border border-white/10">
        <div className="flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="text-[11px] font-medium text-white/70">Audio Session</span>
          {media.sessions.length > 1 && (
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-sky-500/20 text-sky-300 font-mono">
              {media.sessions.length} active
            </span>
          )}
        </div>

        <select
          value={media.active_session_id || media.source_app}
          onChange={(e) => handleSourceSelect(e.target.value)}
          className="bg-black/60 border border-white/20 rounded-lg px-2.5 py-1 text-xs text-white outline-none cursor-pointer max-w-[200px] truncate"
        >
          {media.sessions.length > 0 ? (
            media.sessions.map((s) => (
              <option key={s.session_id} value={s.session_id} className="bg-zinc-900 text-white">
                {s.source_app} {s.is_playing ? '▶' : '⏸'} ({s.title ? s.title.slice(0, 24) : 'Idle'})
              </option>
            ))
          ) : (
            media.available_sources.map((s) => (
              <option key={s} value={s} className="bg-zinc-900 text-white">
                {s}
              </option>
            ))
          )}
        </select>
      </div>

      {/* Main Player Card */}
      <div className="bg-gradient-to-br from-white/10 to-white/5 p-4 rounded-2xl border border-white/10 flex items-center gap-4 relative overflow-hidden">
        {/* Animated Vinyl Disc Art with Reactive Audio Glow */}
        <div className="relative shrink-0">
          <div
            className={`w-20 h-20 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-800 to-zinc-950 border-2 border-white/20 shadow-xl flex items-center justify-center transition-all ${
              media.is_playing ? 'animate-spin' : ''
            }`}
            style={{
              animationDuration: '6s',
              boxShadow: media.is_playing
                ? `0 0 24px rgba(56, 189, 248, ${(visualizerBars[0] / 255) * 0.4 + 0.1})`
                : undefined,
            }}
          >
            {/* Center label */}
            <div className="w-8 h-8 rounded-full bg-sky-500/30 border border-sky-400/50 flex items-center justify-center">
              <Disc className="w-4 h-4 text-sky-300" />
            </div>
          </div>
        </div>

        {/* Track Metadata & Real-time Visualizer */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] text-sky-400 font-semibold uppercase tracking-wider">
              <Music2 className="w-3 h-3" />
              <span>{media.source_app || 'Now Playing'}</span>
            </div>

            {/* Real-Time Dynamic 3-Bar Audio Visualizer */}
            <div className="flex items-end gap-1 h-3.5 px-1.5 py-0.5 rounded bg-black/40 border border-white/10" title="WASAPI Real-time FFT Audio Telemetry">
              <span
                className="w-1 bg-emerald-400 rounded-full transition-all duration-75"
                style={{ height: `${Math.max(2, (visualizerBars[0] / 255) * 12)}px` }}
              />
              <span
                className="w-1 bg-sky-400 rounded-full transition-all duration-75"
                style={{ height: `${Math.max(2, (visualizerBars[1] / 255) * 12)}px` }}
              />
              <span
                className="w-1 bg-purple-400 rounded-full transition-all duration-75"
                style={{ height: `${Math.max(2, (visualizerBars[2] / 255) * 12)}px` }}
              />
            </div>
          </div>

          <div className="text-base font-bold text-white truncate tracking-tight select-text" title={media.title}>
            {media.title || 'No Media Playing'}
          </div>

          <div className="text-xs text-white/60 truncate font-medium" title={media.artist}>
            {media.artist || 'Idle System Media'}
          </div>

          <div className="text-[10px] text-white/40 truncate" title={media.album}>
            {media.album || ''}
          </div>
        </div>
      </div>

      {/* Interactive Seek Scrub Slider (Decoupled from polling) */}
      <div className="space-y-1">
        <div className="relative flex items-center group py-1">
          <input
            type="range"
            min={0}
            max={totalDuration}
            step={1}
            value={displayPosition}
            onPointerDown={handlePointerDown}
            onChange={handleSeekChange}
            className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-sky-400 focus:outline-none transition-all group-hover:h-2"
            style={{
              background: `linear-gradient(to right, rgb(56 189 248) 0%, rgb(192 132 252) ${progressPct}%, rgba(255, 255, 255, 0.1) ${progressPct}%, rgba(255, 255, 255, 0.1) 100%)`,
            }}
          />
        </div>

        <div className="flex justify-between text-[10px] font-mono text-white/40 px-0.5">
          <span>{formatSec(displayPosition)}</span>
          <span>{formatSec(totalDuration)}</span>
        </div>
      </div>

      {/* Media Transport Controls */}
      <div className="flex items-center justify-center gap-4 pt-0.5">
        <button
          onClick={() => setIsShuffle(!isShuffle)}
          className={`p-2 rounded-xl transition ${
            isShuffle ? 'text-sky-400 bg-sky-500/10' : 'text-white/40 hover:text-white'
          }`}
          title="Shuffle"
        >
          <Shuffle className="w-4 h-4" />
        </button>

        <button
          onClick={handlePrevious}
          className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition active:scale-95"
          title="Previous Track"
        >
          <SkipBack className="w-5 h-5" />
        </button>

        <button
          onClick={handlePlayPause}
          className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 shadow-lg transition"
          title={media.is_playing ? 'Pause' : 'Play'}
        >
          {media.is_playing ? <Pause className="w-5 h-5 fill-black" /> : <Play className="w-5 h-5 fill-black ml-0.5" />}
        </button>

        <button
          onClick={handleNext}
          className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition active:scale-95"
          title="Next Track"
        >
          <SkipForward className="w-5 h-5" />
        </button>

        <button
          onClick={() => setIsRepeat(!isRepeat)}
          className={`p-2 rounded-xl transition ${
            isRepeat ? 'text-sky-400 bg-sky-500/10' : 'text-white/40 hover:text-white'
          }`}
          title="Repeat"
        >
          <Repeat className="w-4 h-4" />
        </button>
      </div>

      {/* Dedicated Per-App Session Volume Control Slider */}
      <div className="bg-black/40 p-2.5 rounded-xl border border-white/5 flex items-center gap-2.5">
        <button
          onClick={handleToggleMute}
          className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white transition shrink-0"
          title={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted || volumeLevel === 0 ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : volumeLevel < 50 ? (
            <Volume1 className="w-4 h-4 text-sky-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-sky-400" />
          )}
        </button>

        <div className="flex-1 flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={isMuted ? 0 : volumeLevel}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-sky-400 focus:outline-none"
            style={{
              background: `linear-gradient(to right, rgb(56 189 248) 0%, rgb(56 189 248) ${isMuted ? 0 : volumeLevel}%, rgba(255, 255, 255, 0.1) ${isMuted ? 0 : volumeLevel}%, rgba(255, 255, 255, 0.1) 100%)`,
            }}
          />
        </div>

        <span className="text-[10px] font-mono text-white/50 w-7 text-right shrink-0">
          {isMuted ? '0%' : `${volumeLevel}%`}
        </span>
      </div>
    </div>
  );
};
