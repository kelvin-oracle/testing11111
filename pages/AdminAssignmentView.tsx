import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Assignment, CourseUnit, Submission, Profile } from '../types';
import { 
  ArrowLeft, 
  Download, 
  Search, 
  FileText, 
  CheckCircle2, 
  XCircle,
  RefreshCw
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { downloadFile } from '../services/downloadService';

const AdminAssignmentView: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [module, setModule] = useState<CourseUnit | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (id) fetchAdminDetails();
  }, [id]);

  const fetchAdminDetails = async () => {
    setLoading(true);
    try {
      const { data: asg } = await supabase.from('assignments').select('*').eq('id', id).single();
      if (asg) {
        setAssignment(asg);
        const { data: mod } = await supabase.from('course_modules').select('*').eq('id', asg.module_id).single();
        setModule(mod);

        const [subsRes, studentsRes] = await Promise.all([
          supabase.from('submissions').select('*').eq('assignment_id', asg.id),
          supabase.from('profiles').select('*').order('full_name')
        ]);

        setSubmissions(subsRes.data || []);
        setStudents(studentsRes.data || []);
      }
    } catch (error) {
      console.error("Error fetching admin details:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSingle = async (url: string, filename: string) => {
    await downloadFile(url, filename);
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <UnifiedLoader />
      <p className="text-[10px] font-black uppercase tracking-widest text-brand-muted">Loading Admin Data...</p>
    </div>
  );

  if (!assignment) return <div className="p-8 text-center text-brand-muted">Assignment not found</div>;

  const filteredStudents = students.filter(s => 
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.student_number.includes(searchTerm)
  );

  const submissionCount = submissions.length;
  const totalCount = students.length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 p-4 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <button 
          onClick={() => navigate('/assignments')} 
          className="flex items-center gap-2 text-brand-muted hover:text-brand-text transition-colors font-black text-[9px] uppercase tracking-widest"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
        </button>
        <button onClick={fetchAdminDetails} className="p-2 bg-brand-island hover:bg-brand-surface rounded-xl text-brand-muted transition-all">
           <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="bg-brand-surface rounded-[2.5rem] p-8 border border-slate-200 dark:border-white/5 shadow-xl">
        <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="bg-brand/10 text-brand px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border border-brand/20">
                {module?.course_code || 'UNIT'}
              </span>
              <span className="bg-slate-900 dark:bg-white/10 text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest">
                {submissionCount} / {totalCount} Submitted
              </span>
            </div>
            <h1 className="text-3xl font-black text-brand-text tracking-tight uppercase leading-none">{assignment.title}</h1>
          </div>
          <div className="w-full md:w-64 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted" />
            <input 
              className="w-full pl-11 pr-4 py-3 bg-brand-island dark:bg-slate-800 rounded-2xl border dark:border-white/5 outline-none font-bold text-xs text-brand-text placeholder:text-brand-muted/50" 
              placeholder="Search Student..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-[2rem] border border-slate-200 dark:border-white/5">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-brand-island dark:bg-slate-800/50 text-[9px] font-black uppercase text-brand-muted tracking-widest">
                <tr>
                  <th className="px-6 py-4">Student</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Submission Date</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredStudents.map(student => {
                  const sub = submissions.find(s => s.user_id === student.id);
                  return (
                    <tr key={student.id} className="hover:bg-brand-island/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <img src={student.profile_picture || `https://picsum.photos/seed/${student.id}/30`} className="w-8 h-8 rounded-xl object-cover grayscale" />
                          <div>
                            <p className="text-[11px] font-black text-brand-text">{student.full_name}</p>
                            <p className="text-[8px] font-mono text-brand-muted">{student.student_number}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {sub ? (
                          <span className="flex items-center gap-1.5 text-[9px] font-black text-emerald-600 bg-emerald-500/10 px-2 py-1 rounded-lg w-fit">
                            <CheckCircle2 className="w-3 h-3" /> SUBMITTED
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-[9px] font-black text-rose-500 bg-rose-500/10 px-2 py-1 rounded-lg w-fit">
                            <XCircle className="w-3 h-3" /> MISSING
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[10px] font-medium text-brand-muted">
                          {sub ? new Date(sub.submitted_at).toLocaleString() : '-'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {sub && sub.file_url ? (
                          <button 
                            onClick={() => handleDownloadSingle(sub.file_url!, sub.original_filename || `submission_${student.student_number}.pdf`)}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-brand text-white rounded-xl text-[8px] font-black uppercase tracking-widest shadow-md hover:brightness-110 active:scale-95 transition-all"
                          >
                            <Download className="w-3 h-3" /> Download
                          </button>
                        ) : (
                          <span className="text-[9px] font-bold text-brand-muted opacity-50">NO FILE</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminAssignmentView;