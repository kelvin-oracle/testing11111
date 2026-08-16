
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { CourseUnit, Profile, Resource } from '../types';
import { uploadToR2 } from '../services/r2Service';
import { notifyNewResource } from '../services/emailService';
import UnifiedLoader from './UnifiedLoader';
import { 
  X, 
  CloudUpload, 
  Link as LinkIcon, 
  FileText, 
  CheckCircle2, 
  AlertCircle,
  BookOpen,
  Info,
  Type,
  Zap
} from 'lucide-react';

interface ResourceUploaderProps {
  onClose: () => void;
  onSuccess: () => void;
  modules: CourseUnit[];
  isAdmin: boolean;
  currentUser: Profile | null;
  activeSemesterId?: string | null;
}

const ResourceUploader: React.FC<ResourceUploaderProps> = ({ 
  onClose, 
  onSuccess, 
  modules, 
  isAdmin, 
  currentUser,
  activeSemesterId
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [uploadMode, setUploadMode] = useState<'file' | 'link'>('file');
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  
  const [notifyStudents, setNotifyStudents] = useState(false);
  
  const [form, setForm] = useState({
    title: '',
    about: '',
    course_unit_id: '',
    type: 'Notes' as Resource['type'],
    version: '1.0'
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setStagedFile(file);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.course_unit_id) return alert('Registry Error: Academic unit must be specified.');
    if (uploadMode === 'file' && !stagedFile) return alert('No asset staged for deployment.');
    if (uploadMode === 'link' && !linkUrl) return alert('No valid URL provided.');

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Auth session expired.");

      let finalUrl = linkUrl;

      if (uploadMode === 'file' && stagedFile) {
        const fileExt = stagedFile.name.split('.').pop();
        const fileName = `resources/${form.course_unit_id}/${Date.now()}_${stagedFile.name.replace(/\s+/g, '_')}`;
        
        // Zero-Egress R2 Protocol
        const r2Result = await uploadToR2(stagedFile, fileName, stagedFile.type);
        if (!r2Result.success) throw new Error(r2Result.error);
        
        finalUrl = r2Result.publicUrl + '?size=' + stagedFile.size;
      }

      const { data: inserted, error: dbError } = await supabase.from('resources').insert([{
        title: form.title,
        about: form.about,
        course_unit_id: form.course_unit_id,
        type: form.type,
        file_url: finalUrl,
        uploader_id: user.id,
        uploaded_by: currentUser?.username || 'Student',
        uploaded_at: new Date().toISOString(),
        version: form.version,
        status: isAdmin ? 'APPROVED' : 'PENDING',
        views_count: 0,
        downloads_count: 0,
        keywords: [],
        bytes: stagedFile ? stagedFile.size : 0,
        semester_id: activeSemesterId
      }]).select().single();

      if (dbError) throw dbError;

      if (isAdmin) {
        await supabase.from('general_notifications').insert([{
          title: 'NEW RESOURCE',
          body: `${currentUser?.username} published: "${form.title}"`,
          type: 'RESOURCE',
          link: `/resources?view_id=${inserted.id}`
        }]);

        // Trigger Broadcast
        console.log("Triggering Class Broadcast...");
        const moduleCode = modules.find(m => m.id === form.course_unit_id)?.course_code || 'General';
        
        // Fetch subscribed emails
        const { data: profiles } = await supabase.from('profiles').select('email');
        const recipients = profiles?.map(p => p.email).filter(e => e) as string[] || [];

        if (recipients.length > 0 && notifyStudents) {
            const fileExt = uploadMode === 'file' && stagedFile ? stagedFile.name.split('.').pop()?.toUpperCase() || 'FILE' : 'LINK';
            
            await notifyNewResource(
                recipients,
                form.title,
                moduleCode,
                `${window.location.origin}/resources?view_id=${inserted.id}`,
                currentUser?.full_name || currentUser?.username || 'Civil Registry',
                form.type,
                form.about,
                fileExt
            );
        }
      } else {
        // Notify Admins of pending request
        const { data: admins } = await supabase.from('profiles').select('email').eq('role', 'ADMIN');
        const adminEmails = admins?.map(a => a.email).filter(e => e) as string[] || [];
        
        if (adminEmails.length > 0) {
             // We reuse notifyNewResource but context is slightly different, or we just rely on in-app for admins
             // For now, let's just ensure the uploader knows it's pending
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      alert(`Deployment Failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300" onClick={onClose}></div>
      <div className="bg-white rounded-[3rem] w-full max-w-xl p-8 relative shadow-2xl animate-in zoom-in-95 duration-200 border border-slate-100 max-h-[90vh] overflow-y-auto no-scrollbar">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-2">
               <span className="bg-emerald-500/10 text-emerald-600 px-2 py-0.5 rounded-lg text-[7px] font-black uppercase tracking-widest border border-emerald-500/20 flex items-center gap-1"><Zap className="w-2.5 h-2.5" /> Direct R2 Sync</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none uppercase">Registry Contribution</h2>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mt-3">Internal Resource Deployment Node (Zero Egress)</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-50 rounded-xl transition-all"><X className="w-6 h-6 text-slate-400" /></button>
        </div>

        <form onSubmit={handleUpload} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Asset Category</label>
              <select 
                className="w-full px-5 py-3.5 rounded-2xl border border-slate-100 font-black bg-slate-50 text-[10px] uppercase outline-none focus:ring-4 focus:ring-brand/5 transition-all shadow-inner text-slate-900"
                value={form.type}
                onChange={(e) => setForm({...form, type: e.target.value as any})}
              >
                <option value="Notes">Notes</option>
                <option value="References">References</option>
                <option value="Past Papers">Past Papers</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Academic Unit</label>
              <select 
                required
                className="w-full px-5 py-3.5 rounded-2xl border border-slate-100 font-black bg-slate-50 text-[10px] uppercase outline-none focus:ring-4 focus:ring-brand/5 transition-all shadow-inner text-slate-900"
                value={form.course_unit_id}
                onChange={(e) => setForm({...form, course_unit_id: e.target.value})}
              >
                <option value="">Identify Unit...</option>
                {modules.map(mod => <option key={mod.id} value={mod.id}>{mod.course_code}: {mod.course_name}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Resource Identity</label>
            <input 
              type="text" required
              className="w-full px-6 py-4 rounded-2xl border border-slate-100 font-bold outline-none focus:ring-4 focus:ring-brand/5 bg-slate-50 text-sm transition-all shadow-inner text-slate-900 placeholder:text-slate-400"
              placeholder="e.g. Surveying II - Fieldwork Guide"
              value={form.title}
              onChange={(e) => setForm({...form, title: e.target.value})}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Metadata Description</label>
            <textarea 
              rows={3}
              className="w-full px-6 py-4 rounded-2xl border border-slate-100 font-medium outline-none focus:ring-4 focus:ring-brand/5 bg-slate-50 text-sm transition-all shadow-inner resize-none italic text-slate-900 placeholder:text-slate-400"
              placeholder="Brief context about this material..."
              value={form.about}
              onChange={(e) => setForm({...form, about: e.target.value})}
            />
          </div>

          <div className="space-y-4">
             <div className="flex p-1 bg-slate-100 rounded-xl w-fit">
                <button 
                  type="button" 
                  onClick={() => setUploadMode('file')}
                  className={`px-6 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${uploadMode === 'file' ? 'bg-white shadow-sm text-brand' : 'text-slate-400'}`}
                >
                  <CloudUpload className="w-3.5 h-3.5" /> File Upload
                </button>
                <button 
                  type="button" 
                  onClick={() => setUploadMode('link')}
                  className={`px-6 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${uploadMode === 'link' ? 'bg-white shadow-sm text-brand' : 'text-slate-400'}`}
                >
                  <LinkIcon className="w-3.5 h-3.5" /> External Link
                </button>
             </div>

             {uploadMode === 'file' ? (
                <div className="space-y-3">
                   {stagedFile ? (
                      <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center justify-between animate-in zoom-in-95">
                         <div className="flex items-center gap-3">
                            <FileText className="w-6 h-6 text-brand" />
                            <div>
                               <p className="text-[10px] font-black text-brand uppercase tracking-widest">Staged Asset</p>
                               <p className="text-xs font-bold text-slate-700 truncate max-w-[250px]">{stagedFile.name}</p>
                            </div>
                         </div>
                         <button type="button" onClick={() => setStagedFile(null)} className="p-2 hover:bg-white rounded-lg transition-colors"><X className="w-4 h-4 text-slate-400" /></button>
                      </div>
                   ) : (
                      <label className="flex flex-col items-center justify-center p-12 border-2 border-dashed border-slate-200 rounded-[2.5rem] cursor-pointer hover:bg-slate-50 transition-all group shadow-inner">
                         <CloudUpload className="w-10 h-10 text-slate-300 group-hover:text-brand mb-3 transition-transform" />
                         <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] group-hover:text-slate-600">Select Local Binary</p>
                         <input type="file" className="hidden" onChange={handleFileChange} />
                      </label>
                   )}
                </div>
             ) : (
                <div className="space-y-1 animate-in slide-in-from-top-2">
                   <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Deployment URL</label>
                   <div className="relative">
                      <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                      <input 
                        type="url" required
                        className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-100 font-bold outline-none focus:ring-4 focus:ring-brand/5 bg-slate-50 text-sm transition-all shadow-inner"
                        placeholder="https://drive.google.com/..."
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                      />
                   </div>
                </div>
             )}
          </div>

          {isAdmin && (
             <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <input 
                  type="checkbox" 
                  id="notify" 
                  className="w-5 h-5 rounded-lg border-slate-300 text-brand focus:ring-brand/20 cursor-pointer"
                  checked={notifyStudents}
                  onChange={e => setNotifyStudents(e.target.checked)}
                />
                <label htmlFor="notify" className="flex-1 cursor-pointer">
                   <p className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Broadcast Notification</p>
                   <p className="text-[9px] text-slate-400 font-medium">Send email alert to all subscribed students</p>
                </label>
             </div>
          )}

          <button 
            type="submit" disabled={submitting}
            className="w-full py-5 bg-slate-900 text-white font-black rounded-[2rem] shadow-2xl hover:bg-brand transition-all active:scale-95 disabled:opacity-50 text-xs uppercase tracking-[0.3em] border border-slate-800 flex items-center justify-center gap-3"
          >
            {submitting ? <UnifiedLoader size="sm" variant="light" /> : (isAdmin ? 'AUTHORIZE R2 DEPLOYMENT' : 'SUBMIT FOR VERIFICATION')}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ResourceUploader;
