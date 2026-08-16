
import React, { useState, useEffect, useRef } from 'react';
// Fix: Access Router hooks and components through any to bypass "no exported member" errors
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { ArrowLeft, ArrowRight, Camera, User, CheckCircle2 } from 'lucide-react';
import { CourseUnit } from '../types';
import UnifiedLoader from '../components/UnifiedLoader';

const SignUpStepTwo: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Safe destructuring with default empty object to prevent crashes
  const state = location.state || {};
  const email = state.email;
  const initialUsername = state.username;

  const [formData, setFormData] = useState({
    fullName: '',
    username: initialUsername || '',
    studentNumber: '',
    regNumber: '',
    phone: '',
    isRetaker: false,
    retakeCourses: [] as string[]
  });

  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [loading, setLoading] = useState(false); // Added loading state for potential async checks
  
  // Guard: Redirect if no email present (Warning fix)
  useEffect(() => {
    if (!email) {
      navigate('/signup', { replace: true });
    }
  }, [email, navigate]);

  // Live Validation Flags (Logic Only - No UI List)
  const s = formData.studentNumber.trim();
  const r = formData.regNumber.trim().toUpperCase();
  const rParts = r.split('/');

  const validationMatrix = {
    length10: s.length === 10,
    prefixValid: (s[0] === '2' && parseInt(s[1]) <= 5) || (s[0] === '1' && (s[1] === '8' || s[1] === '9')),
    protocol007: s.substring(2, 5) === "007",
    regPrefixMatch: r.startsWith(s.substring(0, 2) + "/"),
    regCodeValid: ['U', 'E', 'X'].includes(rParts[1]),
    suffixIntegrity: rParts[2] ? s.endsWith(rParts[2]) : false
  };

  const isRegistryCompliant = Object.values(validationMatrix).every(Boolean);

  const isStepComplete = 
    formData.fullName.trim().length > 3 &&
    formData.username.trim().length >= 3 &&
    formData.phone.length > 9 &&
    isRegistryCompliant;

  useEffect(() => {
    if (s.length >= 2) {
      const prefix = s.substring(0, 2);
      setFormData(prev => ({ ...prev, isRetaker: prefix !== '25' }));
    }
  }, [s]);

  const handleRegChange = (val: string) => {
    let clean = val.toUpperCase();
    // Allow typing the third slash without blocking
    // Regex allows: 2 digits / 1 letter / up to 5 digits / optional PS
    setFormData({ ...formData, regNumber: clean });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
    setProfilePic(base64);
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStepComplete) return;
    setLoading(true);

    // Simulate async if needed, or just proceed
    // Proceed to Security & Policy Step
    navigate('/signup/security', {
      state: {
        email,
        username: formData.username,
        fullName: formData.fullName,
        studentNumber: formData.studentNumber,
        regNumber: formData.regNumber,
        phone: formData.phone,
        isRetaker: formData.isRetaker,
        retakeCourses: formData.retakeCourses,
        profilePic
      }
    });
    setLoading(false);
  };

  // If email is missing, render nothing while useEffect handles redirect
  if (!email) return null;

  return (
    <div className="max-w-md w-full bg-white/10 backdrop-blur-[20px] rounded-[3rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20 animate-in fade-in zoom-in-95 duration-500">
      <div className="p-8 border-b border-white/10 flex items-center justify-between relative">
        <div className="absolute top-0 left-0 h-1 bg-emerald-500 transition-all duration-1000" style={{ width: '66%' }}></div>
        <div>
          <h1 className="text-xl font-black text-white tracking-tight uppercase leading-none">Create Account</h1>
          <p className="text-white/40 text-[9px] font-black uppercase tracking-[0.3em] mt-1">Step 2 of 3: Profile Details</p>
        </div>
        <button onClick={() => navigate('/signup')} className="text-white/20 hover:text-white transition-colors p-2 bg-white/5 rounded-xl"><ArrowLeft className="w-4 h-4" /></button>
      </div>

      <form onSubmit={handleNextStep} className="p-8 space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="relative cursor-pointer group" onClick={() => fileInputRef.current?.click()}>
            {profilePic ? (
              <img src={profilePic} className="w-24 h-24 rounded-[2rem] object-cover border-4 border-emerald-500 shadow-xl bg-white" alt="" />
            ) : (
              <div className="w-24 h-24 rounded-[2rem] bg-white/5 border-2 border-dashed border-white/20 flex items-center justify-center text-white/20 group-hover:border-emerald-500 group-hover:text-emerald-500 transition-all">
                <User className="w-10 h-10" />
              </div>
            )}
            <div className="absolute -bottom-2 -right-2 bg-emerald-600 p-2 rounded-xl text-white shadow-xl border-2 border-slate-900 group-hover:scale-110 transition-transform"><Camera className="w-3.5 h-3.5" /></div>
          </div>
          <p className="text-[8px] font-black uppercase text-white/30 tracking-widest">Upload Photo</p>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black text-white/40 uppercase tracking-widest ml-2">Full Name</label>
            <input type="text" required className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-bold outline-none focus:border-emerald-500 focus:bg-white/10 text-sm transition-all placeholder:text-white/10" value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} placeholder="e.g. John Doe" />
          </div>

          <div className="grid grid-cols-2 gap-3">
             <div className="space-y-1">
               <label className="text-[9px] font-black text-white/40 uppercase tracking-widest ml-2">Student No.</label>
               <div className="relative">
                 <input type="text" required maxLength={10} className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-mono font-bold outline-none focus:border-emerald-500 focus:bg-white/10 text-sm transition-all placeholder:text-white/10" value={formData.studentNumber} onChange={e => setFormData({...formData, studentNumber: e.target.value.replace(/\D/g, '')})} placeholder="25007..." />
                 {validationMatrix.length10 && validationMatrix.prefixValid && validationMatrix.protocol007 && (
                   <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2 animate-in zoom-in" />
                 )}
               </div>
             </div>
             <div className="space-y-1">
               <label className="text-[9px] font-black text-white/40 uppercase tracking-widest ml-2">Reg No.</label>
               <div className="relative">
                 <input type="text" required className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-mono font-bold outline-none focus:border-emerald-500 focus:bg-white/10 text-sm transition-all placeholder:text-white/10" value={formData.regNumber} onChange={e => handleRegChange(e.target.value)} placeholder="25/U/..." />
                 {validationMatrix.regPrefixMatch && validationMatrix.regCodeValid && (
                   <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2 animate-in zoom-in" />
                 )}
               </div>
             </div>
          </div>
          
          <div className="grid grid-cols-2 gap-3">
             <div className="space-y-1">
              <label className="text-[9px] font-black text-white/40 uppercase tracking-widest ml-2">Username</label>
              <input type="text" required className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-bold outline-none focus:border-emerald-500 focus:bg-white/10 text-sm transition-all placeholder:text-white/10" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value.toLowerCase()})} placeholder="e.g. Oracle" />
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-black text-white/40 uppercase tracking-widest ml-2">Contact</label>
              <div className="relative">
                <input type="tel" required className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white font-bold outline-none focus:border-emerald-500 focus:bg-white/10 text-sm transition-all placeholder:text-white/10" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="+2567..." />
                {formData.phone.length > 9 && <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2 animate-in zoom-in" />}
              </div>
            </div>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={!isStepComplete || loading} 
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-5 rounded-2xl shadow-xl transition-all flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.4em] active:scale-95 disabled:opacity-30 disabled:grayscale border border-emerald-400/50"
        >
          {loading ? <UnifiedLoader size="sm" variant="light" /> : <>Set Password <ArrowRight className="w-4 h-4" /></>}
        </button>
      </form>
    </div>
  );
};

export default SignUpStepTwo;
