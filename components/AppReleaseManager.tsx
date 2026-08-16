
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { AppRelease } from '../types';
import { uploadToR2 } from '../services/r2Service';
import { 
  Smartphone, 
  Upload, 
  Save, 
  Loader2, 
  CheckCircle2, 
  Trash2, 
  Info,
  Globe,
  HardHat
} from 'lucide-react';
import UnifiedLoader from './UnifiedLoader';

const AppReleaseManager: React.FC = () => {
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  
  const [form, setForm] = useState({
    version: '',
    build_number: '',
    release_notes: '',
    mandatory: false,
    notifyUsers: false,
    platform: 'ANDROID' as 'ANDROID' | 'WINDOWS'
  });

  useEffect(() => {
    fetchReleases();
  }, []);

  const fetchReleases = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('app_releases')
      .select('*')
      .order('build_number', { ascending: false });
    setReleases(data || []);
    setLoading(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return alert('Please select an APK/EXE file.');
    if (!form.version || !form.build_number) return alert('Version details required.');

    setUploading(true);
    try {
      // 1. Upload to R2
      const fileExt = file.name.split('.').pop();
      const fileName = `releases/${form.platform.toLowerCase()}/civil_hub_v${form.version}_b${form.build_number}.${fileExt}`;
      
      const r2Result = await uploadToR2(file, fileName, file.type);
      if (!r2Result.success) throw new Error(r2Result.error);

      // 2. Save to DB
      const { error } = await supabase.from('app_releases').insert([{
        version: form.version,
        build_number: parseInt(form.build_number),
        file_url: r2Result.publicUrl,
        platform: form.platform,
        release_notes: form.release_notes,
        mandatory: form.mandatory
      }]);

      if (error) throw error;

      if (form.notifyUsers) {
        await supabase.from('general_notifications').insert([{
          title: `New ${form.platform} App Update: v${form.version}`,
          body: `A new update is available for ${form.platform}. Release notes: ${form.release_notes}`,
          type: 'SYSTEM'
        }]);
      }

      alert('Release Published Successfully!');
      setForm({ version: '', build_number: '', release_notes: '', mandatory: false, notifyUsers: false, platform: 'ANDROID' });
      setFile(null);
      fetchReleases();
    } catch (err: any) {
      alert(`Release Failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if(!confirm('Delete this release record? (File remains in R2)')) return;
    await supabase.from('app_releases').delete().eq('id', id);
    fetchReleases();
  };

  return (
    <div className="bg-brand-surface rounded-[2.5rem] border border-slate-100 dark:border-white/5 shadow-xl p-8 mx-4">
      <div className="flex flex-col md:flex-row gap-8">
        
        {/* Release Form */}
        <div className="flex-1 space-y-6">
          <div className="flex items-center gap-3 mb-4">
             <div className="w-10 h-10 bg-brand/10 rounded-xl flex items-center justify-center text-brand"><Smartphone className="w-5 h-5" /></div>
             <h2 className="text-xl font-black text-brand-text uppercase tracking-tight">Deploy New Version</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                   <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Platform</label>
                   <select className="w-full px-4 py-3 bg-brand-island dark:bg-slate-800 rounded-xl font-bold text-xs text-brand-text border dark:border-white/5 outline-none" value={form.platform} onChange={e => setForm({...form, platform: e.target.value as any})}>
                      <option value="ANDROID">Android (APK)</option>
                      <option value="WINDOWS">Windows (EXE)</option>
                   </select>
                </div>
                <div className="space-y-1">
                   <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Version Tag</label>
                   <input className="w-full px-4 py-3 bg-brand-island dark:bg-slate-800 rounded-xl font-bold text-xs text-brand-text border dark:border-white/5 outline-none" placeholder="e.g. 1.0.5" value={form.version} onChange={e => setForm({...form, version: e.target.value})} required />
                </div>
             </div>

             <div className="space-y-1">
                <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Build Number (Integer)</label>
                <input type="number" className="w-full px-4 py-3 bg-brand-island dark:bg-slate-800 rounded-xl font-bold text-xs text-brand-text border dark:border-white/5 outline-none" placeholder="e.g. 15" value={form.build_number} onChange={e => setForm({...form, build_number: e.target.value})} required />
             </div>

             <div className="space-y-1">
                <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Release Notes</label>
                <textarea className="w-full px-4 py-3 bg-brand-island dark:bg-slate-800 rounded-xl font-medium text-xs text-brand-text border dark:border-white/5 outline-none resize-none h-24" placeholder="- Fixed login bug..." value={form.release_notes} onChange={e => setForm({...form, release_notes: e.target.value})} required />
             </div>

             <div className="p-4 bg-brand-island dark:bg-slate-800 rounded-2xl border border-dashed border-brand/20 flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-brand/5 transition-all relative">
                <Upload className="w-6 h-6 text-brand-muted" />
                <p className="text-[10px] font-black text-brand-text uppercase">{file ? file.name : 'Select App Package'}</p>
                <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept=".apk,.exe,.msi" onChange={handleFileChange} />
             </div>

             <div className="flex items-center gap-3 px-2">
                <input type="checkbox" id="mandatory" checked={form.mandatory} onChange={e => setForm({...form, mandatory: e.target.checked})} className="accent-brand w-4 h-4" />
                <label htmlFor="mandatory" className="text-[10px] font-bold text-brand-muted uppercase cursor-pointer">Force Mandatory</label>
             </div>
             <div className="flex items-center gap-3 px-2">
                <input type="checkbox" id="notifyUsers" checked={form.notifyUsers} onChange={e => setForm({...form, notifyUsers: e.target.checked})} className="accent-brand w-4 h-4" />
                <label htmlFor="notifyUsers" className="text-[10px] font-bold text-brand-muted uppercase cursor-pointer">Notify Users</label>
             </div>

             <button type="submit" disabled={uploading} className="w-full py-4 bg-brand text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-xl hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                {uploading ? <UnifiedLoader size="sm" variant="light" /> : <><Save className="w-4 h-4" /> Publish Release</>}
             </button>
          </form>
        </div>

        {/* History List */}
        <div className="flex-1 bg-brand-island dark:bg-black/20 rounded-[2rem] p-6 border dark:border-white/5 overflow-hidden flex flex-col h-[500px]">
           <h3 className="text-[10px] font-black text-brand-muted uppercase tracking-widest mb-4 flex items-center gap-2"><Globe className="w-4 h-4" /> Release History</h3>
           <div className="flex-1 overflow-y-auto no-scrollbar space-y-3">
              {releases.map(rel => (
                 <div key={rel.id} className="p-4 bg-brand-surface dark:bg-slate-900 rounded-2xl border dark:border-white/5 shadow-sm group">
                    <div className="flex items-start justify-between">
                       <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${rel.platform === 'ANDROID' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-blue-500/10 text-blue-500'}`}>
                             {rel.platform === 'ANDROID' ? <Smartphone className="w-5 h-5" /> : <HardHat className="w-5 h-5" />}
                          </div>
                          <div>
                             <p className="text-xs font-black text-brand-text">v{rel.version} <span className="text-[8px] text-brand-muted font-mono bg-brand-island px-1.5 py-0.5 rounded ml-1">#{rel.build_number}</span></p>
                             <p className="text-[9px] text-brand-muted mt-0.5">{new Date(rel.created_at).toLocaleDateString()}</p>
                          </div>
                       </div>
                       <button onClick={() => handleDelete(rel.id)} className="p-2 text-brand-muted hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <div className="mt-3 pl-13">
                       <p className="text-[9px] text-brand-text/70 italic line-clamp-2">"{rel.release_notes}"</p>
                       <div className="flex gap-2 mt-2">
                          <a href={rel.file_url} target="_blank" className="text-[8px] font-black text-brand uppercase hover:underline">Download</a>
                          {rel.mandatory && <span className="text-[8px] font-black text-rose-500 uppercase bg-rose-500/10 px-1.5 rounded">Mandatory</span>}
                       </div>
                    </div>
                 </div>
              ))}
              {releases.length === 0 && <p className="text-center py-20 text-[9px] font-black text-brand-muted uppercase">No releases found.</p>}
           </div>
        </div>

      </div>
    </div>
  );
};

export default AppReleaseManager;
