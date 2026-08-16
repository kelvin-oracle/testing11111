import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function ElectronMenuHandler() {
  const navigate = useNavigate();

  useEffect(() => {
    // Check if we are in Electron
    const electronObj = (window as any).electron;
    if (!electronObj || !electronObj.ipcRenderer) return;

    const ipcRenderer = electronObj.ipcRenderer;

    const handleNavigate = (event: any, path: string) => {
      if (path) {
        navigate(path);
      }
    };

    let cleanup: any;
    if (ipcRenderer.on) {
       cleanup = ipcRenderer.on('navigate', handleNavigate);
    }

    return () => {
      if (typeof cleanup === 'function') {
        cleanup();
      }
    };
  }, [navigate]);

  return null;
}
