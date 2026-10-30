import { useState, type FC } from 'react';
import { ClipboardWidget } from './ClipboardWidget';
import { NotesWidget } from './NotesWidget';
import { ConvertersWidget } from './ConvertersWidget';
import { TimersWidget } from './TimersWidget';
import { CalculatorWidget } from './CalculatorWidget';
import { WorldClockWidget } from './WorldClockWidget';
import { FileShelfWidget } from './FileShelfWidget';
import { 
  Clipboard, 
  FileText, 
  ArrowRightLeft, 
  Timer, 
  Calculator, 
  Globe, 
  FolderDown 
} from 'lucide-react';

type UtilitySection = 'clipboard' | 'notes' | 'converters' | 'timers' | 'calculator' | 'worldclock' | 'shelf';

export const UtilitiesHub: FC = () => {
  const [section, setSection] = useState<UtilitySection>('clipboard');

  const navigation = [
    { id: 'clipboard', name: 'Clipboard', icon: Clipboard },
    { id: 'notes', name: 'Notes', icon: FileText },
    { id: 'timers', name: 'Timers', icon: Timer },
    { id: 'converters', name: 'Convert', icon: ArrowRightLeft },
    { id: 'calculator', name: 'Math', icon: Calculator },
    { id: 'worldclock', name: 'Clocks', icon: Globe },
    { id: 'shelf', name: 'Shelf', icon: FolderDown },
  ];

  return (
    <div className="space-y-3 p-1">
      {/* Sub-navigation bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-white/10 scrollbar-none">
        {navigation.map((item) => (
          <button
            key={item.id}
            onClick={() => setSection(item.id as UtilitySection)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium transition shrink-0 ${
              section === item.id
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <item.icon className="w-3.5 h-3.5" />
            <span>{item.name}</span>
          </button>
        ))}
      </div>

      {/* Active Section Content */}
      <div className="pt-1">
        {section === 'clipboard' && <ClipboardWidget />}
        {section === 'notes' && <NotesWidget />}
        {section === 'timers' && <TimersWidget />}
        {section === 'converters' && <ConvertersWidget />}
        {section === 'calculator' && <CalculatorWidget />}
        {section === 'worldclock' && <WorldClockWidget />}
        {section === 'shelf' && <FileShelfWidget />}
      </div>
    </div>
  );
};
