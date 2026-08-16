
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Assignment, CourseUnit, Profile, Submission } from '../types';
import AssignmentDetails from '../components/AssignmentDetails';
import { 
  FilePlus, 
  Clock, 
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Search,
  Calendar,
  Loader2,
  Filter,
  ClipboardList,
  Archive
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { AssignmentCardSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { scheduleAssignmentReminders } from '../services/notificationScheduler';

const Countdown = ({ deadline }: { deadline: string }) => {
  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft(deadline));

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft(deadline));
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  function calculateTimeLeft(target: string) {
    const difference = new Date(target).getTime() - new Date().getTime();
    if (difference <= 0) return { total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    return {
      total: difference,
      days: Math.floor(difference / (1000 * 60 * 60 * 24)),
      hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((difference / 1000 / 60) % 60),
      seconds: Math.floor((difference / 1000) % 60),
    };
  }

  if (timeLeft.total <= 0) return <span className="text-rose-500 font-black">Expired</span>;

  return (
    <span className="tabular-nums">
      {timeLeft.days > 0 && `${timeLeft.days}d `}
      {timeLeft.hours.toString().padStart(2, '0')}h : {timeLeft.minutes.toString().padStart(2, '0')}m : {timeLeft.seconds.toString().padStart(2, '0')}s
    </span>
  );
};

const Assignments: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'Current' | 'Archive'>('Current');
  const [switching, setSwitching] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);

  const { data: assignments = [], isLoading: loadingAssignments } = useQuery({
    queryKey: ['assignments'],
    queryFn: api.getAssignments,
  });

  const { data: modules = [], isLoading: loadingModules } = useQuery({
    queryKey: ['modules'],
    queryFn: async () => {
      const { getActiveCourseUnits } = await import('../services/courseService');
      return await getActiveCourseUnits();
    }
  });

  const { data: submissions = [], isLoading: loadingSubmissions } = useQuery({
    queryKey: ['submissions', currentUser?.id],
    queryFn: async () => {
      if (!currentUser) return [];
      const { data } = await supabase.from('submissions').select('*').eq('user_id', currentUser.id);
      return data || [];
    },
    enabled: !!currentUser
  });

  const loading = loadingAssignments || loadingModules || loadingSubmissions || !currentUser;

  useEffect(() => {
    initUser();
    const channel = supabase
      .channel('assignments-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assignments' }, () => {
        // In a real app, you would invalidate the query here
        // queryClient.invalidateQueries({ queryKey: ['assignments'] })
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const initUser = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
        setCurrentUser(prof);
        setIsAdmin(prof?.role === 'ADMIN');
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (assignments.length > 0) {
      scheduleAssignmentReminders(assignments);
    }
  }, [assignments]);

  const handleAssignmentClick = async (asg: Assignment) => {
    // REDIRECTION LOGIC: For group assignments, non-admins go to the group portal
    if (asg.is_group_assignment && !isAdmin && currentUser) {
       const { data: groupMember } = await supabase
         .from('group_members')
         .select('group_id, groups!inner(*)')
         .eq('user_id', currentUser.id)
         .eq('groups.course_unit_id', asg.module_id)
         .maybeSingle();
       
       if (groupMember) {
          navigate(`/groups/${groupMember.group_id}/assignments/${asg.id}`);
          return;
       }
    }
    setSelectedAssignment(asg);
  };

  const handleTabChange = (tab: any) => {
    setSwitching(true);
    setActiveTab(tab);
    setTimeout(() => setSwitching(false), 300);
  };

  const filtered = useMemo(() => {
    const now = new Date();
    let list = assignments;
    
    // Retaker Logic: Only show assignments for retake courses
    if (currentUser?.is_retaker && currentUser.retake_courses && !isAdmin) {
       list = list.filter(a => currentUser.retake_courses.includes(a.module_id));
    }

    if (activeTab === 'Current') {
      list = list.filter(a => new Date(a.deadline) >= now);
      list = list.sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
    } else {
      list = list.filter(a => new Date(a.deadline) < now);
      list = list.sort((a, b) => b.deadline.localeCompare(a.deadline));
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      list = list.filter(a => 
        a.title.toLowerCase().includes(term) ||
        modules.find(m => m.id === a.module_id)?.course_code.toLowerCase().includes(term)
      );
    }
    return list;
  }, [assignments, activeTab, searchTerm, modules, currentUser, isAdmin]);

  if (loading) return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="space-y-3 px-2">
        <AssignmentCardSkeleton />
        <AssignmentCardSkeleton />
        <AssignmentCardSkeleton />
        <AssignmentCardSkeleton />
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500 pb-20 px-2">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-2">
        <div>
          <h1 className="text-3xl font-black text-brand-text tracking-tight">Assignments</h1>
          <p className="text-brand-muted font-bold uppercase text-[10px] tracking-[0.3em] mt-2 ml-1">Coursework & Deadlines</p>
        </div>
        {isAdmin && (
          <button 
            onClick={() => navigate('/assignments/create')}
            className="bg-slate-900 dark:bg-brand hover:bg-brand dark:hover:opacity-90 text-white font-black py-3 px-8 rounded-2xl transition-all flex items-center gap-2 shadow-xl active:scale-95 text-[10px] uppercase tracking-widest border dark:border-white/10"
          >
            <FilePlus className="w-4 h-4" /> New Assignment
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 px-2">
        <div className="flex gap-1 p-1 bg-brand-island rounded-2xl w-fit border dark:border-white/5 shadow-inner">
          {(['Current', 'Archive'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={`px-8 py-2.5 rounded-xl font-black transition-all text-[9px] uppercase tracking-widest ${
                activeTab === tab 
                  ? 'bg-brand text-white shadow-md border dark:border-white/10' 
                  : 'text-brand-muted dark:text-brand-text hover:text-brand'
              }`}
            >
              {tab === 'Current' ? 'Active' : 'Past'}
            </button>
          ))}
        </div>
        {currentUser?.is_retaker && !isAdmin && (
           <span className="text-[8px] font-black uppercase bg-amber-500/10 text-amber-500 px-3 py-1.5 rounded-lg border border-amber-500/20">
              Retaker View Active
           </span>
        )}
      </div>

      <div className="relative group px-2">
        <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-muted group-focus-within:text-brand transition-colors" />
        <input 
          type="text" 
          placeholder="Search assignments..."
          className="w-full pl-14 pr-6 py-4 glass-card rounded-[1.5rem] outline-none focus:ring-4 focus:ring-brand/10 transition-all font-bold text-base text-brand-text placeholder:text-brand-muted/40"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="relative min-h-[400px] px-2">
        {switching && (
          <div className="absolute inset-0 z-10 bg-brand-bg/40 backdrop-blur-[1px] flex items-center justify-center rounded-[2.5rem]">
            <Loader2 className="w-8 h-8 text-brand animate-spin" />
          </div>
        )}

        <div className={`space-y-3 transition-opacity duration-300 ${switching ? 'opacity-30' : 'opacity-100'}`}>
          {filtered.map(asg => {
            const module = modules.find(m => m.id === asg.module_id);
            const hasSubmitted = submissions.some(s => s.assignment_id === asg.id);
            const isOverdue = new Date(asg.deadline) < new Date();

            return (
              <div 
                key={asg.id}
                className="glass-card p-5 flex flex-col md:flex-row items-center gap-5 hover:border-brand/30 transition-all group shadow-sm rounded-[2.5rem]"
              >
                <div 
                  onClick={() => handleAssignmentClick(asg)}
                  className={`w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center transition-all cursor-pointer shadow-inner ${
                    !isOverdue ? 'bg-brand-island text-brand-muted' : 
                    hasSubmitted ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-400'
                  }`}
                >
                  {hasSubmitted ? <CheckCircle2 className="w-7 h-7" /> : <Calendar className={`w-7 h-7 ${!isOverdue ? 'text-brand' : 'text-rose-400'}`} />}
                </div>

                <div className="flex-1 min-w-0 text-center md:text-left">
                  <div className="flex flex-wrap justify-center md:justify-start items-center gap-3 mb-1.5">
                    <h3 
                      onClick={() => handleAssignmentClick(asg)}
                      className="text-lg font-black text-brand-text group-hover:text-brand transition-colors cursor-pointer tracking-tight"
                    >
                      {asg.title}
                    </h3>
                    <span className="text-[8px] font-black text-brand-muted bg-brand-island px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 uppercase tracking-widest">
                      {module?.course_code}
                    </span>
                    {asg.is_group_assignment && (
                      <ShieldCheck className="w-4 h-4 text-amber-500" />
                    )}
                  </div>
                  
                  <p className="text-brand-muted font-medium line-clamp-1 max-w-2xl text-[11px] italic">
                    {asg.description || 'View assessment protocol details.'}
                  </p>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto md:ml-auto pt-4 md:pt-0 border-t md:border-t-0 border-slate-50 dark:border-white/5">
                  <button 
                    onClick={() => handleAssignmentClick(asg)}
                    className="flex-1 md:flex-none px-6 py-3 bg-brand-island text-brand-text rounded-xl hover:bg-slate-900 dark:hover:bg-brand hover:text-white transition-all font-black text-[9px] uppercase tracking-widest active:scale-95 shadow-sm"
                  >
                    Open
                  </button>
                  <div className={`flex-1 md:flex-none px-6 py-3 rounded-xl transition-all flex items-center justify-center gap-2 font-black text-[9px] uppercase tracking-widest border shadow-lg ${
                    isOverdue ? 'bg-rose-500 text-white border-rose-400' : 'bg-slate-900 dark:bg-brand-surface-elevated text-white border-slate-800 dark:border-white/5'
                  }`}>
                    {!isOverdue ? <Countdown deadline={asg.deadline} /> : 'Closed'}
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
             activeTab === 'Current' ? (
                <EmptyState 
                  icon={ClipboardList}
                  title="No current assignments"
                  description="You're all caught up! New assignments will appear here when they're posted."
                  action={isAdmin ? { label: "Post Assignment", icon: FilePlus, onClick: () => navigate('/assignments/create') } : undefined}
                />
             ) : (
                <EmptyState 
                  icon={Archive}
                  title="No archived assignments"
                  description="Completed and past-due assignments will be stored here."
                />
             )
          )}
        </div>
      </div>

      {selectedAssignment && (
        <AssignmentDetails 
          assignment={selectedAssignment}
          module={modules.find(m => m.id === selectedAssignment.module_id)}
          isAdmin={isAdmin}
          onClose={() => setSelectedAssignment(null)}
          onRefresh={() => {
            // In a real app, queryClient.invalidateQueries()
          }}
        />
      )}
    </div>
  );
};

export default Assignments;
