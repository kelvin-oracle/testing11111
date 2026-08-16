
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Profile, CourseUnit } from '../types';
import { 
  ArrowLeft, 
  Users, 
  Plus, 
  Search, 
  Trash2, 
  ChevronRight, 
  ChevronDown,
  HardHat,
  UserPlus,
  Award,
  Sparkles,
  Settings2,
  X,
  AlertTriangle,
  UsersRound,
  Save,
  ShieldCheck,
  RefreshCw,
  Layers
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

interface StagedGroup {
  id: string; // Internal state ID
  db_id?: string; // DB UUID
  name: string;
  leader_id: string | null;
  members: Profile[];
}

const GroupCreationView: React.FC = () => {
  const navigate = useNavigate();
  const { collectionId } = useParams();
  const isEditMode = !!collectionId;

  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [allStudents, setAllStudents] = useState<Profile[]>([]);
  const [selectedModule, setSelectedModule] = useState('');
  const [groupSetName, setGroupSetName] = useState('New Project Set');
  const [lecturerName, setLecturerName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  
  const [stagedGroups, setStagedGroups] = useState<StagedGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAIModal, setShowAIModal] = useState(false);

  const [aiConfig, setAiConfig] = useState({
    min: 4,
    max: 6,
    noDoubleRetaker: true,
    maxGroups: 0
  });

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    const waiter = new Promise(resolve => setTimeout(resolve, 2000));
    
    try {
      const { getActiveCourseUnits } = await import('../services/courseService');
      const [mData, stuRes] = await Promise.all([
        getActiveCourseUnits(),
        supabase.from('profiles').select('*').order('full_name')
      ]);
      setModules(mData);
      setAllStudents(stuRes.data || []);

      if (isEditMode) {
        const { data: collection } = await supabase.from('group_collections').select('*').eq('id', collectionId).single();
        if (collection) {
          setGroupSetName(collection.name);
          setSelectedModule(collection.course_unit_id);
          setLecturerName(collection.lecturer_name || '');

          const { data: dbGroups } = await supabase
            .from('groups')
            .select(`*, group_members(profiles!user_id(*))`)
            .eq('collection_id', collectionId);

          if (dbGroups) {
            const staged = dbGroups.map((g: any) => ({
              id: g.id,
              db_id: g.id,
              name: g.name,
              leader_id: g.leader_id,
              members: g.group_members.map((gm: any) => gm.profiles)
            }));
            setStagedGroups(staged);
            if (staged.length > 0) setActiveGroupId(staged[0].id);
          }
        }
      }
    } finally {
      await waiter;
      setLoading(false);
    }
  };

  const handleAutoGenerate = () => {
    if (!selectedModule) return alert("Identify academic unit first.");
    
    // Filter available students based on retaker logic using the same pool calculation
    let students = pool; 
    
    if (students.length === 0) return alert("Hub pool exhausted. All eligible identities are allocated.");

    const newStaged: StagedGroup[] = [...stagedGroups];
    const shufflePool = [...students].sort(() => Math.random() - 0.5);
    let groupCount = aiConfig.maxGroups > 0 ? aiConfig.maxGroups : Math.ceil(shufflePool.length / aiConfig.max);
    
    const startIndex = newStaged.length;

    for (let i = 0; i < groupCount; i++) {
      newStaged.push({
        id: `auto_${Date.now()}_${i}`,
        name: `Group ${newStaged.length + 1}`,
        leader_id: null,
        members: []
      });
    }

    if (aiConfig.noDoubleRetaker) {
       let nonRetakers = shufflePool.filter(s => !s.is_retaker);
       let retakers = shufflePool.filter(s => s.is_retaker);
       let currentIdx = startIndex;

       // Distribute retakers first, round-robin
       for (const retaker of retakers) {
          newStaged[currentIdx].members.push(retaker);
          currentIdx++;
          if (currentIdx >= newStaged.length) currentIdx = startIndex;
       }

       // DO NOT reset currentIdx here, so non-retakers fill in the gaps and overall sizes remain balanced
       // Distribute non-retakers
       for (const student of nonRetakers) {
           newStaged[currentIdx].members.push(student);
           currentIdx++;
           if (currentIdx >= newStaged.length) currentIdx = startIndex;
       }
    } else {
        // Simple round ruby for all
        let currentIdx = startIndex;
        while (shufflePool.length > 0) {
           const student = shufflePool.pop();
           if (!student) break;
           newStaged[currentIdx].members.push(student);
           currentIdx++;
           if (currentIdx >= newStaged.length) currentIdx = startIndex;
        }
    }

    setStagedGroups(newStaged);
    setShowAIModal(false);
  };

  const handleDeploy = async () => {
    if (!selectedModule) return alert('Protocol Error: Course unit required.');
    
    setLoading(true);
    try {
      let finalCollectionId = collectionId;

      if (!isEditMode) {
        const { data: collection, error: colErr } = await supabase.from('group_collections').insert([{
          name: groupSetName,
          course_unit_id: selectedModule,
          lecturer_name: lecturerName
        }]).select().single();
        if (colErr) throw colErr;
        finalCollectionId = collection.id;
      } else {
        const { error: colUpdErr } = await supabase.from('group_collections').update({
          name: groupSetName,
          lecturer_name: lecturerName
        }).eq('id', collectionId);
        if (colUpdErr) throw colUpdErr;
      }

      if (isEditMode) {
         const { data: existingGroups } = await supabase.from('groups').select('id').eq('collection_id', collectionId);
         const existingIds = existingGroups?.map(g => g.id) || [];
         if (existingIds.length > 0) {
            await supabase.from('group_members').delete().in('group_id', existingIds);
            await supabase.from('groups').delete().in('id', existingIds);
         }
      }

      const modCode = modules.find(mo => mo.id === selectedModule)?.course_code;

      for (const sg of stagedGroups) {
        const { data: group, error: gErr } = await supabase.from('groups').insert([{
          name: sg.name,
          group_set_name: groupSetName,
          course_unit_id: selectedModule,
          lecturer_name: lecturerName,
          leader_id: sg.leader_id,
          collection_id: finalCollectionId
        }]).select().single();
        
        if (gErr) throw gErr;
        
        const membersPayload = sg.members.map(m => ({ group_id: group.id, user_id: m.id }));
        if (membersPayload.length > 0) {
          await supabase.from('group_members').insert(membersPayload);
          
          // Dispatch Individual Notifications to Members
          // Note: Since 'pool' filtered out ineligible retakers, they are naturally not in this list
          const notifications = sg.members.map(m => ({
            user_id: m.id,
            title: 'UPDATE: GROUP ALLOCATED',
            body: `You have been allocated to ${sg.name} for ${modCode} (${groupSetName}).`,
            type: 'GROUP',
            link: '/groups/view'
          }));
          await supabase.from('user_notifications').insert(notifications);
        }
      }
      
      // Fan-out broadcast RPC (General Alert)
      await supabase.rpc('dispatch_broadcast', {
        p_title: isEditMode ? 'GROUPS UPDATED' : 'GROUP SET DEPLOYED',
        p_body: `Group allocations for ${modCode} have been updated. Check for updates.`,
        p_type: 'GROUP',
        p_link: '/groups/view'
      });

      alert(isEditMode ? 'Hub Registry Updated.' : 'Registry Deployed.');
      navigate('/groups');
    } catch (err: any) { 
        console.error(err);
        alert(`Registry Failure: ${err.message}`); 
    }
    finally { setLoading(false); }
  };

  // IDENTITY POOL LOGIC: 
  // 1. Must not be already assigned in stagedGroups
  // 2. If retaker, MUST have the selectedModule in their retake_courses list
  const pool = allStudents.filter(s => {
    // Check Assignment
    const isAssigned = stagedGroups.some(g => g.members.some(m => m.id === s.id));
    if (isAssigned) return false;

    // Check Retaker Eligibility
    if (selectedModule) {
       if (s.is_retaker) {
          // If they are a retaker, they are ONLY eligible if they are taking this specific course
          return s.retake_courses?.includes(selectedModule);
       }
       // Non-retakers are eligible by default (standard progression assumed)
       return true;
    }
    
    return true;
  });

  const filteredPool = pool.filter(s => s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || s.username.toLowerCase().includes(searchTerm.toLowerCase()));

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <UnifiedLoader />
      <p className="text-[10px] font-black uppercase tracking-widest text-brand-muted">Loading Workspace...</p>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 animate-in fade-in duration-500 px-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
           <button onClick={() => navigate('/groups')} className="p-3 bg-brand-island dark:bg-white/5 rounded-2xl text-brand-muted hover:text-brand-text transition-colors"><ArrowLeft className="w-5 h-5" /></button>
           <div>
              <h1 className="text-2xl font-black text-brand-text uppercase tracking-tight">{isEditMode ? 'Modify Strategy' : 'Deploy Groups'}</h1>
              <p className="text-[9px] font-black text-brand-muted uppercase tracking-[0.3em] mt-1">Universal Group Management</p>
           </div>
        </div>
        <div className="flex gap-2">
          {!isEditMode && (
            <button 
              onClick={() => setShowAIModal(true)}
              className="bg-brand/10 text-brand px-6 py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-widest border border-brand/20 hover:bg-brand/20 transition-all flex items-center gap-2 shadow-sm"
            >
              <Sparkles className="w-4 h-4" /> AI Strategy
            </button>
          )}
          <button 
            onClick={handleDeploy}
            disabled={loading || stagedGroups.length === 0}
            className="bg-slate-900 dark:bg-brand text-white px-10 py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-3 border border-slate-800 dark:border-white/10"
          >
            {loading ? <UnifiedLoader size="sm" variant="light" /> : isEditMode ? <><RefreshCw className="w-4 h-4" /> Authorize Refit</> : <><ShieldCheck className="w-4 h-4" /> Finalize Registry</>}
          </button>
        </div>
      </div>

      <div className="bg-brand-surface rounded-[2.5rem] p-6 border border-slate-100 dark:border-white/5 shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Collection Name</label>
            <input className="w-full px-5 py-3.5 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-bold outline-none text-brand-text" placeholder="e.g. Project Phase A" value={groupSetName} onChange={e => setGroupSetName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Academic Sector</label>
            <select disabled={isEditMode} className="w-full px-5 py-3.5 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-black text-[10px] uppercase outline-none text-brand-text disabled:opacity-50" value={selectedModule} onChange={e => setSelectedModule(e.target.value)}>
              <option value="">Identify Unit...</option>
              {modules.map(mod => <option key={mod.id} value={mod.id}>{mod.course_code}: {mod.course_name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Lead Lecturer</label>
            <input className="w-full px-5 py-3.5 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-2xl font-bold outline-none text-brand-text" placeholder="Lecturer" value={lecturerName} onChange={e => setLecturerName(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-brand-surface rounded-[3rem] border border-slate-100 dark:border-white/5 shadow-sm flex flex-col h-[600px]">
          <div className="p-6 border-b dark:border-white/5">
            <h3 className="text-lg font-black text-brand-text mb-4 flex items-center gap-3 uppercase">
              <UsersRound className="w-5 h-5 text-brand" /> Identity Pool
            </h3>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted" />
              <input className="w-full pl-11 pr-4 py-3 bg-brand-island dark:bg-slate-800 border dark:border-white/5 rounded-xl outline-none font-bold text-[11px] text-brand-text placeholder:text-brand-muted/40" placeholder="Filter node identities..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 no-scrollbar space-y-1.5">
            {filteredPool.length === 0 ? (
               <div className="p-8 text-center text-brand-muted/40 font-black text-[9px] uppercase tracking-widest italic">
                  {selectedModule ? 'All eligible students allocated.' : 'Select Academic Sector First.'}
               </div>
            ) : (
                filteredPool.map(student => (
                  <div 
                    key={student.id} 
                    onClick={() => {
                      if (!activeGroupId) return alert("Select a strategy node on the strategy board first.");
                      setStagedGroups(prev => prev.map(g => g.id === activeGroupId ? {...g, members: [...g.members, student]} : g));
                    }}
                    className="p-3 bg-brand-island dark:bg-white/5 border border-transparent hover:border-brand/40 rounded-2xl flex items-center justify-between group cursor-pointer transition-all active:scale-[0.98] shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <img src={student.profile_picture || `https://picsum.photos/seed/${student.id}/40`} className="w-8 h-8 rounded-xl object-cover grayscale" />
                      <div>
                        <p className="text-[11px] font-black text-brand-text truncate">{student.full_name}</p>
                        <p className="text-[7px] font-black text-brand-muted uppercase tracking-widest mt-0.5">@{student.username} {student.is_retaker && '(R)'}</p>
                      </div>
                    </div>
                    <UserPlus className="w-4 h-4 text-brand opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                ))
            )}
          </div>
        </div>

        <div className="lg:col-span-3 bg-slate-900 rounded-[3rem] border border-slate-800 shadow-2xl flex flex-col h-[600px] overflow-hidden">
          <div className="p-6 border-b border-white/5 flex items-center justify-between bg-slate-950/50 backdrop-blur-sm">
            <h3 className="text-lg font-black text-white flex items-center gap-3 uppercase"><HardHat className="w-6 h-6 text-brand" /> Strategy Board</h3>
            <button 
              onClick={() => {
                const ng = { id: `new_${Date.now()}`, name: `Group ${stagedGroups.length + 1}`, leader_id: null, members: [] };
                setStagedGroups([...stagedGroups, ng]);
                setActiveGroupId(ng.id);
              }} 
              className="p-2.5 bg-brand text-white rounded-xl hover:brightness-110 transition-all active:scale-95 shadow-lg"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 no-scrollbar space-y-4">
             {stagedGroups.map((group) => (
               <div key={group.id} className={`rounded-[2.5rem] border transition-all overflow-hidden ${activeGroupId === group.id ? 'bg-white/10 border-brand/50 shadow-2xl scale-[1.01]' : 'bg-white/5 border-white/10 opacity-60'}`}>
                  <div onClick={() => setActiveGroupId(group.id)} className="p-5 flex items-center justify-between cursor-pointer">
                    <div className="flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-[10px] ${activeGroupId === group.id ? 'bg-brand text-white' : 'bg-white/10 text-white/40'}`}>{group.members.length}</div>
                      <input 
                        className="bg-transparent border-none outline-none text-white font-black text-sm uppercase tracking-tight" 
                        value={group.name} 
                        onChange={e => setStagedGroups(prev => prev.map(g => g.id === group.id ? { ...g, name: e.target.value } : g))} 
                        onClick={e => e.stopPropagation()} 
                      />
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); setStagedGroups(prev => prev.filter(g => g.id !== group.id)); }} className="p-2 text-white/20 hover:text-rose-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                  </div>

                  {activeGroupId === group.id && (
                    <div className="p-5 pt-0 space-y-1.5 animate-in slide-in-from-top-2">
                      {group.members.length === 0 ? (
                        <p className="text-[8px] font-black text-white/20 uppercase tracking-widest text-center py-4 italic">Node Empty. Select identifiers from the pool.</p>
                      ) : group.members.map(member => (
                        <div key={member.id} className="p-2.5 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between group/member">
                          <div className="flex items-center gap-3">
                            <img src={member.profile_picture || `https://picsum.photos/seed/${member.id}/30`} className="w-6 h-6 rounded-lg object-cover grayscale" />
                            <span className="text-[10px] font-bold text-white/80">{member.full_name}</span>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover/member:opacity-100 transition-opacity">
                             <button onClick={() => setStagedGroups(prev => prev.map(g => g.id === group.id ? {...g, leader_id: g.leader_id === member.id ? null : member.id} : g))} className={`p-1.5 rounded-lg transition-colors ${group.leader_id === member.id ? 'bg-brand text-white shadow-lg' : 'text-white/20 hover:text-brand hover:bg-brand/10'}`} title="Assign Leader"><Award className="w-3.5 h-3.5" /></button>
                             <button onClick={() => setStagedGroups(prev => prev.map(g => g.id === group.id ? { ...g, members: g.members.filter(m => m.id !== member.id) } : g))} className="p-1.5 text-white/20 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
               </div>
             ))}
          </div>
        </div>
      </div>

      {showAIModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-brand-surface border border-slate-700/50 rounded-[3rem] p-8 max-w-md w-full shadow-2xl relative">
            <button onClick={() => setShowAIModal(false)} className="absolute top-6 right-6 p-2 text-brand-muted hover:text-rose-500 bg-brand-island rounded-full transition-colors"><X className="w-5 h-5" /></button>
            <div className="w-16 h-16 bg-brand/10 text-brand rounded-[2rem] flex items-center justify-center mb-6 mx-auto border-2 border-brand/20">
              <Sparkles className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black text-brand-text uppercase tracking-tight text-center mb-2">Initialize AI Strategy</h2>
            <p className="text-[10px] text-brand-muted font-black uppercase tracking-widest text-center mb-8">Deploy Automated Hub Formation</p>
            
            <div className="space-y-4 mb-8">
               <div className="bg-brand-island/50 p-4 rounded-2xl border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                     <label className="text-[10px] font-black text-brand-text uppercase tracking-widest flex items-center gap-2"><Users className="w-3.5 h-3.5 text-brand" /> Hub Sizes</label>
                     <div className="flex items-center gap-2">
                        <input type="number" min="1" className="w-14 bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-center font-bold text-xs" value={aiConfig.min} onChange={e => setAiConfig({...aiConfig, min: parseInt(e.target.value)})} />
                        <span className="text-brand-muted text-xs">-</span>
                        <input type="number" min="1" className="w-14 bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-center font-bold text-xs" value={aiConfig.max} onChange={e => setAiConfig({...aiConfig, max: parseInt(e.target.value)})} />
                     </div>
                  </div>
                  <div className="flex items-center justify-between">
                     <label className="text-[10px] font-black text-brand-text uppercase tracking-widest flex items-center gap-2"><Layers className="w-3.5 h-3.5 text-brand" /> Hub Count Target (Optional)</label>
                     <input type="number" min="0" placeholder="Auto" className="w-20 bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-center font-bold text-xs placeholder:text-white/20" value={aiConfig.maxGroups || ''} onChange={e => setAiConfig({...aiConfig, maxGroups: parseInt(e.target.value) || 0})} />
                  </div>
               </div>
               
               <div className="flex items-center gap-3 bg-brand-island p-4 rounded-2xl border border-brand/20 cursor-pointer hover:bg-brand/10 transition-colors" onClick={() => setAiConfig({...aiConfig, noDoubleRetaker: !aiConfig.noDoubleRetaker})}>
                  <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors ${aiConfig.noDoubleRetaker ? 'bg-brand text-white' : 'bg-slate-800'}`}>
                    {aiConfig.noDoubleRetaker && <ShieldCheck className="w-3 h-3" />}
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black text-brand-text uppercase tracking-widest">Retaker Isolation</h4>
                    <p className="text-[8px] text-brand-muted font-bold mt-0.5">Prevent multiple retakers in a single hub</p>
                  </div>
               </div>
            </div>

            <button 
              onClick={handleAutoGenerate}
              className="w-full py-4 bg-brand text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] shadow-xl hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-3"
            >
              <Sparkles className="w-4 h-4" /> Execute Strategy
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupCreationView;
