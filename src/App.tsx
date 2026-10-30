import { useEffect } from 'react';
import { useTauri } from './hooks/useTauri';
import { DynamicIsland } from './components/DynamicIsland';

export function App() {
  const {
    settings,
    updateSettings,
    monitors,
    isFullscreen,
    setIgnoreCursorEvents,
  } = useTauri();

  // Apply dark mode class to root
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <div className="w-screen h-screen flex flex-col items-center justify-start p-0 m-0 bg-transparent overflow-hidden">
      <DynamicIsland
        settings={settings}
        monitors={monitors}
        isFullscreen={isFullscreen}
        onUpdateSettings={updateSettings}
        setIgnoreCursorEvents={setIgnoreCursorEvents}
      />
    </div>
  );
}

export default App;
