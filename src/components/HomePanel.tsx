import { useState, useEffect, type FC } from 'react';
import { 
  Cpu, 
  HardDrive, 
  Battery, 
  CloudSun, 
  Search, 
  Globe, 
  MessageSquare,
  Sparkles,
  ExternalLink
} from 'lucide-react';

export const HomePanel: FC = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [statusMessage, setStatusMessage] = useState('Productive Mode');
  const [isEditingStatus, setIsEditingStatus] = useState(false);
  const [liveMetrics, setLiveMetrics] = useState({
    cpu: 14,
    cpuFreq: 2.8,
    cpuTemp: 42,
    ramGb: 5.8,
    ramPercent: 36,
    battery: 88,
    charging: true,
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);

    // Poll live hardware metrics for glance widgets
    const pollMetrics = () => {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        import('@tauri-apps/api/core').then(({ invoke }) => {
          invoke<any>('get_system_metrics').then(m => {
            if (m) {
              setLiveMetrics({
                cpu: Math.round(m.cpu_usage),
                cpuFreq: m.cpu_freq_mhz ? +(m.cpu_freq_mhz / 1000).toFixed(1) : 2.8,
                cpuTemp: Math.round(m.cpu_temp_celsius || 42),
                ramGb: +(m.ram_used_bytes / (1024 * 1024 * 1024)).toFixed(1),
                ramPercent: Math.round((m.ram_used_bytes / (m.ram_total_bytes || 1)) * 100),
                battery: m.battery_percent ?? 88,
                charging: m.battery_charging,
              });
            }
          }).catch(() => {});
        });
      }
    };

    pollMetrics();
    const metricTimer = setInterval(pollMetrics, 2000);

    return () => {
      clearInterval(timer);
      clearInterval(metricTimer);
    };
  }, []);

  const quickLinks = [
    { name: 'Google', url: 'https://google.com', icon: Globe },
    { name: 'GitHub', url: 'https://github.com', icon: ExternalLink },
    { name: 'YouTube', url: 'https://youtube.com', icon: ExternalLink },
    { name: 'Stack Overflow', url: 'https://stackoverflow.com', icon: ExternalLink },
  ];

  return (
    <div className="space-y-3.5 text-xs text-white/80 p-1">
      {/* Header: Greeting & Clock */}
      <div className="flex items-center justify-between bg-white/5 rounded-2xl p-3 border border-white/10">
        <div>
          <div className="text-[11px] text-white/50 font-medium">
            {currentTime.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </div>
          <div className="text-xl font-bold font-mono text-white tracking-tight">
            {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        </div>

        {/* Status Message (Feature 9) */}
        <div className="text-right">
          <div className="text-[10px] text-white/40 uppercase tracking-wider font-semibold">Status</div>
          {isEditingStatus ? (
            <input
              type="text"
              value={statusMessage}
              onChange={(e) => setStatusMessage(e.target.value)}
              onBlur={() => setIsEditingStatus(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingStatus(false)}
              autoFocus
              className="bg-black/60 border border-sky-400 rounded-lg px-2 py-0.5 text-xs text-white text-right outline-none w-32"
            />
          ) : (
            <button
              onClick={() => setIsEditingStatus(true)}
              className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 font-medium bg-sky-500/10 px-2 py-0.5 rounded-lg border border-sky-400/20 transition"
              title="Click to edit notch status banner"
            >
              <MessageSquare className="w-3 h-3" />
              <span>{statusMessage}</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid: Live Glance Widgets */}
      <div className="grid grid-cols-3 gap-2.5">
        {/* CPU Glance */}
        <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <span className="text-[10px] uppercase font-semibold">Processor</span>
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-1">
            <div className="text-base font-bold text-white font-mono flex items-baseline justify-between">
              <span>{liveMetrics.cpu}%</span>
              <span className="text-[10px] text-white/50 font-normal">{liveMetrics.cpuTemp}°C · {liveMetrics.cpuFreq}GHz</span>
            </div>
            <div className="w-full bg-white/10 h-1 rounded-full mt-1.5 overflow-hidden">
              <div className="bg-emerald-400 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, liveMetrics.cpu)}%` }} />
            </div>
          </div>
        </div>

        {/* RAM Glance */}
        <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <span className="text-[10px] uppercase font-semibold">Memory</span>
            <HardDrive className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="mt-1">
            <div className="text-base font-bold text-white font-mono">{liveMetrics.ramGb} GB</div>
            <div className="w-full bg-white/10 h-1 rounded-full mt-1.5 overflow-hidden">
              <div className="bg-sky-400 h-full rounded-full transition-all duration-500" style={{ width: `${liveMetrics.ramPercent}%` }} />
            </div>
          </div>
        </div>

        {/* Battery & Power */}
        <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50">
            <span className="text-[10px] uppercase font-semibold">Power</span>
            <Battery className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="mt-1">
            <div className="text-base font-bold text-white font-mono">{liveMetrics.battery}%</div>
            <div className="text-[10px] text-emerald-400 font-medium">{liveMetrics.charging ? 'Plugged In (AC)' : 'On Battery'}</div>
          </div>
        </div>
      </div>

      {/* Quick Search Row (Feature 5) */}
      <div className="bg-white/5 rounded-2xl p-2.5 border border-white/10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const input = (e.currentTarget.elements.namedItem('search') as HTMLInputElement).value;
            if (input) window.open(`https://www.google.com/search?q=${encodeURIComponent(input)}`, '_blank');
          }}
          className="flex items-center gap-2 bg-black/40 border border-white/15 rounded-xl px-2.5 py-1.5"
        >
          <Search className="w-3.5 h-3.5 text-white/40 shrink-0" />
          <input
            name="search"
            type="text"
            placeholder="Search Google, GitHub, Stack Overflow..."
            className="w-full bg-transparent border-none text-xs text-white placeholder-white/40 outline-none"
          />
          <button type="submit" className="text-[10px] bg-white/10 hover:bg-white/20 text-white/80 px-2 py-0.5 rounded-md transition font-medium">
            Search
          </button>
        </form>

        {/* Quick Links Row (Feature 4) */}
        <div className="flex items-center gap-1.5 mt-2">
          {quickLinks.map((link) => (
            <a
              key={link.name}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/15 text-[11px] text-white/70 hover:text-white transition"
            >
              <link.icon className="w-3 h-3 text-sky-400" />
              <span>{link.name}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Weather & Daily Focus Preview */}
      <div className="bg-gradient-to-r from-sky-500/10 via-purple-500/10 to-emerald-500/10 rounded-2xl p-3 border border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/20 text-sky-300">
            <CloudSun className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">Partly Cloudy · 24°C</div>
            <div className="text-[10px] text-white/50">Air Quality: Good · UV: 3 (Moderate)</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/10 text-[11px] text-white/90 font-medium">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>REA Island Ready</span>
        </div>
      </div>
    </div>
  );
};
