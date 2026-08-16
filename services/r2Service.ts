
import { supabase } from '../supabaseClient';

export interface R2UploadResult {
  publicUrl: string;
  success: boolean;
  error?: string;
}

// In-memory cache for config to avoid repeated fetch
let r2ConfigCache: { workerUrl: string; publicDomain: string } | null = null;

async function getR2Config() {
  if (r2ConfigCache) return r2ConfigCache;

  try {
    const { data, error } = await supabase.functions.invoke('get-r2-config');
    if (error) throw new Error(error.message);
    if (!data.workerUrl || !data.publicDomain) throw new Error("Invalid config received");
    
    // Sanitize
    r2ConfigCache = {
      workerUrl: data.workerUrl.replace(/\/$/, ""),
      publicDomain: data.publicDomain.replace(/\/$/, "")
    };
    return r2ConfigCache;
  } catch (e: any) {
    console.error("Config fetch failed:", e);
    throw new Error("Unable to retrieve storage configuration.");
  }
}

export const UPLOAD_EVENT = 'hub-upload-progress';

export interface UploadProgressEvent {
  fileName: string;
  progress: number;
  estimatedTimeRemaining: number;
  status: 'uploading' | 'success' | 'error';
  error?: string;
}

export const emitUploadProgress = (data: UploadProgressEvent) => {
  window.dispatchEvent(new CustomEvent(UPLOAD_EVENT, { detail: data }));
};

/**
 * Handles proxy upload to Cloudflare Worker:
 * The Worker is bound to the R2 bucket and handles the write operation.
 */
export async function uploadToR2(
  file: File | Blob, 
  filename: string, 
  contentType: string,
  onProgress?: (progress: number, estimatedTimeRemaining: number) => void
): Promise<R2UploadResult> {
  const displayName = file instanceof File ? file.name : filename.split('/').pop() || filename;
  
  emitUploadProgress({
    fileName: displayName,
    progress: 5,
    estimatedTimeRemaining: 0,
    status: 'uploading'
  });

  try {
    const config = await getR2Config();
    if (!config) throw new Error("Storage configuration unavailable.");

    const uploadUrl = `${config.workerUrl}?filename=${encodeURIComponent(filename)}`;
    console.log(`[R2] Syncing to: ${uploadUrl}`);

    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', uploadUrl, true);
      xhr.setRequestHeader('Content-Type', contentType);

      const startTime = Date.now();

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const progress = Math.min(99, (e.loaded / e.total) * 100);
          const elapsedTime = (Date.now() - startTime) / 1000;
          const uploadSpeed = elapsedTime > 0 ? e.loaded / elapsedTime : 0;
          const remainingBytes = e.total - e.loaded;
          const estimatedTimeRemaining = uploadSpeed > 0 ? remainingBytes / uploadSpeed : 0;

          if (onProgress) onProgress(progress, estimatedTimeRemaining);

          emitUploadProgress({
            fileName: displayName,
            progress,
            estimatedTimeRemaining,
            status: 'uploading'
          });
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          emitUploadProgress({
            fileName: displayName,
            progress: 100,
            estimatedTimeRemaining: 0,
            status: 'success'
          });

          resolve({
            success: true,
            publicUrl: `${config.publicDomain}/${filename}`
          });
        } else {
          const errText = `Worker Storage Error: ${xhr.statusText || xhr.status}`;
          emitUploadProgress({
            fileName: displayName,
            progress: 0,
            estimatedTimeRemaining: 0,
            status: 'error',
            error: errText
          });
          resolve({ success: false, publicUrl: '', error: errText });
        }
      };

      xhr.onerror = () => {
        const errText = 'Network error during upload';
        emitUploadProgress({
          fileName: displayName,
          progress: 0,
          estimatedTimeRemaining: 0,
          status: 'error',
          error: errText
        });
        resolve({ success: false, publicUrl: '', error: errText });
      };

      xhr.send(file);
    });
  } catch (err: any) {
    console.error("R2 Protocol Failure:", err);
    emitUploadProgress({
      fileName: displayName,
      progress: 0,
      estimatedTimeRemaining: 0,
      status: 'error',
      error: err.message
    });
    return {
      success: false,
      publicUrl: '',
      error: err.message
    };
  }
}
