
import React, { useState, useEffect } from 'react';
// Fix: Access Router hooks and components through any to bypass "no exported member" errors
import { useNavigate } from 'react-router-dom';
import { Profile } from '../types';
import { supabase } from '../supabaseClient';
import { 
  Users, 
  LayoutGrid, 
  UserCircle, 
  ShieldAlert, 
  Settings2, 
  User, 
  Eye, 
  ShieldCheck,
  Send,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Loader2,
  Plus,
  Search
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { GroupCardSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';

interface GroupsProps {
  profile: Profile | null;
}

const Groups: React.FC<GroupsProps> = ({ profile }) => {
  const navigate = useNavigate();
  const isAdminUser = profile?.role === 'ADMIN';
  
  const [viewMode, setViewMode] = useState<'ADMIN' | 'STUDENT'>('STUDENT');
  const [reporting, setReporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [studentGroupStatus, setStudentGroupStatus] = useState<any[]>([]);
  const [semestersData, setSemestersData] = useState<any[]>([]);

  useEffect(() => {
    initPage();
  }, [profile]);

  useEffect(() => {
    if (viewMode === 'STUDENT' && profile) {
      fetchStudentGroupData();
    }
  }, [viewMode, profile]);

  const initPage = async () => {
    setLoading(true);
    // Enforce 2000ms minimum load time
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    if (isAdminUser) {
      setViewMode('ADMIN');
    } else {
      setViewMode('STUDENT');
    }
    setLoading(false);
  };

  const fetchStudentGroupData = async () => {
    if (!profile) return;
    
    try {
      const { getActiveCourseUnits } = await import('../services/courseService');
      const [colRes, modRes, memRes, semRes] = await Promise.all([
          supabase.from('group_collections').select('*'),
          getActiveCourseUnits(),
          supabase.from('group_members').select('group_id, groups!inner(id, name, collection_id, leader_id)').eq('user_id', profile.id),
          supabase.from('semesters').select('*').order('start_date', { ascending: false })
      ]);
      const semesters = semRes.data || [];


      const collections = colRes.data || [];
      const modules = modRes || [];
      const activeModuleIds = new Set(modules.map((m: any) => m.id));
      const filteredCollections = collections.filter((c: any) => isAdminUser || activeModuleIds.has(c.course_unit_id));
      const myMemberships = memRes.data || [];

      const statusList = filteredCollections.map(col => {
          const module = modules.find(m => m.id === col.course_unit_id);
          // Check if user is in a group for this collection
          const myGroupEntry = myMemberships.find((m: any) => m.groups?.collection_id === col.id);
          
          
          const semester = semesters.find(s => s.id === module?.semester_id);
          const isArchived = semester?.is_archived || module?.is_archived || col.is_archived || false;
          return {
              id: col.id,
              semesterId: semester?.id || 'unknown',
              semesterName: semester?.name || 'Other',
              isArchived: isArchived,
              collectionName: col.name,

              courseCode: module?.course_code || 'Unknown',
              courseName: module?.course_name || 'Unknown Unit',
              myGroup: myGroupEntry?.groups || null,
              isMissing: !myGroupEntry
          };
      });
      
      setStudentGroupStatus(statusList);
      setSemestersData(semesters);
    } catch (error) {
      console.error("Error fetching group status:", error);
    }
  };

  const handleReportSpecificMissing = async (unitName: string, collectionName: string) => {
    if (!profile) return;
    if (!confirm(`Report that you are missing a group for ${unitName}?`)) return;

    setReporting(true);
    try {
      const { data: admins } = await supabase.from('profiles').select('id').eq('role', 'ADMIN');
      if (admins && admins.length > 0) {
        const notifications = admins.map(admin => ({
          user_id: admin.id,
          title: 'MISSING GROUP REPORT',
          body: `${profile.full_name} (@${profile.username}) reports missing group allocation for: ${unitName} (${collectionName}).`,
          type: 'GROUP',
          link: '/groups/admin',
          is_broadcast: false
        }));
        const { error } = await supabase.from('user_notifications').insert(notifications);
        if (error) throw error;
      }
      alert("Report Sent: The administrator has been notified.");
    } catch (err: any) {
      alert(`Signal Failure: ${err.message}`);
    } finally {
      setReporting(false);
    }
  };

  if (loading) return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="space-y-3 px-2">
        <GroupCardSkeleton />
        <GroupCardSkeleton />
        <GroupCardSkeleton />
      </div>
    </div>
  );

  const effectiveView = isAdminUser ? viewMode : 'STUDENT';

  return (
    <div className="max-w-4xl mx-auto py-8 space-y-8 animate-in fade-in duration-500 pb-24 px-2">
      <div className="text-center space-y-4">
        <div className="w-20 h-20 bg-brand/10 rounded-[2.5rem] flex items-center justify-center mx-auto border border-brand/20 shadow-inner">
          <Users className="w-10 h-10 text-brand" />
        </div>
        <div>
          <h1 className="text-4xl font-black text-brand-text tracking-tight leading-none uppercase">Team Workspace</h1>
          <p className="text-brand-muted font-bold uppercase text-[10px] tracking-[0.3em] mt-1">Collaborate with your peers</p>
        </div>
      </div>

      {isAdminUser && (
        <div className="flex justify-center pt-4">
          <div className="bg-brand-island p-1.5 rounded-[1.5rem] flex items-center gap-1 shadow-inner border border-slate-200 dark:border-white/5">
            <button 
              onClick={() => setViewMode('ADMIN')}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'ADMIN' ? 'bg-brand text-white shadow-md' : 'text-brand-muted hover:text-brand'}`}
            >
              <Settings2 className="w-3.5 h-3.5" /> Admin Settings
            </button>
            <button 
              onClick={() => setViewMode('STUDENT')}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'STUDENT' ? 'bg-brand text-white shadow-md' : 'text-brand-muted hover:text-brand'}`}
            >
              <User className="w-3.5 h-3.5" /> Student View
            </button>
          </div>
        </div>
      )}

      <div className="pt-4">
        {effectiveView === 'ADMIN' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div 
              onClick={() => navigate('/groups/create')}
              className="bg-brand-surface p-10 rounded-[3rem] border border-slate-100 dark:border-white/5 shadow-xl hover:shadow-2xl hover:border-brand transition-all cursor-pointer group relative overflow-hidden"
            >
              <div className="relative z-10">
                <LayoutGrid className="w-12 h-12 text-brand mb-6 group-hover:scale-110 transition-transform" />
                <h2 className="text-2xl font-black text-brand-text mb-2 uppercase tracking-tight">Form Groups</h2>
                <p className="text-brand-muted text-sm font-medium leading-relaxed italic">"Set up new groups, allocate students, and send out notifications."</p>
              </div>
              <div className="absolute -bottom-6 -right-6 text-brand opacity-5 group-hover:opacity-100 transition-opacity">
                <LayoutGrid className="w-32 h-32" />
              </div>
            </div>
            <div 
              onClick={() => navigate('/groups/admin')}
              className="bg-slate-900 p-10 rounded-[3rem] text-white shadow-2xl hover:shadow-brand/40 transition-all cursor-pointer group relative overflow-hidden border border-slate-800"
            >
              <div className="relative z-10">
                <Users className="w-12 h-12 text-emerald-400 mb-6 group-hover:scale-110 transition-transform" />
                <h2 className="text-2xl font-black mb-2 uppercase tracking-tight">Manage Teams</h2>
                <p className="text-slate-400 text-sm font-medium leading-relaxed italic">"View all active groups, update members, and track participation."</p>
              </div>
              <div className="absolute -bottom-6 -right-6 text-white opacity-5 group-hover:opacity-10 transition-opacity">
                <ShieldCheck className="w-32 h-32" />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-10">
             
             
             {/* My Workgroups */}
             <section className="space-y-8">
               {semestersData.map(sem => {
                 const semGroups = studentGroupStatus.filter(s => !s.isMissing && s.semesterId === sem.id);
                 if (semGroups.length === 0) return null;
                 const isArchived = sem.status !== 'ACTIVE';
                 return (
                   <div key={sem.id} className={`space-y-4 ${isArchived ? 'opacity-50 grayscale hover:grayscale-0 transition-all' : ''}`}>
                     <div className="flex items-center justify-between px-4">
                        <h2 className="text-sm font-black text-brand-muted uppercase tracking-widest">{sem.name}</h2>
                        <span className="bg-brand-island px-3 py-1 rounded-full text-[9px] font-black text-brand-muted border dark:border-white/5">{semGroups.length} Active Sets</span>
                     </div>
                     <div className="grid gap-4">
                        {semGroups.map((status) => (
                          <div key={status.id} className="p-6 rounded-[2.5rem] border transition-all bg-brand-surface border-slate-100 dark:border-white/5 shadow-lg">
                             <div className="flex items-start justify-between gap-4">
                                <div className="flex items-center gap-4">
                                   <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 bg-brand/10 text-brand">
                                      <CheckCircle2 className="w-7 h-7" />
                                   </div>
                                   <div>
                                      <h3 className="text-lg font-black text-brand-text uppercase tracking-tight">{status.courseCode}</h3>
                                      <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">{status.collectionName}</p>
                                      {status.isArchived && <p className="text-[9px] font-black text-rose-500 mt-1 uppercase tracking-wider">Archived</p>}
                                   </div>
                                </div>
                                <div className="text-right">
                                   <p className="text-[9px] font-bold text-brand-muted uppercase tracking-widest">Assigned To</p>
                                   <p className="text-sm font-black text-brand-text uppercase">{status.myGroup?.name}</p>
                                </div>
                             </div>
                             <div className="mt-6 pt-4 border-t border-slate-100 dark:border-white/5 flex justify-end">
                                <button
                                   onClick={() => navigate(`/groups/view/${status.myGroup?.id}`)}
                                  className="flex items-center gap-2 text-[10px] font-black text-brand uppercase tracking-widest hover:underline decoration-2 underline-offset-4"
                                >
                                   View Team Hub <ChevronRight className="w-3 h-3" />
                                </button>
                             </div>
                          </div>
                        ))}
                     </div>
                   </div>
                 );
               })}
               {studentGroupStatus.filter(s => !s.isMissing).length === 0 && (
                  <EmptyState 
                    icon={Users}
                    title="No active workgroups"
                    description="You have not been assigned to any workgroups yet."
                  />
               )}
             </section>
             
             {/* Available Communities */}
             <section className="space-y-4">
               <div className="flex items-center justify-between px-4">
                  <h2 className="text-sm font-black text-amber-500 uppercase tracking-widest">Available Communities</h2>
                  <span className="bg-amber-500/10 px-3 py-1 rounded-full text-[9px] font-black text-amber-500 border border-amber-500/20">{studentGroupStatus.filter(s => s.isMissing).length} Pending</span>
               </div>
               
               {studentGroupStatus.filter(s => s.isMissing).length === 0 ? (
                  <EmptyState 
                    icon={CheckCircle2}
                    title="All Caught Up"
                    description="You correspond to all currently available community rosters."
                  />
               ) : (
                  <div className="grid gap-4 opacity-80">
                     {studentGroupStatus.filter(s => s.isMissing).map((status) => (
                        <div key={status.id} className="p-6 rounded-[2.5rem] border transition-all bg-rose-500/5 border-rose-200 dark:border-rose-500/20">
                           <div className="flex items-start justify-between gap-4">
                              <div className="flex items-center gap-4">
                                 <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 bg-rose-100 dark:bg-rose-500/20 text-rose-500">
                                    <AlertTriangle className="w-7 h-7" />
                                 </div>
                                 <div>
                                    <h3 className="text-lg font-black text-brand-text uppercase tracking-tight">{status.courseCode}</h3>
                                    <p className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">{status.collectionName}</p>
                                    <p className="text-[10px] font-black text-rose-500 mt-1 uppercase tracking-wider">No Group Assigned</p>
                                 </div>
                              </div>
                              <button 
                                onClick={() => handleReportSpecificMissing(status.courseCode, status.collectionName)}
                                disabled={reporting}
                                className="px-4 py-2 bg-rose-500 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg hover:bg-rose-600 active:scale-95 transition-all flex items-center gap-2"
                              >
                                 {reporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldAlert className="w-3 h-3" />}
                                 Report
                              </button>
                           </div>
                        </div>
                     ))}
                  </div>
               )}
             </section>
          </div>
        )}
      </div>

      {isAdminUser && (
        <div className="bg-brand/5 border border-brand/10 rounded-3xl p-6 flex items-center gap-4 animate-in slide-in-from-bottom-2">
          <div className="p-2 bg-brand/10 rounded-xl text-brand">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-[10px] font-black uppercase text-brand-text tracking-wider">
            You are viewing the <span className="underline decoration-2 underline-offset-4">{viewMode} page</span>.
          </p>
        </div>
      )}
    </div>
  );
};

export default Groups;
