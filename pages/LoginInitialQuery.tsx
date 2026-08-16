
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { ArrowRight, AlertCircle, HardHat } from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

const LoginInitialQuery: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier) return;

    const lowerId = identifier.toLowerCase().trim();
    setLoading(true);
    setError('');

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('email, profile_picture, full_name, username')
        .or(`email.eq."${lowerId}",username.eq."${lowerId}"`)
        .maybeSingle();

      if (profile) {
        navigate('/login/password', { 
          state: { 
            email: profile.email, 
            fullName: profile.full_name,
            profilePicture: profile.profile_picture 
          } 
        });
        return;
      }
      setError('Account not found. Please check your email or Sign Up.');
    } catch (err) { setError('Connection error. Try again later.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="w-full max-w-md bg-white/10 backdrop-blur-[20px] rounded-[3rem] p-10 md:p-12 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] border border-white/20 animate-in fade-in slide-in-from-bottom-8 duration-700">
      <div className="mb-10 text-center md:text-left">
        <div className="md:hidden flex justify-center mb-6">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-lg text-white animate-hub-fade">
            <HardHat className="w-8 h-8" />
          </div>
        </div>
        <h1 className="text-3xl font-black text-white mb-2 tracking-tight">Welcome Back</h1>
        <p className="text-white/60 font-black uppercase text-[10px] tracking-widest">Sign in to continue</p>
      </div>

      <form onSubmit={handleProceed} className="space-y-8">
        <div className="relative">
          <label className="block text-[10px] font-black text-white/50 mb-3 uppercase tracking-[0.2em] ml-1">Email Address</label>
          <input
            type="text" required autoFocus
            className="w-full px-6 py-5 rounded-2xl border border-white/10 focus:ring-4 focus:ring-emerald-500/20 outline-none bg-white/10 text-white text-lg font-bold placeholder:text-white/20 transition-all"
            placeholder="name@example.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
          {error && (
            <div className="mt-4 p-4 bg-rose-500/80 backdrop-blur-md border border-rose-400 rounded-2xl flex items-start gap-3 text-sm text-white animate-in zoom-in-95 duration-200">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="font-bold leading-tight">{error}</span>
            </div>
          )}
        </div>
        <div className="flex justify-end px-1">
          <Link to="/forgot-password" className="text-[10px] font-black text-white/40 hover:text-emerald-400 uppercase tracking-widest transition-colors">Forgot Password?</Link>
        </div>
        <button type="submit" disabled={loading} className="group w-full bg-emerald-600 text-white font-black py-5 rounded-2xl shadow-2xl transition-all flex items-center justify-center gap-3 text-sm uppercase tracking-[0.2em] active:scale-95 border border-emerald-400/50">
          {loading ? <UnifiedLoader size="sm" /> : <>Next <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" /></>}
        </button>
      </form>

      <div className="mt-12 pt-10 border-t border-white/5 text-center">
        <p className="text-white/50 text-xs font-bold uppercase tracking-widest">
          Need An Account? <Link to="/signup" className="text-emerald-400 font-black hover:underline underline-offset-4">Sign Up</Link>
        </p>
      </div>
    </div>
  );
};

export default LoginInitialQuery;
