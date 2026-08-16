
import React, { useState, useEffect, useMemo } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { Profile } from '../types';
import { 
  LayoutDashboard, 
  FileText, 
  BookOpen, 
  Users, 
  Layers, 
  BrainCircuit, 
  UserCircle, 
  Bell,
  X,
  LogOut,
  HardHat,
  CheckCircle,
  ShieldAlert,
  Sun,
  Moon,
  CalendarDays,
  Smartphone,
  Mail,
  Sparkles,
  Command
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import HubNavigatorBot from './HubNavigatorBot';
import { Capacitor } from '@capacitor/core';
import { showNotification } from '../services/NotificationAdapter';

import BottomNav from './BottomNav';
import Breadcrumbs from './Breadcrumbs';
import QuickActionsDrawer from './QuickActionsDrawer';
import { ErrorBoundary } from '../errors';

interface LayoutProps {
  profile: Profile | null;
  needsRegistration?: boolean;
}

const Layout: React.FC<LayoutProps> = ({ profile, needsRegistration }) => {
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [showTray, setShowTray] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [groupComplaintCount, setGroupComplaintCount] = useState(0);
  const [activeBroadcast, setActiveBroadcast] = useState<{subject: string, message: string} | null>(null);
  
  // Theme logic: prioritize system preference if no override exists
  const [isDark, setIsDark] = useState(() => {
    try {
      const saved = localStorage.getItem('hub_theme');
      if (saved) return saved === 'dark';
    } catch (e) {
      console.warn('localStorage not accessible for theme', e);
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin = profile?.role === 'ADMIN';

  // Platform Detection
  const isNative = Capacitor.isNativePlatform();
  const isElectron = navigator.userAgent.toLowerCase().includes('electron');
  const showGetApp = !isNative && !isElectron;

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('hub_theme', isDark ? 'dark' : 'light');
    } catch (e) {
      console.warn('localStorage not accessible for theme', e);
    }
  }, [isDark]);

  // Live Sync with system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      // Only auto-sync if user hasn't toggled manually in this session
      try {
        if (!localStorage.getItem('hub_theme_manual')) {
          setIsDark(e.matches);
        }
      } catch (err) {
        setIsDark(e.matches);
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!profile) return;
    fetchUnreadCount();
    if (isAdmin) {
      fetchPendingApprovals();
      fetchGroupComplaints();
    }

    const channelNotif = supabase
      .channel('notif-count-global')
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'user_notifications',
        filter: `user_id=eq.${profile.id}`
      }, (payload) => {
        fetchUnreadCount();
        if (isAdmin) fetchGroupComplaints();
        
        // Trigger local/push notification
        const newNotif = payload.new as any;
        if (newNotif && newNotif.title && newNotif.body) {
          showNotification(newNotif.title, newNotif.body);
        }
      })
      .subscribe();


    const channelBroadcast = supabase
      .channel('custom-broadcast-global')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'custom_broadcasts'
      }, (payload) => {
        const newBroadcast = payload.new as any;
        if (newBroadcast.sender_id !== profile.id && (newBroadcast.audience === 'ALL' || (newBroadcast.recipient_ids && newBroadcast.recipient_ids.includes(profile.id)))) {
          showNotification(
            newBroadcast.subject,
            newBroadcast.message,
            new Date(newBroadcast.created_at).getTime(),
            {
              type: 'CUSTOM_BROADCAST',
              subject: newBroadcast.subject,
              message: newBroadcast.message
            }
          );
        }
      })
      .subscribe();

    const handleBroadcastEvent = (e: any) => {
      if (e.detail && e.detail.subject && e.detail.message) {
        setActiveBroadcast({ subject: e.detail.subject, message: e.detail.message });
      }
    };
    window.addEventListener('show-broadcast-overlay', handleBroadcastEvent);

    return () => { 
      supabase.removeChannel(channelNotif); 
      supabase.removeChannel(channelBroadcast);
      window.removeEventListener('show-broadcast-overlay', handleBroadcastEvent);
    };
  }, [profile]);

  const fetchUnreadCount = async () => {
    const { count } = await supabase
      .from('user_notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', profile?.id)
      .eq('is_read', false);
    setUnreadCount(count || 0);
  };

  const fetchGroupComplaints = async () => {
    const { count } = await supabase
      .from('user_notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', profile?.id)
      .eq('is_read', false)
      .eq('title', 'MISSING GROUP COMPLAINT');
    setGroupComplaintCount(count || 0);
  };

  const fetchPendingApprovals = async () => {
    const { count } = await supabase
      .from('approvals')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'PENDING');
    setPendingApprovals(count || 0);
  };

  const toggleTheme = () => {
    localStorage.setItem('hub_theme_manual', 'true');
    setIsDark(!isDark);
  };

  const themeVars = useMemo(() => {
    const primary = profile?.theme_color || '#10b981';
    
    if (isDark) {
      return `
        :root {
          --brand-primary: ${primary};
          --brand-bg: #020617;
          --brand-surface: #0f172a;
          --brand-surface-elevated: #1e293b;
          --brand-text: #FFFFFF;
          --brand-text-muted: #94a3b8;
          --brand-glass: rgba(15, 23, 42, 0.9);
          --brand-glass-border: rgba(255, 255, 255, 0.08);
          --brand-island: #1e293b;
          
          /* Loader: White + Theme Color */
          --loader-primary: #ffffff;
          --loader-secondary: ${primary};
        }
      `;
    }

    return `
      :root {
        --brand-primary: ${primary};
        --brand-bg: #f8fafc;
        --brand-surface: #ffffff;
        --brand-surface-elevated: #f1f5f9;
        --brand-text: #0f172a;
        --brand-text-muted: #64748b;
        --brand-glass: rgba(255, 255, 255, 0.8);
        --brand-glass-border: rgba(226, 232, 240, 0.8);
        --brand-island: #f1f5f9;
        
        /* Loader: Black + Theme Color */
        --loader-primary: #0f172a;
        --loader-secondary: ${primary};
      }
    `;
  }, [profile?.theme_color, isDark]);

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Timetable', path: '/timetable', icon: CalendarDays },
    { name: 'Assignments', path: '/assignments', icon: FileText },
    { name: 'Resources', path: '/resources', icon: BookOpen },
    { name: 'Groups', path: '/groups', icon: Layers, alert: isAdmin && groupComplaintCount > 0 },
    ...(isAdmin ? [
      { name: 'Admin Controls', path: '/users', icon: Users },
      { name: 'Approvals', path: '/approvals', icon: CheckCircle, badge: pendingApprovals },
      { name: 'Communications', path: '/communications', icon: Mail }
    ] : []),
    { name: 'Profile', path: '/profile', icon: UserCircle },
  ];

  const capitalizedUsername = profile?.username 
    ? profile.username.charAt(0).toUpperCase() + profile.username.slice(1)
    : 'User';

  return (
    <div className="flex h-screen overflow-hidden bg-brand-bg text-brand-text font-inter transition-colors duration-300">
      <style>{themeVars}</style>
      <style>{`
        .bg-brand { background-color: var(--brand-primary); }
        .text-brand { color: var(--brand-primary); }
        .border-brand { border-color: var(--brand-primary); }
        .bg-brand-bg { background-color: var(--brand-bg); }
        .bg-brand-surface { background-color: var(--brand-surface); }
        .bg-brand-island { background-color: var(--brand-island); }
        .glass-card { background: var(--brand-glass); backdrop-filter: blur(24px); border: 1px solid var(--brand-glass-border); }
        .text-brand-text { color: var(--brand-text); }
        .text-brand-muted { color: var(--brand-text-muted); }
        * { transition-property: background-color, border-color, color, fill, stroke; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 300ms; }
      `}</style>
      
      <aside className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-50 w-64 border-r lg:static bg-brand-surface border-slate-200 dark:border-white/5 shadow-2xl">
        <div className="flex flex-col h-full">
          <div className="p-6 mb-2">
            <h1 className="text-xl font-black flex items-center gap-4">
              <div className="w-10 h-10 bg-brand rounded-2xl flex items-center justify-center text-white shadow-xl rotate-3"><HardHat className="w-6 h-6" /></div>
              <div className="flex flex-col leading-none">
                <span className="tracking-tighter text-brand-text">Civil <span className="text-brand">Hub</span></span>
                <span className="text-[8px] uppercase font-black tracking-[0.3em] text-brand-muted mt-1">Terminal v2.5</span>
              </div>
            </h1>
          </div>
          <nav className="flex-1 px-4 space-y-1 overflow-y-auto no-scrollbar">
            {!needsRegistration && menuItems.map((item: any) => {
              const active = location.pathname.startsWith(item.path) && item.path !== '/' ? true : location.pathname === item.path;
              return (
                <Link key={item.path} to={item.path} className={`flex items-center justify-between px-4 py-3 rounded-2xl text-[13px] font-bold transition-all ${active ? 'bg-brand text-white shadow-lg shadow-brand/20' : 'text-brand-muted hover:bg-brand-island'}`}>
                  <div className="flex items-center gap-4">
                    <item.icon className={`w-4 h-4 ${active ? 'text-white' : 'text-brand-muted'}`} />
                    {item.name}
                  </div>
                  <div className="flex items-center gap-2">
                    {item.badge && item.badge > 0 && (
                      <span className="bg-rose-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full shadow-lg">{item.badge}</span>
                    )}
                    {item.alert && (
                      <span className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.8)] border border-white/20" />
                    )}
                  </div>
                </Link>
              );
            })}
          </nav>
          <div className="p-4 border-t dark:border-white/5">
            <button onClick={async () => {
              if (window.confirm("Are you sure you want to terminate your session?")) {
                await supabase.auth.signOut();
                navigate('/login');
              }
            }} className="flex items-center gap-4 w-full px-4 py-4 text-[13px] font-bold text-rose-500 hover:bg-rose-500/10 rounded-2xl transition-colors"><LogOut className="w-4 h-4" /> Sign Out</button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <header className="h-16 border-b flex items-center justify-between px-4 shrink-0 bg-brand-surface border-slate-200 dark:border-white/5 backdrop-blur-md">
          <div className="flex items-center gap-4 ml-auto">
            {/* Download Link - Visible on Web Only */}
            {showGetApp && (
              <Link 
                to="/download-app"
                className="flex items-center gap-2 p-2.5 rounded-xl bg-brand-island text-brand-muted hover:text-brand hover:bg-brand/10 transition-all border dark:border-white/5"
                title="Download App"
              >
                <Smartphone className="w-5 h-5" />
                <span className="text-[9px] font-black uppercase tracking-widest hidden sm:inline-block">Get App</span>
              </Link>
            )}
            <button 
              onClick={toggleTheme}
              className="p-2.5 rounded-xl bg-brand-island text-brand-muted hover:text-brand transition-all border dark:border-white/5 mx-1"
            >
              {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-indigo-600" />}
            </button>
            <button 
              onClick={() => setShowQuickActions(true)}
              className="hidden lg:flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand font-black text-white text-[10px] uppercase tracking-widest shadow-lg hover:brightness-110 transition-all mx-1"
            >
               <Command className="w-4 h-4" /> Quick Actions
            </button>
            <Link to="/notifications" className="relative p-2.5 rounded-xl bg-brand-island text-brand-muted hover:text-brand transition-all border dark:border-white/5 mx-1">
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[9px] font-black rounded-full border-2 border-brand-surface flex items-center justify-center shadow-lg">{unreadCount}</span>}
            </Link>
            <div className="flex items-center gap-4 pl-4 border-l dark:border-white/10">
              <Link to="/profile" className="flex items-center gap-4 group">
                <div className="hidden sm:block text-right">
                  <p className="text-[12px] font-black leading-none text-brand-text">Eng. {capitalizedUsername}</p>
                  <p className="text-[8px] text-brand-muted font-black uppercase tracking-widest mt-1.5">{profile?.role}</p>
                </div>
                <img src={profile?.profile_picture || `https://picsum.photos/seed/${profile?.id}/100`} className="w-10 h-10 rounded-2xl object-cover border-2 border-brand/20 group-hover:scale-105 group-hover:border-brand transition-all shadow-lg" />
              </Link>
            </div>
          </div>
        </header>
        <Breadcrumbs />
        <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col">
          <ErrorBoundary key={location.pathname} context="Route Content">
            <div className="flex-1 px-4 py-6 pb-24 lg:pb-6">
              <Outlet />
            </div>
          </ErrorBoundary>
          <footer className="mt-auto py-8 px-6 border-t border-slate-200 dark:border-white/5">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
              <p className="text-[10px] font-black text-brand-muted uppercase tracking-[0.2em]">© {new Date().getFullYear()} Civil Class Hub • Secure Terminal</p>
              <p className="text-[10px] font-black text-brand-muted uppercase tracking-[0.2em]">Engineered by <a href="https://kelvinsunday.site" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline underline-offset-4">Kelvin Sunday</a></p>
            </div>
          </footer>
        </div>
        <HubNavigatorBot themeColor={profile?.theme_color} hidden={showQuickActions || showTray} />

        {/* Broadcast Overlay */}
        {activeBroadcast && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-xl font-bold text-brand-text">{activeBroadcast.subject}</h3>
                  <button 
                    onClick={() => setActiveBroadcast(null)}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
                  >
                    <X className="w-5 h-5 text-brand-muted" />
                  </button>
                </div>
                <div className="text-brand-muted whitespace-pre-wrap">
                  {activeBroadcast.message}
                </div>
                <div className="mt-6 flex justify-end">
                  <button 
                    onClick={() => setActiveBroadcast(null)}
                    className="px-6 py-2 bg-brand text-white rounded-xl font-bold text-sm hover:bg-brand/90 transition-colors"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      {!needsRegistration && (
        <BottomNav profile={profile} unreadCount={unreadCount} pendingApprovals={pendingApprovals} groupComplaintCount={groupComplaintCount} onOpenQuickActions={() => setShowQuickActions(true)} showTray={showTray} setShowTray={setShowTray} />
      )}
      <QuickActionsDrawer isOpen={showQuickActions} onClose={() => setShowQuickActions(false)} />
    </div>
  );
};

export default Layout;
