import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { FileOpener } from '@capacitor-community/file-opener';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Browser } from '@capacitor/browser';

export interface DownloadProgress {
  filename: string;
  progress: number; // 0-100
  status: 'PENDING' | 'DOWNLOADING' | 'SAVING' | 'COMPLETED' | 'ERROR';
  error?: string;
  id?: string;
  loaded?: number;
  total?: number;
  speed?: number;
}

export const DOWNLOAD_EVENT = 'hub-download-progress';

// Keep track of notification IDs to update them
const notificationMap = new Map<string, number>();

const emitProgress = (data: DownloadProgress) => {
  window.dispatchEvent(new CustomEvent(DOWNLOAD_EVENT, { detail: data }));
};

const getMimeType = (filename: string) => {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf': return 'application/pdf';
    case 'doc': return 'application/msword';
    case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xls': return 'application/vnd.ms-excel';
    case 'xlsx': return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'ppt': return 'application/vnd.ms-powerpoint';
    case 'pptx': return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'zip': return 'application/zip';
    case 'jpg': case 'jpeg': return 'image/jpeg';
    case 'png': return 'image/png';
    case 'ics': return 'text/calendar';
    case 'csv': return 'text/csv';
    case 'apk': return 'application/vnd.android.package-archive';
    default: return 'application/octet-stream';
  }
};

const setupNotificationChannel = async () => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: 'downloads',
      name: 'Download Progress',
      description: 'Shows active file downloads',
      importance: 2, // LOW (No sound/vibration for progress updates)
      visibility: 1,
      vibration: false,
      sound: undefined
    });
    await LocalNotifications.createChannel({
      id: 'downloads-complete',
      name: 'Download Complete',
      description: 'Notifies when downloads finish',
      importance: 4, // HIGH
      visibility: 1,
      vibration: true
    });
  } catch (e) {
    console.warn("Channel creation failed", e);
  }
};

/**
 * Checks if file exists in the user-accessible Documents/CivilHub folder
 */
export const checkLocalFile = async (filename: string): Promise<boolean> => {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await Filesystem.stat({
      directory: Directory.Documents,
      path: `CivilHub/${filename}`
    });
    return true;
  } catch {
    return false;
  }
};

/**
 * Lists all files in the CivilHub directory to map existing downloads
 */
export const listLocalFiles = async (): Promise<string[]> => {
  if (!Capacitor.isNativePlatform()) return [];
  try {
    const result = await Filesystem.readdir({
      directory: Directory.Documents,
      path: 'CivilHub'
    });
    return result.files.map(f => f.name);
  } catch {
    return [];
  }
};

/**
 * Opens a file from the Documents/CivilHub folder
 */
export const openLocalFile = async (filename: string) => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { uri } = await Filesystem.getUri({
      directory: Directory.Documents,
      path: `CivilHub/${filename}`
    });
    
    await FileOpener.open({ 
        filePath: uri, 
        contentType: getMimeType(filename) 
    });
  } catch (e: any) {
    console.error("Open File Error:", e);
    alert("Could not open file. You may need an app that supports this file type. " + e.message);
  }
};

export const openLink = async (url: string) => {
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({ url });
    } catch (e) {
      console.error("Browser open failed:", e);
      window.open(url, '_blank');
    }
  } else {
    window.open(url, '_blank');
  }
};

// Registry for restartable downloads
const downloadRegistry = new Map<string, { source: string | Blob; filename: string; mimeType?: string }>();

export const restartDownload = (filename: string) => {
  const item = downloadRegistry.get(filename);
  if (item) {
    downloadFile(item.source, item.filename, item.mimeType);
  }
};

/**
 * Universal download function.
 * Supports URL string or direct Blob/File object (for CSV/ICS generation).
 */
export const downloadFile = async (source: string | Blob, filename: string, mimeType?: string) => {
  try {
    // Save to registry for potential restart
    downloadRegistry.set(filename, { source, filename, mimeType });

    await setupNotificationChannel();
    
    // Generate a unique numeric ID for this download notification
    const notifId = Math.floor(Math.random() * 100000) + 1000;
    notificationMap.set(filename, notifId);

    emitProgress({ filename, progress: 5, status: 'DOWNLOADING' });
    
    let blob: Blob | null = null;

    if (source instanceof Blob) {
       // Direct blob passed (CSV/ICS)
       blob = source;
       emitProgress({ filename, progress: 80, status: 'DOWNLOADING' });
    } else {
       if (!Capacitor.isNativePlatform()) {
          // --- WEB LOGIC FOR DIRECT SAVE-AS DOWNLOAD ---
          let finalUrl = source;
          if (finalUrl.includes('supabase.co')) {
             finalUrl += (finalUrl.includes('?') ? '&' : '?') + 'download=' + encodeURIComponent(filename);
          }

          try {
            const response = await window.fetch(finalUrl);
            if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);

            const contentLength = response.headers.get('Content-Length');
            const total = contentLength ? parseInt(contentLength, 10) : 0;
            const reader = response.body?.getReader();

            if (reader && total > 0) {
              const chunks: Uint8Array[] = [];
              let receivedLength = 0;
              let lastEmitTime = Date.now();
              const startTime = Date.now();

              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
                receivedLength += value.length;

                const progress = Math.min(99, Math.round((receivedLength / total) * 100));
                const now = Date.now();
                if (now - lastEmitTime >= 50 || progress === 99) {
                  const elapsedSec = (now - startTime) / 1000;
                  const speed = elapsedSec > 0 ? receivedLength / elapsedSec : 0;
                  emitProgress({ filename, progress, status: 'DOWNLOADING', loaded: receivedLength, total, speed });
                  lastEmitTime = now;
                }
              }
              blob = new Blob(chunks, { type: mimeType || getMimeType(filename) });
            } else {
              blob = await response.blob();
            }
          } catch (fetchErr) {
            console.warn("Direct blob fetch failed, falling back to direct anchor download stream", fetchErr);
          }

          if (blob) {
            // Check for modern File System Access API SaveAs picker
            if ('showSaveFilePicker' in window && typeof (window as any).showSaveFilePicker === 'function') {
              try {
                const handle = await (window as any).showSaveFilePicker({
                  suggestedName: filename,
                  types: [{
                    description: 'File',
                    accept: { [mimeType || getMimeType(filename)]: ['.' + (filename.split('.').pop() || '')] }
                  }]
                });
                const writable = await handle.createWritable();
                await writable.write(blob);
                await writable.close();
                emitProgress({ filename, progress: 100, status: 'COMPLETED' });
                return;
              } catch (pickerErr: any) {
                if (pickerErr.name === 'AbortError') {
                  emitProgress({ filename, progress: 0, status: 'ERROR', error: 'Download cancelled' });
                  return;
                }
              }
            }

            // Standard direct Blob download anchor (no window.open, no external tab launch)
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
            emitProgress({ filename, progress: 100, status: 'COMPLETED' });
            return;
          }

          // Direct anchor download as fallback without target="_blank"
          const link = document.createElement('a');
          link.href = finalUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          emitProgress({ filename, progress: 100, status: 'COMPLETED' });
          return;
       }

       // URL passed
       // Start Notification
       if (Capacitor.isNativePlatform()) {
         await LocalNotifications.schedule({
           notifications: [{
             id: notifId,
             title: 'Downloading...',
             body: filename,
             channelId: 'downloads',
             smallIcon: 'ic_stat_notification', // Updated from ic_stat_icon_config_sample
             ongoing: true,
             // progressBar removed as it is not in standard LocalNotificationSchema
             autoCancel: false
           }]
         });
       }

       const response = await window.fetch(source);
       if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
       
       const contentLength = response.headers.get('Content-Length');
       const total = contentLength ? parseInt(contentLength, 10) : 0;
       
       const reader = response.body?.getReader();
       if (!reader) throw new Error("Stream error");

       const chunks: Uint8Array[] = [];
       let receivedLength = 0;
       let lastProgressUpdate = 0;
       let lastEmitTime = Date.now();
       const startTime = Date.now();
       
       while(true) {
         const { done, value } = await reader.read();
         if (done) break;
         chunks.push(value);
         receivedLength += value.length;
         
         if (total > 0) {
           const progress = Math.round((receivedLength / total) * 100);
           const now = Date.now();
           
           // Emit for UI every 10ms
           if (now - lastEmitTime >= 10 || progress === 100) {
             const elapsedSec = (now - startTime) / 1000;
             const speed = elapsedSec > 0 ? receivedLength / elapsedSec : 0;
             emitProgress({ filename, progress, status: 'DOWNLOADING', loaded: receivedLength, total, speed });
             lastEmitTime = now;
           }
           
           // Throttle Native Notification updates to every 5% or completion
           if (progress - lastProgressUpdate >= 5 || progress === 100) {
             lastProgressUpdate = progress;
             if (Capacitor.isNativePlatform()) {
               await LocalNotifications.schedule({
                 notifications: [{
                   id: notifId,
                   title: 'Downloading...',
                   body: `${filename} (${progress}%)`,
                   channelId: 'downloads',
                   ongoing: true,
                   autoCancel: false
                 }]
               });
             }
           }
         }
       }
       blob = new Blob(chunks, { type: mimeType || getMimeType(filename) });
    }
    
    emitProgress({ filename, progress: 100, status: 'SAVING' });

    if (Capacitor.isNativePlatform()) {
      // --- NATIVE MOBILE STORAGE LOGIC ---
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      
      await new Promise<void>((resolve, reject) => {
        reader.onloadend = async () => {
          const base64Data = reader.result as string; 
          const data = base64Data.split(',')[1];

          try {
            // 1. Save to Documents (User Visible) -> CivilHub/filename
            await Filesystem.writeFile({
              path: `CivilHub/${filename}`,
              data: data,
              directory: Directory.Documents,
              recursive: true
            });

            // 2. Final Notification (Clickable)
            const notifId = notificationMap.get(filename) || 12345;
            
            // Cancel progress bar notification
            await LocalNotifications.cancel({ notifications: [{ id: notifId }] });

            // Schedule "Complete" notification
            await LocalNotifications.schedule({
              notifications: [{
                id: notifId + 1, // New ID for completion
                title: 'Download Complete',
                body: `${filename} is ready. Tap to open.`,
                channelId: 'downloads-complete',
                smallIcon: 'ic_stat_notification', // Updated from ic_stat_icon_config_sample
                extra: { filePath: filename }, // Payload for click listener
                schedule: { at: new Date(Date.now() + 100) } // Immediate
              }]
            });

            // 3. Automatically try to open specific types (Calendar/Installers)
            if (filename.endsWith('.ics') || filename.endsWith('.apk')) {
               setTimeout(() => openLocalFile(filename), 500);
            }

            resolve();
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = reject;
      });

    } else {
      // --- WEB LOGIC ---
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      link.click();
      URL.revokeObjectURL(link.href);
    }
    
    emitProgress({ filename, progress: 100, status: 'COMPLETED' });

  } catch (error: any) {
    console.error("Download Failed:", error);
    emitProgress({ filename, progress: 0, status: 'ERROR', error: error.message });
    
    // Clear notification on error
    if (Capacitor.isNativePlatform()) {
       const notifId = notificationMap.get(filename);
       if (notifId) await LocalNotifications.cancel({ notifications: [{ id: notifId }] });
    }

    if (Capacitor.isNativePlatform() && typeof source === 'string') {
       await Browser.open({ url: source });
    } else if (!Capacitor.isNativePlatform() && typeof source === 'string') {
       window.open(source, '_blank');
    }
  }
};