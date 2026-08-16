import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Home, 
  FileText, 
  BookOpen, 
  Layers, 
  MoreHorizontal, 
  Calendar, 
  BrainCircuit, 
  Bell, 
  User, 
  Users, 
  ShieldAlert, 
  LogOut,
  Plus,
  Mail
} from 'lucide-react';
import { Profile } from '../types';
import { supabase } from '../supabaseClient';

interface BottomNavProps {
  profile: Profile | null;
  unreadCount: number;
  pendingApprovals: number;
  groupComplaintCount: number;
  onOpenQuickActions?: () => void;
  showTray: boolean;
  setShowTray: (val: boolean) => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ profile, unreadCount, pendingApprovals, groupComplaintCount, onOpenQuickActions, showTray, setShowTray }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    if (window.confirm("Are you sure you want to terminate your session? You will need to sign in again to access the Hub.")) {
      setShowTray(false);
      await supabase.auth.signOut();
      navigate('/login');
    }
  };

  const navItemLeft = [
    { label: 'Assignments', icon: FileText, path: '/assignments' },
    { label: 'Resources',   icon: BookOpen, path: '/resources'   }
  ];
  
  const navItemRight = [
    { label: 'Groups', icon: Layers, path: '/groups' }
  ];

  
  const trayGridItems = [
    { label: 'Dashboard',    icon: Home, path: '/' },
    { label: 'Timetable',    icon: Calendar,        path: '/timetable' },
    { label: 'Assignments',  icon: FileText,        path: '/assignments' },
    { label: 'Resources',    icon: BookOpen,        path: '/resources' },
    { label: 'Groups',       icon: Layers,          path: '/groups' },
    { label: 'Notifications',icon: Bell,            path: '/notifications', badge: unreadCount },
    { label: 'Profile',      icon: User,            path: '/profile' }
  ];


  return (
    <>
      <div className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-brand-surface border-t border-slate-200 dark:border-white/5 safe-bottom-nav">
        <div className="flex items-center h-16 px-2 relative">
          
          {/* Left 2 tabs — each takes equal space */}
          <div className="flex flex-1 items-center justify-around h-full">
            {navItemLeft.map((item) => {
              const isActive = item.path === '/' 
                ? location.pathname === '/' 
                : location.pathname.startsWith(item.path);
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center gap-1 flex-1 h-full relative
                    ${isActive ? 'text-brand' : 'text-brand-muted'}`}
                >
                  {isActive && (
                    <div className="absolute top-1.5 w-1 h-1 rounded-full bg-brand" />
                  )}
                  <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} />
                  <span className="text-[9px] font-black uppercase tracking-widest leading-none">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Centre Plus — fixed width, lifts above bar */}
          <div className="w-16 flex justify-center items-center shrink-0 relative" style={{ marginBottom: '10px' }}>
            
            <button
              onClick={() => { navigate('/'); }}
              className="w-14 h-14 bg-brand text-white rounded-full flex items-center justify-center 
                         shadow-lg shadow-brand/40 border-[3px] border-brand-surface
                         hover:brightness-110 active:scale-95 transition-all"
            >
              <Home size={24} strokeWidth={2.5} />
            </button>

          </div>

          {/* Right 2 tabs — Groups + More, equal space */}
          <div className="flex flex-1 items-center justify-around h-full">
            {navItemRight.map((item) => {
              const isActive = location.pathname.startsWith(item.path);
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center gap-1 flex-1 h-full relative
                    ${isActive ? 'text-brand' : 'text-brand-muted'}`}
                >
                  {isActive && (
                    <div className="absolute top-1.5 w-1 h-1 rounded-full bg-brand" />
                  )}
                  <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} />
                  <span className="text-[9px] font-black uppercase tracking-widest leading-none">
                    {item.label}
                  </span>
                </Link>
              );
            })}

            {/* More button */}
            <button
              onClick={() => setShowTray(true)}
              className={`flex flex-col items-center justify-center gap-1 flex-1 h-full relative
                text-brand-muted`}
            >
              <div className="relative">
                <MoreHorizontal size={20} strokeWidth={1.75} />
                {(unreadCount > 0 || (profile?.role === 'ADMIN' && pendingApprovals > 0)) && (
                  <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500" />
                )}
              </div>
              <span className="text-[9px] font-black uppercase tracking-widest leading-none">More</span>
            </button>
          </div>

        </div>
      </div>

      {showTray && (
        <>
          <div 
            className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm lg:hidden"
            onClick={() => setShowTray(false)}
          />
          <div className="fixed bottom-0 left-0 right-0 z-50 bg-brand-surface rounded-t-3xl p-6 safe-bottom-nav lg:hidden transform transition-transform duration-300 translate-y-0 flex flex-col max-h-[60vh]">
            <div className="w-12 h-1 rounded-full bg-brand-muted/30 mx-auto mb-6 shrink-0" />
            
            <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
              {profile?.role === 'ADMIN' && (
                <div className="mb-6">
                  <h3 className="text-xs font-black text-brand-muted uppercase tracking-widest mb-3 px-2">Admin Controls</h3>
                  <div className="grid grid-cols-4 gap-4">
                    <Link to="/users" onClick={() => setShowTray(false)} className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-brand-island flex items-center justify-center">
                        <Users size={20} className="text-brand-muted" />
                      </div>
                      <span className="text-[10px] font-bold text-brand-muted text-center leading-tight">Admin<br/>Controls</span>
                    </Link>
                    <Link to="/approvals" onClick={() => setShowTray(false)} className="flex flex-col items-center gap-2 relative">
                      <div className="w-12 h-12 rounded-2xl bg-brand-island flex items-center justify-center">
                        <ShieldAlert size={20} className="text-brand-muted" />
                      </div>
                      <span className="text-[10px] font-bold text-brand-muted text-center leading-tight">Approvals</span>
                      {pendingApprovals > 0 && (
                        <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                          {pendingApprovals}
                        </span>
                      )}
                    </Link>
                    <Link to="/communications" onClick={() => setShowTray(false)} className="flex flex-col items-center gap-2 relative">
                      <div className="w-12 h-12 rounded-2xl bg-brand-island flex items-center justify-center">
                        <Mail size={20} className="text-brand-muted" />
                      </div>
                      <span className="text-[10px] font-bold text-brand-muted text-center leading-tight">Comms</span>
                    </Link>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 gap-y-6 gap-x-2 mb-6">
                {trayGridItems.map((item) => (
                  <Link key={item.path} to={item.path} onClick={() => setShowTray(false)} className="flex flex-col items-center gap-2 relative">
                    <div className="w-12 h-12 rounded-2xl bg-brand-island flex items-center justify-center">
                      <item.icon size={20} className="text-brand-muted" />
                    </div>
                    <span className="text-[10px] font-bold text-brand-muted">{item.label}</span>
                    {!!item.badge && (
                      <span className="absolute -top-1 right-2 bg-rose-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                ))}
              </div>

              <button 
                onClick={handleSignOut}
                className="w-full flex items-center gap-3 px-4 py-3 text-rose-500 font-black text-sm bg-rose-500/10 rounded-2xl justify-center shrink-0"
              >
                <LogOut size={16} />
                SIGN OUT
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default BottomNav;
