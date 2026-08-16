
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { UserPlus, ArrowRight, ClipboardCheck, Mail, X, User, Hash, MessageSquare, AlertTriangle, ShieldAlert, CheckCircle2 } from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { notifyApplicationReceived, notifyAppealReceived } from '../services/emailService';

const SignUpStepOne: React.FC = () => {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'IDLE' | 'NOT_FOUND' | 'REVIEW_REQUIRED' | 'PROFILE_EXISTS'>('IDLE');
  
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showAppealModal, setShowAppealModal] = useState(false);
  
  const [requestForm, setRequestForm] = useState({ fullName: '', regNumber: '', studentNumber: '', notes: '' });
  const [appealText, setAppealText] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [isCheckingUser, setIsCheckingUser] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const checkUser = async () => {
      if (username.length < 3) {
        setUsernameAvailable(null);
        return;
      }
      setIsCheckingUser(true);
      const { data } = await supabase.from('profiles').select('id').eq('username', username.toLowerCase().trim()).maybeSingle();
      setUsernameAvailable(!data);
      setIsCheckingUser(false);
    };

    const timer = setTimeout(checkUser, 600);
    return () => clearTimeout(timer);
  }, [username]);

  const countWords = (str: string) => str.trim().split(/\s+/).filter(w => w.length > 0).length;

  const handleProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (usernameAvailable === false) return; 
    
    setLoading(true);
    setStatus('IDLE');
    const cleanEmail = email.toLowerCase().trim();

    try {
      const { data: profile } = await supabase.from('profiles').select('id').eq('email', cleanEmail).maybeSingle();
      if (profile) {
        setStatus('PROFILE_EXISTS');
        setLoading(false);
        return;
      }

      const { data: blacklisted } = await supabase.from('blacklisted_emails').select('reason').eq('email', cleanEmail).maybeSingle();
      if (blacklisted) {
        setStatus('REVIEW_REQUIRED');
        setLoading(false);
        return;
      }

      const { data: allowed } = await supabase.from('allowed_users').select('email').eq('email', cleanEmail).maybeSingle();
      if (allowed) {
        navigate('/signup/complete', { state: { email: cleanEmail, username } });
        return;
      }

      setStatus('NOT_FOUND');

    } catch (err) { console.error('SignUp logic error:', err); }
    finally { setLoading(false); }
  };

  const handleDetailedRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreedToTerms) return alert("You must accept the Terms & Conditions.");
    const wordCount = countWords(requestForm.notes);
    if (wordCount < 20 || wordCount > 100) return alert("Justification notes must be between 20 and 100 words.");

    setLoading(true);
    try {
      const { error } = await supabase.from('approvals').insert([{ 
        email: email.toLowerCase().trim(), 
        username: username.toLowerCase().trim(),
        full_name: requestForm.fullName,
        reg_number: requestForm.regNumber,
        student_number: requestForm.studentNumber,
        notes: requestForm.notes,
        status: 'PENDING' 
      }]);
      
      if (error) throw error;

      const { data: admins } = await supabase.from('profiles').select('id').eq('role', 'ADMIN');
      if (admins && admins.length > 0) {
        const adminNotifications = admins.map(admin => ({
          user_id: admin.id, 
          title: 'New Access Application',
          body: `${requestForm.fullName} (${requestForm.studentNumber}) is requesting Hub authorization.`,
          type: 'ADMIN',
          link: `/approvals`
        }));
        await supabase.from('user_notifications').insert(adminNotifications);
      }

      await notifyApplicationReceived(email.toLowerCase().trim(), requestForm.fullName);

      setShowRequestModal(false);
      alert("Application Submitted. Check your email for confirmation.");
      navigate('/login');
    } catch (err: any) { alert(err.message || 'Request failed.'); }
    finally { setLoading(false); }
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const wordCount = countWords(appealText);
    if (wordCount < 20 || wordCount > 100) return alert("Appeal justification must be between 20 and 100 words.");

    setLoading(true);
    try {
      const { error } = await supabase.from('appeals').insert([{
        email: email.toLowerCase().trim(),
        appeal_text: appealText,
        status: 'PENDING'
      }]);

      if (error) throw error;

      await notifyAppealReceived(email.toLowerCase().trim());

      setShowAppealModal(false);
      alert("Appeal lodged successfully. The administration will review your case.");
      setStatus('IDLE');
    } catch (err: any) {
      alert(`Appeal Failure: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full bg-white/10 backdrop-blur-[20px] rounded-[3rem] shadow-2xl overflow-hidden border border-white/20 animate-in fade-in slide-in-from-bottom-8 duration-500">
      
      <div className="bg-white/5 p-8 text-white border-b border-white/10 relative">
        <div className="absolute top-0 left-0 h-1 bg-emerald-500 transition-all duration-1000" style={{ width: '33%' }}></div>
        <h1 className="text-2xl font-black tracking-tight uppercase leading-none">Create Account</h1>
        <p className="text-white/40 font-black text-[9px] uppercase tracking-[0.3em] mt-2">Step 1 of 3: Verification</p>
      </div>

      <div className="p-10">
        {status === 'PROFILE_EXISTS' ? (
           <div className="text-center animate-in zoom-in-95">
              <div className="w-16 h-16 bg-amber-500/20 text-amber-400 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-amber-500/30">
                 <User className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-black text-white mb-3 uppercase tracking-tight">Email Already Registered</h2>
              <p className="text-white/60 mb-8 text-xs leading-relaxed font-bold">This email is already registered in the Hub. Please log in to access your terminal.</p>
              <Link to="/login" className="block w-full bg-emerald-600 text-white font-black py-4 px-6 rounded-2xl uppercase tracking-widest text-[10px] text-center shadow-xl transition-all hover:bg-emerald-500">Log In</Link>
              <button onClick={() => setStatus('IDLE')} className="mt-6 text-white/30 font-black text-[10px] hover:text-white uppercase tracking-widest block mx-auto">Use Different ID</button>
           </div>
        ) : status === 'REVIEW_REQUIRED' ? (
           <div className="text-center animate-in zoom-in-95">
              <div className="w-16 h-16 bg-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-rose-500/30">
                 <ShieldAlert className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-black text-white mb-3 uppercase tracking-tight">Access Restricted</h2>
              <p className="text-white/60 mb-8 text-xs leading-relaxed font-bold">This account has been restricted. You must submit a formal appeal to regain access.</p>
              <button onClick={() => setShowAppealModal(true)} className="w-full bg-rose-600 text-white font-black py-4 px-6 rounded-2xl shadow-xl uppercase tracking-widest text-[10px] active:scale-95 transition-all">Request Review</button>
              <button onClick={() => setStatus('IDLE')} className="mt-6 text-white/30 font-black text-[10px] hover:text-white uppercase tracking-widest block mx-auto">Cancel</button>
           </div>
        ) : status === 'NOT_FOUND' ? (
          <div className="text-center animate-in zoom-in-95 duration-300">
            <div className="w-16 h-16 bg-sky-500/20 text-sky-400 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-sky-500/30">
              <ClipboardCheck className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-black text-white mb-3">Approval Required</h2>
            <p className="text-white/60 mb-8 text-xs leading-relaxed font-bold">This email <span className="text-sky-400 font-black">{email}</span> is not yet approved.</p>
            <button onClick={() => setShowRequestModal(true)} className="w-full bg-sky-600 text-white font-black py-4 px-6 rounded-2xl shadow-xl uppercase tracking-widest text-[10px] active:scale-95 transition-all hover:bg-sky-500">Request Approval</button>
            <button onClick={() => setStatus('IDLE')} className="mt-6 text-white/30 font-black text-[10px] hover:text-white uppercase tracking-widest block mx-auto">Try Different ID</button>
          </div>
        ) : (
          <>
            <form onSubmit={handleProceed} className="space-y-8">
              <div className="space-y-6">
                <div>
                  <label className="block text-[9px] font-black text-white/40 uppercase tracking-[0.3em] mb-3 ml-1">Academic Email</label>
                  <input
                    type="email" required
                    className="w-full px-5 py-4 rounded-2xl border border-white/10 focus:ring-4 focus:ring-emerald-500/20 outline-none bg-white/10 text-white font-bold placeholder:text-white/20 transition-all"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-[9px] font-black text-white/40 uppercase tracking-[0.3em] mb-3 ml-1">Desired Username</label>
                  <div className="relative">
                    <input
                      type="text" required
                      className={`w-full pl-5 pr-12 py-4 rounded-2xl border bg-white/10 text-white font-bold outline-none transition-all placeholder:text-white/20 ${usernameAvailable === false ? 'border-rose-500 focus:ring-4 focus:ring-rose-500/20' : 'border-white/10 focus:ring-4 focus:ring-emerald-500/20'}`}
                      placeholder="e.g. Oracle"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center">
                       {isCheckingUser ? (
                         <UnifiedLoader size="sm" />
                       ) : usernameAvailable === true && username.length > 2 ? (
                         <CheckCircle2 className="w-5 h-5 text-emerald-400 animate-in zoom-in" />
                       ) : usernameAvailable === false ? (
                         <X className="w-5 h-5 text-rose-500 animate-in zoom-in" />
                       ) : null}
                    </div>
                  </div>
                  {usernameAvailable === false && (
                    <p className="text-[9px] font-bold text-rose-400 mt-2 ml-1 uppercase tracking-wider animate-in slide-in-from-top-1">Username Unavailable</p>
                  )}
                </div>
              </div>

              <button type="submit" disabled={loading || !usernameAvailable} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-5 px-6 rounded-2xl shadow-xl flex items-center justify-center gap-3 text-[10px] uppercase tracking-widest border border-emerald-400/50 transition-all active:scale-95 disabled:opacity-50 disabled:grayscale">
                {loading ? <UnifiedLoader size="sm" /> : <>Continue <ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>
            <div className="mt-10 pt-8 border-t border-white/5 text-center">
              <Link to="/login" className="text-white/40 hover:text-white font-black text-[10px] uppercase tracking-[0.2em] transition-all">Back to Login</Link>
            </div>
          </>
        )}
      </div>

      {/* Access Request Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md" onClick={() => setShowRequestModal(false)}></div>
          <div className="bg-white rounded-[3rem] w-full max-w-lg p-10 relative shadow-2xl animate-in zoom-in duration-200">
             <div className="flex items-center justify-between mb-8">
               <h2 className="text-2xl font-black text-slate-900 tracking-tight">Request Access</h2>
               <button onClick={() => setShowRequestModal(false)} className="p-2 hover:bg-slate-50 rounded-xl"><X className="w-6 h-6 text-slate-400" /></button>
             </div>
             <form onSubmit={handleDetailedRequest} className="space-y-4">
               <div className="grid grid-cols-2 gap-4">
                 <div className="col-span-2 relative">
                   <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                   <input required className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-sm" placeholder="Full Official Name" value={requestForm.fullName} onChange={e => setRequestForm({...requestForm, fullName: e.target.value})} />
                 </div>
                 <div className="relative">
                   <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                   <input required className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-sm" placeholder="Reg Number" value={requestForm.regNumber} onChange={e => setRequestForm({...requestForm, regNumber: e.target.value})} />
                 </div>
                 <div className="relative">
                   <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                   <input required className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-sm" placeholder="Student No." value={requestForm.studentNumber} onChange={e => setRequestForm({...requestForm, studentNumber: e.target.value})} />
                 </div>
                 <div className="col-span-2 relative">
                   <MessageSquare className="absolute left-4 top-4 w-4 h-4 text-slate-300" />
                   <textarea 
                     rows={3} 
                     className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-medium text-sm resize-none" 
                     placeholder="Reason for joining (e.g., Civil Eng Student)" 
                     value={requestForm.notes} 
                     onChange={e => setRequestForm({...requestForm, notes: e.target.value})} 
                   />
                   <div className={`text-right text-[10px] font-bold mt-1 ${countWords(requestForm.notes) < 20 || countWords(requestForm.notes) > 100 ? 'text-rose-500' : 'text-emerald-500'}`}>
                      {countWords(requestForm.notes)} / 100 words
                   </div>
                 </div>
               </div>
               
               <div className="flex items-center gap-3 py-2 cursor-pointer" onClick={() => setAgreedToTerms(!agreedToTerms)}>
                  <div className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-all ${agreedToTerms ? 'bg-sky-600 border-sky-600 text-white' : 'border-slate-300 text-transparent'}`}>
                     <ArrowRight className="w-3 h-3" />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">I accept the Terms & Conditions</span>
               </div>

               <button type="submit" disabled={loading} className="w-full py-5 bg-sky-600 text-white font-black rounded-2xl shadow-xl uppercase tracking-widest text-[10px] active:scale-95 transition-all disabled:opacity-50">Submit Application</button>
             </form>
          </div>
        </div>
      )}

      {/* Appeal Modal */}
      {showAppealModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-rose-950/80 backdrop-blur-md" onClick={() => setShowAppealModal(false)}></div>
          <div className="bg-white rounded-[3rem] w-full max-w-lg p-10 relative shadow-2xl animate-in zoom-in duration-200 border-4 border-rose-500">
             <div className="flex items-center justify-between mb-8">
               <div>
                  <h2 className="text-2xl font-black text-rose-600 tracking-tight uppercase">Submit Appeal</h2>
                  <p className="text-[10px] font-black text-rose-400 uppercase tracking-[0.2em] mt-1">Review Request Protocol</p>
               </div>
               <button onClick={() => setShowAppealModal(false)} className="p-2 hover:bg-rose-50 rounded-xl text-rose-300 hover:text-rose-500"><X className="w-6 h-6" /></button>
             </div>
             <form onSubmit={handleAppealSubmit} className="space-y-6">
                <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl">
                   <p className="text-xs font-bold text-rose-800 leading-relaxed">
                      Your identity has been flagged. To restore access, verify your student credentials and provide a justification for unblocking.
                   </p>
                </div>
                <div>
                   <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">Appeal Justification</label>
                   <textarea 
                     rows={5} 
                     className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-medium text-sm resize-none focus:ring-4 focus:ring-rose-100" 
                     placeholder="Explain why your access should be restored... (20-100 words)" 
                     value={appealText} 
                     onChange={e => setAppealText(e.target.value)} 
                   />
                   <div className={`text-right text-[10px] font-bold mt-1 ${countWords(appealText) < 20 || countWords(appealText) > 100 ? 'text-rose-500' : 'text-emerald-500'}`}>
                      {countWords(appealText)} / 100 words
                   </div>
                </div>
                <button type="submit" disabled={loading} className="w-full py-5 bg-rose-600 text-white font-black rounded-2xl shadow-xl uppercase tracking-widest text-[10px] active:scale-95 transition-all disabled:opacity-50">Lodge Appeal</button>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SignUpStepOne;
