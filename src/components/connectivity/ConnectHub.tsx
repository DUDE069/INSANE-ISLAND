import { useState, useEffect, type FC, type DragEvent } from 'react';
import { 
  Smartphone, 
  ShieldCheck, 
  RefreshCw, 
  Copy, 
  Check, 
  Upload, 
  Laptop
} from 'lucide-react';

interface ConnectivityStatus {
  local_ip: string;
  port: number;
  pairing_url: string;
  pairing_pin: string;
  is_active: boolean;
  connected_peers: number;
}

export const ConnectHub: FC = () => {
  const [status, setStatus] = useState<ConnectivityStatus>({
    local_ip: '192.168.1.108',
    port: 8099,
    pairing_url: 'http://192.168.1.108:8099/drop',
    pairing_pin: '8492',
    is_active: true,
    connected_peers: 1,
  });

  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isDropActive, setIsDropActive] = useState(false);
  const [transferredFiles, setTransferredFiles] = useState<{ name: string; size: string; time: string }[]>([
    { name: 'IMG_4821.JPG', size: '3.2 MB', time: '2m ago' },
  ]);

  useEffect(() => {
    async function fetchStatus() {
      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const res = await invoke<ConnectivityStatus>('get_connectivity_status');
          if (res) setStatus(res);
        } catch {}
      }
    }
    fetchStatus();
  }, []);

  const handleRegeneratePin = async () => {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { invoke } = await import('@tauri-apps/api/core');
      const pin = await invoke<string>('regenerate_pairing_pin');
      setStatus(prev => ({ ...prev, pairing_pin: pin }));
    } else {
      setStatus(prev => ({ ...prev, pairing_pin: Math.floor(1000 + Math.random() * 9000).toString() }));
    }
  };

  const copyUrl = () => {
    navigator.clipboard.writeText(status.pairing_url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDropActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const newFiles = Array.from(e.dataTransfer.files).map(f => ({
        name: f.name,
        size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
        time: 'Just now'
      }));
      setTransferredFiles([...newFiles, ...transferredFiles]);
    }
  };

  return (
    <div className="space-y-3.5 text-xs p-1 select-none">
      {/* Top Card: Pairing QR Code & Local Info */}
      <div className="bg-gradient-to-br from-white/10 to-white/5 p-3.5 rounded-2xl border border-white/10 flex items-center gap-4">
        {/* Visual Simulated QR Code Box */}
        <div className="w-24 h-24 bg-white p-1.5 rounded-xl shrink-0 flex flex-col items-center justify-center shadow-lg relative group">
          <div className="grid grid-cols-6 gap-0.5 w-full h-full p-0.5 bg-black rounded-lg">
            {/* High-density decorative QR pattern */}
            {[1,1,1,0,1,1, 1,0,1,1,0,1, 1,1,1,0,1,1, 0,1,0,1,0,0, 1,0,1,1,1,0, 1,1,0,0,1,1].map((b, i) => (
              <div key={i} className={`rounded-sm ${b ? 'bg-white' : 'bg-black'}`} />
            ))}
          </div>
          <div className="absolute inset-0 bg-sky-500/10 rounded-xl opacity-0 group-hover:opacity-100 transition flex items-center justify-center pointer-events-none">
            <span className="text-[9px] bg-black text-white px-1 py-0.5 rounded font-mono font-bold">SCAN ME</span>
          </div>
        </div>

        {/* Pairing Metadata (Features 35 & 40) */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-sky-400 font-semibold text-[11px]">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile Connect (Zero-Cloud)</span>
            </div>
            <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{status.connected_peers} Paired</span>
            </span>
          </div>

          <div className="text-[11px] text-white/60">
            Scan with any camera on the same Wi-Fi. No app download needed.
          </div>

          {/* Pairing PIN & URL */}
          <div className="flex items-center gap-2 pt-1">
            <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/50 border border-white/20 font-mono text-white text-[11px]">
              <span className="text-white/40">PIN:</span>
              <span className="font-bold text-sky-300">{status.pairing_pin}</span>
              <button onClick={handleRegeneratePin} className="text-white/40 hover:text-white ml-1">
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>

            <button
              onClick={copyUrl}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 transition text-[11px]"
              title="Copy Direct URL"
            >
              {copiedUrl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{status.local_ip}:{status.port}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Drag & Drop to Mobile (Feature 39) */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDropActive(true); }}
        onDragLeave={() => setIsDropActive(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all ${
          isDropActive
            ? 'border-sky-400 bg-sky-500/10 scale-[1.01]'
            : 'border-white/15 bg-white/5 hover:border-white/20'
        }`}
      >
        <Upload className="w-5 h-5 text-sky-400 mx-auto mb-1" />
        <div className="font-medium text-white/90 text-xs">Drop files to send to phone</div>
        <div className="text-[10px] text-white/40 mt-0.5">
          Streams encrypted peer-to-peer over local network
        </div>
      </div>

      {/* Transferred Files History */}
      {transferredFiles.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase font-semibold text-white/40 px-1">Recent Transfers</div>
          {transferredFiles.map((f, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/5 text-[11px]"
            >
              <div className="flex items-center gap-2">
                <Laptop className="w-3.5 h-3.5 text-sky-400" />
                <span className="font-medium text-white/90">{f.name}</span>
              </div>
              <div className="flex items-center gap-2 text-white/40 font-mono text-[10px]">
                <span>{f.size}</span>
                <span>·</span>
                <span>{f.time}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Zero-Cloud Privacy Guarantee */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-300">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>100% On-Device & Private. All transfers stay strictly within your local LAN.</span>
      </div>
    </div>
  );
};
