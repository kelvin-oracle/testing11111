
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { notifyNewAssignment } from '../services/emailService';
import { supabase } from '../supabaseClient';
import { CourseUnit, Group, Resource } from '../types';
import { 
  ArrowLeft, 
  FilePlus, 
  Paperclip, 
  X, 
  Settings, 
  CheckSquare, 
  Square,
  Calendar,
  Globe,
  HardHat,
  User,
  Trash2,
  Upload,
  Layers,
  ChevronRight,
  Plus,
  MessageSquare,
  ClipboardList,
  Search,
  BookOpen,
  Link as LinkIcon,
  Save,
  FileText,
  Tag,
  AlertCircle,
  Zap,
  Info,
  Monitor
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

import { uploadWithProgress } from '../utils/uploadHelper';
import UploadProgressToast from '../components/UploadProgressToast';

const AssignmentCreation: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = !!id;

  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [targetGroups, setTargetGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  
  const [linkedResources, setLinkedResources] = useState<Resource[]>([]);

  const [form, setForm] = useState({
    title: '',
    description: '',
    module_id: '',
    collection_id: '',
    deadline: '',
    is_group_assignment: false,
    submission_mode: 'online' as 'online' | 'whatsapp' | 'email' | 'offline',
    external_contact: '',
    lecturer_name: '',
    group_constraints: '',
    is_unique_per_group: false,
    deliverables_config: [] as any[],
    allowed_file_types: [] as string[],
    per_group_data: {} as Record<string, { question: string; files: { name: string; url: string }[] }>
  });

  const [delivIdentity, setDelivIdentity] = useState('');
  const [delivConvention, setDelivConvention] = useState('');
  const [delivExt, setDelivExt] = useState('.pdf');

  // Upload Progress State
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadTimeRemaining, setUploadTimeRemaining] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'uploading' | 'success' | 'error' | null>(null);
  const [uploadFileName, setUploadFileName] = useState('');

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    setLoading(true);
    const { getActiveCourseUnits } = await import('../services/courseService');
    const mods = await getActiveCourseUnits();
    setModules(mods || []);

    if (isEditMode) {
      const { data: asg } = await supabase.from('assignments').select('*').eq('id', id).single();
      if (asg) {
        let localDeadline = '';
        if (asg.deadline) {
          const d = new Date(asg.deadline);
          const tzOffset = d.getTimezoneOffset() * 60000;
          localDeadline = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
        }

        setForm({
          title: asg.title || '',
          description: asg.description || '',
          module_id: asg.module_id || '',
          collection_id: asg.collection_id || '',
          deadline: localDeadline,
          is_group_assignment: asg.is_group_assignment || false,
          submission_mode: asg.submission_mode || 'online',
          external_contact: asg.external_contact || '',
          lecturer_name: asg.lecturer_name || '',
          group_constraints: asg.group_constraints || '',
          is_unique_per_group: asg.is_unique_per_group || false,
          deliverables_config: asg.deliverables_config || [],
          allowed_file_types: asg.allowed_file_types || [],
          per_group_data: asg.per_group_data || {}
        });

        // Load existing global files for visual reference if needed
        // (Handled by Supabase as objects in task_files)

        if (asg.linked_resource_ids?.length > 0) {
          const { data: linked } = await supabase.from('resources').select('*').in('id', asg.linked_resource_ids);
          setLinkedResources(linked || []);
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    if (form.module_id) {
      supabase.from('group_collections').select('*').eq('course_unit_id', form.module_id).then(({ data }) => setCollections(data || []));
    } else {
      setCollections([]);
    }
  }, [form.module_id]);

  useEffect(() => {
    if (form.collection_id) {
      supabase.from('groups').select('*').eq('collection_id', form.collection_id).order('name').then(({ data }) => setTargetGroups(data || []));
    } else {
      setTargetGroups([]);
    }
  }, [form.collection_id]);

  const addDeliverable = () => {
    if (!delivIdentity || !delivConvention) return alert("Required: Provide asset identity and naming pattern.");
    
    setForm(prev => ({
      ...prev,
      deliverables_config: [...prev.deliverables_config, { 
        asset_title: delivIdentity, 
        naming_convention: delivConvention, 
        extension: delivExt.toLowerCase() 
      }],
      allowed_file_types: Array.from(new Set([...prev.allowed_file_types, delivExt.toLowerCase()]))
    }));
    
    setDelivIdentity('');
    setDelivConvention('');
  };

  const removeDeliverable = (index: number) => {
    setForm(prev => ({
      ...prev,
      deliverables_config: prev.deliverables_config.filter((_, i) => i !== index)
    }));
  };

  const handleUniqueFile = async (groupId: string, file: File) => {
     setLoading(true);
     setUploadFileName(file.name);
     setUploadStatus('uploading');
     setUploadProgress(0);
     setUploadTimeRemaining(0);

     try {
        const filePath = `unique_tasks/${groupId}/${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
        const { error: uploadError } = await uploadWithProgress(
          'assignment-tasks',
          filePath,
          file,
          (progress, timeRemaining) => {
            setUploadProgress(progress);
            setUploadTimeRemaining(timeRemaining);
          }
        );

        if (uploadError) throw uploadError;

        setUploadStatus('success');
        const { data: { publicUrl } } = supabase.storage.from('assignment-tasks').getPublicUrl(filePath);
        
        const existing = form.per_group_data[groupId] || { question: '', files: [] };
        setForm({
          ...form,
          per_group_data: {
            ...form.per_group_data,
            [groupId]: { ...existing, files: [...existing.files, { name: file.name, url: publicUrl }] }
          }
        });
     } catch (e: any) { alert(e.message); }
     finally { setLoading(false); }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setStagedFiles(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const handleUpdateGroupQuestion = (groupId: string, text: string) => {
    const existing = form.per_group_data[groupId] || { question: '', files: [] };
    setForm({
      ...form,
      per_group_data: {
        ...form.per_group_data,
        [groupId]: { ...existing, question: text }
      }
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.module_id) return alert('Protocol Error: Course Unit required.');
    setLoading(true);

    try {
      const uploadedTaskFiles: any[] = [];
      // Keep existing files if in edit mode
      if (isEditMode) {
        const { data: currentAsg } = await supabase.from('assignments').select('task_files').eq('id', id).single();
        if (currentAsg?.task_files) uploadedTaskFiles.push(...currentAsg.task_files);
      }

      // Add new staged files
      for (const file of stagedFiles) {
        setUploadFileName(file.name);
        setUploadStatus('uploading');
        setUploadProgress(0);
        setUploadTimeRemaining(0);

        const filePath = `${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
        const { error: uploadError } = await uploadWithProgress(
          'assignment-tasks',
          filePath,
          file,
          (progress, timeRemaining) => {
            setUploadProgress(progress);
            setUploadTimeRemaining(timeRemaining);
          }
        );

        if (uploadError) throw uploadError;
        setUploadStatus('success');

        const { data: { publicUrl } } = supabase.storage.from('assignment-tasks').getPublicUrl(filePath);
        uploadedTaskFiles.push({ name: file.name, url: publicUrl });
      }

      const utcDeadline = new Date(form.deadline).toISOString();

      const submissionPayload = {
        ...form,
        deadline: utcDeadline,
        collection_id: form.collection_id || null,
        task_files: uploadedTaskFiles,
        linked_resource_ids: linkedResources.map(r => r.id),
        created_at: isEditMode ? undefined : new Date().toISOString(),
        is_closed: false
      };

      if (isEditMode) {
        const { error } = await supabase.from('assignments').update(submissionPayload).eq('id', id);
        if (error) throw error;
        alert('Registry Refit Complete: Assignment directives updated.');
      } else {
        const { data: assignment, error: insertError } = await supabase.from('assignments').insert([submissionPayload]).select().single();
        if (insertError) throw insertError;

        const courseCode = modules.find(m => m.id === form.module_id)?.course_code;
        await supabase.rpc('dispatch_broadcast', {
          p_title: 'NEW ASSIGNMENT',
          p_body: `Assessment "${form.title}" is now active in ${courseCode}.`,
          p_type: 'ASSIGNMENT',
          p_link: `/assignments/${assignment.id}`,
          p_expires_at: utcDeadline
        });

        // Notify all members via email
        try {
          const { data: profiles } = await supabase.from('profiles').select('email');
          const recipients = profiles?.map(p => p.email).filter(e => e) as string[] || [];
          if (recipients.length > 0) {
            await notifyNewAssignment(
              recipients,
              form.title,
              courseCode || 'Unknown Course',
              new Date(utcDeadline).toLocaleString(),
              `${window.location.origin}/#/assignments`
            );
          }
        } catch (emailErr) {
          console.error("Failed to dispatch email notifications:", emailErr);
        }

        alert('Registry Release Authorized.');
      }

      navigate('/assignments');
    } catch (err: any) { 
      alert(`Deployment Failed: ${err.message}`); 
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-24 animate-in fade-in duration-500 p-2">
      {uploadStatus && (
        <UploadProgressToast 
          fileName={uploadFileName}
          progress={uploadProgress}
          estimatedTimeRemaining={uploadTimeRemaining}
          status={uploadStatus}
          onClose={() => setUploadStatus(null)}
        />
      )}
      <div className="flex items-center justify-between px-2">
         <button onClick={() => navigate('/assignments')} className="flex items-center gap-2 text-brand-muted hover:text-brand-text transition-colors font-black text-[10px] uppercase tracking-widest">
           <ArrowLeft className="w-3.5 h-3.5" /> Discard Modifications
         </button>
      </div>

      <div className="bg-brand-surface rounded-[3rem] shadow-2xl overflow-hidden border border-slate-200 dark:border-white/5">
        <div className="p-8 md:p-12 border-b dark:border-white/5 flex items-center gap-6">
          <div className="w-16 h-16 bg-slate-900 dark:bg-brand text-white rounded-[1.5rem] flex items-center justify-center shadow-xl">
            {isEditMode ? <Settings className="w-8 h-8" /> : <FilePlus className="w-8 h-8" />}
          </div>
          <div>
            <h1 className="text-3xl font-black text-brand-text tracking-tighter leading-none uppercase">
              {isEditMode ? 'Registry Update' : 'Task Dispatch'}
            </h1>
            <p className="text-[10px] font-black text-brand-muted uppercase tracking-[0.4em] mt-3">Universal Administrative Control</p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="p-8 md:p-12 space-y-12">
          {/* Main Info Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="col-span-2 space-y-2">
              <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-1">Asset Identity</label>
              <input required className="w-full px-6 py-5 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-bold outline-none focus:ring-4 focus:ring-brand/5 text-lg text-brand-text shadow-sm" placeholder="Assessment Title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-1">Lead Lecturer</label>
              <input required className="w-full px-6 py-4 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-bold outline-none focus:ring-4 focus:ring-brand/5 text-brand-text shadow-sm" placeholder="Name" value={form.lecturer_name} onChange={e => setForm({...form, lecturer_name: e.target.value})} />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-1">Academic Sector</label>
              <select required className="w-full px-6 py-4 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-black text-[10px] uppercase outline-none text-brand-text shadow-sm" value={form.module_id} onChange={e => setForm({...form, module_id: e.target.value})}>
                <option value="">Choose Registry Unit...</option>
                {modules.map(mod => <option key={mod.id} value={mod.id}>{mod.course_code}: {mod.course_name}</option>)}
              </select>
            </div>

            <div className="space-y-2 col-span-1 md:col-span-2">
              <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-1">Universal Deadline</label>
              <input type="datetime-local" required className="w-full px-6 py-4 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-black text-[10px] uppercase outline-none text-brand-text shadow-sm" value={form.deadline} onChange={e => setForm({...form, deadline: e.target.value})} />
            </div>
          </div>

          {/* General Directives */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-1">Universal Registry Directive (General Instructions)</label>
              <span className="text-[8px] font-black text-brand uppercase">Public Node Signal</span>
            </div>
            <textarea required rows={5} className="w-full px-8 py-6 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-[2.5rem] font-medium outline-none resize-none text-sm leading-relaxed shadow-inner text-brand-text italic focus:ring-2 focus:ring-brand/10" placeholder="Establish assessment logic parameters for all students..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
          </div>

          {/* Group Strategy */}
          <div className="space-y-6">
            <h3 className="text-xs font-black text-brand-text uppercase tracking-widest flex items-center gap-3">
              <Layers className="w-5 h-5 text-brand" /> Structural Logic
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button 
                type="button" 
                onClick={() => setForm({...form, is_group_assignment: !form.is_group_assignment})}
                className={`p-6 rounded-3xl border transition-all flex items-center justify-between group ${form.is_group_assignment ? 'bg-brand/10 border-brand shadow-lg shadow-brand/5' : 'bg-brand-island dark:bg-white/5 border-transparent opacity-60'}`}
              >
                <div className="flex items-center gap-4">
                   <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${form.is_group_assignment ? 'bg-brand text-white shadow-lg' : 'bg-slate-200 dark:bg-slate-700 text-brand-muted'}`}>{form.is_group_assignment ? <CheckSquare /> : <Square />}</div>
                   <div className="text-left">
                     <p className="text-xs font-black text-brand-text uppercase">Group Submission</p>
                     <p className="text-[8px] font-bold text-brand-muted uppercase tracking-widest mt-1">Multi-node allocation</p>
                   </div>
                </div>
              </button>

              {form.is_group_assignment && (
                <div className="animate-in slide-in-from-right-4">
                   <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1 mb-2 block">Target Collection</label>
                   <select 
                    className="w-full px-5 py-4 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-black text-[10px] uppercase outline-none text-brand-text shadow-sm"
                    value={form.collection_id}
                    onChange={e => setForm({...form, collection_id: e.target.value})}
                   >
                      <option value="">Identify Team Set...</option>
                      {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                   </select>
                </div>
              )}
            </div>
          </div>

          {/* Deliverables Config */}
          <div className="bg-brand-island dark:bg-black/20 rounded-[3rem] p-8 md:p-10 border dark:border-white/5 space-y-8 shadow-inner">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-brand-text uppercase tracking-widest flex items-center gap-3"><Zap className="w-5 h-5 text-brand" /> Registry Deliverable Config</h3>
              <span className="text-[8px] font-black text-brand-muted uppercase tracking-widest">Protocol: Direct R2 Sync</span>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="space-y-1">
                 <label className="text-[8px] font-black text-brand-muted uppercase ml-1">Asset Identity</label>
                 <input className="w-full px-4 py-3 bg-brand-surface dark:bg-slate-800 border dark:border-white/5 rounded-xl text-[10px] font-bold outline-none text-brand-text" placeholder="e.g. Design Report" value={delivIdentity} onChange={e => setDelivIdentity(e.target.value)} />
              </div>
              <div className="space-y-1">
                 <label className="text-[8px] font-black text-brand-muted uppercase ml-1">Naming Template</label>
                 <input className="w-full px-4 py-3 bg-brand-surface dark:bg-slate-800 border dark:border-white/5 rounded-xl text-[10px] font-bold outline-none text-brand-text font-mono" placeholder="{{full name}}_Lab" value={delivConvention} onChange={e => setDelivConvention(e.target.value)} />
              </div>
              <div className="flex gap-2 items-end">
                 <div className="flex-1 space-y-1">
                   <label className="text-[8px] font-black text-brand-muted uppercase ml-1">Extension</label>
                   <select className="w-full px-4 py-3 bg-brand-surface dark:bg-slate-800 border dark:border-white/5 rounded-xl text-[10px] font-black uppercase outline-none text-brand-text" value={delivExt} onChange={e => setDelivExt(e.target.value)}>
                     <option value=".pdf">.pdf</option>
                     <option value=".xlsx">.xlsx</option>
                     <option value=".docx">.docx</option>
                     <option value=".zip">.zip</option>
                   </select>
                 </div>
                 <button type="button" onClick={addDeliverable} className="p-3.5 bg-brand text-white rounded-xl shadow-lg hover:brightness-110 active:scale-95 transition-all"><Plus className="w-4 h-4" /></button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
               {form.deliverables_config.map((d, i) => (
                 <div key={i} className="flex items-center gap-3 px-4 py-2 bg-brand-surface dark:bg-slate-800 rounded-xl border dark:border-white/5 shadow-sm group">
                    <div className="text-left">
                       <p className="text-[9px] font-black text-brand-text uppercase leading-none">{d.asset_title}</p>
                       <p className="text-[7px] font-mono text-brand-muted mt-1">{d.naming_convention}{d.extension}</p>
                    </div>
                    <button type="button" onClick={() => removeDeliverable(i)} className="text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-3.5 h-3.5" /></button>
                 </div>
               ))}
               {form.deliverables_config.length === 0 && (
                 <div className="w-full py-6 text-center text-brand-muted/30 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-[1.5rem] uppercase font-black text-[9px] tracking-widest">No Deliverables Staged</div>
               )}
            </div>

            <div className="p-4 bg-brand/5 border border-brand/10 rounded-2xl flex gap-4">
               <Info className="w-5 h-5 text-brand shrink-0" />
               <p className="text-[10px] font-medium text-brand-text leading-relaxed opacity-70">
                 <span className="font-black">Dynamic Mapping:</span> Use <code className="bg-brand/10 px-1 rounded">{"{{full name}}"}</code> or <code className="bg-brand/10 px-1 rounded">{"{{student number}}"}</code> in templates. The registry will auto-generate these filenames during PC download.
               </p>
            </div>
          </div>

          {/* Unique Allocation Area */}
          {form.is_group_assignment && form.collection_id && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                   <h3 className="text-xs font-black text-brand-text uppercase tracking-widest flex items-center gap-3"><Monitor className="w-5 h-5 text-brand" /> Registry Unique Allocation</h3>
                   <p className="text-[8px] font-black text-brand-muted uppercase tracking-widest mt-1 ml-8">Special Directives per Node</p>
                </div>
                <button 
                  type="button" 
                  onClick={() => setForm({...form, is_unique_per_group: !form.is_unique_per_group})}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[9px] font-black uppercase transition-all shadow-md ${form.is_unique_per_group ? 'bg-amber-500 text-white border border-amber-400' : 'bg-brand-island text-brand-muted border dark:border-white/5 opacity-50'}`}
                >
                  {form.is_unique_per_group ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />} Enable Per-Team Targets
                </button>
              </div>

              {form.is_unique_per_group && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in slide-in-from-bottom-4">
                  {targetGroups.map(group => {
                    const data = form.per_group_data[group.id] || { question: '', files: [] };
                    return (
                      <div key={group.id} className="p-6 bg-brand-island dark:bg-white/5 border dark:border-white/5 rounded-[2.5rem] space-y-4 shadow-sm group">
                         <div className="flex items-center justify-between border-b dark:border-white/5 pb-3">
                            <span className="text-[10px] font-black text-brand-text uppercase tracking-tight">{group.name} Instructions</span>
                            <span className="text-[7px] font-black text-brand-muted uppercase tracking-[0.2em]">Node Directive</span>
                         </div>
                         <textarea 
                           className="w-full p-5 bg-brand-surface dark:bg-slate-800 rounded-2xl border dark:border-white/5 text-[11px] font-medium italic outline-none resize-none focus:ring-4 focus:ring-brand/10 shadow-inner text-brand-text"
                           placeholder="Type specific instructions for this group..."
                           rows={3}
                           value={data.question}
                           onChange={e => handleUpdateGroupQuestion(group.id, e.target.value)}
                         />
                         <div className="space-y-2">
                           <div className="flex flex-wrap gap-1">
                              {data.files.map((f, fi) => (
                                <div key={fi} className="flex items-center gap-2 px-3 py-1.5 bg-brand/10 rounded-lg text-[8px] font-bold text-brand group-hover:bg-brand/20 transition-all border border-brand/10">
                                   <FileText className="w-3 h-3" />
                                   <span className="truncate max-w-[100px]">{f.name}</span>
                                   <button type="button" onClick={() => {
                                      const newFiles = data.files.filter((_, idx) => idx !== fi);
                                      setForm({...form, per_group_data: {...form.per_group_data, [group.id]: {...data, files: newFiles}}});
                                   }} className="hover:text-rose-500"><X className="w-3 h-3" /></button>
                                </div>
                              ))}
                           </div>
                           <label className="flex items-center justify-center gap-3 px-4 py-3 bg-brand-surface dark:bg-slate-900 border border-brand/20 border-dashed rounded-xl cursor-pointer hover:bg-brand/5 transition-all text-brand shadow-sm">
                              <Paperclip className="w-4 h-4" />
                              <span className="text-[8px] font-black uppercase tracking-widest">Attach Start-File for Team</span>
                              <input type="file" className="hidden" onChange={e => e.target.files?.[0] && handleUniqueFile(group.id, e.target.files[0])} />
                           </label>
                         </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Global Task Assets */}
          <div className="space-y-4">
             <div className="flex items-center justify-between px-2">
                <div>
                   <h3 className="text-xs font-black text-brand-text uppercase tracking-widest flex items-center gap-3"><Upload className="w-5 h-5 text-brand" /> Registry Global Assets</h3>
                   <p className="text-[8px] font-black text-brand-muted uppercase tracking-widest mt-1 ml-8">Files visible to all students</p>
                </div>
                <span className="text-[8px] font-black text-brand-muted uppercase tracking-widest">Public Signal Material</span>
             </div>
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {stagedFiles.map((f, i) => (
                  <div key={i} className="flex items-center justify-between p-5 bg-emerald-50 dark:bg-emerald-500/5 rounded-2xl border border-emerald-100 dark:border-emerald-500/20 group animate-in zoom-in-95">
                    <div className="flex items-center gap-3 overflow-hidden">
                       <div className="w-8 h-8 bg-emerald-500 text-white rounded-lg flex items-center justify-center shrink-0 shadow-lg"><FileText className="w-4 h-4" /></div>
                       <span className="text-[10px] font-bold text-emerald-900 dark:text-emerald-100 truncate">{f.name}</span>
                    </div>
                    <button type="button" onClick={() => setStagedFiles(stagedFiles.filter((_, idx) => idx !== i))} className="text-emerald-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                  </div>
                ))}
                <label className="border-2 border-dashed border-slate-200 dark:border-white/10 rounded-[2rem] flex flex-col items-center justify-center p-10 cursor-pointer hover:bg-brand-island transition-all group shadow-inner">
                   <Plus className="w-8 h-8 text-brand-muted group-hover:text-brand mb-3 transition-transform group-hover:scale-110" />
                   <span className="text-[9px] font-black text-brand-muted uppercase tracking-[0.2em] group-hover:text-brand-text">Stage New Public Signal</span>
                   <input type="file" multiple className="hidden" onChange={handleFileSelect} />
                </label>
             </div>
          </div>

          <button 
            type="submit" 
            disabled={loading} 
            className="w-full py-6 bg-slate-900 dark:bg-brand text-white rounded-[2rem] shadow-2xl transition-all flex items-center justify-center gap-4 text-[11px] uppercase tracking-[0.4em] active:scale-[0.98] disabled:opacity-50 border border-slate-800 dark:border-white/10 hover:brightness-110"
          >
            {loading ? <UnifiedLoader size="sm" variant="light" /> : isEditMode ? <Save className="w-6 h-6" /> : <Globe className="w-6 h-6" />}
            {loading ? 'Initializing Signal Deployment...' : isEditMode ? 'Authorize Registry Refit' : 'Authorize Global Registry Release'}
          </button>
        </form>
      </div>
      <style>{`
        input::placeholder, textarea::placeholder { opacity: 0.3; font-style: italic; }
      `}</style>
    </div>
  );
};

export default AssignmentCreation;
