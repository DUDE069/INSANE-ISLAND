import { useState, type FC } from 'react';

export const CalculatorWidget: FC = () => {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('');
  const [history, setHistory] = useState<{ expr: string; res: string }[]>([]);

  const evaluateExpression = (input: string) => {
    try {
      // Safe sanitized math evaluator
      const sanitized = input
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/\^/g, '**')
        .replace(/sqrt\(([^)]+)\)/g, 'Math.sqrt($1)')
        .replace(/abs\(([^)]+)\)/g, 'Math.abs($1)')
        .replace(/sin\(([^)]+)\)/g, 'Math.sin($1)')
        .replace(/cos\(([^)]+)\)/g, 'Math.cos($1)');

      // Check for illegal characters
      if (/[^0-9+\-*/().%\s,Math.sqrtainco]/.test(sanitized)) {
        setResult('Syntax Error');
        return;
      }

      // eslint-disable-next-line no-eval
      const evaluated = Function(`"use strict"; return (${sanitized})`)();
      if (typeof evaluated === 'number' && !isNaN(evaluated)) {
        const strRes = Number.isInteger(evaluated) ? evaluated.toString() : evaluated.toFixed(4).replace(/\.?0+$/, '');
        setResult(strRes);
        setHistory([{ expr: input, res: strRes }, ...history.slice(0, 5)]);
      } else {
        setResult('Error');
      }
    } catch {
      setResult('Error');
    }
  };

  const handleKeyClick = (val: string) => {
    if (val === 'C') {
      setExpr('');
      setResult('');
    } else if (val === '=') {
      evaluateExpression(expr);
    } else if (val === '⌫') {
      setExpr(expr.slice(0, -1));
    } else {
      setExpr(expr + val);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Display */}
      <div className="bg-black/50 border border-white/10 rounded-2xl p-3 text-right">
        <div className="font-mono text-white/50 text-[11px] h-4 truncate">{expr || '0'}</div>
        <div className="text-xl font-mono font-bold text-sky-400 mt-1">{result || '0'}</div>
      </div>

      {/* Button Grid */}
      <div className="grid grid-cols-4 gap-1.5">
        {['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '⌫', '='].map((btn) => (
          <button
            key={btn}
            onClick={() => handleKeyClick(btn)}
            className={`p-2 rounded-xl text-center font-mono font-medium text-xs transition ${
              btn === '='
                ? 'bg-sky-500 hover:bg-sky-400 text-black font-bold'
                : btn === 'C'
                ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                : ['÷', '×', '-', '+'].includes(btn)
                ? 'bg-white/10 hover:bg-white/20 text-sky-300 font-semibold'
                : 'bg-white/5 hover:bg-white/10 text-white/90'
            }`}
          >
            {btn}
          </button>
        ))}
      </div>

      {/* Recent Calculations */}
      {history.length > 0 && (
        <div className="pt-2 border-t border-white/5 space-y-1">
          <div className="text-[10px] text-white/40 font-semibold uppercase">Recent</div>
          {history.map((h, i) => (
            <div
              key={i}
              onClick={() => {
                setExpr(h.expr);
                setResult(h.res);
              }}
              className="flex justify-between items-center px-2 py-1 rounded-lg hover:bg-white/5 cursor-pointer text-[11px] font-mono text-white/60 hover:text-white"
            >
              <span>{h.expr}</span>
              <span className="text-sky-400 font-semibold">= {h.res}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
