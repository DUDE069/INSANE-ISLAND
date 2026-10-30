import { useState, useEffect, type FC } from 'react';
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
  Volume2
} from 'lucide-react';

export interface MediaSessionInfo {
  title: string;
  artist: string;
  album: string;
  is_playing: boolean;
  position_secs: number;
  duration_secs: number;
  source_app: string;
  available_sources: string[];
}

export const MediaHub: FC = () => {
  const [media, setMedia] = useState<MediaSessionInfo>({
    title: 'Starboy',
    artist: 'The Weeknd ft. Daft Punk',
    album: 'Starboy (Deluxe)',
    is_playing: true,
    position_secs: 74,
    duration_secs: 230,
    source_app: 'Spotify',
    available_sources: ['Spotify', 'Google Chrome', 'Microsoft Edge'],
  });

  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);

  // Poll real media state from backend
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    async function poll() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const res = await invoke<MediaSessionInfo>('get_media_state');
          if (res) setMedia(res);
        } catch {}
      } else {
        // Mock timeline advance
        setMedia(prev => ({
          ...prev,
          position_secs: prev.is_playing ? (prev.position_secs + 1) % prev.duration_secs : prev.position_secs
        }));
      }
    }

    poll();
    timer = setInterval(poll, 1000);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, []);

  const handlePlayPause = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      const playing = await invoke<boolean>('media_play_pause');
      setMedia(prev => ({ ...prev, is_playing: !!playing }));
    } else {
      setMedia(prev => ({ ...prev, is_playing: !prev.is_playing }));
    }
  };

  const handleNext = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('media_next');
      const res = await invoke<MediaSessionInfo>('get_media_state');
      if (res) setMedia(res);
    } else {
      setMedia(prev => ({ ...prev, title: 'Blinding Lights', artist: 'The Weeknd', position_secs: 0 }));
    }
  };

  const handlePrevious = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('media_previous');
      const res = await invoke<MediaSessionInfo>('get_media_state');
      if (res) setMedia(res);
    } else {
      setMedia(prev => ({ ...prev, title: 'Save Your Tears', artist: 'The Weeknd', position_secs: 0 }));
    }
  };

  const handleSourceChange = async (source: string) => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('media_switch_source', { source });
      const res = await invoke<MediaSessionInfo>('get_media_state');
      if (res) setMedia(res);
    } else {
      setMedia(prev => ({ ...prev, source_app: source }));
    }
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const progressPct = Math.round((media.position_secs / (media.duration_secs || 1)) * 100);

  return (
    <div className="space-y-4 text-xs p-1 select-none">
      {/* Source Selector Bar (Feature 23) */}
      <div className="flex items-center justify-between bg-white/5 p-2 rounded-xl border border-white/10">
        <div className="flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 text-sky-400" />
          <span className="text-[11px] font-medium text-white/70">Audio Source</span>
        </div>

        <select
          value={media.source_app}
          onChange={(e) => handleSourceChange(e.target.value)}
          className="bg-black/50 border border-white/20 rounded-lg px-2.5 py-1 text-xs text-white outline-none"
        >
          {media.available_sources.map(s => (
            <option key={s} value={s} className="bg-zinc-900 text-white">{s}</option>
          ))}
        </select>
      </div>

      {/* Main Player Card */}
      <div className="bg-gradient-to-br from-white/10 to-white/5 p-4 rounded-2xl border border-white/10 flex items-center gap-4">
        {/* Animated Vinyl Disc Art */}
        <div className="relative shrink-0">
          <div className={`w-20 h-20 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-800 to-zinc-950 border-2 border-white/20 shadow-xl flex items-center justify-center ${
            media.is_playing ? 'animate-spin' : ''
          }`} style={{ animationDuration: '6s' }}>
            {/* Center label */}
            <div className="w-8 h-8 rounded-full bg-sky-500/30 border border-sky-400/50 flex items-center justify-center">
              <Disc className="w-4 h-4 text-sky-300" />
            </div>
          </div>
        </div>

        {/* Track Metadata (Feature 21) */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] text-sky-400 font-semibold uppercase tracking-wider">
            <Music2 className="w-3 h-3" />
            <span>Now Playing</span>
          </div>

          <div className="text-base font-bold text-white truncate tracking-tight select-text">
            {media.title}
          </div>

          <div className="text-xs text-white/60 truncate font-medium">
            {media.artist}
          </div>

          <div className="text-[10px] text-white/40 truncate">
            {media.album}
          </div>
        </div>
      </div>

      {/* Timeline Scrubber */}
      <div className="space-y-1">
        <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden cursor-pointer">
          <div
            className="bg-gradient-to-r from-sky-400 to-purple-400 h-full rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex justify-between text-[10px] font-mono text-white/40">
          <span>{formatSec(media.position_secs)}</span>
          <span>{formatSec(media.duration_secs)}</span>
        </div>
      </div>

      {/* Media Transport Controls (Feature 22) */}
      <div className="flex items-center justify-center gap-4 pt-1">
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
          className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition"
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
          className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition"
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

      {/* Compact Lyrics / Live Ticker (Feature 26) */}
      <div className="bg-black/30 p-2.5 rounded-xl border border-white/5 flex items-center gap-2">
        <Volume2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        <div className="text-[11px] text-white/70 italic truncate">
          &ldquo;I&apos;m trying to put you in the worst mood, ah. P1 cleaner than your church shoes, ah...&rdquo;
        </div>
      </div>
    </div>
  );
};
