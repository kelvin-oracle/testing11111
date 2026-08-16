
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Profile, CourseUnit } from '../types';
import { openLink } from '../services/downloadService';
import { 
  Camera, 
  Save, 
  AlertTriangle, 
  CheckCircle2,
  Palette,
  User,
  Hash,
  Phone,
  BookOpen,
  Lock,
  ChevronRight,
  Shield,
  FileText,
  Smartphone,
  Plus,
  Bell,
  LogOut,
  Mail
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import UnifiedLoader from '../components/UnifiedLoader';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { uploadToR2 } from '../services/r2Service';

interface ProfilePageProps {
  profile: Profile | null;
}

const PRESET_COLORS = [
  { hex: '#10b981', name: 'Emerald' }, // Default
  { hex: '#3b82f6', name: 'Blue' },
  { hex: '#8b5cf6', name: 'Purple' },
  { hex: '#f43f5e', name: 'Rose' },
  { hex: '#f59e0b', name: 'Amber' },
  { hex: '#06b6d4', name: 'Cyan' },
];

const ProfilePage: React.FC<ProfilePageProps> = ({ profile }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    username: profile?.username || '',
    emailUsername: profile?.student_email ? profile.student_email.replace('@students.mak.ac.ug', '') : '',
    full_name: profile?.full_name || '',
    student_number: profile?.student_number || '',
    reg_number: profile?.reg_number || '',
    phone_number: profile?.phone_number || '',
    is_retaker: profile?.is_retaker || false,
    role: profile?.role || 'STUDENT',
    retake_courses: profile?.retake_courses || [],
    theme_color: profile?.theme_color || '#10b981'
  });

  const [profilePic, setProfilePic] = useState<string | null>(profile?.profile_picture || null);
  const [submitting, setSubmitting] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [submissionsCount, setSubmissionsCount] = useState(0);

  const flaggedFields = (profile as any)?.update_required_fields || [];

  useEffect(() => {
    initPage();
  }, [profile]);

  const initPage = async () => {
    setPageLoading(true);
    const waiter = new Promise(resolve => setTimeout(resolve, 2000));
    try {
      await fetchModules();
      if (profile) {
        setFormData({
          username: profile.username || '',
          emailUsername: profile.student_email ? profile.student_email.replace('@students.mak.ac.ug', '') : '',
          full_name: profile.full_name || '',
          student_number: profile.student_number || '',
          reg_number: profile.reg_number || '',
          phone_number: profile.phone_number || '',
          is_retaker: profile.is_retaker || false,
          role: profile.role || 'STUDENT',
          retake_courses: profile.retake_courses || [],
          theme_color: profile.theme_color || '#10b981'
        });
        setProfilePic(profile.profile_picture || null);
        
        // Fetch completed assignments count
        const { count } = await supabase
          .from('assignment_submissions')
          .select('*', { count: 'exact', head: true })
          .eq('student_id', profile.id);
        setSubmissionsCount(count || 0);
      }
    } finally {
      await waiter;
      setPageLoading(false);
    }
  };

  const fetchModules = async () => {
    const { getActiveCourseUnits } = await import('../services/courseService');
    const data = await getActiveCourseUnits();
    setModules(data || []);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await new Promise<string>((r) => {
      const reader = new FileReader();
      reader.onload = () => r(reader.result as string);
      reader.readAsDataURL(file);
    });
    setProfilePic(base64);
  };

  const handlePushRegister = async () => {
    setPageLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const perm = await PushNotifications.requestPermissions();
        if (perm.receive === 'granted') {
          await PushNotifications.register();
          alert("Device successfully registered for high-priority alerts.");
        } else {
          alert("Permission denied. Please enable notifications in your Android system settings.");
        }
      } else if ('Notification' in window) {
        // Web / PWA Logic (iOS 16.4+)
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
           // In a full PWA impl, we would subscribe to pushManager here.
           // For now, we authorize the browser permission so Step 3 (Service Worker) can take over later.
           alert("Web Notifications Enabled. Ensure you have installed the app to Home Screen (iOS) for this to work.");
        } else {
           alert("Notification permission denied by browser.");
        }
      } else {
        alert("This feature requires the Native App or a PWA-compatible browser.");
      }
    } catch (e: any) {
      alert(`Sync Error: ${e.message}`);
    } finally {
      setPageLoading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    setIsSuccess(false);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Auth session expired.');
      
      const finalRole = profile?.role === 'ADMIN' ? 'ADMIN' : formData.role;
      const hexColor = formData.theme_color.startsWith('#') ? formData.theme_color : `#${formData.theme_color}`;
      
      let finalStudentEmail = null;
      if (formData.emailUsername && formData.emailUsername.trim()) {
        if (!formData.emailUsername.includes('.')) {
          throw new Error("Student email must include a dot (e.g. agaba.kelvinsunday)");
        }
        finalStudentEmail = `${formData.emailUsername.trim().toLowerCase()}@students.mak.ac.ug`;
      }

      let finalProfilePic = profilePic;
      if (profilePic && profilePic.startsWith('data:')) {
          // Convert base64 to file
          const res = await window.fetch(profilePic);
          const blob = await res.blob();
          const file = new File([blob], `profile_${user.id}.jpg`, { type: blob.type });
          
          // Upload to R2
          const uploadRes = await uploadToR2(file, `profiles/${user.id}_${Date.now()}.jpg`, blob.type);
          if (!uploadRes.success) throw new Error("Failed to upload image: " + uploadRes.error);
          finalProfilePic = uploadRes.publicUrl;
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          username: formData.username.toLowerCase().trim(),
          student_email: finalStudentEmail,
          full_name: formData.full_name,
          student_number: formData.student_number,
          reg_number: formData.reg_number,
          phone_number: formData.phone_number,
          is_retaker: formData.is_retaker,
          retake_courses: formData.retake_courses,
          theme_color: hexColor,
          role: finalRole,
          profile_picture: finalProfilePic,
          updated_at: new Date().toISOString(),
          update_required_fields: null
        })
        .eq('id', user.id);

      if (error) throw error;
      
      setIsSuccess(true);
      setMessage('Profile updated successfully.');
      
      // Clean reload to re-initialize layout and user state
      setTimeout(() => {
        window.location.reload();
      }, 800);
      
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
      setSubmitting(false);
    }
  };

  if (pageLoading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <UnifiedLoader />
      <p className="text-[10px] font-black uppercase tracking-widest text-brand-muted">Loading Profile...</p>
    </div>
  );

  return (
    <div className="max-w-xl mx-auto pb-40 px-4 animate-in fade-in duration-500">
      
      {/* 1. Header Section */}
      <div className="flex flex-col items-center pt-8 pb-10">
        <div className="relative group">
          <div className="w-32 h-32 rounded-full p-1 border-2 border-dashed border-brand/30">
            <img 
              src={profilePic || `https://picsum.photos/seed/${profile?.id}/400`} 
              className="w-full h-full rounded-full object-cover bg-brand-surface" 
              alt="Profile"
            />
          </div>
          <button 
            type="button" 
            onClick={() => fileInputRef.current?.click()} 
            className="absolute bottom-0 right-0 p-2.5 bg-slate-900 text-white rounded-full shadow-xl border-4 border-brand-bg active:scale-95 transition-transform"
          >
            <Camera className="w-4 h-4" />
          </button>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
        </div>
        
        <h1 className="text-2xl font-black text-brand-text mt-4 tracking-tight">{formData.full_name || 'Student'}</h1>
        <p className="text-brand-muted font-bold text-xs uppercase tracking-widest mt-1">@{formData.username}</p>
        
        {/* Flagged Fields Alert */}
        {flaggedFields.length > 0 && (
          <div className="mt-6 w-full bg-rose-500/10 border border-rose-500/20 p-4 rounded-2xl flex items-start gap-4">
            <div className="bg-rose-500/20 p-2 rounded-xl text-rose-600">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-rose-600 uppercase tracking-tight">Action Required</h3>
              <p className="text-xs font-medium text-rose-600/80 mt-1 leading-relaxed">
                Please complete your profile details. Missing: <span className="font-bold underline">{flaggedFields.join(', ')}</span>.
              </p>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleUpdate} className="space-y-8">
        
        {/* Retaker Courses Selection - Only visible if Retaker */}
        {formData.is_retaker && (
          <section className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
             <h2 className="text-xs font-black text-amber-500 uppercase tracking-[0.2em] ml-2 flex items-center gap-2"><AlertTriangle className="w-3 h-3" /> Retake Units</h2>
             <div className="bg-amber-500/10 border border-amber-500/30 p-6 rounded-3xl">
               <p className="text-[9px] font-bold text-amber-600/80 mb-4 uppercase tracking-widest">Select the units you are currently retaking to filter resources and groups.</p>
               <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto custom-scrollbar">
                 {modules.map(mod => (
                   <button 
                     key={mod.id} 
                     type="button" 
                     onClick={() => {
                       const exists = formData.retake_courses.includes(mod.id);
                       setFormData({...formData, retake_courses: exists ? formData.retake_courses.filter(c => c !== mod.id) : [...formData.retake_courses, mod.id]});
                     }} 
                     className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider border transition-all ${formData.retake_courses.includes(mod.id) ? 'bg-amber-500 text-white border-amber-500 shadow-md' : 'bg-white/40 dark:bg-white/5 text-brand-muted border-transparent hover:border-amber-500/30'}`}
                   >
                     {mod.course_code} {formData.retake_courses.includes(mod.id) && '✓'}
                   </button>
                 ))}
               </div>
             </div>
          </section>
        )}

        {/* Activity Logs */}
        <section className="space-y-4">
          <h2 className="text-xs font-black text-brand-muted uppercase tracking-[0.2em] ml-2">Activity Logs</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-brand-surface rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-white/5 flex flex-col items-center justify-center">
              <BookOpen className="w-6 h-6 text-emerald-500 mb-2" />
              <p className="text-[10px] font-black uppercase text-brand-muted tracking-widest text-center">Cloud Access</p>
              <p className="text-2xl font-black text-brand-text mt-1">{profile?.resource_views_count || 0}</p>
            </div>
            <div className="bg-brand-surface rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-white/5 flex flex-col items-center justify-center">
              <FileText className="w-6 h-6 text-brand mb-2" />
              <p className="text-[10px] font-black uppercase text-brand-muted tracking-widest text-center">Tasks Done</p>
              <p className="text-2xl font-black text-brand-text mt-1">{submissionsCount}</p>
            </div>
            <div className="bg-brand-surface rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-white/5 flex flex-col items-center justify-center">
              <Shield className="w-6 h-6 text-amber-500 mb-2" />
              <p className="text-[10px] font-black uppercase text-brand-muted tracking-widest text-center">AI Queries</p>
              <p className="text-2xl font-black text-brand-text mt-1">{profile?.ai_chats_count || 0}</p>
            </div>
            <div className="bg-brand-surface rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-white/5 flex flex-col items-center justify-center">
              <Lock className="w-6 h-6 text-rose-500 mb-2" />
              <p className="text-[10px] font-black uppercase text-brand-muted tracking-widest text-center">Auth Events</p>
              <p className="text-2xl font-black text-brand-text mt-1">{profile?.login_count || 0}</p>
            </div>
          </div>
        </section>

        {/* 2. Appearance Section */}
        <section className="space-y-4">
          <h2 className="text-xs font-black text-brand-muted uppercase tracking-[0.2em] ml-2">Appearance</h2>
          <div className="bg-brand-surface rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-white/5 space-y-6">
            
            {/* Color Swatch Selector */}
            <div className="space-y-3">
              <label className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">Theme Accent</label>
              <div className="flex flex-wrap gap-3 items-center">
                {PRESET_COLORS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setFormData({ ...formData, theme_color: preset.hex })}
                    className={`w-10 h-10 rounded-full transition-all flex items-center justify-center ${
                      formData.theme_color.toLowerCase() === preset.hex.toLowerCase() 
                        ? 'ring-4 ring-offset-2 ring-offset-brand-surface scale-110' 
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.hex, boxShadow: formData.theme_color === preset.hex ? `0 0 0 2px ${preset.hex}` : 'none' }}
                  >
                    {formData.theme_color.toLowerCase() === preset.hex.toLowerCase() && (
                      <CheckCircle2 className="w-5 h-5 text-white drop-shadow-md" />
                    )}
                  </button>
                ))}
                
                {/* Custom Color Trigger */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => colorInputRef.current?.click()}
                    className={`w-10 h-10 rounded-full border-2 border-dashed border-slate-300 dark:border-white/20 flex items-center justify-center text-brand-muted hover:border-brand hover:text-brand transition-all ${
                      !PRESET_COLORS.some(p => p.hex.toLowerCase() === formData.theme_color.toLowerCase()) 
                        ? 'ring-4 ring-offset-2 ring-brand ring-offset-brand-surface' 
                        : ''
                    }`}
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <input 
                    ref={colorInputRef}
                    type="color" 
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    value={formData.theme_color} 
                    onChange={(e) => setFormData({...formData, theme_color: e.target.value})} 
                  />
                </div>
              </div>
            </div>

            {/* Username Input */}
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center text-violet-500 shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">Username</label>
                <input 
                  type="text" 
                  className="w-full bg-transparent border-b border-slate-100 dark:border-white/10 py-2 font-bold text-brand-text outline-none focus:border-brand transition-colors text-sm"
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                />
              </div>
            </div>

          </div>
        </section>

        {/* 3. Academic Profile Section */}
        <section className="space-y-4">
          <h2 className="text-xs font-black text-brand-muted uppercase tracking-[0.2em] ml-2">Academic Profile</h2>
          <div className="bg-brand-surface rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-white/5 space-y-6">
            
            <ProfileField 
              icon={Shield} 
              iconColor="text-blue-500" 
              iconBg="bg-blue-500/10" 
              label="Full Name" 
              value={formData.full_name} 
              onChange={v => setFormData({...formData, full_name: v})} 
            />

            <div className="flex items-center gap-4 group">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-focus-within:scale-110 bg-indigo-500/10 text-indigo-500">
                <Mail className="w-5 h-5" />
              </div>
              <div className="flex-1 space-y-2 relative">
                <label className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">Student Email (Username)</label>
                <div className="flex flex-col sm:flex-row sm:items-center bg-brand-island border border-slate-200 dark:border-white/5 rounded-2xl p-2 group-focus-within:border-brand transition-colors gap-2">
                  <input 
                    type="text" 
                    className="w-full bg-transparent px-3 py-2 font-bold text-brand-text outline-none text-sm placeholder:text-brand-muted/20 min-w-0 flex-1"
                    value={formData.emailUsername}
                    onChange={(e) => setFormData({...formData, emailUsername: e.target.value.toLowerCase().replace(/[0-9@\s]/g, "")})}
                    placeholder="agaba.kelvinsunday"
                  />
                  <div className="shrink-0 bg-brand/10 dark:bg-white/10 px-3 py-1.5 rounded-xl text-xs font-black text-brand text-center whitespace-nowrap">
                    @students.mak.ac.ug
                  </div>
                </div>
                {formData.emailUsername && (
                  <div className="text-[10px] font-bold text-brand flex items-center justify-between bg-brand/5 px-3 py-1.5 rounded-lg border border-brand/10">
                    <span className="text-brand-muted text-[8px] uppercase tracking-wider">Academic Address:</span>
                    <span className="truncate ml-2">{formData.emailUsername}@students.mak.ac.ug</span>
                  </div>
                )}
              </div>
            </div>

            <ProfileField 
              icon={Hash} 
              iconColor="text-emerald-500" 
              iconBg="bg-emerald-500/10" 
              label="Student Number" 
              value={formData.student_number} 
              onChange={v => setFormData({...formData, student_number: v})} 
            />

            <ProfileField 
              icon={BookOpen} 
              iconColor="text-amber-500" 
              iconBg="bg-amber-500/10" 
              label="Registration Number" 
              value={formData.reg_number} 
              onChange={v => setFormData({...formData, reg_number: v})} 
            />

            <ProfileField 
              icon={Smartphone} 
              iconColor="text-rose-500" 
              iconBg="bg-rose-500/10" 
              label="Phone Number" 
              value={formData.phone_number} 
              onChange={v => setFormData({...formData, phone_number: v})} 
            />

          </div>
        </section>

        {/* 4. Device & System */}
        <section className="space-y-4">
          <h2 className="text-xs font-black text-brand-muted uppercase tracking-[0.2em] ml-2">System Integration</h2>
          <div className="bg-brand-surface rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-white/5 space-y-4">
             <button 
               type="button"
               onClick={handlePushRegister}
               className="w-full flex items-center justify-between p-4 bg-brand-island dark:bg-white/5 rounded-2xl border border-transparent hover:border-brand/20 transition-all active:scale-[0.98]"
             >
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center">
                      <Bell className="w-5 h-5" />
                   </div>
                   <div className="text-left">
                      <p className="text-[10px] font-black text-brand-text uppercase tracking-widest">Push Alerts</p>
                      <p className="text-[8px] font-bold text-brand-muted">Sync device token with registry</p>
                   </div>
                </div>
                <div className="w-8 h-8 rounded-full bg-brand-surface dark:bg-white/10 flex items-center justify-center text-brand">
                   <Smartphone className="w-4 h-4" />
                </div>
             </button>
          </div>
        </section>

        {/* 5. Account Actions */}
        <section className="space-y-4">
          <h2 className="text-xs font-black text-rose-500 uppercase tracking-[0.2em] ml-2">Session</h2>
          <div className="bg-rose-500/5 rounded-3xl p-6 shadow-sm border border-rose-500/20">
             <button 
               type="button"
               onClick={async () => {
                 if (window.confirm("Are you sure you want to terminate your session? You will need to sign in again to access the Hub.")) {
                   await supabase.auth.signOut();
                   navigate('/login');
                 }
               }}
               className="w-full flex items-center justify-between p-4 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl transition-all active:scale-[0.98]"
             >
                <div className="flex items-center gap-4">
                   <div className="text-left">
                      <p className="text-[10px] font-black uppercase tracking-widest">Terminate Session</p>
                      <p className="text-[8px] font-bold opacity-80">Sign out of your account on this device</p>
                   </div>
                </div>
                <LogOut className="w-5 h-5" />
             </button>
          </div>
        </section>

      </form>

      {/* Sticky Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-brand-bg via-brand-bg to-transparent z-40">
        <div className="max-w-xl mx-auto flex flex-col gap-3">
          
          {message && (
            <div className={`p-3 rounded-2xl flex items-center gap-3 text-xs font-bold animate-in slide-in-from-bottom-2 ${isSuccess ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
              {isSuccess ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              {message}
            </div>
          )}

          <button 
            onClick={handleUpdate}
            disabled={submitting} 
            className="w-full h-14 bg-slate-900 dark:bg-brand text-white font-black rounded-2xl shadow-xl flex items-center justify-center gap-3 uppercase text-[11px] tracking-[0.2em] active:scale-[0.98] transition-all hover:brightness-110"
          >
            {submitting ? <UnifiedLoader size="sm" variant="light" /> : <Save className="w-5 h-5" />}
            {submitting ? 'Saving...' : 'Save Changes'}
          </button>

          <button 
            type="button" 
            onClick={() => openLink('/#/policies')}
            className="w-full h-14 bg-brand-island dark:bg-white/5 text-brand-text font-black rounded-2xl shadow-sm flex items-center justify-center gap-3 uppercase text-[11px] tracking-[0.2em] active:scale-[0.98] transition-all hover:bg-brand-surface border border-slate-200 dark:border-white/10"
          >
            Terms & Policies <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

    </div>
  );
};

const ProfileField = ({ icon: Icon, iconColor, iconBg, label, value, onChange }: any) => (
  <div className="flex items-center gap-4 group">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-focus-within:scale-110 ${iconBg} ${iconColor}`}>
      <Icon className="w-5 h-5" />
    </div>
    <div className="flex-1 space-y-1 relative">
      <label className="text-[10px] font-bold text-brand-muted uppercase tracking-widest">{label}</label>
      <input 
        type="text" 
        className="w-full bg-transparent border-b border-slate-100 dark:border-white/10 py-2 font-bold text-brand-text outline-none focus:border-brand transition-colors text-sm placeholder:text-brand-muted/20"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${label}`}
      />
    </div>
  </div>
);

export default ProfilePage;
