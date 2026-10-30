import { useState, useEffect, type FC } from 'react';
import { Play, Pause, RotateCcw, Timer, Flag, Coffee } from 'lucide-react';

export const TimersWidget: FC = () => {
  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');

  // Pomodoro State (25m default)
  const [pomodoroSeconds, setPomodoroSeconds] = useState(25 * 60);
  const [isPomoRunning, setIsPomoRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);

  // Stopwatch State
  const [stopwatchMs, setStopwatchMs] = useState(0);
  const [isStopwatchRunning, setIsStopwatchRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);

  // Pomodoro Interval
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPomoRunning && pomodoroSeconds > 0) {
      interval = setInterval(() => {
        setPomodoroSeconds((prev) => prev - 1);
      }, 1000);
    } else if (pomodoroSeconds === 0 && isPomoRunning) {
      setIsPomoRunning(false);
      if (!isBreak) {
        setIsBreak(true);
        setPomodoroSeconds(5 * 60); // 5 min break
      } else {
        setIsBreak(false);
        setPomodoroSeconds(25 * 60);
      }
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPomoRunning, pomodoroSeconds, isBreak]);

  // Stopwatch Interval
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isStopwatchRunning) {
      interval = setInterval(() => {
        setStopwatchMs((prev) => prev + 50);
      }, 50);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isStopwatchRunning]);

  const formatPomoTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const formatStopwatch = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const centisec = Math.floor((ms % 1000) / 10);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${centisec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
          <button
            onClick={() => setMode('pomodoro')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition ${
              mode === 'pomodoro'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Pomodoro Focus</span>
          </button>

          <button
            onClick={() => setMode('stopwatch')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition ${
              mode === 'stopwatch'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>Stopwatch</span>
          </button>
        </div>

        {mode === 'pomodoro' && (
          <span className="text-[10px] text-amber-400 font-medium">
            {isBreak ? '☕ 5m Rest Interval' : '🎯 25m Focus Sprint'}
          </span>
        )}
      </div>

      {/* Pomodoro Panel */}
      {mode === 'pomodoro' && (
        <div className="bg-white/5 rounded-2xl p-4 border border-white/10 flex flex-col items-center justify-center space-y-3">
          <div className="text-4xl font-mono font-extrabold text-white tracking-wider">
            {formatPomoTime(pomodoroSeconds)}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPomoRunning(!isPomoRunning)}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-semibold text-xs transition"
            >
              {isPomoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPomoRunning ? 'Pause' : 'Start'}</span>
            </button>

            <button
              onClick={() => {
                setIsPomoRunning(false);
                setIsBreak(false);
                setPomodoroSeconds(25 * 60);
              }}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Stopwatch Panel */}
      {mode === 'stopwatch' && (
        <div className="bg-white/5 rounded-2xl p-3 border border-white/10 space-y-3">
          <div className="text-3xl font-mono font-extrabold text-white text-center tracking-wider">
            {formatStopwatch(stopwatchMs)}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => setIsStopwatchRunning(!isStopwatchRunning)}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs transition"
            >
              {isStopwatchRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isStopwatchRunning ? 'Stop' : 'Start'}</span>
            </button>

            {isStopwatchRunning && (
              <button
                onClick={() => setLaps([stopwatchMs, ...laps])}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition font-medium"
              >
                <Flag className="w-3.5 h-3.5 text-sky-400" />
                <span>Lap</span>
              </button>
            )}

            <button
              onClick={() => {
                setIsStopwatchRunning(false);
                setStopwatchMs(0);
                setLaps([]);
              }}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Laps List */}
          {laps.length > 0 && (
            <div className="max-h-24 overflow-y-auto space-y-1 pt-2 border-t border-white/5 pr-1 font-mono text-[11px]">
              {laps.map((lap, index) => (
                <div key={index} className="flex justify-between text-white/60">
                  <span>Lap {laps.length - index}</span>
                  <span className="text-white/90">{formatStopwatch(lap)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
