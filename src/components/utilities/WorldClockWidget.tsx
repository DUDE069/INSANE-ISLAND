import { useState, useEffect, type FC } from 'react';
import { Globe, Sun, Moon } from 'lucide-react';

interface CityTime {
  city: string;
  country: string;
  timezone: string;
  offsetLabel: string;
}

const cities: CityTime[] = [
  { city: 'London', country: 'UK', timezone: 'Europe/London', offsetLabel: 'GMT/BST' },
  { city: 'New York', country: 'USA', timezone: 'America/New_York', offsetLabel: 'EDT/EST' },
  { city: 'San Francisco', country: 'USA', timezone: 'America/Los_Angeles', offsetLabel: 'PDT/PST' },
  { city: 'Tokyo', country: 'Japan', timezone: 'Asia/Tokyo', offsetLabel: 'JST' },
  { city: 'Mumbai', country: 'India', timezone: 'Asia/Kolkata', offsetLabel: 'IST' },
  { city: 'Sydney', country: 'Australia', timezone: 'Australia/Sydney', offsetLabel: 'AEST' },
];

export const WorldClockWidget: FC = () => {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getTimeData = (tz: string) => {
    const timeStr = now.toLocaleTimeString('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true });
    const hour = parseInt(now.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', hour12: false }));
    const isDay = hour >= 6 && hour < 19;
    const dateStr = now.toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });
    return { timeStr, isDay, dateStr };
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center gap-2 text-white/50 border-b border-white/10 pb-2">
        <Globe className="w-4 h-4 text-sky-400" />
        <span className="font-medium text-white/90">Global Time Zones</span>
      </div>

      <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
        {cities.map((c) => {
          const { timeStr, isDay, dateStr } = getTimeData(c.timezone);
          return (
            <div
              key={c.city}
              className="bg-white/5 p-2.5 rounded-xl border border-white/10 hover:border-white/20 transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white/90">{c.city}</div>
                  <div className="text-[10px] text-white/40">{c.country} · {c.offsetLabel}</div>
                </div>
                {isDay ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-indigo-300" />
                )}
              </div>

              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-base font-bold font-mono text-sky-300">{timeStr}</span>
                <span className="text-[10px] text-white/40">{dateStr}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
