import React, { createContext, useContext, useState, ReactNode } from 'react';
import { AlertTriangle, CheckCircle, Info, X } from 'lucide-react';

type AlertType = 'info' | 'success' | 'warning' | 'error';

interface AlertOptions {
  title: string;
  message: string;
  type?: AlertType;
  onConfirm?: () => void;
  isConfirm?: boolean;
}

interface AlertContextType {
  showAlert: (title: string, message: string, type?: AlertType) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) throw new Error('useAlert must be used within an AlertProvider');
  return context;
};

export const AlertProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [alert, setAlert] = useState<AlertOptions | null>(null);

  const showAlert = (title: string, message: string, type: AlertType = 'info') => {
    setAlert({ title, message, type, isConfirm: false });
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setAlert({ title, message, type: 'warning', onConfirm, isConfirm: true });
  };

  const closeAlert = () => setAlert(null);

  const handleConfirm = () => {
    if (alert?.onConfirm) alert.onConfirm();
    closeAlert();
  };

  return (
    <AlertContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {alert && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-[#18181b] border border-white/10 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className={`p-4 border-b border-white/5 flex items-center gap-3 ${
              alert.type === 'error' ? 'bg-rose-500/10 text-rose-500' :
              alert.type === 'warning' ? 'bg-amber-500/10 text-amber-500' :
              alert.type === 'success' ? 'bg-emerald-500/10 text-emerald-500' :
              'bg-blue-500/10 text-blue-500'
            }`}>
              {alert.type === 'error' && <AlertTriangle className="w-5 h-5" />}
              {alert.type === 'warning' && <AlertTriangle className="w-5 h-5" />}
              {alert.type === 'success' && <CheckCircle className="w-5 h-5" />}
              {alert.type === 'info' && <Info className="w-5 h-5" />}
              <h3 className="font-bold text-sm uppercase tracking-wider">{alert.title}</h3>
            </div>
            <div className="p-6 text-slate-300 text-sm leading-relaxed">
              {alert.message}
            </div>
            <div className="p-4 bg-white/5 flex justify-end gap-3 border-t border-white/5">
              {alert.isConfirm ? (
                <>
                  <button onClick={closeAlert} className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
                  <button onClick={handleConfirm} className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-brand text-white hover:brightness-110 transition-colors shadow-lg">Confirm</button>
                </>
              ) : (
                <button onClick={closeAlert} className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-white/10 text-white hover:bg-white/20 transition-colors">OK</button>
              )}
            </div>
          </div>
        </div>
      )}
    </AlertContext.Provider>
  );
};
