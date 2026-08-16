
import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Appeal } from '../types';
import UserAdminProfileView from '../components/UserAdminProfileView';
import { 
  X, CheckCircle2, User, RefreshCw, Mail, 
  Loader2, Clock, ShieldAlert, Fingerprint, 
  Calendar, Search, Hash, Shield, FileQuestion
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import EmptyState from '../components/EmptyState';
import { notifyAccessApproved, notifyAccessDenied, notifyAccessRestored } from '../services/emailService';

type TabType = 'PENDING' | 'PAST' | 'APPEALS';

const ApprovalsAdmin: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { requestId } = useParams();
  const [activeTab, setActiveTab] = useState<TabType>('PENDING');
  
  const [approvals, setApprovals] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [selectedAppeal, setSelectedAppeal] = useState<Appeal | null>(null);
  const [selectedUserProfile, setSelectedUserProfile] = useState<any>(null); 

  const [customMessage, setCustomMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    const waiter = new Promise(resolve => setTimeout(resolve, 2000));
    try {
      if (activeTab === 'APPEALS') {
        const { data } = await supabase.from('appeals').select(`*, profiles!user_id(*)`).order('created_at', { ascending: false });
        setAppeals(data || []);
      } else {
        let query = supabase.from('approvals').select('*');
        if (activeTab === 'PENDING') query = query.eq('status', 'PENDING');
        else query = query.in('status', ['APPROVED', 'REJECTED']);
        const { data } = await query.order('requested_at', { ascending: false });
        setApprovals(data || []);
      }
    } catch (err) { console.error('Registry Query Error:', err); }
    finally { 
      await waiter;
      setLoading(false); 
    }
  };

  const handleAppealClick = async (appeal: Appeal) => {
    if (appeal.profiles) {
      setSelectedUserProfile(appeal.profiles);
      setSelectedAppeal(appeal);
    } else {
      setSelectedAppeal(appeal);
    }
  };

  const resolveAppeal = async (status: 'APPROVED' | 'REJECTED') => {
    if (!selectedAppeal) return;
    if (!confirm(`Confirm ${status} for appeal from ${selectedAppeal.email}?`)) return;

    setProcessing(true);
    try {
      if (status === 'APPROVED') {
        if (selectedAppeal.user_id) {
          await supabase.from('profiles').update({ is_locked: false, lock_reason: null }).eq('id', selectedAppeal.user_id);
        } else {
          await supabase.from('blacklisted_emails').delete().eq('email', selectedAppeal.email);
          await supabase.from('allowed_users').upsert([{ email: selectedAppeal.email }], { onConflict: 'email' });
        }
        
        await notifyAccessRestored(selectedAppeal.email, 'Engineer');
      } 

      await supabase.from('appeals').update({ status }).eq('id', selectedAppeal.id);
      
      alert(`Appeal ${status}.`);
      setSelectedAppeal(null);
      setSelectedUserProfile(null);
      fetchData();
    } catch (err: any) { alert(err.message); }
    finally { setProcessing(false); }
  };

  const handleApprovalAction = async (status: 'APPROVED' | 'REJECTED') => {
    if (!customMessage.trim()) return alert('Terminal Error: Directive message cannot be empty.');
    if (!selectedRequest) return;

    setProcessing(true);
    try {
      if (status === 'APPROVED') {
          await notifyAccessApproved(selectedRequest.email, selectedRequest.full_name, customMessage);
      } else {
          await notifyAccessDenied(selectedRequest.email, selectedRequest.full_name, customMessage);
      }

      const emailLower = selectedRequest.email.toLowerCase().trim();
      
      if (status === 'APPROVED') {
        await supabase.from('allowed_users').upsert([{ email: emailLower }], { onConflict: 'email' });
        await supabase.from('blacklisted_emails').delete().eq('email', emailLower);
      } else {
        await supabase.from('blacklisted_emails').upsert([{ email: emailLower, reason: customMessage }], { onConflict: 'email' });
        await supabase.from('allowed_users').delete().eq('email', emailLower);
      }

      await supabase.from('approvals').update({ status }).eq('id', selectedRequest.id);
      
      setSelectedRequest(null);
      setCustomMessage('');
      fetchData();
    } catch (err: any) { alert(err.message); }
    finally { setProcessing(false); }
  };

  const filteredItems = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (activeTab === 'APPEALS') {
        return appeals.filter(a => a.email.includes(term) || a.appeal_text.toLowerCase().includes(term));
    }
    return approvals.filter(a => a.full_name.toLowerCase().includes(term) || a.email.toLowerCase().includes(term));
  }, [approvals, appeals, searchTerm, activeTab]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20 p-2 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-2">
        <div>
          <h1 className="text-3xl font-black text-brand-text tracking-tighter uppercase">Gatekeeper</h1>
          <p className="text-[9px] font-black text-brand-muted uppercase tracking-[0.3em] mt-1 flex items-center gap-2">
            <Shield className="w-3 h-3 text-brand" /> Identity & Access Control
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchData} className="bg-brand-surface border border-slate-200 dark:border-white/5 text-brand-muted font-black py-3 px-6 rounded-2xl hover:border-brand/30 transition-all flex items-center justify-center gap-2 active:scale-95 shadow-sm text-[10px] uppercase tracking-widest">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Sync
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-2">
        <div className="flex gap-1 p-1 bg-brand-island rounded-xl w-full md:w-fit overflow-x-auto no-scrollbar border dark:border-white/5 shadow-inner">
          {(['PENDING', 'PAST', 'APPEALS'] as const).map(tab => (
            <button 
              key={tab} 
              onClick={() => setActiveTab(tab)} 
              className={`px-8 py-2 rounded-lg font-black text-[9px] uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === tab ? 'bg-brand text-white shadow-md border dark:border-white/10' : 'text-brand-muted dark:text-brand-text hover:text-brand'}`}
            >
              {tab === 'APPEALS' ? 'Blocked Appeals' : tab === 'PENDING' ? 'New Requests' : 'History'}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-sm">
           <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted" />
           <input type="text" placeholder="Filter identities..." className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-brand-surface outline-none focus:ring-4 focus:ring-brand/5 font-bold text-[11px] shadow-sm text-brand-text placeholder:text-brand-muted/40" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>
      </div>

      <div className="bg-brand-surface rounded-[2.5rem] border border-slate-100 dark:border-white/5 shadow-xl overflow-hidden min-h-[400px]">
        {filteredItems.length === 0 ? (
            <div className="pt-20">
             <EmptyState 
                icon={CheckCircle2}
                title="No pending approvals"
                description="All approval requests have been handled. New sign-up requests will appear here."
             />
            </div>
        ) : (
        <div className="overflow-x-auto no-scrollbar">
           <table className="w-full text-left table-fixed">
              <thead className="bg-brand-island/50 text-[8px] font-black uppercase tracking-[0.2em] text-brand-muted border-b dark:border-white/5">
                <tr>
                  <th className="w-[40%] px-8 py-5 text-brand-muted">Identity Profile</th>
                  <th className="w-[40%] px-8 py-5 text-brand-muted">{activeTab === 'APPEALS' ? 'Appeal Context' : 'Academic Credentials'}</th>
                  <th className="w-[20%] px-8 py-5 text-right text-brand-muted">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredItems.map((item: any) => (
                    <tr key={item.id} className="hover:bg-brand-island/40 transition-colors group cursor-pointer" onClick={() => activeTab === 'APPEALS' ? handleAppealClick(item) : setSelectedRequest(item)}>
                       <td className="px-8 py-5">
                          <div className="flex items-center gap-4 min-w-0">
                             <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${activeTab === 'APPEALS' ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 'bg-brand-island text-brand-muted dark:border-white/10'}`}>
                                {activeTab === 'APPEALS' ? <ShieldAlert className="w-5 h-5" /> : <User className="w-5 h-5" />}
                             </div>
                             <div className="truncate">
                                <p className="text-sm font-black text-brand-text truncate tracking-tight">{item.full_name || 'Restricted Node'}</p>
                                <p className="text-[8px] font-bold text-brand-muted uppercase tracking-widest mt-0.5 truncate">{item.email}</p>
                             </div>
                          </div>
                       </td>
                       <td className="px-8 py-5">
                          {activeTab === 'APPEALS' ? (
                             <p className="text-[10px] font-medium text-brand-text italic truncate">"{item.appeal_text}"</p>
                          ) : (
                             <div className="space-y-1">
                                <p className="text-[10px] font-black text-brand-text opacity-80 font-mono tracking-tighter">REG: {item.reg_number}</p>
                                <p className="text-[9px] font-bold text-brand-muted font-mono">STU: {item.student_number}</p>
                             </div>
                          )}
                       </td>
                       <td className="px-8 py-5 text-right">
                          <button className="px-4 py-2 bg-slate-900 dark:bg-brand text-white rounded-lg text-[8px] font-black uppercase tracking-widest hover:brightness-110 transition-all shadow-sm">Evaluate</button>
                       </td>
                    </tr>
                  ))}
              </tbody>
           </table>
        </div>
        )}
      </div>

      {/* Standard Approval Modal */}
      {selectedRequest && activeTab !== 'APPEALS' && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={() => setSelectedRequest(null)}></div>
          <div className="bg-brand-surface rounded-[2.5rem] w-full max-w-lg p-6 relative shadow-2xl animate-in zoom-in-95 border border-slate-200 dark:border-white/10">
             <div className="p-4 space-y-6">
                <div className="flex items-center gap-4">
                   <div className="w-16 h-16 bg-brand-island rounded-[1.5rem] flex items-center justify-center border dark:border-white/5"><User className="w-8 h-8 text-brand-muted" /></div>
                   <div>
                      <h2 className="text-2xl font-black text-brand-text uppercase">{selectedRequest.full_name}</h2>
                      <p className="text-[10px] font-black text-brand-muted uppercase tracking-widest">{selectedRequest.email}</p>
                   </div>
                </div>
                <div className="bg-brand-island p-6 rounded-3xl border dark:border-white/5 text-sm italic font-medium text-brand-text/80">"{selectedRequest.notes}"</div>
                {selectedRequest.status === 'PENDING' && (
                   <textarea rows={3} className="w-full p-4 bg-brand-island rounded-2xl text-xs font-bold outline-none border dark:border-white/5 resize-none" placeholder="SMTP Directive Message..." value={customMessage} onChange={e => setCustomMessage(e.target.value)} />
                )}
                <div className="flex gap-2">
                   {selectedRequest.status === 'PENDING' ? (
                      <>
                        <button onClick={() => handleApprovalAction('REJECTED')} disabled={processing} className="flex-1 py-4 bg-rose-500/10 text-rose-500 font-black rounded-2xl uppercase text-[10px] tracking-widest hover:bg-rose-500 hover:text-white transition-all">
                           {processing ? <UnifiedLoader size="sm" variant="dark" /> : 'Reject'}
                        </button>
                        <button onClick={() => handleApprovalAction('APPROVED')} disabled={processing} className="flex-[2] py-4 bg-emerald-600 text-white font-black rounded-2xl uppercase text-[10px] tracking-widest hover:brightness-110 transition-all">
                           {processing ? <UnifiedLoader size="sm" variant="light" /> : 'Authorize'}
                        </button>
                      </>
                   ) : <button onClick={() => setSelectedRequest(null)} className="w-full py-4 bg-brand-island font-black text-xs uppercase rounded-2xl">Close</button>}
                </div>
             </div>
          </div>
        </div>
      )}

      {/* Appeal View Modal (For Email-only Appeals) */}
      {selectedAppeal && !selectedUserProfile && (
         <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={() => setSelectedAppeal(null)}></div>
            <div className="bg-brand-surface rounded-[2.5rem] w-full max-w-lg p-8 relative shadow-2xl animate-in zoom-in-95 border border-white/10">
               <h2 className="text-xl font-black text-rose-500 uppercase tracking-tight mb-6 flex items-center gap-3"><ShieldAlert className="w-6 h-6" /> Restricted Identity Appeal</h2>
               <div className="space-y-4">
                  <div className="p-4 bg-brand-island rounded-2xl border dark:border-white/5">
                     <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest">Appellant Email</p>
                     <p className="text-lg font-bold text-brand-text">{selectedAppeal.email}</p>
                  </div>
                  <div className="p-6 bg-brand-island rounded-3xl border dark:border-white/5">
                     <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest mb-2">Justification Statement</p>
                     <p className="text-sm font-medium italic text-brand-text leading-relaxed">"{selectedAppeal.appeal_text}"</p>
                  </div>
                  {selectedAppeal.status === 'PENDING' ? (
                     <div className="flex gap-3 mt-6">
                        <button onClick={() => resolveAppeal('REJECTED')} disabled={processing} className="flex-1 py-4 bg-rose-500/10 text-rose-500 font-black uppercase text-[10px] tracking-widest rounded-2xl hover:bg-rose-500 hover:text-white transition-all">
                           {processing ? <UnifiedLoader size="sm" variant="dark" /> : 'Reject Appeal'}
                        </button>
                        <button onClick={() => resolveAppeal('APPROVED')} disabled={processing} className="flex-[2] py-4 bg-emerald-600 text-white font-black uppercase text-[10px] tracking-widest rounded-2xl hover:brightness-110 transition-all shadow-xl">
                           {processing ? <UnifiedLoader size="sm" variant="light" /> : 'Accept & Whitelist'}
                        </button>
                     </div>
                  ) : <div className="text-center py-4 font-black uppercase text-xs opacity-50">Appeal Resolved: {selectedAppeal.status}</div>}
               </div>
            </div>
         </div>
      )}

      {/* Appeal View Modal (For Existing Users) */}
      {selectedUserProfile && selectedAppeal && (
         <UserAdminProfileView 
            user={selectedUserProfile} 
            onClose={() => { setSelectedUserProfile(null); setSelectedAppeal(null); }}
            onUpdate={fetchData}
         />
      )}
    </div>
  );
};

export default ApprovalsAdmin;
