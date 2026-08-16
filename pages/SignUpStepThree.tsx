
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { ArrowLeft, Save, Eye, EyeOff, Check, X, AlertCircle, Fingerprint, Mail } from 'lucide-react';
import PolicyViewer from '../components/PolicyViewer';
import UnifiedLoader from '../components/UnifiedLoader';

const SignUpStepThree: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const prevData = location.state || {};

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [agreedToPolicies, setAgreedToPolicies] = useState(false);
  const [emailOptIn, setEmailOptIn] = useState(true);
  const [showPolicyModal, setShowPolicyModal] = useState<'PRIVACY' | 'TERMS' | null>(null);
  const [policyContent, setPolicyContent] = useState({ privacy: '', terms: '' });
  const [systemVersion, setSystemVersion] = useState(1);

  // Strict Password Matrix
  const checks = {
    length: password.length >= 8,
    special: (password.match(/[!@#$%^&*(),.?":{}|<>]/g) || []).length >= 1,
    number: /\d/.test(password),
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
    match: password === confirmPassword && password.length > 0
  };
  const isPasswordValid = Object.values(checks).every(Boolean);

  const isFormComplete = isPasswordValid && agreedToPolicies;

  // Guard: Redirect if no email present (Warning fix)
  useEffect(() => {
    if (!prevData.email) {
      navigate('/signup', { replace: true });
    } else {
      fetchPolicies();
    }
  }, [prevData.email, navigate]);

  const fetchPolicies = async () => {
    const { data } = await supabase.from('system_settings').select('*').in('key', ['privacy_policy_text', 'terms_text', 'policy_version']);
    if (data) {
      setPolicyContent({
        privacy: data.find(s => s.key === 'privacy_policy_text')?.value || '',
        terms: data.find(s => s.key === 'terms_text')?.value || ''
      });
      const ver = data.find(s => s.key === 'policy_version')?.value;
      if (ver) setSystemVersion(parseInt(ver));
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormComplete) return;

    setLoading(true);
    setError('');

    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({ 
        email: prevData.email, 
        password: password,
        options: {
          data: {
            full_name: prevData.fullName,
            username: prevData.username.toLowerCase().trim()
          }
        }
      });

      if (authError) throw authError;

      if (authData.user) {
        const { error: profileError } = await supabase.from('profiles').upsert([{
          id: authData.user.id,
          email: prevData.email,
          username: prevData.username.toLowerCase().trim(),
          full_name: prevData.fullName,
          student_number: prevData.studentNumber,
          reg_number: prevData.regNumber,
          phone_number: prevData.phone,
          is_retaker: prevData.isRetaker,
          retake_courses: prevData.retakeCourses,
          profile_picture: prevData.profilePic,
          role: 'STUDENT',
          theme_color: '#10b981',
          is_high_contrast: false,
          accepted_policy_version: systemVersion,
          updated_at: new Date().toISOString(),
          login_count: 1,
          ai_chats_count: 0,
          ai_tokens_used: 0,
          resource_views_count: 0,
          resource_downloads_count: 0
        }], { onConflict: 'id' });

        if (profileError) throw new Error("Account creation failed");

        // Email Opt-In Registration
        const { error: mailingError } = await supabase.from('mailing_list').insert([{ 
          user_id: authData.user.id, 
          email: prevData.email, 
          is_subscribed: emailOptIn 
        }]);

        if (mailingError) console.error("Mailing list registration failed:", mailingError);
        
        // GUARD RAIL: Sign out immediately to prevent auto-login loop and force fresh auth
        await supabase.auth.signOut();
        
        // Redirect to Login
        window.location.href = '/login';
      }
    } catch (err: any) { 
      setError(err.message || "Could not activate account.");
      setLoading(false); 
    }
  };

  // If email missing, don't render content
  if (!prevData.email) return null;

  return (
    <div className="max-w-md w-full bg-white/10 backdrop-blur-[20px] rounded-[3rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20 animate-in fade-in zoom-in-95 duration-500">
      <div className="p-8 border-b border-white/10 flex items-center justify-between relative">
        <div className="absolute top-0 left-0 h-1 bg-emerald-500 transition-all duration-1000" style={{ width: '100%' }}></div>
        <div>
          <h1 className="text-xl font-black text-white tracking-tight uppercase leading-none">Create Account</h1>
          <p className="text-white/40 text-[9px] font-black uppercase tracking-[0.3em] mt-1">Step 3 of 3: Security</p>
        </div>
        <button onClick={() => navigate(-1)} className="text-white/20 hover:text-white transition-colors p-2 bg-white/5 rounded-xl"><ArrowLeft className="w-4 h-4" /></button>
      </div>

      <form onSubmit={handleFinalSubmit} className="p-8 space-y-6">
        
        <div className="space-y-4">
           <div className="space-y-1">
             <label className="text-[9px] font-black text-white/40 uppercase tracking-widest ml-2">Create Password</label>
             <div className="relative">
               <input type={showPassword ? "text" : "password"} required className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-bold outline-none focus:border-emerald-500 focus:bg-white/10 text-sm transition-all placeholder:text-white/10 pr-10" placeholder="Input Desired Password" value={password} onChange={e => setPassword(e.target.value)} />
               <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/20 hover:text-white transition-colors">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
             </div>
           </div>
           
           <div className="space-y-1">
             <label className="text-[9px] font-black text-white/40 uppercase tracking-widest ml-2">Confirm Password</label>
             <input type="password" required className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-bold outline-none focus:border-emerald-500 focus:bg-white/10 text-sm transition-all placeholder:text-white/10" placeholder="Confirm Password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
           </div>

           {/* Compact Password Checklist */}
           <div className="grid grid-cols-2 gap-2 pt-2">
              <CheckBadge label="8+ Chars" met={checks.length} />
              <CheckBadge label="1+ Symbol" met={checks.special} />
              <CheckBadge label="1+ Number" met={checks.number} />
              <CheckBadge label="Uppercase" met={checks.upper} />
              <CheckBadge label="Lowercase" met={checks.lower} />
              <CheckBadge label="Match" met={checks.match} />
           </div>
        </div>

        {/* Compliance Section */}
        <div className={`p-4 rounded-2xl border transition-all flex items-start gap-3 ${agreedToPolicies ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-white/5 border-white/10'}`}>
           <div onClick={() => setAgreedToPolicies(!agreedToPolicies)} className={`shrink-0 w-5 h-5 rounded-lg border-2 cursor-pointer flex items-center justify-center transition-all mt-0.5 ${agreedToPolicies ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-white/30 hover:border-white text-transparent'}`}>
              <Check className="w-3 h-3" />
           </div>
           <div className="text-[10px] text-white/70 leading-relaxed font-bold">
              I agree to the Registry's{' '}
              <button type="button" onClick={() => setShowPolicyModal('PRIVACY')} className="text-emerald-400 hover:underline">Privacy Policy</button>
              {' '}and{' '}
              <button type="button" onClick={() => setShowPolicyModal('TERMS')} className="text-emerald-400 hover:underline">Terms</button>.
           </div>
        </div>

        {/* Email Opt-In */}
        <div className={`p-4 rounded-2xl border transition-all flex items-start gap-3 ${emailOptIn ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-white/5 border-white/10'}`}>
           <div onClick={() => setEmailOptIn(!emailOptIn)} className={`shrink-0 w-5 h-5 rounded-lg border-2 cursor-pointer flex items-center justify-center transition-all mt-0.5 ${emailOptIn ? 'bg-indigo-500 border-indigo-500 text-white' : 'border-white/30 hover:border-white text-transparent'}`}>
              <Check className="w-3 h-3" />
           </div>
           <div className="text-[10px] text-white/70 leading-relaxed font-bold flex items-center gap-2">
              <Mail className="w-3 h-3 text-indigo-400" />
              Receive assignments and class alerts via email.
           </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-500/20 border-l-4 border-rose-500 text-rose-400 flex items-center justify-center gap-3 text-[9px] font-black uppercase rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <button 
          type="submit" 
          disabled={loading || !isFormComplete} 
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-5 rounded-2xl shadow-xl transition-all flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.4em] active:scale-95 disabled:opacity-30 disabled:grayscale border border-emerald-400/50"
        >
          {loading ? <UnifiedLoader size="sm" variant="light" /> : <>Create Account <Save className="w-4 h-4" /></>}
        </button>
      </form>

      {/* Policy Overlay */}
      {showPolicyModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
           <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={() => setShowPolicyModal(null)}></div>
           <div className="bg-slate-900 rounded-[3rem] w-full max-w-xl p-8 relative shadow-2xl animate-in zoom-in-95 border border-white/10 flex flex-col max-h-[85vh]">
              <div className="flex items-center justify-between mb-6 shrink-0">
                 <h2 className="text-xl font-black text-white uppercase tracking-tight">{showPolicyModal === 'PRIVACY' ? 'Privacy Policy' : 'Terms & Conditions'}</h2>
                 <button onClick={() => setShowPolicyModal(null)} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-all text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex-1 overflow-y-auto pr-4 text-white/80 custom-scrollbar">
                 <PolicyViewer content={showPolicyModal === 'PRIVACY' ? policyContent.privacy : policyContent.terms} />
              </div>
              <div className="pt-6 mt-6 border-t border-white/10 flex justify-end shrink-0">
                 <button onClick={() => { setAgreedToPolicies(true); setShowPolicyModal(null); }} className="px-6 py-3 bg-emerald-600 text-white font-black rounded-xl uppercase tracking-widest text-[9px] shadow-lg active:scale-95 transition-all">
                    I Agree
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const CheckBadge = ({ label, met }: { label: string; met: boolean }) => (
  <div className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all ${met ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400' : 'bg-white/5 border-white/5 text-white/10'}`}>
     <Check className={`w-2.5 h-2.5 ${met ? 'opacity-100' : 'opacity-0'}`} />
     <span className="text-[7px] font-black uppercase tracking-widest truncate">{label}</span>
  </div>
);

export default SignUpStepThree;
