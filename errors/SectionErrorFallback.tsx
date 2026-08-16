import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface SectionErrorFallbackProps {
  onReset: () => void;
  label?: string;
}

const SectionErrorFallback: React.FC<SectionErrorFallbackProps> = ({ onReset, label }) => {
  return (
    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-6 flex flex-col items-center gap-3 min-h-[120px] justify-center">
      <AlertTriangle size={20} className="text-rose-400" />
      <span className="text-sm text-rose-400 font-bold text-center">
        {label ?? "Failed to load this section"}
      </span>
      <button 
        onClick={onReset}
        className="flex items-center gap-1 text-xs text-rose-400 underline underline-offset-4 font-bold"
      >
        <RefreshCw size={12} />
        Retry
      </button>
    </div>
  );
};

export default SectionErrorFallback;
