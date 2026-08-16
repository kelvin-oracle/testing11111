
import React, { useState, useEffect } from 'react';
import { Profile } from '../types';
import { supabase } from '../supabaseClient';
import { notifyAccessRestricted, notifyAccessRestored } from '../services/emailService';
import { 
  X, Shield, Lock, Unlock, RefreshCw, Activity, 
  Database, Zap, Crown, Star, Trash2, AlertTriangle
} from 'lucide-react';
import UnifiedLoader from './UnifiedLoader';

interface UserAdminProfileViewProps {
  user: Profile;
  onClose: () => void;
  onUpdate: () => void;
}

const UserAdminProfileView: React.FC<UserAdminProfileViewProps> = ({ user, onClose, onUpdate }) => {
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  const isPrimeTarget = user.id === currentUser?.id;

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setCurrentUser(data.user));
  }, []);

  const handleToggleLock = async () => {
    if (isPrimeTarget) return alert("Prime Admin cannot be restricted.");
    
    let reason = user.lock_reason;
    if (!user.is_locked) {
        reason = prompt("Reason for restriction (Required):");
        if (reason === null) return;
        if (reason.trim() === "") return alert("A reason is required to restrict access.");
    } else {
        reason = null; 
    }

    setLoading(true);
    try {
        const { error } = await supabase.from('profiles').update({ 
          is_locked: !user.is_locked, 
          lock_reason: reason 
        }).eq('id', user.id);

        if (error) throw error;

        if (!user.is_locked) {
             await notifyAccessRestricted(user.email, user.full_name, reason || 'Violation', user.id);
        } else {
             await notifyAccessRestored(user.email, user.full_name);
        }
        
        alert(`User ${!user.is_locked ? 'Blocked' : 'Unlocked'} Successfully.`);
        onUpdate();
    } catch (err: any) {
        alert(`Action Failed: ${err.message}`);
    } finally {
        setLoading(false);
    }
  };

  const handleRoleChange = async () => {
    if (isPrimeTarget) return alert("Prime Admin role is immutable.");
    if (!confirm(`Change role to ${user.role === 'ADMIN' ? 'STUDENT' : 'ADMIN'}?`)) return;

    setLoading(true);
    try {
        const { error } = await supabase.from('profiles').update({ 
          role: user.role === 'ADMIN' ? 'STUDENT' : 'ADMIN' 
        }).eq('id', user.id);

        if (error) throw error;

        alert(`Role updated to ${user.role === 'ADMIN' ? 'STUDENT' : 'ADMIN'}.`);
        onUpdate();
    } catch (err: any) {
        alert(`Action Failed: ${err.message}`);
    } finally {
        setLoading(false);
    }
  };

  const handleTierChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newTier = e.target.value;
    if (newTier === user.ai_tier) return;
    
    setLoading(true);
    try {
        const { error } = await supabase.from('profiles').update({ 
          ai_tier: newTier,
          ai_access_status: newTier === 'FREE' ? 'NONE' : 'APPROVED' // Auto approve if admin sets it
        }).eq('id', user.id);

        if (error) throw error;
        onUpdate();
    } catch (err: any) {
        alert(`Tier Update Failed: ${err.message}`);
    } finally {
        setLoading(false);
    }
  };

  const handleResetMetric = async (key: keyof Profile) => {
    if (!confirm(`Reset ${key} counter to 0?`)) return;
    setLoading(true);
    try {
        const { error } = await supabase.from('profiles').update({ [key]: 0 }).eq('id', user.id);
        if (error) throw error;
        onUpdate();
    } catch (err: any) {
        alert(`Reset Failed: ${err.message}`);
    } finally {
        setLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (isPrimeTarget) return alert("You cannot delete your own account.");
    
    const confirmMsg = `CRITICAL WARNING:\n\nThis will PERMANENTLY DELETE user "${user.full_name}".\n\n- All associated data (Submissions, Group Membership, Analytics) linked via cascade will be removed.\n- They will not be able to log in.\n\nType "DELETE" to confirm.`;
    
    const confirmation = prompt(confirmMsg);
    if (confirmation !== "DELETE") return;

    setLoading(true);
    try {
       // 1. Delete Profile (Cascades usually handle relations, but manual cleanup ensures hygiene)
       const { error } = await supabase.from('profiles').delete().eq('id', user.id);
       if (error) throw error;

       // 2. Remove from Whitelist/Blacklist to reset state fully
       await supabase.from('allowed_users').delete().eq('email', user.email);
       await supabase.from('blacklisted_emails').delete().eq('email', user.email);

       alert("User Identity Purged.");
       onClose();
       onUpdate(); // Refresh parent list
    } catch (err: any) {
       alert(`Deletion Failed: ${err.message}`);
    } finally {
       setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={onClose}></div>
      <div className="bg-brand-surface rounded-[3.5rem] w-full max-w-2xl p-8 relative shadow-2xl animate-in zoom-in-95 border border-white/5 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-start justify-between mb-8 shrink-0">
           <div className="flex items-center gap-6">
              <img src={user.profile_picture || `https://picsum.photos/seed/${user.id}/200`} className="w-24 h-24 rounded-[2.5rem] object-cover border-4 border-brand shadow-2xl" />
              <div>
                 <h2 className="text-2xl font-black text-brand-text truncate tracking-tighter uppercase leading-none">{user.full_name}</h2>
                 <p className="text-[10px] font-black text-brand uppercase tracking-widest mt-2 flex items-center gap-2">
                    @{user.username} 
                    {user.is_locked && <span className="bg-rose-500 text-white px-2 py-0.5 rounded text-[8px]">BLOCKED</span>}
                 </p>
                 <div className="mt-3 flex gap-2">
                    <span className="px-3 py-1 bg-brand-island rounded-lg text-[9px] font-bold text-brand-muted">{user.email}</span>
                    <span className="px-3 py-1 bg-brand-island rounded-lg text-[9px] font-bold text-brand-muted">{user.phone_number}</span>
                 </div>
              </div>
           </div>
           <button onClick={onClose} className="p-2 bg-brand-island hover:bg-rose-500/10 hover:text-rose-500 rounded-xl transition-all"><X className="w-5 h-5" /></button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto pr-2 no-scrollbar space-y-8">
           
           {/* Admin Controls */}
           <div className="grid grid-cols-2 gap-4">
              <button 
                onClick={handleToggleLock} 
                disabled={isPrimeTarget || loading}
                className={`p-4 rounded-3xl border flex items-center justify-center gap-3 transition-all ${user.is_locked ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/20' : 'bg-rose-500/10 border-rose-500/30 text-rose-500 hover:bg-rose-500/20'} ${loading ? 'opacity-50 cursor-wait' : ''}`}
              >
                 {loading ? <UnifiedLoader size="sm" variant={user.is_locked ? 'dark' : 'dark'} /> : user.is_locked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                 <div className="text-left">
                    <p className="text-[10px] font-black uppercase tracking-widest">{user.is_locked ? 'Unlock Access' : 'Block Access'}</p>
                    {user.is_locked && <p className="text-[8px] opacity-70 truncate max-w-[150px]">Reason: {user.lock_reason}</p>}
                 </div>
              </button>

              <button 
                onClick={handleRoleChange} 
                disabled={isPrimeTarget || loading}
                className={`p-4 rounded-3xl border flex items-center justify-center gap-3 transition-all ${user.role === 'ADMIN' ? 'bg-purple-500/10 border-purple-500/30 text-purple-500' : 'bg-brand-island border-slate-200 dark:border-white/5 text-brand-muted'} ${loading ? 'opacity-50 cursor-wait' : ''}`}
              >
                 {loading ? <UnifiedLoader size="sm" variant="dark" /> : <Shield className="w-5 h-5" />}
                 <div className="text-left">
                    <p className="text-[10px] font-black uppercase tracking-widest">{user.role === 'ADMIN' ? 'Demote to Student' : 'Promote to Admin'}</p>
                    <p className="text-[8px] opacity-70">Current: {user.role}</p>
                 </div>
              </button>
           </div>

           {/* AI Tier Management */}
           <div className="bg-brand-island p-6 rounded-[2.5rem] border border-slate-200 dark:border-white/5">
              <div className="flex items-center justify-between mb-4">
                 <h3 className="text-[10px] font-black text-brand-text uppercase tracking-[0.3em] flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-500" /> HUB-E Intelligence Tier
                 </h3>
                 {user.ai_access_status === 'PENDING' && <span className="bg-brand text-white px-2 py-1 rounded-md text-[8px] font-bold uppercase animate-pulse">Requesting Access</span>}
              </div>
              
              <div className="flex gap-2">
                 <div className={`flex-1 p-3 rounded-2xl border transition-all flex items-center gap-3 ${user.ai_tier === 'FREE' || !user.ai_tier ? 'bg-white dark:bg-white/10 border-brand shadow-sm' : 'opacity-50 grayscale border-transparent'}`}>
                    <Star className="w-5 h-5 text-slate-400" />
                    <div>
                       <p className="text-[10px] font-black uppercase">Free</p>
                       <p className="text-[8px] opacity-70">50K Tokens</p>
                    </div>
                 </div>
                 <div className={`flex-1 p-3 rounded-2xl border transition-all flex items-center gap-3 ${user.ai_tier === 'BASIC' ? 'bg-white dark:bg-white/10 border-brand shadow-sm' : 'opacity-50 grayscale border-transparent'}`}>
                    <Crown className="w-5 h-5 text-brand" />
                    <div>
                       <p className="text-[10px] font-black uppercase">Basic</p>
                       <p className="text-[8px] opacity-70">500K Tokens</p>
                    </div>
                 </div>
                 <div className={`flex-1 p-3 rounded-2xl border transition-all flex items-center gap-3 ${user.ai_tier === 'PREMIUM' ? 'bg-white dark:bg-white/10 border-brand shadow-sm' : 'opacity-50 grayscale border-transparent'}`}>
                    <Crown className="w-5 h-5 text-purple-500" />
                    <div>
                       <p className="text-[10px] font-black uppercase">Premium</p>
                       <p className="text-[8px] opacity-70">1.2M Tokens</p>
                    </div>
                 </div>
              </div>

              <select 
                 className="w-full mt-4 p-3 bg-brand-surface dark:bg-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest outline-none border border-transparent focus:border-brand transition-all text-brand-text"
                 value={user.ai_tier || 'FREE'}
                 onChange={handleTierChange}
                 disabled={loading}
              >
                 <option value="FREE">Assign: Free Tier</option>
                 <option value="BASIC">Assign: Basic (Plus)</option>
                 <option value="PREMIUM">Assign: Premium (Ultra)</option>
              </select>
           </div>

           {/* Metrics Grid */}
           <div className="space-y-4">
              <h3 className="text-[10px] font-black text-brand-muted uppercase tracking-[0.3em] flex items-center gap-2">
                 <Activity className="w-4 h-4 text-brand" /> User Telemetry
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                 <MetricCard label="Logins" value={user.login_count} onReset={() => handleResetMetric('login_count')} />
                 <MetricCard label="AI Tokens" value={user.ai_tokens_used} onReset={() => handleResetMetric('ai_tokens_used')} />
                 <MetricCard label="AI Chats" value={user.ai_chats_count} onReset={() => handleResetMetric('ai_chats_count')} />
                 <MetricCard label="Downloads" value={user.resource_downloads_count} onReset={() => handleResetMetric('resource_downloads_count')} />
                 <MetricCard label="Res Views" value={user.resource_views_count} onReset={() => handleResetMetric('resource_views_count')} />
                 <MetricCard label="AI Launches" value={user.ai_learning_hub_launches} onReset={() => handleResetMetric('ai_learning_hub_launches')} />
              </div>
           </div>

           {/* Metadata */}
           <div className="space-y-4">
              <h3 className="text-[10px] font-black text-brand-muted uppercase tracking-[0.3em] flex items-center gap-2">
                 <Database className="w-4 h-4 text-brand" /> Registry Data
              </h3>
              <div className="bg-brand-island rounded-3xl p-6 border dark:border-white/5 space-y-3">
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-brand-muted uppercase">Student No.</span>
                    <span className="text-xs font-mono font-black text-brand-text">{user.student_number}</span>
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-brand-muted uppercase">Reg No.</span>
                    <span className="text-xs font-mono font-black text-brand-text">{user.reg_number}</span>
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-brand-muted uppercase">Policy Version</span>
                    <span className="text-xs font-mono font-black text-brand-text">v{user.accepted_policy_version || 0}</span>
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-brand-muted uppercase">Retaker</span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded ${user.is_retaker ? 'bg-amber-500 text-white' : 'bg-brand/10 text-brand'}`}>{user.is_retaker ? 'YES' : 'NO'}</span>
                 </div>
              </div>
           </div>

           {/* Admin Delete Zone */}
           {!isPrimeTarget && (
              <div className="pt-4 border-t border-rose-500/20">
                 <button 
                   onClick={handleDeleteUser}
                   disabled={loading || isPrimeTarget}
                   className="w-full py-4 bg-rose-500/5 hover:bg-rose-500 border border-rose-500/20 rounded-2xl flex items-center justify-center gap-3 text-rose-500 hover:text-white transition-all group active:scale-95 disabled:opacity-50 disabled:active:scale-100"
                 >
                    {loading ? <UnifiedLoader size="sm" variant="dark" /> : <Trash2 className="w-5 h-5 group-hover:scale-110 transition-transform" />}
                    <span className="text-[10px] font-black uppercase tracking-widest">Delete Identity Node</span>
                 </button>
                 {isPrimeTarget && <p className="text-[8px] text-center text-rose-500/50 mt-2 font-black uppercase tracking-widest">System Core Protected</p>}
              </div>
           )}

        </div>
      </div>
    </div>
  );
};

const MetricCard = ({ label, value, onReset }: { label: string, value?: number, onReset: () => void }) => (
  <div className="bg-brand-island p-4 rounded-2xl border dark:border-white/5 flex flex-col justify-between group">
     <div className="flex justify-between items-start mb-2">
        <p className="text-[8px] font-black text-brand-muted uppercase tracking-widest">{label}</p>
        <button onClick={onReset} className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-rose-500/10 hover:text-rose-500 rounded"><RefreshCw className="w-3 h-3" /></button>
     </div>
     <p className="text-xl font-black text-brand-text tabular-nums">{(value || 0).toLocaleString()}</p>
  </div>
);

export default UserAdminProfileView;
