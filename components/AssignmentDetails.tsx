
import React, { useState, useEffect } from 'react';
// Fix: Access Router hooks through any to bypass "no exported member" errors
import { useNavigate } from 'react-router-dom';
import { 
  X, 
  Clock, 
  Calendar, 
  User as UserIcon, 
  CheckCircle2, 
  AlertCircle, 
  Download, 
  FileText,
  ShieldCheck,
  Edit3,
  Loader2,
  Users,
  ExternalLink,
  ChevronRight,
  Layers,
  Lock
} from 'lucide-react';
import { Assignment, CourseUnit, Profile, Submission } from '../types';
import { supabase } from '../supabaseClient';
import { openLink } from '../services/downloadService';

interface AssignmentDetailsProps {
  assignment: Assignment & { is_closed?: boolean };
  module?: CourseUnit;
  isAdmin: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

const Countdown = ({ deadline, isClosed }: { deadline: string, isClosed: boolean }) => {
  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft(deadline));

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft(deadline));
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  function calculateTimeLeft(target: string) {
    const difference = new Date(target).getTime() - new Date().getTime();
    if (difference <= 0) return { total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    return {
      total: difference,
      days: Math.floor(difference / (1000 * 60 * 60 * 24)),
      hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((difference / 1000 / 60) % 60),
      seconds: Math.floor((difference / 1000) % 60),
    };
  }

  if (isClosed) return <span className="text-rose-400">Submission Closed</span>;
  if (timeLeft.total <= 0) return <span className="text-rose-500 font-black">Expired</span>;

  return (
    <span className="tabular-nums">
      {timeLeft.days > 0 && `${timeLeft.days}d `}
      {timeLeft.hours}h : {timeLeft.minutes}m : {timeLeft.seconds}s
    </span>
  );
};

const AssignmentDetails: React.FC<AssignmentDetailsProps> = ({ 
  assignment, 
  module, 
  isAdmin, 
  onClose, 
  onRefresh 
}) => {
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAssignmentData();
  }, [assignment.id]);

  const fetchAssignmentData = async () => {
    setLoading(true);
    if (isAdmin) {
      const [subs, profs] = await Promise.all([
        supabase.from('submissions').select('*').eq('assignment_id', assignment.id),
        supabase.from('profiles').select('*').order('full_name')
      ]);
      setSubmissions(subs.data || []);
      setStudents(profs.data || []);
    }
    setLoading(false);
  };

  const handleDownloadProtocol = async (url: string, filename: string) => {
    try {
      const response = await window.fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.body.appendChild(document.createElement('a'));
      link.href = blobUrl;
      link.download = filename || 'registry_asset';
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Download Failure:', err);
      openLink(url);
    }
  };

  const isOverdue = new Date(assignment.deadline) < new Date();
  const isLocked = (assignment.is_closed || isOverdue) && !isAdmin;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300" onClick={onClose}></div>
      <div className="bg-brand-surface rounded-[2.5rem] w-full max-w-2xl p-6 md:p-8 relative shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-hidden border border-slate-200 dark:border-white/10">
        
        <button onClick={onClose} className="absolute top-6 right-6 p-2 hover:bg-brand-island rounded-xl transition-all active:scale-90 text-brand-muted">
          <X className="w-5 h-5" />
        </button>

        <div className="flex-1 overflow-y-auto pr-1 no-scrollbar space-y-8">
          <div className="flex flex-col items-center text-center space-y-3 mt-6">
             <div className={`w-16 h-16 rounded-[1.5rem] flex items-center justify-center shadow-inner border transition-colors ${!isLocked ? 'bg-brand-island dark:bg-slate-800 border-slate-100 dark:border-white/5' : 'bg-rose-500/10 border-rose-500/20'}`}>
                {assignment.is_group_assignment ? <Layers className={`w-8 h-8 ${!isLocked ? 'text-brand' : 'text-rose-400'}`} /> : <Calendar className={`w-8 h-8 ${!isLocked ? 'text-brand' : 'text-rose-400'}`} />}
             </div>
             <div className="px-4">
               <h2 className="text-2xl font-black text-brand-text tracking-tight leading-tight uppercase">{assignment.title}</h2>
               <div className="flex items-center justify-center gap-2 mt-3">
                  <span className="bg-brand/10 text-brand px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border border-brand/20">
                    {module?.course_code || 'UNIT'}
                  </span>
                  <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest shadow-lg ${isLocked ? 'bg-rose-600 text-white' : 'bg-slate-900 dark:bg-brand text-white'}`}>
                    <Countdown deadline={assignment.deadline} isClosed={!!assignment.is_closed} />
                  </span>
               </div>
             </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 px-1">
            <DetailBlock icon={UserIcon} label="Lecturer" value={assignment.lecturer_name || 'Department'} />
            <DetailBlock icon={Clock} label="Due Date" value={new Date(assignment.deadline).toLocaleDateString()} />
            <DetailBlock icon={ShieldCheck} label="Type" value={assignment.is_group_assignment ? 'Group' : 'Solo'} />
            <DetailBlock icon={Users} label="Submission Method" value={assignment.submission_mode} />
          </div>

          <div className="space-y-2 px-1">
            <h4 className="text-[9px] font-black uppercase tracking-[0.3em] text-brand-muted flex items-center gap-2 ml-1">
              <div className="w-4 h-0.5 bg-brand rounded-full"></div> Instructions
            </h4>
            <div className="p-5 bg-brand-island dark:bg-slate-800/50 rounded-[2rem] border border-slate-100 dark:border-white/5 text-brand-text/70 dark:text-brand-text font-medium leading-relaxed italic text-xs whitespace-pre-wrap shadow-inner">
              {assignment.description || 'No additional instructions provided.'}
            </div>
            {assignment.group_constraints && (
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-600 dark:text-amber-400 text-[10px] font-bold flex items-center gap-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Group Rules: {assignment.group_constraints}</span>
              </div>
            )}
          </div>

          {assignment.task_files?.length > 0 && (
            <div className="space-y-2 px-1">
              <h4 className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-muted ml-1">Attached Files</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {assignment.task_files.map((file: any, i: number) => (
                  <button 
                    key={i} 
                    onClick={() => handleDownloadProtocol(file.url, file.name)} 
                    className="flex items-center justify-between p-3.5 bg-brand-island dark:bg-slate-800 border border-slate-100 dark:border-white/5 rounded-2xl hover:border-brand/40 transition-all group shadow-sm text-left"
                  >
                    <span className="text-[10px] font-black text-brand-text truncate flex-1 mr-3 uppercase tracking-tight">{file.name}</span>
                    <div className="w-10 h-10 bg-brand-surface dark:bg-slate-700 rounded-xl flex items-center justify-center text-brand-muted group-hover:text-brand transition-colors shrink-0"><Download className="w-5 h-5" /></div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isAdmin && !assignment.is_group_assignment && (
            <div className="space-y-3 px-1">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-muted">Submission Status</h4>
                <span className="bg-emerald-500/10 text-emerald-600 px-3 py-1 rounded-full text-[8px] font-black border border-emerald-500/20">{submissions.length}/{students.length} LOGGED</span>
              </div>
              <div className="bg-brand-island dark:bg-slate-800/40 rounded-[2rem] border border-slate-100 dark:border-white/5 overflow-hidden shadow-inner">
                <div className="max-h-48 overflow-y-auto no-scrollbar divide-y divide-slate-100 dark:divide-white/5">
                  {students.map(s => {
                    const sub = submissions.find(sub => sub.user_id === s.id);
                    return (
                      <div key={s.id} className="flex items-center justify-between p-3.5 hover:bg-brand-surface dark:hover:bg-slate-800 transition-colors">
                        <div className="flex items-center gap-3">
                          <img src={s.profile_picture || `https://picsum.photos/seed/${s.id}/40`} className="w-8 h-8 rounded-xl object-cover grayscale" />
                          <span className="text-[11px] font-bold text-brand-text truncate max-w-[150px]">{s.full_name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-[7px] font-black px-2 py-1 rounded-lg border tracking-widest ${sub ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-slate-100 dark:bg-white/5 text-brand-muted border-transparent'}`}>
                            {sub ? 'SYNCED' : 'MISSING'}
                          </span>
                          {sub?.file_url && (
                            <button 
                              onClick={() => handleDownloadProtocol(sub.file_url!, sub.original_filename!)} 
                              className="p-2 bg-brand-surface dark:bg-slate-700 text-brand-muted hover:text-brand rounded-lg shadow-sm"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="pt-4 flex justify-center pb-2">
             <button 
              onClick={() => {
                onClose();
                navigate(isAdmin ? `/assignments/admin/${assignment.id}` : `/assignments/${assignment.id}`);
              }}
              className="px-8 py-3 bg-brand-island dark:bg-slate-800 rounded-full text-[9px] font-black text-brand-muted hover:text-brand uppercase tracking-[0.3em] flex items-center gap-3 transition-all border border-transparent hover:border-brand/20 shadow-sm"
             >
               Open Full View <ExternalLink className="w-3.5 h-3.5" />
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const DetailBlock = ({ icon: Icon, label, value }: { icon: any, label: string, value: string | number }) => (
  <div className="p-3 bg-brand-island dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-white/5 space-y-1 group hover:border-brand/20 transition-colors shadow-sm">
    <div className="flex items-center gap-2 text-brand-muted group-hover:text-brand transition-colors">
      <Icon className="w-3 h-3" />
      <span className="text-[7px] font-black uppercase tracking-widest leading-none">{label}</span>
    </div>
    <p className="text-[11px] font-black text-brand-text truncate leading-none pt-0.5">{value}</p>
  </div>
);

export default AssignmentDetails;
