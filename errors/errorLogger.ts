export function logError(error: Error, context?: string): void {
  console.error('[CivilHub Error]', context ?? '', error);
  
  if (!(window as any).__hubErrorLog) {
    (window as any).__hubErrorLog = [];
  }
  
  const log = (window as any).__hubErrorLog;
  log.push({
    timestamp: new Date().toISOString(),
    message: error.message,
    stack: error.stack,
    context
  });
  
  if (log.length > 50) {
    log.shift();
  }
}
