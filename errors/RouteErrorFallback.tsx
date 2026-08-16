import React from 'react';
import { ShieldAlert, RefreshCw, Home } from 'lucide-react';

interface RouteErrorFallbackProps {
  error: Error | null;
  onReset: () => void;
}

const RouteErrorFallback: React.FC<RouteErrorFallbackProps> = ({ error, onReset }) => {
  return (
    <div className="bg-brand-bg min-h-screen w-full flex flex-col items-center justify-center p-8 text-center bg-slate-950">
      <div className="bg-rose-500/10 rounded-3xl p-4 mb-6">
        <ShieldAlert size={48} className="text-rose-500" />
      </div>
      
      <h1 className="text-brand-text font-black text-2xl mb-2 text-white">Something went wrong</h1>
      <p className="text-brand-muted text-sm mb-6 text-slate-400">An unexpected error occurred in this section.</p>
      
      {error && (
        <div className="bg-rose-500/5 border border-rose-500/20 rounded-2xl p-4 font-mono text-xs text-rose-400 max-w-md text-center break-all mb-8 overflow-auto max-h-32">
          {error.message}
        </div>
      )}
      
      <div className="flex flex-row items-center gap-4">
        <button 
          onClick={onReset}
          className="bg-brand text-white px-6 py-3 rounded-2xl font-black text-sm flex items-center gap-2"
        >
          <RefreshCw size={16} />
          Try Again
        </button>
        <button 
          onClick={() => window.location.href = '/'}
          className="bg-brand-island text-brand-muted px-6 py-3 rounded-2xl font-black text-sm flex items-center gap-2 bg-slate-900 border border-slate-800"
        >
          <Home size={16} />
          Go Home
        </button>
      </div>
    </div>
  );
};

export default RouteErrorFallback;
