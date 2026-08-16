import MetaTags from './MetaTags';
import { generateDynamicOgImage } from '../utils/generateDynamicIcon';

import React, { useState, useRef, useEffect } from 'react';
import { notifyNewResource } from '../services/emailService';
import { 
  X, 
  Download, 
  Trash2, 
  Info, 
  Eye, 
  Calendar, 
  User as UserIcon, 
  FileText,
  FileSpreadsheet,
  FileBox,
  FileArchive,
  Youtube,
  FileQuestion,
  Edit3,
  Upload,
  Save,
  Zap,
  ExternalLink,
  Link as LinkIcon,
  MousePointer2,
  Smartphone,
  Share2
} from 'lucide-react';
import { Resource, CourseUnit } from '../types';
import { supabase } from '../supabaseClient';
import UnifiedLoader from './UnifiedLoader';
import { checkLocalFile, openLocalFile } from '../services/downloadService';
import { Capacitor } from '@capacitor/core';

interface ResourceDetailOverlayProps {
  resource: Resource;
  module?: CourseUnit;
  isAdmin: boolean;
  onClose: () => void;
  onDownload: (res: Resource) => Promise<void>;
  onDelete: (id: string) => void;
  onRefresh?: () => void;
  onUpdate?: (id: string, updates: Partial<Resource>, file?: File) => Promise<void>;
}

const ResourceDetailOverlay: React.FC<ResourceDetailOverlayProps> = ({ 
  resource, 
  module, 
  isAdmin, 
  onClose, 
  onDownload, 
  onDelete,
  onRefresh,
  onUpdate
}) => {
  
  const [ogImage, setOgImage] = useState<string>('/icon.png');
  
  useEffect(() => {
    if (resource?.file_url) {
      generateDynamicOgImage(resource.file_url).then(setOgImage);
    }
  }, [resource]);
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState(resource.title || '');
  const [editedUrl, setEditedUrl] = useState(resource.file_url || '');
  const [editedAbout, setEditedAbout] = useState(resource.about || '');
  const [editedVersion, setEditedVersion] = useState(resource.version || '1.0');
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);
  
  const [approveState, setApproveState] = useState<'IDLE' | 'STORING' | 'NOTIFYING' | 'SUCCESS'>('IDLE');
  const [rejectState, setRejectState] = useState<'IDLE' | 'PURGING' | 'NOTIFYING' | 'SUCCESS'>('IDLE');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getSafeFilename = (title: string, url: string) => {
    const ext = url.split('?')[0].split('.').pop() || 'file';
    const safeTitle = title.replace(/[^a-z0-9]/gi, '_');
    return `${safeTitle}.${ext}`;
  };

  const safeFilename = getSafeFilename(resource.title, resource.file_url);

  useEffect(() => {
    if (resource.status === 'APPROVED') {
      incrementViews();
    }
    // Check if file exists locally
    checkExistence();
  }, [resource.id]);

  const checkExistence = async () => {
    if (Capacitor.isNativePlatform() && !isExternalLink(resource.file_url)) {
        const exists = await checkLocalFile(safeFilename);
        setIsDownloaded(exists);
    }
  };

  const incrementViews = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.rpc('increment_resource_views', { resource_id: resource.id });
      if (session?.user) {
        await supabase.rpc('increment_profile_metric', { 
          profile_id: session.user.id, 
          metric_name: 'resource_views_count' 
        });
      }
    } catch (e) {
      console.error("View increment failure:", e);
    }
  };

  const isExternalLink = (url: string) => {
    const r2Domain = (window as any).process?.env?.R2_PUBLIC_DOMAIN || '';
    const isSupabase = url.includes('hvjiyhristzczbrzkico.supabase.co/storage/');
    const isR2 = r2Domain && url.includes(r2Domain);
    return !(isSupabase || isR2);
  };

  const getAdaptiveIcon = (url: string, size: number = 48) => {
    const fileName = url.split('?')[0].split('/').pop()?.toLowerCase() || '';
    const ext = fileName.split('.').pop();
    if (url.includes('youtube.com') || url.includes('youtu.be')) return <Youtube size={size} className="text-rose-600" />;
    switch (ext) {
      case 'pdf': return <FileText size={size} className="text-[#F40F02]" />;
      case 'xls':
      case 'xlsx': return <FileSpreadsheet size={size} className="text-[#217346]" />;
      case 'ppt':
      case 'pptx': return <FileBox size={size} className="text-[#D24726]" />;
      case 'zip':
      case 'rar': return <FileArchive size={size} className="text-purple-500" />;
      default: return isExternalLink(url) ? <LinkIcon size={size} className="text-sky-500" /> : <FileQuestion size={size} className="text-slate-400" />;
    }
  };

  const handleApproveAction = async () => {
    // ... existing approve logic ...
    if (approveState !== 'IDLE') return;
    if (!confirm('Approve this resource for the library?')) return;
    
    setApproveState('STORING');
    try {
      const isStorageFile = resource.file_url.includes('/review/');
      let finalPublicUrl = resource.file_url;

      if (isStorageFile) {
        const filePath = resource.file_url.split('/review/')[1]?.split('?')[0];
        if (!filePath) throw new Error("Invalid storage path detected.");

        const { error: copyErr } = await supabase.storage
          .from('review')
          .copy(filePath, filePath, { destinationBucket: 'resources' });
        
        if (copyErr) throw new Error(`Migration Failed: ${copyErr.message}`);
        await supabase.storage.from('review').remove([filePath]);
        
        const { data: { publicUrl } } = supabase.storage.from('resources').getPublicUrl(filePath);
        finalPublicUrl = publicUrl;
      }

      const { error: dbErr } = await supabase.from('resources')
        .update({ status: 'APPROVED', file_url: finalPublicUrl })
        .eq('id', resource.id);
      
      if (dbErr) throw dbErr;

      setApproveState('NOTIFYING');
      
      // Fetch emails for broadcast
      const { data: profiles } = await supabase.from('profiles').select('email');
      const recipients = profiles?.map(p => p.email).filter(e => e) as string[] || [];
      const moduleCode = module?.course_code || 'General';
      const isLink = !resource.file_url || (resource.file_url.startsWith('http') && !resource.file_url.includes('supabase.co'));
      const fileExt = isLink ? 'LINK' : (resource.file_url.split('?')[0].split('.').pop()?.toUpperCase() || 'FILE');

      await Promise.all([
        supabase.rpc('dispatch_broadcast', {
          p_title: 'Material Contribution',
          p_body: `Approved: "${resource.title}" is now live.`,
          p_type: 'RESOURCE',
          p_link: '/resources'
        }),
        resource.uploader_id ? supabase.from('user_notifications').insert([{
          user_id: resource.uploader_id,
          title: 'Resource Published',
          body: `Your submission "${resource.title}" has been approved.`,
          type: 'FEEDBACK',
          link: '/resources'
        }]) : Promise.resolve(),
        recipients.length > 0 ? notifyNewResource(
            recipients,
            resource.title,
            moduleCode,
            `${window.location.origin}/resources?view_id=${resource.id}`,
            resource.uploaded_by || 'Civil Registry',
            resource.type,
            resource.about || '',
            fileExt
        ) : Promise.resolve()
      ]);

      setApproveState('SUCCESS');
      setTimeout(() => { onRefresh?.(); onClose(); }, 1500);
    } catch (err: any) {
      alert(`Action Failed: ${err.message}`);
      setApproveState('IDLE');
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/resources?view_id=${resource.id}&download=true`;
    const shareData = {
      title: `${resource.title} | Civil Class Hub`,
      text: `Download "${resource.title}" from Civil Class Hub:`,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return; // User canceled share sheet
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      alert("Resource link copied to clipboard!");
    } catch (err) {
      console.error("Clipboard copy failed: ", err);
      window.prompt("Copy resource link:", shareUrl);
    }
  };

  const handleRejectAction = async () => {
    // ... existing reject logic ...
    if (rejectState !== 'IDLE') return;
    if (!confirm('Reject and purge this submission?')) return;
    
    setRejectState('PURGING');
    try {
      const isStorageFile = resource.file_url.includes('/review/');
      if (isStorageFile) {
        const filePath = resource.file_url.split('/review/')[1]?.split('?')[0];
        if (filePath) await supabase.storage.from('review').remove([filePath]);
      }
      await supabase.from('resources').delete().eq('id', resource.id);

      setRejectState('NOTIFYING');
      if (resource.uploader_id) {
        await supabase.from('user_notifications').insert([{
          user_id: resource.uploader_id,
          title: 'Resource Rejected',
          body: `Update: Your submission "${resource.title}" did not meet requirements.`,
          type: 'FEEDBACK'
        }]);
      }

      setRejectState('SUCCESS');
      setTimeout(() => { onRefresh?.(); onClose(); }, 1500);
    } catch (err: any) {
      alert(`Purge Failed: ${err.message}`);
      setRejectState('IDLE');
    }
  };

  const handleSave = async () => {
    if (!onUpdate) return;
    setIsSaving(true);
    try {
      await onUpdate(
        resource.id, 
        { 
          title: editedTitle,
          file_url: editedUrl,
          about: editedAbout, 
          version: editedVersion 
        }, 
        replacementFile || undefined
      );
      setIsEditing(false);
      setReplacementFile(null);
      onRefresh?.();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadClick = async () => {
    // If file is already downloaded and we are on native, open it
    if (isDownloaded && Capacitor.isNativePlatform()) {
        await openLocalFile(safeFilename);
        return;
    }

    setIsDownloading(true);
    try {
        await onDownload(resource);
        await checkExistence(); // Re-check to flip button to "OPEN"
    } finally {
        setIsDownloading(false);
    }
  };

  const external = isExternalLink(resource.file_url);

  return (
    <>
      <MetaTags 
        title={`${resource.title} | Civil Class Hub`}
        description={resource.description || `Resource for ${module?.course_code}`}
        image={ogImage}
        url={window.location.href}
      />
  
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/95 animate-in fade-in duration-300" onClick={onClose}></div>
      <div className="bg-brand-surface dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg p-6 relative shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-hidden border border-slate-200 dark:border-white/10">
         
         <div className="absolute top-6 right-6 flex items-center gap-2">
           {isAdmin && (
             <>
               <button 
                 onClick={() => onDelete(resource.id)} 
                 className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/10 hover:text-rose-500 transition-all active:scale-90"
                 title="Delete Resource"
               >
                 <Trash2 className="w-5 h-5" />
               </button>
               <button 
                 onClick={() => setIsEditing(!isEditing)} 
                 className={`p-2 rounded-xl transition-all active:scale-90 ${isEditing ? 'bg-emerald-500/10 text-emerald-500 shadow-inner' : 'hover:bg-brand-island text-slate-400'}`}
                 title="Edit Resource"
               >
                 <Edit3 className="w-5 h-5" />
               </button>
             </>
           )}
           <button onClick={handleShare} className="p-2 hover:bg-brand-island rounded-xl transition-all active:scale-90 text-brand-muted" title="Share Download Link"><Share2 className="w-5 h-5" /></button>
           <button onClick={onClose} className="p-2 hover:bg-brand-island rounded-xl transition-all active:scale-90 text-brand-muted"><X className="w-5 h-5" /></button>
         </div>

         <div className="flex-1 overflow-y-auto overscroll-contain transform-gpu pr-2 no-scrollbar space-y-8 pb-4">
           <div className="flex flex-col items-center text-center space-y-3 mt-6">
             <div className="relative group">
               <div className="w-20 h-20 rounded-[2rem] bg-brand-island dark:bg-slate-800 flex items-center justify-center shadow-inner border dark:border-white/5">
                  {getAdaptiveIcon(isEditing ? editedUrl : resource.file_url, 40)}
               </div>
               {isEditing && (
                 <button onClick={() => fileInputRef.current?.click()} className="absolute -bottom-1 -right-1 p-2 bg-slate-900 text-white rounded-xl shadow-lg hover:bg-emerald-600 transition-all border-4 border-white dark:border-slate-900"><Upload className="w-4 h-4" /></button>
               )}
               <input type="file" ref={fileInputRef} className="hidden" onChange={(e) => {
                 const file = e.target.files?.[0];
                 if (file) {
                    setReplacementFile(file);
                    setEditedUrl(file.name);
                 }
               }} />
             </div>
             <div className="px-4 w-full">
               {isEditing ? (
                 <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[8px] font-black text-brand-muted uppercase tracking-widest block text-left ml-1">Title</label>
                      <input 
                        className="w-full px-5 py-3 rounded-2xl border dark:border-white/5 font-black text-sm text-center outline-none focus:ring-4 focus:ring-emerald-500/10 bg-brand-island dark:bg-slate-800 text-brand-text" 
                        value={editedTitle} 
                        onChange={e => setEditedTitle(e.target.value)} 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[8px] font-black text-brand-muted uppercase tracking-widest block text-left ml-1">File Link</label>
                      <input 
                        className="w-full px-5 py-3 rounded-2xl border dark:border-white/5 font-bold text-xs text-center outline-none focus:ring-4 focus:ring-emerald-500/10 bg-brand-island dark:bg-slate-800 text-brand-text font-mono" 
                        value={editedUrl} 
                        onChange={e => setEditedUrl(e.target.value)} 
                      />
                    </div>
                 </div>
               ) : (
                 <>
                   <h2 className="text-2xl font-black text-brand-text tracking-tight leading-tight uppercase">{resource.title}</h2>
                   <div className="flex items-center justify-center gap-2 mt-3">
                      <span className="bg-emerald-500/10 text-emerald-500 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border border-emerald-500/20">{resource.type}</span>
                      <span className="bg-slate-900 dark:bg-brand-island text-white dark:text-slate-100 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border border-slate-800 dark:border-white/5">{module?.course_code || 'UNIT'}</span>
                   </div>
                 </>
               )}
             </div>
           </div>

           <div className="grid grid-cols-2 md:grid-cols-3 gap-2 px-2">
             <DetailBlock icon={UserIcon} label="Contributor" value={`@${resource.uploaded_by}`} />
             <DetailBlock icon={Calendar} label="Registered" value={new Date(resource.uploaded_at).toLocaleDateString()} />
             <DetailBlock icon={Eye} label="Views" value={resource.views_count || 0} />
             <DetailBlock 
                icon={external ? MousePointer2 : Download} 
                label={external ? "Launches" : "Downloads"} 
                value={resource.downloads_count || 0} 
             />
                          <DetailBlock icon={Zap} label="Status" value={resource.status} />
             <DetailBlock icon={Info} label="Size" value={resource.bytes ? (resource.bytes / 1024 / 1024).toFixed(2) + ' MB' : 'Unknown'} />
             <DetailBlock icon={Info} label="Version" value={`v${resource.version}`} />
           </div>

           <div className="space-y-2 px-2">
             <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-brand-muted flex items-center gap-2 ml-1">
               <div className="w-4 h-0.5 bg-brand rounded-full"></div> DESCRIPTION
             </h4>
             {isEditing ? (
                <textarea 
                  rows={4}
                  className="w-full p-5 bg-brand-island dark:bg-slate-800 rounded-2xl border dark:border-white/5 text-brand-text font-medium leading-relaxed italic text-sm outline-none focus:ring-4 focus:ring-brand/5 resize-none"
                  value={editedAbout}
                  onChange={(e) => setEditedAbout(e.target.value)}
                />
             ) : (
                <div className="p-5 bg-brand-island dark:bg-slate-800/50 rounded-[2rem] border dark:border-white/5 text-brand-text/70 dark:text-brand-text font-medium leading-relaxed italic text-sm shadow-inner">
                  {resource.about || 'No description provided.'}
                </div>
             )}
           </div>

           <div className="sticky bottom-0 bg-brand-surface dark:bg-slate-900 pt-6 pb-2 px-2 flex gap-3">
             {isEditing ? (
                <button onClick={handleSave} disabled={isSaving} className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-2xl hover:brightness-110 transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50">
                  {isSaving ? <UnifiedLoader size="sm" variant="light" /> : <Save className="w-4 h-4" />} 
                  {isSaving ? 'SYNCING...' : 'SAVE MODIFICATIONS'}
                </button>
             ) : resource.status === 'PENDING' && isAdmin ? (
               <>
                 <button 
                   onClick={handleRejectAction} 
                   disabled={rejectState !== 'IDLE'}
                   className="flex-[2] py-4 bg-rose-500 text-white rounded-2xl font-black uppercase tracking-widest text-[9px] shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                 >
                   {rejectState === 'PURGING' ? <UnifiedLoader size="sm" variant="light" /> : 'REJECT'}
                 </button>
                 <button 
                   onClick={handleApproveAction} 
                   disabled={approveState !== 'IDLE'}
                   className="flex-[3] py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl hover:brightness-110 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50 border border-emerald-500"
                 >
                   {approveState === 'STORING' ? <UnifiedLoader size="sm" variant="light" /> : approveState === 'SUCCESS' ? 'Approved' : 'APPROVE'}
                 </button>
               </>
             ) : (
               <button 
                onClick={handleDownloadClick}
                disabled={isDownloading}
                className={`flex-1 py-4 text-white rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-2xl transition-all flex items-center justify-center gap-3 active:scale-95 border ${isDownloaded ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500' : external ? 'bg-sky-600 hover:brightness-110 border-sky-500' : 'bg-slate-900 dark:bg-brand dark:border-white/10 hover:brightness-110 border-slate-800'}`}
               >
                 {isDownloading ? (
                    <UnifiedLoader size="sm" variant="light" />
                 ) : (
                    <>
                      {isDownloaded ? <Smartphone className="w-5 h-5" /> : external ? <ExternalLink className="w-5 h-5" /> : <Download className="w-5 h-5" />}
                      {isDownloaded ? 'OPEN FILE' : external ? 'OPEN LINK' : 'DOWNLOAD'}
                    </>
                 )}
               </button>
             )}
           </div>
         </div>
      </div>
    </div>
    </>
  );
};

const DetailBlock = ({ icon: Icon, label, value }: { icon: any, label: string, value: string | number }) => (
  <div className="p-3 bg-brand-island dark:bg-slate-800/50 rounded-2xl border dark:border-white/5 space-y-1 group hover:border-brand/20 transition-colors shadow-sm">
    <div className="flex items-center gap-2 text-brand-muted group-hover:text-brand transition-colors">
      <Icon className="w-3 h-3" />
      <span className="text-[7px] font-black uppercase tracking-widest leading-none">{label}</span>
    </div>
    <p className="text-[11px] font-black text-brand-text truncate leading-none pt-0.5">{value}</p>
  </div>
);

export default ResourceDetailOverlay;
