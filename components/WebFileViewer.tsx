import React, { useState } from 'react';
import { Resource } from '../types';
import { Download, X, Maximize, Printer, ExternalLink } from 'lucide-react';

export default function WebFileViewer({ resource, onClose, onDownload }: { resource: Resource, onClose: () => void, onDownload: (r: Resource) => void }) {
  const isExternal = !resource.file_url.replace(/\?size=\d+/, '').replace(/&size=\d+/, '').includes('supabase.co');

  return (
    <div className="flex-1 flex flex-col bg-slate-950 border-l border-white/5 relative h-full">
      <div className="h-14 border-b border-white/10 flex items-center justify-between px-4 bg-slate-900 shrink-0">
        <h3 className="text-white font-bold text-sm line-clamp-1 mr-4">{resource.title}</h3>
        <div className="flex items-center gap-2">
          {isExternal ? (
            <button onClick={() => window.open(resource.file_url.replace(/\?size=\d+/, '').replace(/&size=\d+/, ''), '_blank')} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10">
              <ExternalLink className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button onClick={() => onDownload(resource)} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10">
                <Download className="w-4 h-4" />
              </button>
              <button onClick={() => {
                const iframe = document.getElementById('viewer-iframe') as HTMLIFrameElement;
                if (iframe?.contentWindow) {
                  iframe.contentWindow.print();
                }
              }} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10">
                <Printer className="w-4 h-4" />
              </button>
            </>
          )}
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-white/10 ml-2">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="flex-1 bg-black/50 relative">
        {isExternal ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
            <ExternalLink className="w-12 h-12 mb-4 text-slate-600" />
            <p className="text-sm font-bold text-white mb-2">External Resource</p>
            <p className="text-xs mb-6 max-w-sm">This resource is hosted externally. Click below to open it in a new tab.</p>
            <button onClick={() => window.open(resource.file_url.replace(/\?size=\d+/, '').replace(/&size=\d+/, ''), '_blank')} className="px-6 py-3 bg-brand text-white rounded-xl font-black uppercase tracking-widest text-[10px]">
              Open Link
            </button>
          </div>
        ) : (
          <iframe id="viewer-iframe" src={resource.file_url.replace(/\?size=\d+/, '').replace(/&size=\d+/, '')} className="w-full h-full border-none" title={resource.title} />
        )}
      </div>
    </div>
  );
}
