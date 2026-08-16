
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { ArrowLeft, Send, Mail, AlertCircle, CheckCircle2 } from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      // 1. Verify Identity
      const lowerEmail = email.toLowerCase().trim();
      const { data: profile, error: fetchErr } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('email', lowerEmail)
        .maybeSingle();

      if (fetchErr || !profile) {
        throw new Error('Identifier not detected in Hub registry.');
      }

      // 2. Dispatch Request
      const { error: invokeError } = await supabase.functions.invoke('send-email', {
        body: {
          to: lowerEmail,
          subject: 'Civil Hub: Credential Recovery',
          templateId: 'FORGOT_PASSWORD', 
          html: '', // Handled by backend for this specific template type
          sender: { name: 'Civil Class Hub', email: 'agaba@kelvinsunday.site' },
          redirectTo: `${window.location.origin}/reset-password`
        }
      });

      if (invokeError) throw new Error("Signal dispatch failed. Contact Admin.");

      setMessage("We've sent a password reset link to your email.");
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Registry verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white/10 backdrop-blur-[20px] rounded-[3rem] p-8 md:p-12 shadow-[20px_20px_0px_rgba(0,0,0,0.3)] border border-white/20 animate-in zoom-in-95 duration-500">
      <button onClick={() => navigate('/login')} className="mb-8 text-white/40 hover:text-emerald-400 flex items-center gap-2 transition-colors font-black text-[9px] uppercase tracking-widest">
        <ArrowLeft className="w-4 h-4" /> Back to Login
      </button>

      <div className="text-center mb-10">
        <div className="w-16 h-16 bg-emerald-600/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
          <Mail className="w-8 h-8 text-emerald-400" />
        </div>
        <h1 className="text-2xl font-black text-white tracking-tight uppercase leading-none">Reset Password</h1>
        <p className="text-white/40 font-black text-[8px] uppercase tracking-[0.4em] mt-3">Civil Class Hub</p>
      </div>

      <form onSubmit={handleReset} className="space-y-6">
        <div className="space-y-4">
          <div>
            <label className="block text-[9px] font-black text-white/40 uppercase tracking-widest mb-3 ml-1">Email Address</label>
            <input
              type="email" required
              className="w-full px-5 py-4 rounded-2xl border border-white/10 focus:ring-0 focus:border-emerald-500 outline-none bg-white/5 text-white font-bold placeholder:text-white/10 transition-all text-lg"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {error && (
            <div className="p-4 bg-rose-500/20 border-l-4 border-rose-500 rounded-2xl text-rose-400 flex items-center gap-3 animate-in shake duration-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="text-[9px] font-black uppercase tracking-widest leading-tight">{error}</span>
            </div>
          )}

          {message && (
            <div className="space-y-3 animate-in zoom-in duration-300">
              <div className="p-4 bg-emerald-500/20 border-l-4 border-emerald-500 rounded-2xl text-emerald-400 flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="text-[9px] font-black uppercase tracking-widest leading-tight">{message}</span>
              </div>
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-300 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <div className="text-[10px] font-medium leading-relaxed">
                  <p className="font-bold uppercase tracking-wider text-amber-200">Important SPAM Notice:</p>
                  <p className="text-white/80 mt-1">Please check your <span className="font-black underline text-amber-300">SPAM / Junk folder</span> if the email does not show up in your primary inbox within a few minutes.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {!message && (
          <button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-5 px-6 rounded-2xl shadow-xl flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.4em] border border-emerald-400/50 transition-all active:scale-95 disabled:opacity-50">
            {loading ? <UnifiedLoader size="sm" variant="light" /> : <>Send Reset Link <Send className="w-4 h-4" /></>}
          </button>
        )}
        
        {message && (
          <button onClick={() => navigate('/login')} className="w-full bg-white text-slate-900 font-black py-5 px-6 rounded-2xl shadow-xl flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.4em] transition-all hover:bg-slate-200">
            Back to Login
          </button>
        )}
      </form>
    </div>
  );
};

export default ForgotPassword;
