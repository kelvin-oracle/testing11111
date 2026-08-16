
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { UserNotification } from '../types';
import { Bell, Clock, Trash2, CheckCircle, AlertTriangle, CheckCheck, Layers, Terminal, X, RefreshCw, MessageSquare, Globe, BellOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import UnifiedLoader from '../components/UnifiedLoader';
import { NotificationSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';
import { isToday, isYesterday, parseISO } from 'date-fns';

const LiveCountdown = ({ expiry }: { expiry: string }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [colorClass, setColorClass] = useState('text-emerald-500 bg-emerald-500/10 border-emerald-500/20');

  useEffect(() => {
    const timer = setInterval(() => {
      const diff = new Date(expiry).getTime() - new Date().getTime();
      if (diff <= 0) { 
        setTimeLeft('EXPIRED'); 
        setColorClass('text-rose-600 bg-rose-600/10 border-rose-600/30');
        clearInterval(timer); 
        return; 
      }
      
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      if (diff < 3600000 * 2) {
        setColorClass('text-rose-500 bg-rose-500/10 border-rose-500/30 animate-pulse');
      } else if (diff < 3600000 * 24) {
        setColorClass('text-amber-500 bg-amber-500/10 border-amber-500/20');
      } else {
        setColorClass('text-emerald-500 bg-emerald-500/10 border-emerald-500/20');
      }

      setTimeLeft(`${hrs}h ${mins}m ${secs}s`);
    }, 1000);
    return () => clearInterval(timer);
  }, [expiry]);

  return <span className={`font-mono text-[10px] font-black px-2.5 py-1 rounded-lg border shadow-sm ${colorClass}`}>{timeLeft}</span>;
};

const NotificationCenter: React.FC = () => {
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchNotifications();
    const channel = supabase.channel('nc-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_notifications' }, () => fetchNotifications())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchNotifications = async () => {
    const waiter = new Promise(resolve => setTimeout(resolve, 2000));
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      const { data, error } = await supabase.from('user_notifications')
        .select('*')
        .eq('user_id', user.id)
        .or(`dismissed_at.is.null,dismissed_at.gt.${twentyFourHoursAgo}`)
        .order('is_read', { ascending: true })
        .order('created_at', { ascending: false });

      if (!error) setNotifications(data || []);
    } finally {
      await waiter;
      setLoading(false);
    }
  };

  const markRead = async (id: string) => {
    await supabase.from('user_notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const deleteNotification = async (id: string) => {
    const { error } = await supabase.from('user_notifications')
      .update({ dismissed_at: new Date().toISOString(), is_read: true })
      .eq('id', id);
    if (!error) fetchNotifications();
  };

  const clearAllNotifications = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (!confirm('Purge Request: Bulk dismiss all current notifications? This includes broadcasts.')) return;

    setLoading(true);
    const activeIds = notifications.filter(n => !n.dismissed_at).map(n => n.id);
    
    if (activeIds.length > 0) {
      await supabase.from('user_notifications')
        .update({ dismissed_at: new Date().toISOString(), is_read: true })
        .in('id', activeIds);
    }
    
    await fetchNotifications();
  };

  if (loading) return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="px-2">
        <NotificationSkeleton />
        <NotificationSkeleton />
        <NotificationSkeleton />
        <NotificationSkeleton />
        <NotificationSkeleton />
        <NotificationSkeleton />
      </div>
    </div>
  );

  // Operational: Personal alerts or urgent unread assignments
  const operationalAlerts = notifications.filter(n => !n.is_broadcast && !n.dismissed_at);
  // Hub Broadcasts: Global signals pushed via RPC fan-out
  const hubBroadcasts = notifications.filter(n => n.is_broadcast);

  const groupedNotifications = {
    'Today': notifications.filter(n => isToday(parseISO(n.created_at))),
    'Yesterday': notifications.filter(n => isYesterday(parseISO(n.created_at))),
    'Older': notifications.filter(n => !isToday(parseISO(n.created_at)) && !isYesterday(parseISO(n.created_at)))
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-2">
        <div>
           <h1 className="text-2xl font-black text-brand-text flex items-center gap-4 uppercase tracking-tighter"><Bell className="w-6 h-6 text-brand" /> Activity Feed</h1>
           <p className="text-[8px] font-black text-brand-muted uppercase tracking-[0.4em] mt-1 ml-10">Stay updated with class activity</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={clearAllNotifications}
            className="px-5 py-2 bg-rose-500/10 border border-rose-500/20 rounded-xl text-[9px] font-black uppercase text-rose-500 hover:bg-rose-500 hover:text-white transition-all flex items-center gap-2 shadow-sm"
          >
            <Trash2 className="w-4 h-4" /> Clear All
          </button>
          <button 
            onClick={async () => { 
              const { data: { user } } = await supabase.auth.getUser(); 
              await supabase.from('user_notifications').update({ is_read: true }).eq('user_id', user?.id); 
              fetchNotifications(); 
            }} 
            className="px-5 py-2 bg-brand-island dark:bg-white/5 border dark:border-white/5 rounded-xl text-[9px] font-black uppercase text-brand-text hover:text-brand transition-all flex items-center gap-2 shadow-sm"
          >
            <CheckCheck className="w-4 h-4" /> Mark all as read
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-12">
        {notifications.length === 0 ? (
           <div className="py-20">
             <EmptyState 
                icon={BellOff}
                title="You're all caught up"
                description="No notifications yet. Assignment reminders, group updates, and broadcasts will appear here."
             />
           </div>
        ) : (
          ['Today', 'Yesterday', 'Older'].map(groupKey => {
            const groupNotifs = groupedNotifications[groupKey as keyof typeof groupedNotifications];
            if (groupNotifs.length === 0) return null;

            return (
              <section key={groupKey} className="space-y-4">
                <div className="flex items-center gap-3 px-4">
                  <div className="w-1 h-4 bg-brand rounded-full"></div>
                  <h2 className="text-[11px] font-black text-brand-muted uppercase tracking-[0.2em]">{groupKey}</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 px-2">
                  {groupNotifs.map(n => {
                    const isTask = n.type === 'ASSIGNMENT' && n.expires_at;
                    const isGhosted = n.is_broadcast && !!n.dismissed_at;
                    const isOperational = !n.is_broadcast;

                    if (isOperational) {
                      return (
                        <div key={n.id} className={`bg-brand-surface dark:bg-slate-900 rounded-[2.5rem] border transition-all p-6 flex flex-col gap-4 shadow-xl border-l-8 md:col-span-2 ${n.is_read ? 'border-slate-100 dark:border-white/5 opacity-80' : 'border-l-brand border-brand/30 shadow-brand/10'}`}>
                          <div className="flex gap-4">
                            <div className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center ${n.type === 'ASSIGNMENT' ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-500' : 'bg-brand/10 text-brand'}`}><AlertTriangle className="w-6 h-6" /></div>
                            <div className="flex-1 min-w-0">
                              <div className="flex justify-between items-start gap-4 mb-2">
                                <h3 className="text-sm font-black text-brand-text tracking-tight leading-tight uppercase truncate">{n.title}</h3>
                                {isTask && n.expires_at && <LiveCountdown expiry={n.expires_at} />}
                              </div>
                              <p className="text-[11px] text-brand-muted font-medium leading-relaxed mb-4 italic break-words">"{n.body}"</p>
                              <div className="flex items-center gap-2">
                                {n.link && <button onClick={() => { markRead(n.id); navigate(n.link!); }} className="px-6 py-2.5 bg-slate-900 dark:bg-brand text-white text-[9px] font-black uppercase rounded-xl shadow-lg active:scale-95 transition-all">View Details</button>}
                                <button onClick={() => deleteNotification(n.id)} className="px-6 py-2.5 bg-brand-island dark:bg-white/5 text-brand-muted text-[9px] font-black uppercase rounded-xl hover:text-rose-500 transition-all border border-transparent hover:border-rose-500/20">Dismiss</button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    } else {
                      return (
                        <div key={n.id} className={`bg-brand-island dark:bg-slate-900/50 rounded-[2rem] border transition-all p-5 flex gap-4 group shadow-sm ${isGhosted ? 'opacity-30 grayscale border-dashed border-slate-300 dark:border-white/5' : 'hover:bg-brand-surface border-slate-100 dark:border-white/5 shadow-md'}`}>
                          <div className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${n.type === 'RESOURCE' ? 'bg-sky-50 dark:bg-sky-500/10 text-sky-600' : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600'}`}>
                            <Globe className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start">
                                <h3 className="text-[11px] font-black text-brand-text uppercase tracking-tight leading-none truncate">{n.title}</h3>
                            </div>
                            <p className="text-[10px] text-brand-muted mt-2 line-clamp-2 italic font-medium leading-relaxed opacity-70 break-words">"{n.body}"</p>
                            <div className="flex items-center gap-2 mt-5">
                              {!isGhosted && n.link && <button onClick={() => navigate(n.link!)} className="px-5 py-2 bg-emerald-500 text-white text-[9px] font-black uppercase rounded-xl shadow-lg active:scale-95 transition-all">Respond</button>}
                              {!isGhosted && <button onClick={() => deleteNotification(n.id)} className="px-5 py-2 bg-brand-surface dark:bg-white/5 border border-slate-200 dark:border-white/10 text-brand-muted text-[9px] font-black uppercase rounded-xl hover:border-rose-500/30 transition-all active:scale-95">Dismiss</button>}
                              {isGhosted && <span className="text-[8px] font-black uppercase text-brand-muted italic">Expired</span>}
                            </div>
                          </div>
                        </div>
                      );
                    }
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NotificationCenter;
