
import React, { useState, useEffect } from 'react';
// Fix: Access Router hooks and components through any to bypass "no exported member" errors
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { ArrowLeft, Lock, ArrowRight, Eye, EyeOff, ShieldAlert, LogOut } from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

const PasswordConfirmation: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const uidParam = searchParams.get('uid');
  const modeParam = searchParams.get('mode');

  const { email, fullName, profilePicture } = location.state || {};

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Locked State
  const [isLocked, setIsLocked] = useState(false);
  const [lockReason, setLockReason] = useState('');
  const [appealText, setAppealText] = useState('');
  const [appealSent, setAppealSent] = useState(false);
  
  const [fetchedProfile, setFetchedProfile] = useState<any>(null);

  useEffect(() => {
    // Deep Link Handling: Immediate Lock State for Appeal Mode
    if (modeParam === 'appeal') {
      setIsLocked(true);
      setLockReason('Refer to Email Notification');
    }

    if (uidParam) {
      fetchProfileById(uidParam);
    } else if (!email) {
      navigate('/login'); 
    }
  }, [uidParam, email, modeParam]);

  const fetchProfileById = async (id: string) => {
    setLoading(true);
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (data) {
      setFetchedProfile(data);
      // If DB explicitly says locked, update reason to specific DB reason
      if (data.is_locked) {
        setIsLocked(true);
        setLockReason(data.lock_reason || 'Administrative Action');
      }
    }
    setLoading(false);
  };

  const activeEmail = email || fetchedProfile?.email;
  const activeName = fullName || fetchedProfile?.full_name;
  const activePic = profilePicture || fetchedProfile?.profile_picture;

  if (!activeEmail && !loading) return null;

  const countWords = (str: string) => str.trim().split(/\s+/).filter(w => w.length > 0).length;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { data, error: authError } = await supabase.auth.signInWithPassword({ email: activeEmail, password });
    
    if (authError) { 
      setError('Invalid credentials. Access denied.'); 
      setLoading(false); 
      return;
    }

    // Check Lock Status
    if (data.user) {
      const { data: profile } = await supabase.from('profiles').select('is_locked, lock_reason').eq('id', data.user.id).single();
      if (profile?.is_locked) {
        setIsLocked(true);
        setLockReason(profile.lock_reason || 'Security Violation');
        setLoading(false);
        return;
      }
    }

    navigate('/');
  };

  const handleAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const words = countWords(appealText);
    if (words < 20 || words > 200) return alert("Appeal must be between 20 and 200 words.");

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      // If user not logged in but we have uid param, we use that for reference
      const userId = user?.id || uidParam;
      
      if (activeEmail) {
        await supabase.from('appeals').insert([{
          user_id: userId,
          email: activeEmail,
          appeal_text: appealText,
          status: 'PENDING'
        }]);
        setAppealSent(true);
        await supabase.auth.signOut();
      }
    } catch (err) { alert("Appeal Failed"); }
    finally { setLoading(false); }
  };

  if (isLocked) {
    return (
      <div className="w-full max-w-lg bg-rose-950/40 backdrop-blur-[20px] rounded-[3rem] p-10 shadow-[0_25px_50px_-12px_rgba(225,29,72,0.5)] border border-rose-500/30 animate-in zoom-in-95 duration-500">
         <div className="text-center mb-8">
            <div className="w-20 h-20 bg-rose-600 text-white rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-2xl animate-pulse">
               <ShieldAlert className="w-10 h-10" />
            </div>
            <h1 className="text-2xl font-black text-white uppercase tracking-tight">Account Locked</h1>
            <p className="text-rose-300 font-bold uppercase text-[10px] tracking-widest mt-2">Access Denied by Administrator</p>
         </div>

         {!appealSent ? (
           <div className="space-y-6">
              <div className="bg-rose-500/10 border border-rose-500/20 p-6 rounded-2xl">
                 <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-2">Reason for Block</p>
                 <p className="text-sm font-medium text-white italic">"{lockReason}"</p>
              </div>
              
              <form onSubmit={handleAppeal} className="space-y-4">
                 <div>
                    <label className="text-[9px] font-black text-white/50 uppercase tracking-widest ml-1 mb-2 block">Submit Appeal Justification</label>
                    <textarea 
                      rows={5}
                      className="w-full p-5 bg-black/20 border border-rose-500/20 rounded-2xl text-white text-sm outline-none focus:ring-4 focus:ring-rose-500/30 resize-none"
                      placeholder="Explain why your access should be restored (20-200 words)..."
                      value={appealText}
                      onChange={e => setAppealText(e.target.value)}
                    />
                    <div className={`text-right text-[9px] font-bold mt-1 ${countWords(appealText) < 20 || countWords(appealText) > 200 ? 'text-rose-400' : 'text-emerald-400'}`}>
                       {countWords(appealText)} / 200 words
                    </div>
                 </div>
                 <button type="submit" disabled={loading} className="w-full bg-white text-rose-900 font-black py-4 rounded-2xl uppercase tracking-widest text-[10px] shadow-xl hover:bg-rose-50 transition-all">Submit Appeal</button>
              </form>
           </div>
         ) : (
           <div className="text-center py-10 space-y-4">
              <p className="text-lg font-bold text-white">Appeal Submitted.</p>
              <p className="text-xs text-white/60 max-w-xs mx-auto">Your case has been forwarded to the administration. You will be notified via email.</p>
           </div>
         )}

         <button onClick={() => { supabase.auth.signOut(); window.location.href = '/login'; }} className="w-full mt-6 py-4 flex items-center justify-center gap-2 text-rose-400 hover:text-white font-black text-[10px] uppercase tracking-widest transition-colors">
            <LogOut className="w-4 h-4" /> Log Out
         </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md bg-white/10 backdrop-blur-[20px] rounded-[3rem] p-12 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] border border-white/20 animate-in zoom-in-95 duration-500">
      <button onClick={() => navigate('/login')} className="mb-8 text-white/40 hover:text-emerald-400 flex items-center gap-2 transition-colors font-black text-[9px] uppercase tracking-[0.3em]"><ArrowLeft className="w-4 h-4" /> Switch Account</button>

      <div className="text-center mb-10">
        <div className="relative inline-block mb-8">
          <img src={activePic || `https://picsum.photos/seed/${activeEmail}/200`} className="w-32 h-32 rounded-[3rem] object-cover border-4 border-white shadow-2xl bg-white" alt="" />
          <div className="absolute -bottom-2 -right-2 bg-emerald-50 text-white p-3 rounded-2xl border-4 border-white shadow-xl"><Lock className="w-5 h-5" /></div>
        </div>
        <h1 className="text-2xl font-black text-white mb-1 tracking-tight leading-tight">Verify Password</h1>
        <h2 className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em] mt-3">{activeName || activeEmail?.split('@')[0]}</h2>
      </div>

      <form onSubmit={handleLogin} className="space-y-8">
        <div className="relative">
          <label className="block text-[10px] font-black text-white/40 uppercase tracking-[0.4em] mb-4 ml-1">Password</label>
          <div className="relative">
            <input 
              type={showPassword ? "text" : "password"} 
              required autoFocus 
              className="w-full px-6 py-5 rounded-2xl border border-white/10 outline-none bg-white/10 text-left text-xl font-bold text-white transition-all focus:ring-4 focus:ring-emerald-500/20 placeholder:text-white/10" 
              placeholder="Enter your password"
              value={password} 
              onChange={e => setPassword(e.target.value)} 
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-6 top-1/2 -translate-y-1/2 text-white/30 hover:text-white transition-colors">{showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>
          </div>
          {error && <p className="mt-6 text-[10px] text-white text-center font-black uppercase tracking-widest bg-rose-500/80 py-3 rounded-2xl border border-rose-400 animate-in shake duration-300">{error}</p>}
        </div>
        <button type="submit" disabled={loading} className="w-full bg-emerald-600 text-white font-black py-5 rounded-[2rem] shadow-2xl transition-all flex items-center justify-center gap-4 text-xs uppercase tracking-widest active:scale-95 border border-emerald-400/50">
          {loading ? <UnifiedLoader size="sm" /> : <>Sign In <ArrowRight className="w-6 h-6" /></>}
        </button>
      </form>
    </div>
  );
};

export default PasswordConfirmation;
