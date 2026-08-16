
// Environment Initialization Script - MUST BE FIRST IMPORT
// This polyfills 'process.env' immediately to prevent crashes in dependent modules.

if (typeof window !== 'undefined') {
  (window as any).process = (window as any).process || {};
  (window as any).process.env = (window as any).process.env || {};
  
  // Cleaned: Removed insecure keys. 
  // API Keys and Secrets are now managed via Edge Functions.
}

export {};
