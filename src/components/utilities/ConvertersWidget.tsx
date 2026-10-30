import { useState, type FC } from 'react';
import { ArrowRightLeft, DollarSign, Scale, Ruler, HardDrive, Thermometer } from 'lucide-react';

type ConverterCategory = 'currency' | 'length' | 'weight' | 'data' | 'temp';

export const ConvertersWidget: FC = () => {
  const [category, setCategory] = useState<ConverterCategory>('currency');
  const [fromVal, setFromVal] = useState<string>('100');

  // Currency Rates (Mocked/Cached baseline)
  const currencyRates: Record<string, number> = {
    USD: 1.0,
    EUR: 0.92,
    GBP: 0.78,
    INR: 84.2,
    JPY: 152.4,
    CAD: 1.39,
    AUD: 1.51,
  };

  const [fromCurr, setFromCurr] = useState('USD');
  const [toCurr, setToCurr] = useState('INR');

  // Length Units in meters
  const lengthUnits: Record<string, number> = {
    Meters: 1.0,
    Kilometers: 1000.0,
    Feet: 0.3048,
    Inches: 0.0254,
    Miles: 1609.34,
    Centimeters: 0.01,
  };
  const [fromLength, setFromLength] = useState('Kilometers');
  const [toLength, setToLength] = useState('Miles');

  // Weight Units in grams
  const weightUnits: Record<string, number> = {
    Kilograms: 1000.0,
    Grams: 1.0,
    Pounds: 453.592,
    Ounces: 28.3495,
  };
  const [fromWeight, setFromWeight] = useState('Kilograms');
  const [toWeight, setToWeight] = useState('Pounds');

  // Digital Data Units in Bytes
  const dataUnits: Record<string, number> = {
    Bytes: 1,
    KB: 1024,
    MB: 1024 * 1024,
    GB: 1024 * 1024 * 1024,
    TB: 1024 * 1024 * 1024 * 1024,
  };
  const [fromData, setFromData] = useState('GB');
  const [toData, setToData] = useState('MB');

  // Temperature logic
  const [fromTemp, setFromTemp] = useState('Celsius');
  const [toTemp, setToTemp] = useState('Fahrenheit');

  const computeResult = (): string => {
    const num = parseFloat(fromVal);
    if (isNaN(num)) return '0';

    switch (category) {
      case 'currency': {
        const inUSD = num / (currencyRates[fromCurr] || 1);
        const target = inUSD * (currencyRates[toCurr] || 1);
        return target.toFixed(2);
      }
      case 'length': {
        const inMeters = num * (lengthUnits[fromLength] || 1);
        const target = inMeters / (lengthUnits[toLength] || 1);
        return target.toFixed(4);
      }
      case 'weight': {
        const inGrams = num * (weightUnits[fromWeight] || 1);
        const target = inGrams / (weightUnits[toWeight] || 1);
        return target.toFixed(3);
      }
      case 'data': {
        const inBytes = num * (dataUnits[fromData] || 1);
        const target = inBytes / (dataUnits[toData] || 1);
        return target.toLocaleString(undefined, { maximumFractionDigits: 4 });
      }
      case 'temp': {
        if (fromTemp === toTemp) return num.toString();
        if (fromTemp === 'Celsius' && toTemp === 'Fahrenheit') return ((num * 9) / 5 + 32).toFixed(1);
        if (fromTemp === 'Fahrenheit' && toTemp === 'Celsius') return (((num - 32) * 5) / 9).toFixed(1);
        if (fromTemp === 'Celsius' && toTemp === 'Kelvin') return (num + 273.15).toFixed(2);
        if (fromTemp === 'Kelvin' && toTemp === 'Celsius') return (num - 273.15).toFixed(2);
        return num.toString();
      }
    }
  };

  return (
    <div className="space-y-3.5 text-xs">
      {/* Category Tabs */}
      <div className="grid grid-cols-5 gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
        {[
          { id: 'currency', name: 'FX', icon: DollarSign },
          { id: 'length', name: 'Length', icon: Ruler },
          { id: 'weight', name: 'Weight', icon: Scale },
          { id: 'data', name: 'Data', icon: HardDrive },
          { id: 'temp', name: 'Temp', icon: Thermometer },
        ].map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory(c.id as ConverterCategory)}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition ${
              category === c.id
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <c.icon className="w-3 h-3" />
            <span>{c.name}</span>
          </button>
        ))}
      </div>

      {/* Inputs Grid */}
      <div className="bg-white/5 p-3 rounded-2xl border border-white/10 space-y-3">
        {/* From Section */}
        <div>
          <div className="text-[10px] text-white/50 uppercase font-semibold mb-1">From</div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={fromVal}
              onChange={(e) => setFromVal(e.target.value)}
              className="w-1/2 bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-sky-400 font-mono"
            />
            {category === 'currency' && (
              <select
                value={fromCurr}
                onChange={(e) => setFromCurr(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(currencyRates).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
            {category === 'length' && (
              <select
                value={fromLength}
                onChange={(e) => setFromLength(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(lengthUnits).map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            )}
            {category === 'weight' && (
              <select
                value={fromWeight}
                onChange={(e) => setFromWeight(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(weightUnits).map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            )}
            {category === 'data' && (
              <select
                value={fromData}
                onChange={(e) => setFromData(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(dataUnits).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            )}
            {category === 'temp' && (
              <select
                value={fromTemp}
                onChange={(e) => setFromTemp(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {['Celsius', 'Fahrenheit', 'Kelvin'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Divider with swap icon */}
        <div className="flex items-center justify-center my-1 text-white/30">
          <ArrowRightLeft className="w-3.5 h-3.5" />
        </div>

        {/* To Section */}
        <div>
          <div className="text-[10px] text-white/50 uppercase font-semibold mb-1">To (Converted)</div>
          <div className="flex items-center gap-2">
            <div className="w-1/2 bg-black/30 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-sky-400 truncate">
              {computeResult()}
            </div>
            {category === 'currency' && (
              <select
                value={toCurr}
                onChange={(e) => setToCurr(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(currencyRates).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
            {category === 'length' && (
              <select
                value={toLength}
                onChange={(e) => setToLength(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(lengthUnits).map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            )}
            {category === 'weight' && (
              <select
                value={toWeight}
                onChange={(e) => setToWeight(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(weightUnits).map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            )}
            {category === 'data' && (
              <select
                value={toData}
                onChange={(e) => setToData(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {Object.keys(dataUnits).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            )}
            {category === 'temp' && (
              <select
                value={toTemp}
                onChange={(e) => setToTemp(e.target.value)}
                className="w-1/2 bg-zinc-900 border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
              >
                {['Celsius', 'Fahrenheit', 'Kelvin'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
