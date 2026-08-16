
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Profile, CourseUnit, Assignment, Submission, GroupTask } from '../types';
import { openLink } from '../services/downloadService';
import { 
  Download, 
  Layers, 
  X, 
  FileText, 
  Loader2, 
  Plus, 
  CheckCircle, 
  ChevronRight, 
  MessageSquare, 
  ShieldCheck, 
  Award, 
  Upload, 
  Clock, 
  ExternalLink, 
  ClipboardList, 
  AlertCircle, 
  Users, 
  Grid, 
  Monitor 
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

interface UserGroupsViewProps {
  profile: Profile | null;
}

const UserGroupsView: React.FC<UserGroupsViewProps> = ({ profile }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { groupId } = useParams();
  const [activePortalTab, setActivePortalTab] = useState<'ASSIGNMENTS' | 'TASKS' | 'MEMBERS'>('ASSIGNMENTS');
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [selectedModule, setSelectedModule] = useState(location.state?.initialModule || '');
  
  // Multi-collection support
  const [collections, setCollections] = useState<any[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);

  const [myGroup, setMyGroup] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [groupAssignments, setGroupAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (groupId) {
      fetchGroupById(groupId);
    } else {
      fetchInitialModules();
    }
  }, [groupId]);

  const fetchGroupById = async (id: string) => {
    setLoading(true);
    try {
      // Fetch group with members and collection info
      const { data: groupData, error } = await supabase
        .from('groups')
        .select(`*, group_members!group_id(*, profiles!user_id(*)), group_collections(*)`)
        .eq('id', id)
        .single();

      if (error) throw error;

      if (groupData) {
        setMyGroup(groupData);
        setSelectedCollectionId(groupData.collection_id);
        
        // If we have collection info, set the module
        if (groupData.group_collections) {
          setSelectedModule(groupData.group_collections.course_unit_id);
          // Also fetch modules to populate dropdown if needed
          const { getActiveCourseUnits } = await import('../services/courseService');
          const modData = await getActiveCourseUnits();
          setModules(modData || []);
        }

        // Fetch related data
        const [tRes, aRes, sRes] = await Promise.all([
          supabase.from('group_tasks').select('*').eq('group_id', id).order('created_at', { ascending: false }),
          supabase.from('assignments')
            .select('*')
            .eq('collection_id', groupData.collection_id)
            .eq('is_group_assignment', true),
          supabase.from('submissions').select('*').eq('group_id', id)
        ]);
        setTasks(tRes.data || []);
        setGroupAssignments(aRes.data || []);
        setSubmissions(sRes.data || []);
      }
    } catch (e) {
      console.error("Error fetching group by ID:", e);
    } finally {
      setLoading(false);
    }
  };

  const fetchInitialModules = async () => {
    setLoading(true);
    const waiter = new Promise(resolve => setTimeout(resolve, 2000));
    try {
      const { getActiveCourseUnits } = await import('../services/courseService');
      const data = await getActiveCourseUnits();
      setModules(data || []);
    } finally {
      await waiter;
      setLoading(false);
    }
  };

  useEffect(() => {
    // Only run this if we are NOT in direct ID mode (i.e. no groupId param)
    if (!groupId) {
      if (selectedModule) {
          fetchCollections();
      } else {
          setCollections([]);
          setSelectedCollectionId(null);
          setMyGroup(null);
      }
    }
  }, [selectedModule, groupId]);

  const fetchCollections = async () => {
    setLoading(true);
    const waiter = new Promise(resolve => setTimeout(resolve, 1000)); // Shorter delay for subsequent changes
    try {
      const { data } = await supabase.from('group_collections').select('*').eq('course_unit_id', selectedModule);
      setCollections(data || []);
      
      // Auto-select if only one collection exists, otherwise force choice
      if (data?.length === 1) {
          setSelectedCollectionId(data[0].id);
      } else {
          setSelectedCollectionId(null);
          setMyGroup(null);
      }
    } finally {
      await waiter;
      setLoading(false);
    }
  };

  useEffect(() => {
    // Only fetch portal if we are NOT in direct ID mode
    if (!groupId && selectedCollectionId && profile) {
      fetchMyGroupPortal();
    }
  }, [selectedCollectionId, profile, groupId]);

  const fetchMyGroupPortal = async () => {
    if (!profile || !selectedCollectionId) return;
    setLoading(true);
    const waiter = new Promise(resolve => setTimeout(resolve, 1500));
    try {
      const { data } = await supabase
          .from('groups')
          .select(`*, group_members!group_id(*, profiles!user_id(*))`)
          .eq('collection_id', selectedCollectionId);
      
      const found = data?.find(g => g.group_members?.some((gm: any) => gm.user_id === profile.id));
      
      if (found) {
        setMyGroup(found);
        const [tRes, aRes, sRes] = await Promise.all([
          supabase.from('group_tasks').select('*').eq('group_id', found.id).order('created_at', { ascending: false }),
          supabase.from('assignments')
            .select('*')
            .eq('module_id', selectedModule)
            .eq('collection_id', selectedCollectionId)
            .eq('is_group_assignment', true),
          supabase.from('submissions').select('*').eq('group_id', found.id)
        ]);
        setTasks(tRes.data || []);
        setGroupAssignments(aRes.data || []);
        setSubmissions(sRes.data || []);
      } else { 
        setMyGroup(null); 
      }
    } finally {
      await waiter;
      setLoading(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const assignee = fd.get('assignee') as string;
    const title = fd.get('title') as string;

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('group_tasks').insert([{
        group_id: myGroup.id,
        title: title,
        assigned_to: assignee,
        is_completed: false,
        created_by: profile?.id
      }]);

      if (!error) {
        await supabase.from('user_notifications').insert([{
          user_id: assignee,
          title: 'Team Update',
          body: `Assigned "${title}" in ${myGroup.name}.`,
          type: 'ASSIGNMENT',
          link: '/groups/view'
        }]);
        setShowTaskModal(false);
        // Refresh data based on mode
        if (groupId) {
          fetchGroupById(groupId);
        } else {
          fetchMyGroupPortal(); 
        }
      }
    } finally { setIsSubmitting(false); }
  };

  const toggleTaskStatus = async (taskId: string, current: boolean) => {
    await supabase.from('group_tasks').update({ is_completed: !current }).eq('id', taskId);
    // Silent refresh or quick refresh
    const { data } = await supabase.from('group_tasks').select('*').eq('group_id', myGroup.id).order('created_at', { ascending: false });
    setTasks(data || []);
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <UnifiedLoader />
      <p className="text-[10px] font-black uppercase tracking-widest text-brand-muted">Loading Group Portal...</p>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-in fade-in duration-500 pb-24 p-1">
      <div className="bg-brand-surface rounded-3xl p-3 border border-slate-100 dark:border-white/5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 px-2">
           <div className="w-10 h-10 bg-slate-900 dark:bg-brand text-white rounded-2xl flex items-center justify-center shadow-lg"><Layers className="w-5 h-5" /></div>
           <div className="min-w-0">
             <h2 className="text-sm font-black text-brand-text tracking-tight leading-none truncate">{myGroup ? myGroup.name : selectedCollectionId ? 'No Group Assigned' : 'Team Dashboard'}</h2>
             <select 
               className="bg-transparent border-none p-0 text-[8px] font-black text-brand uppercase outline-none cursor-pointer mt-1" 
               value={selectedModule} 
               onChange={e => {
                 if (!groupId) setSelectedModule(e.target.value);
               }}
               disabled={!!groupId} // Disable if viewing specific group
             >
                <option value="">{groupId ? 'Registry Context Locked' : 'Choose Registry Unit'}</option>
                {modules.map(mod => <option key={mod.id} value={mod.id}>{mod.course_code}: {mod.course_name}</option>)}
             </select>
           </div>
        </div>
        
        {myGroup && (
          <div className="flex gap-1 p-1 bg-brand-island rounded-2xl border dark:border-white/5">
             {(['ASSIGNMENTS', 'TASKS', 'MEMBERS'] as const).map(tab => (
               <button 
                 key={tab} 
                 onClick={() => setActivePortalTab(tab)} 
                 className={`px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${activePortalTab === tab ? 'bg-brand text-white shadow-sm' : 'text-brand-muted dark:text-brand-text hover:text-brand'}`}
               >
                 {tab}
               </button>
             ))}
          </div>
        )}
      </div>

      {selectedModule && collections.length > 1 && !selectedCollectionId && !groupId && (
        <div className="p-8 space-y-6 animate-in zoom-in duration-300 bg-brand-surface rounded-[3rem] border border-slate-100 dark:border-white/5 shadow-xl">
           <div className="text-center space-y-2">
              <h2 className="text-xl font-black text-brand-text uppercase tracking-tight">Multi-Context Detected</h2>
              <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest">Select your project group</p>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {collections.map(col => (
                 <button 
                    key={col.id} 
                    onClick={() => setSelectedCollectionId(col.id)}
                    className="p-6 bg-brand-island dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-[2.5rem] hover:border-brand transition-all group text-left flex items-center justify-between shadow-sm active:scale-[0.98]"
                 >
                    <div>
                        <h4 className="text-[13px] font-black text-brand-text uppercase leading-none">{col.name}</h4>
                        <p className="text-[8px] text-brand-muted font-black uppercase tracking-widest mt-2">Registry Context: {col.lecturer_name || 'General'}</p>
                    </div>
                    <div className="w-10 h-10 bg-brand/10 rounded-xl flex items-center justify-center text-brand group-hover:scale-110 transition-transform"><ChevronRight className="w-5 h-5" /></div>
                 </button>
              ))}
           </div>
        </div>
      )}

      {myGroup ? (
        <div className="space-y-4">
           {activePortalTab === 'ASSIGNMENTS' && (
              <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
                 {groupAssignments.length === 0 ? (
                   <div className="p-20 text-center bg-brand-surface rounded-[3rem] border-2 border-dashed border-slate-100 dark:border-white/5">
                     <ClipboardList className="w-12 h-12 text-brand-muted mx-auto mb-4" />
                     <p className="text-[10px] font-black text-brand-muted uppercase tracking-widest">No Projects Synchronized to this Collection</p>
                   </div>
                 ) : (
                   groupAssignments.map(asg => {
                     const sub = submissions.find(s => s.assignment_id === asg.id);
                     const isOverdue = new Date(asg.deadline) < new Date();
                     return (
                       <div key={asg.id} className="bg-brand-surface rounded-[2.5rem] p-6 md:p-8 border border-slate-100 dark:border-white/5 shadow-xl relative overflow-hidden group">
                          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                             <div className="space-y-3 flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                   <span className="bg-brand/10 text-brand px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border border-brand/20">Ref ID: {asg.id.slice(0,8)}</span>
                                   {sub && <span className="bg-emerald-500 text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest shadow-lg">SYNCHRONIZED</span>}
                                </div>
                                <h3 className="text-xl md:text-2xl font-black text-brand-text tracking-tight leading-tight uppercase truncate">{asg.title}</h3>
                                <p className="text-[10px] text-brand-muted font-medium line-clamp-2 italic">"{asg.description || 'Access registry documentation for assessment details.'}"</p>
                             </div>
                             <div className="flex flex-col items-center gap-3 shrink-0">
                                <div className="bg-brand-island dark:bg-white/5 border dark:border-white/10 rounded-[1.5rem] p-4 flex flex-col items-center shadow-inner min-w-[120px]">
                                   <Clock className={`w-5 h-5 mb-1.5 ${isOverdue ? 'text-rose-500' : 'text-brand-muted'}`} />
                                   <p className="text-[10px] font-black text-brand-text leading-none">{new Date(asg.deadline).toLocaleDateString()}</p>
                                </div>
                                <button 
                                 onClick={() => navigate(`/groups/${myGroup.id}/assignments/${asg.id}`)}
                                 className="w-full py-3 bg-slate-900 dark:bg-brand text-white rounded-2xl font-black uppercase text-[9px] tracking-widest flex items-center justify-center gap-2 shadow-xl hover:brightness-110 active:scale-95 transition-all"
                                >
                                   Open Assignment <ChevronRight className="w-4 h-4" />
                                </button>
                             </div>
                          </div>
                       </div>
                     );
                   })
                 )}
              </div>
           )}

           {activePortalTab === 'TASKS' && (
              <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
                 <div className="flex items-center justify-between px-2">
                    <h3 className="text-lg font-black text-brand-text tracking-tight uppercase">Group Tasks</h3>
                    {myGroup.leader_id === profile?.id && (
                      <button onClick={() => setShowTaskModal(true)} className="p-3 bg-brand text-white rounded-xl shadow-lg active:scale-90 transition-all"><Plus className="w-5 h-5" /></button>
                    )}
                 </div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {tasks.length === 0 ? (
                      <div className="col-span-2 py-20 text-center text-brand-muted/30 italic uppercase font-black text-[10px]">No Dispatched Signals</div>
                    ) : (
                      tasks.map(task => {
                        const assigned = myGroup.group_members.find((gm: any) => gm.user_id === task.assigned_to)?.profiles;
                        const isForMe = task.assigned_to === profile?.id;
                        return (
                          <div key={task.id} className={`p-5 rounded-[2rem] border transition-all ${task.is_completed ? 'bg-brand-island border-transparent' : 'bg-brand-surface shadow-sm border-slate-100 dark:border-white/5 hover:border-brand/30'}`}>
                             <div className="flex items-center justify-between mb-4">
                                <div 
                                  onClick={() => isForMe && toggleTaskStatus(task.id, task.is_completed)}
                                  className={`w-7 h-7 rounded-xl flex items-center justify-center cursor-pointer transition-all ${task.is_completed ? 'bg-emerald-500 text-white shadow-lg' : 'bg-brand-island border-2 border-slate-100 dark:border-white/10 text-brand-muted'}`}
                                >
                                   <CheckCircle className="w-4 h-4" />
                                </div>
                                <div className="flex items-center gap-2">
                                   <span className="text-[8px] font-black text-brand-muted uppercase tracking-widest">{assigned?.username}</span>
                                   <img src={assigned?.profile_picture || `https://picsum.photos/seed/${task.assigned_to}/20`} className="w-6 h-6 rounded-lg object-cover grayscale" />
                                </div>
                             </div>
                             <h4 className={`text-xs font-black text-brand-text tracking-tight ${task.is_completed ? 'line-through opacity-40' : ''}`}>{task.title}</h4>
                          </div>
                        );
                      })
                    )}
                 </div>
              </div>
           )}

           {activePortalTab === 'MEMBERS' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 animate-in slide-in-from-bottom-2">
                 {myGroup.group_members.map((gm: any) => (
                   <div key={gm.profiles.id} className="bg-brand-surface rounded-[2rem] p-5 border border-slate-100 dark:border-white/5 shadow-sm flex flex-col items-center text-center">
                      <div className="relative mb-3">
                         <img src={gm.profiles.profile_picture || `https://picsum.photos/seed/${gm.profiles.id}/100`} className="w-16 h-16 rounded-3xl object-cover grayscale opacity-80" />
                         {myGroup.leader_id === gm.profiles.id && <div className="absolute -top-1 -right-1 bg-brand text-white p-1 rounded-md shadow-lg"><Award className="w-3 h-3" /></div>}
                      </div>
                      <h4 className="text-[11px] font-black text-brand-text uppercase">{gm.profiles.full_name}</h4>
                      <p className="text-[8px] text-brand-muted font-black uppercase tracking-widest mt-1 mb-4">@{gm.profiles.username}</p>
                      <button 
                        onClick={() => openLink(`https://wa.me/${gm.profiles.phone_number?.replace(/[^0-9]/g, '')}`)}
                        className="w-full py-2.5 bg-emerald-500 text-white rounded-xl font-black text-[8px] uppercase tracking-widest hover:bg-emerald-600 transition-all active:scale-95 shadow-sm"
                      >
                         Message on WhatsApp
                      </button>
                   </div>
                 ))}
              </div>
           )}
        </div>
      ) : (selectedModule && selectedCollectionId) ? (
        <div className="py-24 text-center space-y-6 bg-brand-surface rounded-[3rem] border-2 border-dashed border-slate-100 dark:border-white/5">
           <div className="w-20 h-20 bg-rose-500/10 text-rose-500 rounded-[2rem] flex items-center justify-center mx-auto border-4 border-brand-surface shadow-xl"><Users className="w-8 h-8" /></div>
           <div className="max-w-xs mx-auto">
              <h3 className="text-lg font-black text-brand-text uppercase tracking-tight">Identity Not Allocated</h3>
              <p className="text-[11px] text-brand-muted font-medium leading-relaxed mt-2 italic">"Identifier not detected in this registry collection context."</p>
              <button onClick={() => setSelectedCollectionId(null)} className="mt-8 text-[9px] font-black text-brand uppercase tracking-widest hover:underline decoration-2 underline-offset-4">Change Collection Context</button>
           </div>
        </div>
      ) : !selectedModule ? (
        <div className="py-32 text-center opacity-20 grayscale">
           <Layers className="w-20 h-20 text-brand mx-auto mb-6" />
           <p className="text-[11px] font-black text-brand-text uppercase tracking-[0.5em]">Establish Portal Handshake</p>
        </div>
      ) : null}

      {showTaskModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
           <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md" onClick={() => setShowTaskModal(false)}></div>
           <div className="bg-brand-surface rounded-[3rem] w-full max-sm p-8 relative shadow-2xl animate-in zoom-in-95 border border-slate-100 dark:border-white/5">
              <h3 className="text-xl font-black text-brand-text mb-6 uppercase">Task Dispatch</h3>
              <form onSubmit={handleCreateTask} className="space-y-6">
                 <div className="space-y-1">
                    <label className="text-[8px] font-black text-brand-muted uppercase tracking-widest ml-1">Logic Target</label>
                    <input name="title" required className="w-full px-5 py-4 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-bold text-xs outline-none focus:ring-4 focus:ring-brand/10 text-brand-text" placeholder="e.g. Gather site survey data" />
                 </div>
                 <div className="space-y-1">
                    <label className="text-[8px] font-black text-brand-muted uppercase tracking-widest ml-1">Assignee</label>
                    <select name="assignee" required className="w-full px-5 py-4 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-black text-[10px] uppercase outline-none text-brand-text">
                       {myGroup.group_members.map((gm: any) => (
                         <option key={gm.user_id} value={gm.user_id}>{gm.profiles.full_name}</option>
                       ))}
                    </select>
                 </div>
                 <button disabled={isSubmitting} type="submit" className="w-full py-4 bg-slate-900 dark:bg-brand text-white rounded-[2rem] font-black uppercase text-[10px] tracking-widest shadow-2xl hover:brightness-110 active:scale-95 transition-all">
                    {isSubmitting ? <UnifiedLoader size="sm" variant="light" /> : 'Authorize Signal Dispatch'}
                 </button>
              </form>
           </div>
        </div>
      )}
    </div>
  );
};

export default UserGroupsView;
