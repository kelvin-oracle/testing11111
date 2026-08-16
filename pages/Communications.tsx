import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { Profile } from '../types';
import { processTemplate } from '../utils/emailRenderer';
import { 
  Send, 
  Users, 
  AlertTriangle, 
  CheckCircle2, 
  BarChart3,
  Mail,
  Loader2,
  Link as LinkIcon
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import UnifiedLoader from '../components/UnifiedLoader';

interface CommunicationsProps {
  profile: Profile | null;
}

const Communications: React.FC<CommunicationsProps> = ({ profile }) => {
  const [messageType, setMessageType] = useState<'EMAIL' | 'APP_NOTIFICATION'>('EMAIL');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [buttonText, setButtonText] = useState('');
  const [buttonUrl, setButtonUrl] = useState('');
  const [audience, setAudience] = useState('ALL');
  const [selectedUser, setSelectedUser] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [modules, setModules] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  useEffect(() => {
    fetchModules();
    fetchLogs();
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    const { data } = await supabase.from('profiles').select('id, email, full_name, student_number').order('full_name');
    if (data) setUsers(data);
  };

  const fetchModules = async () => {
    const { data } = await supabase.from('modules').select('id, code, name').order('code');
    if (data) setModules(data);
  };

  const fetchLogs = async () => {
    setLoadingLogs(true);
    const { data } = await supabase
      .from('communication_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);
    if (data) setLogs(data);
    setLoadingLogs(false);
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return alert("Subject and body are required.");

    let targetDescription = audience;
    if (audience === 'SPECIFIC_USER') {
      const u = users.find(u => u.id === selectedUser);
      if (!u) return alert("Please select a user.");
      targetDescription = u.full_name || u.email;
    } else if (audience === 'CUSTOM_EMAIL') {
      if (!customEmail.trim()) return alert("Please enter an email address.");
      targetDescription = customEmail;
    }

    if (messageType === 'APP_NOTIFICATION') {
      if (!confirm(`Are you sure you want to broadcast this app notification to ${targetDescription}?`)) return;
      setIsSending(true);
      try {
        let recipientIds: string[] = [];
        if (audience === 'ALL') {
          recipientIds = users.map(u => u.id);
        } else if (audience === 'SPECIFIC_USER') {
          recipientIds = [selectedUser];
        } else if (audience === 'STUDENTS') {
          recipientIds = users.filter(u => u.role === 'STUDENT').map(u => u.id);
        } else if (audience === 'LECTURERS') {
          recipientIds = users.filter(u => u.role === 'LECTURER').map(u => u.id);
        } else if (audience === 'RETAKERS') {
          const { data: retakers } = await supabase.from('retakes').select('student_id');
          if (retakers) recipientIds = [...new Set(retakers.map((r: any) => r.student_id))] as string[];
        } else if (audience.startsWith('MODULE_')) {
          const moduleId = audience.replace('MODULE_', '');
          const { data: enrollments } = await supabase.from('enrollments').select('student_id').eq('module_id', moduleId);
          if (enrollments) recipientIds = [...new Set(enrollments.map((e: any) => e.student_id))] as string[];
        }

        if (recipientIds.length > 0 || audience === 'ALL') {
          const { error } = await supabase.from('custom_broadcasts').insert([{
            sender_id: profile?.id,
            subject: subject,
            message: body,
            audience: audience,
            recipient_ids: audience === 'ALL' ? [] : recipientIds
          }]);
          if (error) throw error;
        }
        alert('App notification broadcast sent successfully!');
        setSubject('');
        setBody('');
      } catch (err: any) {
        alert("Send failed: " + err.message);
      } finally {
        setIsSending(false);
      }
      return;
    }

    if (!confirm(`Are you sure you want to send this message to ${targetDescription}?`)) return;

    setIsSending(true);
    try {
      let finalHtml = body.replace(/\n/g, '<br>');
      if (buttonText.trim() && buttonUrl.trim()) {
        finalHtml += `<div style="text-align: center; margin-top: 30px;"><a href="${buttonUrl}" class="btn">${buttonText}</a></div>`;
      }
      const processedHtml = processTemplate(finalHtml);

      if (audience === 'SPECIFIC_USER' || audience === 'CUSTOM_EMAIL') {
        let toEmail = customEmail;
        if (audience === 'SPECIFIC_USER') {
          const u = users.find(u => u.id === selectedUser);
          toEmail = u?.email || '';
          
          // Also insert into app_mail for in-app messaging
          if (u) {
            await supabase.from('app_mail').insert([{
              sender_id: profile?.id,
              recipient_ids: [u.id],
              subject: subject,
              body: body,
              is_broadcast: false
            }]);
          }
        }

        const { data, error } = await supabase.functions.invoke('send-email', {
          body: {
            to: toEmail,
            subject,
            html: processedHtml,
            sender: { name: "Civil Class Hub Admin", email: "agaba@kelvinsunday.site" }
          }
        });

        if (error) throw new Error(error.message);
        
        // Log it manually since send-email doesn't log to communication_logs
        await supabase.from('communication_logs').insert([{
          admin_id: profile?.id,
          audience: audience === 'SPECIFIC_USER' ? `USER_${selectedUser}` : `EMAIL_${customEmail}`,
          subject,
          sent_count: 1,
          failed_count: 0
        }]);

        alert(`Email sent successfully to ${toEmail}!`);
      } else {
        const { data, error } = await supabase.functions.invoke('broadcast-communication', {
          body: {
            subject,
            htmlBody: processedHtml,
            audience,
            adminId: profile?.id
          }
        });

        if (error) throw new Error(error.message);
        if (!data?.success) throw new Error(data?.error || "Unknown error");

        // Insert into app_mail for in-app messaging
        let recipientIds: string[] = [];
        if (audience === 'ALL') {
          recipientIds = users.map(u => u.id);
        } else if (audience === 'STUDENTS') {
          recipientIds = users.filter(u => u.role === 'STUDENT').map(u => u.id);
        } else if (audience === 'LECTURERS') {
          recipientIds = users.filter(u => u.role === 'LECTURER').map(u => u.id);
        } else if (audience === 'RETAKERS') {
          const { data: retakers } = await supabase.from('retakes').select('student_id');
          if (retakers) recipientIds = [...new Set(retakers.map((r: any) => r.student_id))] as string[];
        } else if (audience.startsWith('MODULE_')) {
          const moduleId = audience.replace('MODULE_', '');
          const { data: enrollments } = await supabase.from('enrollments').select('student_id').eq('module_id', moduleId);
          if (enrollments) recipientIds = [...new Set(enrollments.map((e: any) => e.student_id))] as string[];
        }

        if (recipientIds.length > 0) {
          await supabase.from('app_mail').insert([{
            sender_id: profile?.id,
            recipient_ids: audience === 'ALL' ? [] : recipientIds,
            subject: subject,
            body: body,
            is_broadcast: audience === 'ALL'
          }]);
        }

        alert(`Broadcast sent successfully! Sent: ${data.sent}, Failed: ${data.failed}`);
      }

      setSubject('');
      setBody('');
      setButtonText('');
      setButtonUrl('');
      setCustomEmail('');
      fetchLogs();
    } catch (err: any) {
      alert("Send failed: " + err.message);
    } finally {
      setIsSending(false);
    }
  };

  const chartData = logs.slice(0, 10).reverse().map(log => ({
    name: new Date(log.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    Sent: log.sent_count,
    Failed: log.failed_count
  }));

  if (profile?.role !== 'ADMIN') {
    return (
      <div className="p-6 text-center text-rose-500 font-bold">
        <AlertTriangle className="w-12 h-12 mx-auto mb-4" />
        Unauthorized Access
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-brand-text uppercase tracking-tight flex items-center gap-3">
            <Mail className="w-8 h-8 md:w-10 md:h-10 text-brand" />
            Communications
          </h1>
          <p className="text-brand-muted font-bold uppercase tracking-widest text-xs mt-2">
            Broadcast Emails & Direct Messages
          </p>
          <p className="text-emerald-500 font-bold uppercase tracking-widest text-[10px] mt-1">
            * Uses agaba@kelvinsunday.site as default sender
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Composer Form */}
        <div className="lg:col-span-2 bg-brand-surface dark:bg-white/5 rounded-[2.5rem] p-6 md:p-8 shadow-xl border border-slate-200 dark:border-white/10">
          <h2 className="text-xl font-black text-brand-text uppercase tracking-tight mb-6 flex items-center gap-2">
            <Send className="w-5 h-5 text-brand" /> Compose Message
          </h2>
          
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => setMessageType('EMAIL')}
              className={`flex-1 py-3 rounded-xl font-bold uppercase tracking-widest text-xs transition-all ${
                messageType === 'EMAIL' 
                  ? 'bg-brand text-white shadow-lg shadow-brand/20' 
                  : 'bg-slate-100 dark:bg-slate-800 text-brand-muted hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Email Broadcast
            </button>
            <button
              onClick={() => setMessageType('APP_NOTIFICATION')}
              className={`flex-1 py-3 rounded-xl font-bold uppercase tracking-widest text-xs transition-all ${
                messageType === 'APP_NOTIFICATION' 
                  ? 'bg-brand text-white shadow-lg shadow-brand/20' 
                  : 'bg-slate-100 dark:bg-slate-800 text-brand-muted hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              App Notification
            </button>
          </div>

          <form onSubmit={handleBroadcast} className="space-y-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-brand-muted mb-2">Target Audience</label>
              <select 
                value={audience}
                onChange={e => setAudience(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-brand/50 transition-all font-medium text-brand-text"
              >
                <option value="ALL">All Users</option>
                <option value="RETAKERS">Retakers Only</option>
                <option value="SPECIFIC_USER">Specific User</option>
                <option value="CUSTOM_EMAIL">Custom Email Address</option>
                <optgroup label="Specific Modules">
                  {modules.map(m => (
                    <option key={m.id} value={`MODULE_${m.id}`}>{m.code} - {m.name}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            {audience === 'SPECIFIC_USER' && (
              <div className="animate-in fade-in slide-in-from-top-2">
                <label className="block text-xs font-bold uppercase tracking-widest text-brand-muted mb-2">Select User</label>
                <select 
                  value={selectedUser}
                  onChange={e => setSelectedUser(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-brand/50 transition-all font-medium text-brand-text"
                  required
                >
                  <option value="">-- Select a User --</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.full_name || 'Unknown'} ({u.email}) {u.student_number ? `- ${u.student_number}` : ''}</option>
                  ))}
                </select>
              </div>
            )}

            {audience === 'CUSTOM_EMAIL' && (
              <div className="animate-in fade-in slide-in-from-top-2">
                <label className="block text-xs font-bold uppercase tracking-widest text-brand-muted mb-2">Email Address</label>
                <input 
                  type="email"
                  value={customEmail}
                  onChange={e => setCustomEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-brand/50 transition-all font-medium text-brand-text"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-brand-muted mb-2">Subject</label>
              <input 
                type="text"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Important Update: Mid-Semester Exams"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-brand/50 transition-all font-medium text-brand-text"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-brand-muted mb-2">Message Body (HTML Supported)</label>
              <textarea 
                value={body}
                onChange={e => setBody(e.target.value)}
                placeholder="Dear Engineers,&#10;&#10;Please note that..."
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-brand/50 transition-all font-medium min-h-[200px] resize-y font-mono text-sm text-brand-text"
                required
              />
            </div>

            {messageType === 'EMAIL' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-white/10">
                <div className="md:col-span-2">
                  <h3 className="text-sm font-bold text-brand-text flex items-center gap-2 mb-1">
                    <LinkIcon className="w-4 h-4 text-brand" /> Call to Action Button (Optional)
                  </h3>
                  <p className="text-xs text-brand-muted mb-4">Add a styled button at the bottom of your email without writing HTML.</p>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-brand-muted mb-2">Button Text</label>
                  <input 
                    type="text"
                    value={buttonText}
                    onChange={e => setButtonText(e.target.value)}
                    placeholder="e.g. View Assignment"
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-brand/50 transition-all font-medium text-brand-text text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-brand-muted mb-2">Button URL</label>
                  <input 
                    type="url"
                    value={buttonUrl}
                    onChange={e => setButtonUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-brand/50 transition-all font-medium text-brand-text text-sm"
                  />
                </div>
              </div>
            )}

            <button 
              type="submit"
              disabled={isSending}
              className="w-full py-4 bg-brand hover:bg-brand/90 text-white rounded-xl font-black uppercase tracking-widest shadow-lg shadow-brand/30 transition-all active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {isSending ? <UnifiedLoader size="sm" variant="light" /> : <><Send className="w-5 h-5" /> Dispatch Message</>}
            </button>
          </form>
        </div>

        {/* Analytics & Logs */}
        <div className="space-y-8">
          <div className="bg-brand-surface dark:bg-white/5 rounded-[2.5rem] p-6 shadow-xl border border-slate-200 dark:border-white/10">
            <h2 className="text-lg font-black text-brand-text uppercase tracking-tight mb-6 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-500" /> Delivery Analytics
            </h2>
            
            <div className="h-64 w-full">
              {loadingLogs ? (
                <div className="h-full flex items-center justify-center"><UnifiedLoader size="sm" /></div>
              ) : chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="name" tick={{fontSize: 10}} stroke="#64748b" />
                    <YAxis tick={{fontSize: 10}} stroke="#64748b" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff' }}
                      itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                    <Bar dataKey="Sent" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Failed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-brand-muted text-xs font-bold uppercase">No Data Available</div>
              )}
            </div>
          </div>

          <div className="bg-brand-surface dark:bg-white/5 rounded-[2.5rem] p-6 shadow-xl border border-slate-200 dark:border-white/10">
            <h2 className="text-lg font-black text-brand-text uppercase tracking-tight mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-brand" /> Recent Messages
            </h2>
            <div className="space-y-3 max-h-[300px] overflow-y-auto no-scrollbar pr-2">
              {logs.map(log => (
                <div key={log.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <div className="flex justify-between items-start mb-2">
                    <p className="text-sm font-bold text-brand-text truncate pr-2">{log.subject}</p>
                    <span className="text-[9px] font-black uppercase tracking-widest text-brand-muted shrink-0">
                      {new Date(log.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest">
                    <span className="text-brand bg-brand/10 px-2 py-1 rounded-md truncate max-w-[120px]">{log.audience}</span>
                    <span className="text-emerald-500 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {log.sent_count}</span>
                    {log.failed_count > 0 && <span className="text-rose-500 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {log.failed_count}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Communications;
