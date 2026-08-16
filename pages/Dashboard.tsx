
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FolderArchive,
  FileText, 
  BookOpen, 
  MessageSquare, 
  AlertCircle, 
  Clock, 
  CheckCircle2, 
  BrainCircuit,
  ChevronRight,
  Globe,
  Bell,
  RefreshCw,
  Loader2
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Assignment, UserNotification, Submission } from '../types';
import UnifiedLoader from '../components/UnifiedLoader';
import { DashboardStatSkeleton } from '../components/Skeletons';
import { Helmet } from 'react-helmet-async';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [alerts, setAlerts] = useState<UserNotification[]>([]);
  const [counts, setCounts] = useState({ assignments: 0, resources: 0, submitted: 0, dueSoon: 0, pastSemesters: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    const channel = supabase.channel('dashboard-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_notifications' }, () => fetchDashboardData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'resources' }, () => fetchDashboardData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchDashboardData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [
        { data: asgData },
        { data: allNotifs },
        { data: userSubs },
        { count: resourceCount },
        { count: pastSemCount }
      ] = await Promise.all([
        supabase.from('assignments').select('*').order('deadline', { ascending: true }),
        supabase.from('user_notifications')
          .select('*')
          .eq('user_id', user.id)
          .is('dismissed_at', null)
          .order('created_at', { ascending: false }),
        supabase.from('submissions').select('*').eq('user_id', user.id),
        supabase.from('resources').select('*', { count: 'exact', head: true }).eq('status', 'APPROVED').eq('is_archived', false),
        supabase.from('semesters').select('*', { count: 'exact', head: true }).eq('status', 'COMPLETED')
      ]);

      const now = new Date();
      const activeAssignments = (asgData || []).filter(a => new Date(a.deadline) >= now);
      
      await processAssignmentNotifs(user.id, asgData || [], userSubs || []);

      setAssignments(activeAssignments.slice(0, 3));
      setAlerts((allNotifs || []).slice(0, 5));
      setCounts({
        assignments: asgData?.length || 0,
        resources: resourceCount || 0,
        submitted: userSubs?.length || 0,
        dueSoon: activeAssignments.filter(a => (new Date(a.deadline).getTime() - now.getTime()) < 172800000).length,
        pastSemesters: pastSemCount || 0
      });
    } catch (err) { console.error(err); } 
    finally { 
      setLoading(false); 
    }
  };

  const processAssignmentNotifs = async (userId: string, assignments: Assignment[], submissions: Submission[]) => {
    const now = new Date().getTime();
    const newNotifs = [];

    for (const asg of assignments) {
      const deadline = new Date(asg.deadline).getTime();
      const diffHrs = (deadline - now) / (1000 * 60 * 60);
      const isSubmitted = submissions.some(s => s.assignment_id === asg.id);

      if (isSubmitted) {
        await supabase.from('user_notifications')
          .update({ dismissed_at: new Date().toISOString(), is_read: true })
          .eq('user_id', userId)
          .eq('type', 'ASSIGNMENT')
          .eq('link', `/assignments/${asg.id}`);
        continue;
      }

      if (diffHrs < 0) continue;

      const thresholds = [
        { hrs: 48, label: '48 hours' },
        { hrs: 24, label: '24 hours' },
        { hrs: 10, label: '10 hours' },
        { hrs: 5, label: '5 hours' },
        { hrs: 2, label: '2 hours' }
      ];

      for (const t of thresholds) {
        if (diffHrs <= t.hrs) {
          const title = `Deadline Alert: ${asg.title}`;
          const exists = await supabase.from('user_notifications')
            .select('id')
            .eq('user_id', userId)
            .eq('title', title)
            .is('dismissed_at', null)
            .maybeSingle();

          if (!exists.data) {
            newNotifs.push({
              user_id: userId,
              title,
              body: `You have ${t.label} to submit your work for ${asg.title}.`,
              type: 'ASSIGNMENT',
              link: `/assignments/${asg.id}`,
              expires_at: asg.deadline
            });
          }
          break;
        }
      }
    }
    if (newNotifs.length > 0) await supabase.from('user_notifications').insert(newNotifs);
  };

  if (loading) return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="grid grid-cols-2 gap-4 px-2">
        <DashboardStatSkeleton />
        <DashboardStatSkeleton />
        <DashboardStatSkeleton />
        <DashboardStatSkeleton />
      </div>
    </div>
  );

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10 p-2 animate-in fade-in duration-500">
      <Helmet>
        <title>Dashboard | Civil Class Hub</title>
        <meta name="description" content="View your upcoming assignments, resources, and notifications." />
      </Helmet>
      <section className="bg-slate-900 rounded-3xl p-8 text-white shadow-2xl relative overflow-hidden border border-white/5">
        <div className="relative z-10">
          <span className="bg-brand/20 text-brand border border-brand/30 px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest mb-4 inline-block">System Active</span>
          <h1 className="text-3xl font-black mb-1 tracking-tight uppercase text-white">Dashboard</h1>
          <p className="text-slate-400 text-xs font-medium max-w-xs">Your academic snapshot.</p>
        </div>
        <div className="absolute top-0 right-0 opacity-5 translate-x-1/4 -translate-y-1/4"><BrainCircuit className="w-64 h-64" /></div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={FileText} label="Assignments" value={counts.assignments} color="blue" onClick={() => navigate('/assignments')} />
        <StatCard icon={BookOpen} label="Resources" value={counts.resources} color="brand" onClick={() => navigate('/resources')} />
        <StatCard icon={CheckCircle2} label="Submitted" value={counts.submitted} color="teal" onClick={() => navigate('/assignments')} />
        <StatCard icon={AlertCircle} label="Due Soon" value={counts.dueSoon} color="rose" onClick={() => navigate('/assignments')} />
        <StatCard icon={FolderArchive} label="Past Semesters" value={counts.pastSemesters} color="brand" onClick={() => navigate('/pastsems')} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-black uppercase text-brand-text tracking-widest flex items-center gap-2"><Clock className="w-4 h-4 text-rose-500" /> Upcoming Deadlines</h2>
            <button onClick={() => navigate('/assignments')} className="text-[9px] font-black uppercase text-brand tracking-widest hover:underline">View All</button>
          </div>
          <div className="grid gap-2">
            {assignments.map((asg) => (
              <div key={asg.id} onClick={() => navigate(`/assignments/${asg.id}`)} className="glass-card p-4 rounded-2xl hover:shadow-lg transition-all cursor-pointer flex justify-between items-center group">
                <div className="min-w-0">
                  <span className="text-[7px] font-black uppercase text-brand tracking-widest">{asg.is_group_assignment ? 'TEAM' : 'SOLO'}</span>
                  <h3 className="text-[13px] font-black text-brand-text truncate tracking-tight group-hover:text-brand uppercase">{asg.title}</h3>
                </div>
                <div className="text-right ml-4 shrink-0">
                  <p className="text-rose-600 font-black text-[10px] leading-none">{new Date(asg.deadline).toLocaleDateString()}</p>
                  <p className="text-[7px] text-brand-muted uppercase font-black mt-1">Due Date</p>
                </div>
              </div>
            ))}
            {assignments.length === 0 && (
              <div className="p-8 text-center bg-brand-surface border border-dashed border-slate-200 dark:border-white/5 rounded-2xl">
                <p className="text-[10px] font-black uppercase text-brand-muted tracking-widest">No Active Deadlines</p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-sm font-black uppercase text-brand-text tracking-widest px-1 flex items-center gap-2"><Bell className="w-4 h-4 text-brand" /> Recent Activity</h2>
          <div className="glass-card rounded-[2rem] overflow-hidden divide-y divide-slate-50 dark:divide-white/5">
            {alerts.map((notif) => (
              <div key={notif.id} onClick={() => navigate(notif.link || '/notifications')} className={`p-4 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors flex gap-3 cursor-pointer ${!notif.is_read ? 'bg-brand/5 border-l-4 border-brand' : ''}`}>
                <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${notif.is_broadcast ? 'bg-sky-50 dark:bg-sky-500/10 text-sky-600' : 'bg-brand/10 text-brand'}`}><Globe className="w-4 h-4" /></div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-[11px] font-black text-brand-text truncate uppercase">{notif.title}</h4>
                  <p className="text-[9px] text-brand-muted truncate mt-0.5">{notif.body}</p>
                </div>
              </div>
            ))}
            {alerts.length === 0 && (
              <div className="p-10 text-center">
                <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest">No recent activity</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, color, onClick }: any) => {
  const themes: any = { blue: 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400', brand: 'bg-brand/10 text-brand', teal: 'bg-teal-50 dark:bg-teal-500/10 text-teal-600 dark:text-teal-400', rose: 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400' };
  return (
    <div onClick={onClick} className="glass-card p-4 rounded-3xl hover:shadow-md transition-all cursor-pointer active:scale-95 group">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform ${themes[color]}`}><Icon className="w-5 h-5" /></div>
      <p className="text-[8px] font-black text-brand-muted uppercase tracking-widest">{label}</p>
      <p className="text-2xl font-black text-brand-text mt-1">{value}</p>
    </div>
  );
};

export default Dashboard;
