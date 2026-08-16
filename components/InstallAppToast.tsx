import React, { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useNavigate } from 'react-router-dom';

export default function InstallAppToast() {
  const [visible, setVisible] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if running as native or PWA
    if (Capacitor.isNativePlatform()) return;
    const isPWA = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    if (isPWA) return;

    const lastShown = localStorage.getItem('civilhub_install_toast_last_shown');
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    
    if (!lastShown || (Date.now() - parseInt(lastShown)) > thirtyDays) {
      const timer = setTimeout(() => {
        setVisible(true);
        localStorage.setItem('civilhub_install_toast_last_shown', Date.now().toString());
        
        // Auto dismiss after 5s
        setTimeout(() => {
          setVisible(false);
        }, 5000);
      }, 2000); // Wait 2s before showing
      
      return () => clearTimeout(timer);
    }
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 animate-in slide-in-from-bottom-5 fade-in duration-500">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-2xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand/20 rounded-xl flex items-center justify-center">
            <Download className="w-5 h-5 text-brand" />
          </div>
          <div>
            <h4 className="text-white text-xs font-black uppercase tracking-widest">Install App</h4>
            <p className="text-slate-400 text-[10px] mt-0.5 font-bold">Get the native experience</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setVisible(false); navigate('/download-app'); }} className="px-4 py-2 bg-brand text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all">
            Get
          </button>
          <button onClick={() => setVisible(false)} className="p-2 text-slate-500 hover:text-white rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
