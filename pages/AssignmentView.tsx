import MetaTags from '../components/MetaTags';
import { generateDynamicOgImage } from '../utils/generateDynamicIcon';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Assignment, CourseUnit, Submission } from '../types';
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  Download, 
  FileText, 
  Upload, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  X,
  WifiOff
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { downloadFile } from '../services/downloadService';
import { saveOfflineSubmission } from '../services/offlineService';
import { uploadWithProgress } from '../utils/uploadHelper';
import UploadProgressToast from '../components/UploadProgressToast';

const AssignmentView: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  
  const [ogImage, setOgImage] = useState<string>('/icon.png');
  

  const [assignment, setAssignment] = useState<Assignment | null>(null);

  useEffect(() => {
    if (assignment?.task_files?.[0]?.url) {
      generateDynamicOgImage(assignment.task_files[0].url).then(setOgImage);
    }
  }, [assignment]);
  const [module, setModule] = useState<CourseUnit | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Upload Progress State
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadTimeRemaining, setUploadTimeRemaining] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'uploading' | 'success' | 'error' | null>(null);
  const [uploadFileName, setUploadFileName] = useState('');

  useEffect(() => {
    if (id) fetchAssignmentDetails();
  }, [id]);

  const fetchAssignmentDetails = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: asg } = await supabase.from('assignments').select('*').eq('id', id).single();
      if (asg) {
        setAssignment(asg);
        const { data: mod } = await supabase.from('course_modules').select('*').eq('id', asg.module_id).single();
        setModule(mod);

        const { data: sub } = await supabase.from('submissions')
          .select('*')
          .eq('assignment_id', asg.id)
          .eq('user_id', user.id)
          .maybeSingle();
        setSubmission(sub);
      }
    } catch (error) {
      console.error("Error fetching assignment:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadProtocol = async (url: string, filename: string) => {
    await downloadFile(url, filename);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !assignment) return;

    setUploading(true);
    
    // Check Offline Status
    if (!navigator.onLine) {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Auth session missing");
            
            await saveOfflineSubmission(assignment.id, user.id, selectedFile);
            
            alert("Connection Lost: File saved to Offline Outbox. The app will auto-sync when connection is restored.");
            setSelectedFile(null);
        } catch (e: any) {
            alert("Offline Save Failed: " + e.message);
        } finally {
            setUploading(false);
        }
        return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${assignment.id}/${user.id}_${Date.now()}.${fileExt}`;
      
      setUploadFileName(selectedFile.name);
      setUploadStatus('uploading');
      setUploadProgress(0);
      setUploadTimeRemaining(0);

      const { error: uploadError } = await uploadWithProgress(
        'submissions',
        fileName,
        selectedFile,
        (progress, timeRemaining) => {
          setUploadProgress(progress);
          setUploadTimeRemaining(timeRemaining);
        }
      );

      if (uploadError) {
        setUploadStatus('error');
        throw uploadError;
      }

      setUploadStatus('success');

      const { data: { publicUrl } } = supabase.storage
        .from('submissions')
        .getPublicUrl(fileName);

      const submissionData = {
        assignment_id: assignment.id,
        user_id: user.id,
        file_url: publicUrl,
        submitted_at: new Date().toISOString(),
        original_filename: selectedFile.name,
        status: 'SUBMITTED'
      };

      if (submission) {
        await supabase.from('submissions').update(submissionData).eq('id', submission.id);
      } else {
        await supabase.from('submissions').insert([submissionData]);
      }

      await fetchAssignmentDetails();
      setSelectedFile(null);
      alert("Submission successful!");
    } catch (error: any) {
      alert(`Submission failed: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <UnifiedLoader />
      <p className="text-[10px] font-black uppercase tracking-widest text-brand-muted">Loading...</p>
    </div>
  );

  if (!assignment) return <div className="p-8 text-center text-brand-muted">Assignment not found</div>;

  const isOverdue = new Date(assignment.deadline) < new Date();
  const isClosed = assignment.is_closed || isOverdue;

  return (
    <>
      <MetaTags 
        title={`${assignment?.title || 'Assignment'} | Civil Class Hub`}
        description={assignment?.description || 'View this assignment on Civil Class Hub'}
        image={ogImage}
        url={window.location.href}
      />
  
    <div className="max-w-4xl mx-auto space-y-6 pb-20 p-4 animate-in fade-in duration-500">
      {uploadStatus && (
        <UploadProgressToast 
          fileName={uploadFileName}
          progress={uploadProgress}
          estimatedTimeRemaining={uploadTimeRemaining}
          status={uploadStatus}
          onClose={() => setUploadStatus(null)}
        />
      )}
      <button 
        onClick={() => navigate('/assignments')} 
        className="flex items-center gap-2 text-brand-muted hover:text-brand-text transition-colors font-black text-[9px] uppercase tracking-widest"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Assignments
      </button>

      <div className="bg-brand-surface rounded-[2.5rem] p-8 border border-slate-200 dark:border-white/5 shadow-xl">
        <div className="flex flex-col md:flex-row justify-between gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="bg-brand/10 text-brand px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border border-brand/20">
                {module?.course_code || 'UNIT'}
              </span>
              {submission && (
                <span className="bg-emerald-500/10 text-emerald-600 px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest flex items-center gap-1 border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" /> Submitted
                </span>
              )}
            </div>
            <h1 className="text-3xl font-black text-brand-text tracking-tight uppercase leading-none">{assignment.title}</h1>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border ${isClosed ? 'bg-rose-500/10 border-rose-500/20 text-rose-500' : 'bg-brand-island border-slate-200 dark:border-white/10 text-brand-text'}`}>
              <Clock className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">{new Date(assignment.deadline).toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="bg-brand-island dark:bg-slate-800/50 rounded-[2rem] p-6 border border-slate-100 dark:border-white/5 text-sm leading-relaxed font-medium text-brand-text/80 whitespace-pre-wrap">
            {assignment.description}
          </div>

          {assignment.task_files && assignment.task_files.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-muted ml-1">Task Attachments</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {assignment.task_files.map((file, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleDownloadProtocol(file.url, file.name)}
                    className="flex items-center justify-between p-4 bg-brand-surface border border-slate-200 dark:border-white/10 rounded-2xl hover:border-brand/50 transition-all group text-left"
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className="w-8 h-8 bg-brand/10 rounded-lg flex items-center justify-center text-brand shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-bold text-brand-text truncate uppercase">{file.name}</span>
                    </div>
                    <Download className="w-4 h-4 text-brand-muted group-hover:text-brand" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-slate-200 dark:border-white/10 pt-8">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-muted mb-4 ml-1">Your Submission</h3>
            
            {submission ? (
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-[2rem] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-lg">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-brand-text uppercase">Submission Received</p>
                    <p className="text-[9px] font-medium text-brand-muted mt-1">
                      {submission.original_filename} • {new Date(submission.submitted_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!isClosed && (
                  <button 
                    onClick={() => setSubmission(null)} 
                    className="px-6 py-3 bg-brand-surface border border-slate-200 dark:border-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest hover:text-rose-500 hover:border-rose-500/30 transition-all"
                  >
                    Resubmit
                  </button>
                )}
              </div>
            ) : isClosed ? (
              <div className="bg-rose-500/5 border border-rose-500/20 rounded-[2rem] p-8 text-center">
                <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
                <p className="text-[11px] font-black text-rose-600 uppercase tracking-widest">Submission Closed</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <label className="flex flex-col items-center justify-center p-10 border-2 border-dashed border-slate-300 dark:border-white/10 rounded-[2.5rem] cursor-pointer hover:bg-brand-island transition-all group">
                  {selectedFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="w-8 h-8 text-brand" />
                      <p className="text-[11px] font-black text-brand-text uppercase">{selectedFile.name}</p>
                      <button type="button" onClick={(e) => { e.preventDefault(); setSelectedFile(null); }} className="text-rose-500 hover:underline text-[9px] font-bold uppercase mt-2">Remove</button>
                    </div>
                  ) : (
                    <>
                      <CloudIcon className="w-10 h-10 text-brand-muted group-hover:text-brand mb-3 transition-colors" />
                      <p className="text-[10px] font-black text-brand-muted uppercase tracking-widest group-hover:text-brand-text">Click to Select File</p>
                    </>
                  )}
                  <input type="file" className="hidden" onChange={handleFileChange} />
                </label>
                
                {selectedFile && (
                  <button 
                    type="submit" 
                    disabled={uploading} 
                    className="w-full py-5 bg-brand text-white rounded-[2rem] font-black uppercase tracking-widest text-[10px] shadow-xl hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    {uploading ? <UnifiedLoader size="sm" variant="light" /> : !navigator.onLine ? <><WifiOff className="w-4 h-4" /> Save to Outbox (Offline)</> : <><Upload className="w-4 h-4" /> Submit Assignment</>}
                  </button>
)}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

const CloudIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
  </svg>
);

export default AssignmentView;