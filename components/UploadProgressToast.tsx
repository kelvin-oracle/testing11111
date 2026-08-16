import React, { useEffect, useState } from 'react';
import { CloudUpload, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { UPLOAD_EVENT, UploadProgressEvent } from '../services/r2Service';

interface UploadProgressToastProps {
  fileName?: string;
  progress?: number; // 0 to 100
  estimatedTimeRemaining?: number; // in seconds
  status?: 'uploading' | 'success' | 'error';
  onClose?: () => void;
}

const formatTime = (seconds: number) => {
  if (!isFinite(seconds) || seconds < 0) return 'Calculating...';
  if (seconds < 60) return `${Math.ceil(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.ceil(seconds % 60);
  return `${mins}m ${secs}s left`;
};

const UploadProgressToast: React.FC<UploadProgressToastProps> = (props) => {
  const [uploads, setUploads] = useState<Record<string, UploadProgressEvent>>({});

  useEffect(() => {
    // If props are explicitly provided, convert props to single item state
    if (props.fileName) {
      setUploads({
        [props.fileName]: {
          fileName: props.fileName,
          progress: props.progress || 0,
          estimatedTimeRemaining: props.estimatedTimeRemaining || 0,
          status: props.status || 'uploading'
        }
      });
    }
  }, [props.fileName, props.progress, props.estimatedTimeRemaining, props.status]);

  useEffect(() => {
    const handleProgress = (e: CustomEvent<UploadProgressEvent>) => {
      const data = e.detail;
      setUploads(prev => {
        const next = { ...prev, [data.fileName]: data };
        if (data.status === 'success' || data.status === 'error') {
          setTimeout(() => {
            setUploads(current => {
              const updated = { ...current };
              delete updated[data.fileName];
              return updated;
            });
            if (props.onClose) props.onClose();
          }, 5000);
        }
        return next;
      });
    };

    window.addEventListener(UPLOAD_EVENT as any, handleProgress);
    return () => window.removeEventListener(UPLOAD_EVENT as any, handleProgress);
  }, [props]);

  const activeUploads = Object.values(uploads);
  if (activeUploads.length === 0) return null;

  const dismissUpload = (fileName: string) => {
    setUploads(prev => {
      const next = { ...prev };
      delete next[fileName];
      return next;
    });
    if (props.onClose) props.onClose();
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none max-w-sm w-full px-4 sm:px-0">
      {activeUploads.map((up) => {
        const { fileName, progress, estimatedTimeRemaining, status, error } = up;

        return (
          <div key={fileName} className="w-full bg-brand-surface dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-bottom-5 fade-in duration-300 pointer-events-auto">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  status === 'success' ? 'bg-emerald-500/10 text-emerald-500' :
                  status === 'error' ? 'bg-rose-500/10 text-rose-500' :
                  'bg-brand/10 text-brand'
                }`}>
                  {status === 'success' ? <CheckCircle2 className="w-5 h-5" /> :
                   status === 'error' ? <AlertCircle className="w-5 h-5" /> :
                   <CloudUpload className="w-5 h-5 animate-pulse text-brand" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-brand-text truncate">{fileName}</p>
                  <p className="text-[10px] font-medium text-brand-muted uppercase tracking-widest mt-0.5 truncate">
                    {status === 'uploading' ? `Uploading... (${Math.round(progress)}%)` :
                     status === 'success' ? 'Upload Complete' : 'Upload Failed'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => dismissUpload(fileName)} 
                className="p-1 hover:bg-brand-island rounded-lg text-brand-muted transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-3 text-xs text-brand-text leading-relaxed bg-brand-island/50 p-2.5 rounded-xl border border-slate-100 dark:border-white/5">
              Your upload for <span className="font-bold text-brand">{fileName}</span> has started and is processing in the background.
            </div>

            {status === 'uploading' && (
              <div className="space-y-2">
                <div className="h-2 w-full bg-brand-island rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-brand transition-all duration-150 ease-out"
                    style={{ width: `${Math.max(progress, 5)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[9px] font-black text-brand-muted uppercase tracking-widest">
                  <span>{Math.round(progress)}%</span>
                  <span>{formatTime(estimatedTimeRemaining)}</span>
                </div>
              </div>
            )}

            {status === 'error' && error && (
              <div className="text-[10px] text-rose-500 font-bold uppercase tracking-widest mt-2 bg-rose-500/10 p-2 rounded-lg">
                {error}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default UploadProgressToast;
