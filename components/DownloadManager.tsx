import React, { useEffect, useState } from 'react';
import { DOWNLOAD_EVENT, DownloadProgress } from '../services/downloadService';
import { CheckCircle2, AlertCircle, X, FileText, Loader2 } from 'lucide-react';

const DownloadManager: React.FC = () => {
  const [activeDownloads, setActiveDownloads] = useState<Record<string, DownloadProgress>>({});
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleProgress = (e: CustomEvent<DownloadProgress>) => {
      const data = e.detail;
      setActiveDownloads(prev => {
        const next = { ...prev, [data.filename]: data };
        return next;
      });
      setVisible(true);

      // Auto-remove completed items after a delay
      if (data.status === 'COMPLETED' || data.status === 'ERROR') {
        setTimeout(() => {
          setActiveDownloads(prev => {
            const next = { ...prev };
            delete next[data.filename];
            if (Object.keys(next).length === 0) setVisible(false);
            return next;
          });
        }, 4000);
      }
    };

    window.addEventListener(DOWNLOAD_EVENT as any, handleProgress);
    return () => window.removeEventListener(DOWNLOAD_EVENT as any, handleProgress);
  }, []);

  if (!visible || Object.keys(activeDownloads).length === 0) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
      {Object.values(activeDownloads).map((dl: DownloadProgress) => (
        <div 
          key={dl.filename} 
          className="bg-slate-900/95 backdrop-blur-md text-white p-4 rounded-2xl shadow-2xl border border-white/10 pointer-events-auto flex flex-col gap-3 animate-in slide-in-from-bottom-4 duration-300"
        >
          <div className="flex items-start justify-between gap-4">
             <div className="flex items-center gap-3 overflow-hidden">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                   dl.status === 'ERROR' ? 'bg-rose-500/20 text-rose-500' :
                   dl.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-500' :
                   'bg-white/10 text-white'
                }`}>
                   {dl.status === 'COMPLETED' ? <CheckCircle2 className="w-5 h-5" /> :
                    dl.status === 'ERROR' ? <AlertCircle className="w-5 h-5" /> :
                    dl.status === 'SAVING' ? <Loader2 className="w-5 h-5 animate-spin" /> :
                    <FileText className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                   <p className="text-[9px] font-black uppercase tracking-widest opacity-60">
                      {dl.status === 'SAVING' ? 'SAVING...' : dl.status}
                   </p>
                   <p className="text-xs font-bold truncate">{dl.filename}</p>
                </div>
             </div>
             {dl.status !== 'DOWNLOADING' && dl.status !== 'SAVING' && (
                <button 
                  onClick={() => setActiveDownloads(prev => { const n={...prev}; delete n[dl.filename]; if(Object.keys(n).length===0) setVisible(false); return n; })} 
                  className="p-1 hover:bg-white/10 rounded-lg"
                >
                  <X className="w-4 h-4 text-white/40" />
                </button>
             )}
          </div>

          {(dl.status === 'DOWNLOADING' || dl.status === 'SAVING') && (
             <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 transition-all duration-300 ease-out" 
                  style={{ width: `${dl.progress}%` }}
                />
             </div>
          )}
          
          {dl.status === 'ERROR' && (
             <p className="text-[9px] text-rose-400 font-bold bg-rose-500/10 p-2 rounded-lg">{dl.error}</p>
          )}
        </div>
      ))}
    </div>
  );
};

export default DownloadManager;