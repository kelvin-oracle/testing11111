
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { ShieldCheck, User, ArrowRight, AlertCircle } from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

const PasswordResetStepOne: React.FC = () => {
  const { uid } = useParams();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    if (!uid) navigate('/login');
    fetchUserMeta();
  }, [uid]);

  const fetchUserMeta = async () => {
    const { data } = await supabase.from('profiles').select('full_name').eq('id', uid).maybeSingle();
    if (data) setDisplayName(data.full_name);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const { data, error: queryErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', uid)
        .eq('username', username.toLowerCase().trim())
        .maybeSingle();

      if (queryErr || !data) {
        throw new Error('Identity verification failed. Invalid Username alias.');
      }

      navigate(`/password-reset-complete/${uid}`, { state: { verified: true } });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white/10 backdrop-blur-[25px] rounded-none p-8 md:p-12 shadow-[20px_20px_0px_rgba(0,0,0,0.3)] border border-white/20 animate-in zoom-in-95 duration-500">
      <div className="text-center mb-10">
        <div className="w-16 h-16 bg-emerald-600/20 backdrop-blur-md rounded-none flex items-center justify-center mx-auto mb-6 border border-emerald-500/30 shadow-xl">
          <ShieldCheck className="w-8 h-8 text-emerald-400" />
        </div>
        <h1 className="text-xl font-black text-white tracking-tight uppercase leading-none">Security Clearance</h1>
        <p className="text-white/40 font-black text-[8px] uppercase tracking-[0.4em] mt-3">Target: {displayName || 'User'}</p>
      </div>

      <form onSubmit={handleVerify} className="space-y-6">
        <div className="space-y-2">
          <label className="block text-[9px] font-black text-white/40 uppercase tracking-[0.3em] ml-1">Username Verification</label>
          <div className="relative">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
            <input
              type="text" required autoFocus
              className="w-full pl-12 pr-6 py-4 rounded-none border border-white/10 focus:ring-0 focus:border-emerald-500 outline-none bg-white/5 text-white font-bold placeholder:text-white/10 transition-all text-lg"
              placeholder="Enter alias..."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          {error && (
            <div className="mt-4 p-4 bg-rose-500/20 border-l-4 border-rose-500 rounded-none text-rose-400 flex items-center gap-3 animate-in shake">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="text-[9px] font-black uppercase tracking-widest leading-tight">{error}</span>
            </div>
          )}
        </div>

        <button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-5 px-6 rounded-none shadow-xl flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.4em] border border-emerald-400/50 transition-all active:scale-95 disabled:opacity-50">
          {loading ? <UnifiedLoader size="sm" /> : <>AUTHORIZE IDENTITY <ArrowRight className="w-4 h-4" /></>}
        </button>

        <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-none text-amber-200 text-[9px] leading-relaxed">
          <p className="font-bold uppercase tracking-wider text-amber-300">Didn't receive your email link?</p>
          <p className="text-white/70 mt-0.5">Always verify your <span className="text-amber-300 font-bold underline">SPAM or Junk folder</span> for recovery dispatch signals.</p>
        </div>
      </form>
    </div>
  );
};

export default PasswordResetStepOne;
