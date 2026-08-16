import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Assignment, Group, Submission, Profile } from '../types';
import { 
  ArrowLeft, 
  Upload, 
  FileText, 
  Download, 
  CheckCircle2, 
  Users, 
  AlertCircle 
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { downloadFile } from '../services/downloadService';

const GroupAssignmentView: React.FC = () => {
  const { groupId, assignmentId } = useParams();
  const navigate = useNavigate();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLeader, setIsLeader] = useState(false);

  useEffect(() => {
    if (groupId && assignmentId) fetchGroupDetails();
  }, [groupId, assignmentId]);

  const fetchGroupDetails = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [asgRes, groupRes, subRes] = await Promise.all([
        supabase.from('assignments').select('*').eq('id', assignmentId).single(),
        supabase.from('groups').select('*, group_members(profiles!user_id(*))').eq('id', groupId).single(),
        supabase.from('submissions').select('*').eq('assignment_id', assignmentId).eq('group_id', groupId).maybeSingle()
      ]);

      if (asgRes.data) setAssignment(asgRes.data);
      if (groupRes.data) {
        setGroup(groupRes.data);
        const mems = groupRes.data.group_members.map((gm: any) => gm.profiles);
        setMembers(mems);
        setIsLeader(groupRes.data.leader_id === user.id);
      }
      setSubmission(subRes.data);

    } catch (error) {
      console.error("Group view error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSubmission = async (url: string, filename: string) => {
    await downloadFile(url, filename);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setSelectedFile(e.target.files[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !assignment || !group) return;

    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Auth error");

      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `group_subs/${group.id}/${assignment.id}_${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('submissions')
        .upload(fileName, selectedFile);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('submissions')
        .getPublicUrl(fileName);

      const submissionData = {
        assignment_id: assignment.id,
        group_id: group.id,
        user_id: user.id, // Submitter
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

      await fetchGroupDetails();
      setSelectedFile(null);
      alert("Group submission received.");
    } catch (error: any) {
      alert(`Upload failed: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <UnifiedLoader />
      <p className="text-[10px] font-black uppercase tracking-widest text-brand-muted">Loading Team Workspace...</p>
    </div>
  );

  if (!assignment || !group) return <div className="p-8 text-center text-brand-muted">Project Context Not Found</div>;

  const isClosed = (assignment.is_closed || new Date(assignment.deadline) < new Date());

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 p-4 animate-in fade-in duration-500">
      <button 
        onClick={() => navigate('/groups/view')} 
        className="flex items-center gap-2 text-brand-muted hover:text-brand-text transition-colors font-black text-[9px] uppercase tracking-widest"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Portal
      </button>

      <div className="bg-brand-surface rounded-[2.5rem] p-8 border border-slate-200 dark:border-white/5 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="bg-brand/10 text-brand px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border border-brand/20">
                TEAM PROJECT
              </span>
              <span className="bg-slate-900 dark:bg-white/10 text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest">
                {group.name}
              </span>
            </div>
            <h1 className="text-2xl font-black text-brand-text uppercase tracking-tight">{assignment.title}</h1>
          </div>
          <div className="w-12 h-12 bg-brand-island rounded-2xl flex items-center justify-center">
            <Users className="w-6 h-6 text-brand-muted" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="bg-brand-island dark:bg-slate-800/50 rounded-[2rem] p-6 border border-slate-100 dark:border-white/5">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-muted mb-2">Instructions</h3>
              <p className="text-sm font-medium text-brand-text/80 italic leading-relaxed">{assignment.description}</p>
              
              {/* Unique Group Instructions */}
              {assignment.per_group_data && assignment.per_group_data[group.id] && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10">
                   <h4 className="text-[9px] font-black uppercase tracking-widest text-brand mb-1">Target Directive</h4>
                   <p className="text-sm font-bold text-brand-text">{assignment.per_group_data[group.id].question}</p>
                   {assignment.per_group_data[group.id].files?.length > 0 && (
                     <div className="flex flex-wrap gap-2 mt-2">
                       {assignment.per_group_data[group.id].files.map((f: any, i: number) => (
                         <button key={i} onClick={() => handleDownloadSubmission(f.url, f.name)} className="flex items-center gap-2 px-3 py-1.5 bg-brand-surface rounded-lg border text-[8px] font-bold shadow-sm">
                           <Download className="w-3 h-3" /> {f.name}
                         </button>
                       ))}
                     </div>
                   )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-muted ml-1">Team Roster</h3>
              <div className="flex flex-wrap gap-2">
                {members.map(m => (
                  <div key={m.id} className="flex items-center gap-2 px-3 py-1.5 bg-brand-island rounded-full border border-slate-100 dark:border-white/5">
                    <img src={m.profile_picture || `https://picsum.photos/seed/${m.id}/20`} className="w-5 h-5 rounded-full object-cover grayscale" />
                    <span className={`text-[9px] font-bold ${group.leader_id === m.id ? 'text-brand' : 'text-brand-muted'}`}>{m.full_name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="border border-slate-200 dark:border-white/10 rounded-[2rem] p-6 h-full flex flex-col justify-center">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-muted mb-4 text-center">Group Submission</h3>
              
              {submission ? (
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-lg">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-sm font-black text-brand-text uppercase">Submitted</p>
                    <p className="text-[10px] font-medium text-brand-muted mt-1">{new Date(submission.submitted_at).toLocaleString()}</p>
                    <p className="text-[10px] font-bold text-brand mt-1 truncate px-8">{submission.original_filename}</p>
                  </div>
                  <div className="flex justify-center gap-2 pt-2">
                    <button 
                      onClick={() => handleDownloadSubmission(submission.file_url!, submission.original_filename!)}
                      className="px-4 py-2 bg-brand-island rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-brand-surface border transition-all"
                    >
                      Download
                    </button>
                    {!isClosed && (
                      <button 
                        onClick={() => setSubmission(null)}
                        className="px-4 py-2 bg-brand-island rounded-xl text-[9px] font-black uppercase tracking-widest hover:text-rose-500 transition-all"
                      >
                        Replace
                      </button>
                    )}
                  </div>
                </div>
              ) : isClosed ? (
                <div className="text-center p-8 opacity-50">
                  <AlertCircle className="w-10 h-10 mx-auto mb-2" />
                  <p className="font-black uppercase text-xs">Submission Closed</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <label className="block p-8 border-2 border-dashed border-slate-300 dark:border-white/10 rounded-[2rem] text-center cursor-pointer hover:bg-brand-island transition-all">
                    {selectedFile ? (
                      <div>
                        <FileText className="w-8 h-8 text-brand mx-auto mb-2" />
                        <p className="text-[10px] font-black uppercase">{selectedFile.name}</p>
                      </div>
                    ) : (
                      <div>
                        <Upload className="w-8 h-8 text-brand-muted mx-auto mb-2" />
                        <p className="text-[10px] font-black uppercase text-brand-muted">Select Group File</p>
                      </div>
                    )}
                    <input type="file" className="hidden" onChange={handleFileChange} />
                  </label>
                  <button 
                    type="submit" 
                    disabled={uploading || !selectedFile}
                    className="w-full py-4 bg-slate-900 dark:bg-brand text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {uploading ? <UnifiedLoader size="sm" variant="light" /> : 'Finalize Submission'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GroupAssignmentView;