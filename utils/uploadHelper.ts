import { supabase } from '../supabaseClient';
import { emitUploadProgress } from '../services/r2Service';

export const uploadWithProgress = async (
  bucket: string,
  path: string,
  file: File,
  onProgress: (progress: number, estimatedTimeRemaining: number) => void
): Promise<{ error: Error | null; data: { path: string } | null }> => {
  emitUploadProgress({
    fileName: file.name,
    progress: 5,
    estimatedTimeRemaining: 0,
    status: 'uploading'
  });

  return new Promise(async (resolve) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const url = `https://hvjiyhristzczbrzkico.supabase.co/storage/v1/object/${bucket}/${path}`;
      
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      xhr.setRequestHeader('apikey', 'sb_publishable_BVI32pjkTjUV2T6RoASXhg_614TPya9');
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      
      const startTime = Date.now();

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const progress = (e.loaded / e.total) * 100;
          const elapsedTime = (Date.now() - startTime) / 1000;
          const uploadSpeed = e.loaded / elapsedTime; // bytes per second
          const remainingBytes = e.total - e.loaded;
          const estimatedTimeRemaining = remainingBytes / uploadSpeed;
          
          onProgress(progress, estimatedTimeRemaining);
          emitUploadProgress({
            fileName: file.name,
            progress,
            estimatedTimeRemaining,
            status: 'uploading'
          });
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const response = JSON.parse(xhr.responseText);
          emitUploadProgress({
            fileName: file.name,
            progress: 100,
            estimatedTimeRemaining: 0,
            status: 'success'
          });
          resolve({ error: null, data: { path: response.Key || path } });
        } else {
          emitUploadProgress({
            fileName: file.name,
            progress: 0,
            estimatedTimeRemaining: 0,
            status: 'error',
            error: `Upload failed: ${xhr.statusText}`
          });
          resolve({ error: new Error(`Upload failed: ${xhr.statusText}`), data: null });
        }
      };

      xhr.onerror = () => {
        emitUploadProgress({
          fileName: file.name,
          progress: 0,
          estimatedTimeRemaining: 0,
          status: 'error',
          error: 'Network error during upload'
        });
        resolve({ error: new Error('Network error during upload'), data: null });
      };

      xhr.send(file);
    } catch (e: any) {
      emitUploadProgress({
        fileName: file.name,
        progress: 0,
        estimatedTimeRemaining: 0,
        status: 'error',
        error: e.message
      });
      resolve({ error: e, data: null });
    }
  });
};
