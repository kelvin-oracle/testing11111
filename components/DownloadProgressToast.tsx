import React, { useEffect, useState } from 'react';
import { Download, X, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { DOWNLOAD_EVENT, DownloadProgress, restartDownload } from '../services/downloadService';

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const formatTime = (seconds: number) => {
  if (!isFinite(seconds) || seconds < 0) return 'Calculating...';
  if (seconds < 60) return `${Math.ceil(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.ceil(seconds % 60);
  return `${mins}m ${secs}s left`;
};

const DownloadProgressToast: React.FC = () => {
  const [downloads, setDownloads] = useState<Record<string, DownloadProgress>>({});

  useEffect(() => {
    const handleProgress = (e: CustomEvent<DownloadProgress>) => {
      const data = e.detail;
      setDownloads(prev => {
        const next = { ...prev, [data.filename]: data };
        if (data.status === 'COMPLETED' || data.status === 'ERROR') {
          setTimeout(() => {
            setDownloads(current => {
              const updated = { ...current };
              delete updated[data.filename];
              return updated;
            });
          }, 6000);
        }
        return next;
      });
    };

    window.addEventListener(DOWNLOAD_EVENT as any, handleProgress);
    return () => window.removeEventListener(DOWNLOAD_EVENT as any, handleProgress);
  }, []);

  const activeDownloads = Object.values(downloads);
  if (activeDownloads.length === 0) return null;

  const dismissDownload = (filename: string) => {
    setDownloads(prev => {
      const next = { ...prev };
      delete next[filename];
      return next;
    });
  };

  return (
    <div className="fixed bottom-6 left-6 z-[9999] flex flex-col gap-3 pointer-events-none max-w-sm w-full px-4 sm:px-0">
      {activeDownloads.map((dl) => {
        const { filename, progress, status, loaded, total, speed } = dl;
        const remainingBytes = (total || 0) - (loaded || 0);
        const etaSeconds = speed && speed > 0 ? remainingBytes / speed : 0;
        
        return (
          <div key={filename} className="w-full bg-brand-surface dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-bottom-5 fade-in duration-300 pointer-events-auto">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-500' :
                  status === 'ERROR' ? 'bg-rose-500/10 text-rose-500' :
                  'bg-brand/10 text-brand'
                }`}>
                  {status === 'COMPLETED' ? <CheckCircle2 className="w-5 h-5" /> : 
                   status === 'ERROR' ? <AlertCircle className="w-5 h-5" /> : 
                   <Download className="w-5 h-5 animate-pulse" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-brand-text truncate">{filename}</p>
                  <p className="text-[10px] font-medium text-brand-muted uppercase tracking-widest mt-0.5 truncate">
                    {status === 'DOWNLOADING' ? `Downloading... (${Math.round(progress)}%)` : 
                     status === 'SAVING' ? 'Saving file...' :
                     status === 'COMPLETED' ? 'Download Complete' : 'Download Failed'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => dismissDownload(filename)}
                className="p-1 hover:bg-brand-island rounded-lg text-brand-muted transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-3 text-xs text-brand-text leading-relaxed bg-brand-island/50 p-2.5 rounded-xl border border-slate-100 dark:border-white/5">
              Your download for <span className="font-bold text-brand">{filename}</span> has started. If it has not started,{' '}
              <button 
                onClick={() => restartDownload(filename)} 
                className="inline-flex items-center gap-1 font-bold text-brand hover:underline cursor-pointer"
              >
                Click Here to Restart <RefreshCw className="w-3 h-3 inline" />
              </button>
            </div>

            {(status === 'DOWNLOADING' || status === 'SAVING') && (
              <div className="space-y-2">
                <div className="h-2 w-full bg-brand-island rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-brand transition-all duration-150 ease-out"
                    style={{ width: `${Math.max(progress, 5)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[9px] font-black text-brand-muted uppercase tracking-widest">
                  <span>{loaded ? formatBytes(loaded) : `${Math.round(progress)}%`} {total ? `/ ${formatBytes(total)}` : ''}</span>
                  <span>{total && loaded && total > loaded ? formatTime(etaSeconds) : ''}</span>
                </div>
              </div>
            )}

            {status === 'ERROR' && dl.error && (
              <div className="text-[10px] text-rose-500 font-bold uppercase tracking-widest mt-2 bg-rose-500/10 p-2 rounded-lg flex items-center justify-between">
                <span>{dl.error}</span>
                <button onClick={() => restartDownload(filename)} className="underline cursor-pointer font-black ml-2">Try Again</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default DownloadProgressToast;
