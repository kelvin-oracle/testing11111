
import React, { useState, useEffect } from 'react';
// Fix: Access Router hooks and components through any to bypass "no exported member" errors
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Save, Lock, Eye, EyeOff, Check, AlertCircle, Terminal } from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

const PasswordResetStepTwo: React.FC = () => {
  const { uid } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSession, setHasSession] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setError("Security Alert: Recovery session not detected. Access this terminal via the authorized email link.");
      setHasSession(false);
    } else {
      setHasSession(true);
      setCurrentUserEmail(session.user.email || null);
    }
  };

  const checks = {
    length: password.length >= 8,
    special: (password.match(/[!@#$%^&*(),.?":{}|<>]/g) || []).length >= 2,
    number: /\d/.test(password),
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
  };
  const isPasswordValid = Object.values(checks).every(Boolean);

  const handleFinalUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordValid || password !== confirmPassword) return;

    setLoading(true);
    setError('');

    try {
      // 1. Authenticate with the established recovery session to update password
      const { error: authError } = await supabase.auth.updateUser({ password });
      
      if (authError) throw authError;

      // 2. Dispatch Confirmation Email via Edge Function
      if (currentUserEmail) {
        await supabase.functions.invoke('send-email', {
          body: {
            to: currentUserEmail,
            subject: 'Security Alert: Password Updated',
            htmlContent: `
              <div style="font-family: Arial, sans-serif;">
                <h2 style="color: #10b981;">Password Updated</h2>
                <p>Your Civil Class Hub password has been successfully updated.</p>
                <p>If you did not authorize this change, please contact the administration immediately.</p>
                <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
              </div>
            `
          }
        });
      }

      // 3. Protocol Success
      alert('Success! Password updated. You will now be redirected to login.');
      
      // 4. Force sign out to clear recovery session and navigate to login
      await supabase.auth.signOut();
      
      // Force hard refresh to clear app state and return to login
      window.location.href = '/#/login';
      window.location.reload();
    } catch (err: any) {
      setError(err.message || 'Security protocol violation. Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white/10 backdrop-blur-[20px] rounded-[3rem] p-10 md:p-12 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] border border-white/20 animate-in zoom-in-95 duration-500">
      <div className="text-center mb-10">
        <div className="relative inline-block mb-6">
          <div className="w-20 h-20 bg-emerald-600/20 backdrop-blur-md rounded-3xl flex items-center justify-center border border-emerald-500/30 shadow-2xl">
            <Lock className="w-10 h-10 text-emerald-400" />
          </div>
          <div className="absolute -top-2 -right-2 w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center animate-pulse">
            <Terminal className="w-3 h-3 text-slate-900" />
          </div>
        </div>
        <h1 className="text-2xl font-black text-white tracking-tight uppercase leading-none">Set New Password</h1>
        <p className="text-white/60 font-black text-[8px] uppercase tracking-[0.4em] mt-3">Enter your new credentials below</p>
      </div>

      <form onSubmit={handleFinalUpdate} className="space-y-6">
        <div className="space-y-4">
          <div className="relative">
            <label className="block text-[9px] font-black text-white/40 uppercase tracking-[0.3em] mb-2 ml-1">New Password</label>
            <input
              type={showPassword ? "text" : "password"} required
              disabled={!hasSession}
              className="w-full px-5 py-4 rounded-2xl border border-white/10 focus:ring-4 focus:ring-emerald-500/20 outline-none bg-white/5 text-white font-bold placeholder:text-white/10 transition-all text-lg disabled:opacity-50"
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-[42px] text-white/30 hover:text-white transition-colors">
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>

          <div className="relative">
            <label className="block text-[9px] font-black text-white/40 uppercase tracking-[0.3em] mb-2 ml-1">Confirm Password</label>
            <input
              type="password" required
              disabled={!hasSession}
              className="w-full px-5 py-4 rounded-2xl border border-white/10 focus:ring-4 focus:ring-emerald-500/20 outline-none bg-white/5 text-white font-bold placeholder:text-white/10 transition-all text-lg disabled:opacity-50"
              placeholder="Verify password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2">
          {Object.entries({"8+ Chars": checks.length, "2+ Special": checks.special, "Number": checks.number, "Upper": checks.upper}).map(([label, met]) => (
            <div key={label} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all ${met ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400' : 'bg-white/5 border-white/10 text-white/10'}`}>
              <Check className={`w-3 h-3 ${met ? 'opacity-100' : 'opacity-0'}`} />
              <span className="text-[7px] font-black uppercase truncate tracking-widest">{label}</span>
            </div>
          ))}
        </div>

        {error && (
          <div className="p-4 bg-rose-500/20 border-l-4 border-rose-500 rounded-2xl text-rose-400 flex items-center gap-3 animate-in shake">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-[9px] font-black uppercase tracking-widest leading-tight">{error}</span>
          </div>
        )}

        <button type="submit" disabled={loading || !isPasswordValid || password !== confirmPassword || !hasSession} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-5 px-6 rounded-2xl shadow-xl flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.4em] border border-emerald-400/50 transition-all active:scale-95 disabled:opacity-30">
          {loading ? <UnifiedLoader size="sm" /> : <>Update Password <Save className="w-4 h-4" /></>}
        </button>
      </form>
      
      {!hasSession && !loading && (
        <button onClick={() => navigate('/login')} className="w-full mt-6 text-white/20 hover:text-white font-black text-[8px] uppercase tracking-[0.5em] transition-colors">
          Return to Login
        </button>
      )}
    </div>
  );
};

export default PasswordResetStepTwo;
