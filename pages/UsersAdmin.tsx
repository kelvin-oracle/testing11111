
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { supabase } from '../supabaseClient';
import { Profile, StaticPhoto, CourseUnit } from '../types';
import { 
  Download, Search, Shield, UserPlus, Lock, Unlock, Eye, MessageSquare, 
  Sparkles, Database, LayoutGrid, Image as ImageIcon,
  ChevronUp, ChevronDown, CheckCircle, FileSpreadsheet, Trash2,
  FileText, Smartphone, TrendingUp, History, X, CheckSquare, Square,
  Camera, Plus, RefreshCw, Upload, Activity, ShieldCheck, Zap,
  AlertTriangle, ArrowUpAZ, ArrowDownZA, ClipboardCheck, Ban,
  FileCheck, Globe, Save, Mail, Monitor, Filter, UserX, Loader2
} from 'lucide-react';
import PolicyViewer from '../components/PolicyViewer';
import UserAdminProfileView from '../components/UserAdminProfileView';
import UnifiedLoader from '../components/UnifiedLoader';
import { UserTableSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';
import AppReleaseManager from '../components/AppReleaseManager';
import SemesterArchiver from '../components/SemesterArchiver';
import CourseUnitsAdmin from '../components/CourseUnitsAdmin';
import { downloadFile } from '../services/downloadService';
import { uploadToR2 } from '../services/r2Service';

type SortKey = keyof Profile | 'data_transfer' | 'email' | 'ai_tokens_used' | 'login_count';

interface ExtendedStaticPhoto extends StaticPhoto {
  platform?: 'MOBILE' | 'DESKTOP';
}

const UsersAdmin: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'MANAGEMENT' | 'ALLOWED_LIST' | 'BLACKLIST' | 'PORTAL_BRANDING' | 'POLICIES' | 'RELEASES' | 'DIAGNOSTICS' | 'ARCHIVE' | 'MODULES'>('MANAGEMENT');
  const [users, setUsers] = useState<Profile[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const [allowedUsers, setAllowedUsers] = useState<any[]>([]);
  const [blacklistedUsers, setBlacklistedUsers] = useState<any[]>([]);
  const [staticPhotos, setStaticPhotos] = useState<ExtendedStaticPhoto[]>([]);
  const [modules, setModules] = useState<CourseUnit[]>([]); // For Export Filters
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'ASC' | 'DESC' }>({ key: 'full_name', direction: 'ASC' });
  const [showUserDetail, setShowUserDetail] = useState<Profile | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState<'ENROLL' | 'BLACKLIST' | null>(null);
  const [bulkInput, setBulkInput] = useState('');

  // Export State
  const [exportModuleId, setExportModuleId] = useState<string>('all');
  const [exportProgress, setExportProgress] = useState<string>('');

  // Policy Editor State
  const [policyData, setPolicyData] = useState({ privacy: '', terms: '', version: 1 });
  const [editMode, setEditMode] = useState<'PRIVACY' | 'TERMS'>('PRIVACY');

  // Diagnostics State
  const [diagStatus, setDiagStatus] = useState({ ai: 'Checking...', r2: 'Checking...' });

  // Branding State
  const [isUploadingBranding, setIsUploadingBranding] = useState(false);
  const [brandingPlatform, setBrandingPlatform] = useState<'MOBILE' | 'DESKTOP'>('DESKTOP');
  const brandingInputRef = useRef<HTMLInputElement>(null);

  // Current User State for Prime Admin Check
  const [currentUser, setCurrentUser] = useState<any>(null);

  const availableColumns = [
    { key: 'full_name', label: 'Official Name' },
    { key: 'student_number', label: 'Student No.' },
    { key: 'reg_number', label: 'Reg. Number' },
    { key: 'email', label: 'Auth Email' },
    { key: 'student_email', label: 'Student Email' },
    { key: 'phone_number', label: 'Contact' },
    { key: 'username', label: 'Identity Handle' },
    { key: 'role', label: 'Role' },
    { key: 'is_retaker', label: 'Retaker Status' },
    { key: 'retake_courses', label: 'Retake Modules' },
    { key: 'login_count', label: 'Logins' },
    { key: 'ai_tokens_used', label: 'AI Tokens' }
  ];

  const [selectedColumns, setSelectedColumns] = useState<string[]>(['full_name', 'student_number', 'reg_number', 'email', 'phone_number', 'role', 'is_retaker']);

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
    };
    getUser();
  }, []);

  useEffect(() => { 
    if (activeTab === 'RELEASES') return; 
    fetchData(); 
    if (activeTab === 'DIAGNOSTICS') {
      runDiagnostics();
    }
    if (activeTab === 'POLICIES') {
      fetchPolicies();
    }
  }, [activeTab, page]);

  const runDiagnostics = async () => {
    setDiagStatus({ ai: 'Pinging Edge...', r2: 'Pinging Edge...' });
    try {
        const { error } = await supabase.functions.invoke('hub-ai', { body: { message: 'ping', history: [] } });
        setDiagStatus(prev => ({ ...prev, ai: error ? 'OFFLINE' : 'SECURE (EDGE)' }));
    } catch {
        setDiagStatus(prev => ({ ...prev, ai: 'ERROR' }));
    }
    try {
        const { data, error } = await supabase.functions.invoke('get-r2-config');
        setDiagStatus(prev => ({ ...prev, r2: (data && !error) ? 'SECURE (EDGE)' : 'OFFLINE' }));
    } catch {
        setDiagStatus(prev => ({ ...prev, r2: 'ERROR' }));
    }
  };

  const fetchData = async () => {
    if (users.length === 0 && allowedUsers.length === 0) setLoading(true);
    try {
      // Fetch Modules for Filter
      const { getActiveCourseUnits } = await import('../services/courseService');
      const mods = await getActiveCourseUnits();
      setModules(mods || []);

      if (activeTab === 'MANAGEMENT') {
        const from = page * pageSize;
        const to = from + pageSize - 1;
        const { data, count } = await supabase.from('profiles')
          .select('id, full_name, student_number, reg_number, email, student_email, phone_number, username, is_retaker, retake_courses, login_count, ai_tokens_used, resource_views_count, resource_downloads_count, ai_chats_count, profile_picture, role, is_locked, lock_reason', { count: 'exact' })
          .range(from, to);
        setUsers(data || []);
        setTotalUsers(count || 0);
        if (showUserDetail) {
           const updatedUser = (data || []).find((u: Profile) => u.id === showUserDetail.id);
           if (updatedUser) setShowUserDetail(updatedUser);
        }
      } else if (activeTab === 'ALLOWED_LIST') {
        const { data } = await supabase.from('allowed_users').select('*').order('email');
        setAllowedUsers(data || []);
      } else if (activeTab === 'BLACKLIST') {
        const { data } = await supabase.from('blacklisted_emails').select('*').order('email');
        setBlacklistedUsers(data || []);
      } else if (activeTab === 'PORTAL_BRANDING') {
        const { data } = await supabase.from('static_photos').select('*').order('updated_at', { ascending: false });
        setStaticPhotos(data || []);
      }
    } catch (err) { console.error(err); } finally { 
      setLoading(false); 
    }
  };

  const fetchPolicies = async () => {
    const { data } = await supabase.from('system_settings').select('*').in('key', ['privacy_policy_text', 'terms_text', 'policy_version']);
    if (data) {
      setPolicyData({
        privacy: data.find((s: any) => s.key === 'privacy_policy_text')?.value || '',
        terms: data.find((s: any) => s.key === 'terms_text')?.value || '',
        version: parseInt(data.find((s: any) => s.key === 'policy_version')?.value || '1')
      });
    }
  };

  const handleSavePolicy = async () => {
    if (!confirm('Warning: Updating policies will force ALL users to re-accept them on next login. Proceed?')) return;
    setSubmitting(true);
    try {
      const nextVersion = (policyData.version || 0) + 1;
      const { error } = await supabase.from('system_settings').upsert([
        { key: 'privacy_policy_text', value: policyData.privacy },
        { key: 'terms_text', value: policyData.terms },
        { key: 'policy_version', value: nextVersion.toString() }
      ], { onConflict: 'key' }); 
      if (error) throw error;
      setPolicyData(prev => ({ ...prev, version: nextVersion }));
      alert(`Policies synchronized. System version upgraded to v${nextVersion}.`);
    } catch (err: any) { alert("Policy Save Failed: " + err.message); } finally { setSubmitting(false); }
  };

  const sortedUsers = useMemo(() => {
    const list = [...users].filter(u => 
      u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      u.username.toLowerCase().includes(searchTerm.toLowerCase()) || 
      u.email.toLowerCase().includes(searchTerm.toLowerCase())
    );
    list.sort((a, b) => {
      const valA = (a as any)[sortConfig.key] ?? 0;
      const valB = (b as any)[sortConfig.key] ?? 0;
      if (valA < valB) return sortConfig.direction === 'ASC' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'ASC' ? 1 : -1;
      return 0;
    });
    return list;
  }, [users, sortConfig, searchTerm]);

  const handleSort = (key: SortKey) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'ASC' ? 'DESC' : 'ASC'
    }));
  };

  const handleBulkSubmit = async () => {
    if (!bulkInput.trim()) return;
    const emails = bulkInput.split(/[\n,]/).map(e => e.trim().toLowerCase()).filter(e => e.includes('@'));
    if (emails.length === 0) return alert("Identify valid email nodes.");
    setSubmitting(true);
    try {
      if (showBulkModal === 'ENROLL') {
        const payload = emails.map(email => ({ email }));
        const { error } = await supabase.from('allowed_users').upsert(payload, { onConflict: 'email' });
        if (error) throw error;
      } else {
        const reason = prompt("Restriction Code (Reason):") || "Registry Security Protocol";
        const payload = emails.map(email => ({ email, reason }));
        const { error } = await supabase.from('blacklisted_emails').upsert(payload, { onConflict: 'email' });
        if (error) throw error;
        await supabase.from('allowed_users').delete().in('email', emails);
      }
      fetchData();
      setShowBulkModal(null);
      setBulkInput('');
    } catch (err: any) { alert(err.message); }
    finally { setSubmitting(true); fetchData(); setSubmitting(false); }
  };

  const handleExportXLSX = async () => {
    if (selectedColumns.length === 0) return alert("Select columns for export.");
    setSubmitting(true);
    setExportProgress("Initiating database connection...");

    try {
      // Fetch all students for export, handling potential Supabase limits (default 1000)
      let allUsers: any[] = [];
      let fetchError = null;
      let hasMore = true;
      let from = 0;
      const step = 1000;
      let batchNum = 1;

      while (hasMore) {
        setExportProgress(`Fetching users batch ${batchNum} (${allUsers.length} loaded)...`);
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .range(from, from + step - 1);
        
        if (error) {
          fetchError = error;
          break;
        }
        
        if (data && data.length > 0) {
          allUsers = [...allUsers, ...data];
          from += step;
          batchNum++;
          if (data.length < step) hasMore = false;
        } else {
          hasMore = false;
        }
      }

      if (fetchError) throw fetchError;

      setExportProgress(`Formatting ${allUsers.length} user records...`);

      const studentsToExport = allUsers || [];

      // 1. Separate Regular Students and Retakers
      const regularStudents = studentsToExport.filter(u => !u.is_retaker);
      let relevantRetakers = studentsToExport.filter(u => u.is_retaker);

      // 2. Filter Retakers by Module (if specific module selected)
      if (exportModuleId !== 'all') {
         const targetModule = modules.find(m => m.id === exportModuleId);
         relevantRetakers = relevantRetakers.filter(u => {
            if (!u.retake_courses || !Array.isArray(u.retake_courses)) return false;
            // Check against ID or Course Code (fallback)
            return u.retake_courses.includes(exportModuleId) || 
                   (targetModule && u.retake_courses.includes(targetModule.course_code));
         });
      }

      // 3. Sort both lists alphabetically
      regularStudents.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));
      relevantRetakers.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));

      // 4. Combine: Regulars first, then Retakers
      const exportList = [...regularStudents, ...relevantRetakers];

      setExportProgress(`Compiling Excel worksheet for ${exportList.length} users...`);

      // 5. Construct Excel Workbook using 'xlsx' library
      const headers = ["S/N", ...selectedColumns.map(key => {
        const colDef = availableColumns.find(c => c.key === key);
        return colDef ? colDef.label : key;
      })];

      const rows = exportList.map((user, index) => {
         const rowObj: Record<string, any> = { "S/N": index + 1 };
         selectedColumns.forEach(key => {
            const colDef = availableColumns.find(c => c.key === key);
            const label = colDef ? colDef.label : key;
            const val = (user as any)[key];
            if (key === 'is_retaker') {
               rowObj[label] = val ? 'YES' : 'NO';
            } else if (key === 'retake_courses' && Array.isArray(val)) {
               rowObj[label] = val.map((id: string) => modules.find(m => m.id === id)?.course_code || id).join(', ');
            } else {
               rowObj[label] = val != null && val !== '' ? val : '-';
            }
         });
         return rowObj;
      });

      const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });

      // Auto-adjust column widths
      const colWidths = headers.map(header => {
        let maxLen = header.length;
        rows.forEach(row => {
          const valStr = String(row[header] || '');
          if (valStr.length > maxLen) maxLen = valStr.length;
        });
        return { wch: Math.min(Math.max(maxLen + 3, 10), 50) };
      });
      worksheet['!cols'] = colWidths;

      const workbook = XLSX.utils.book_new();
      const sheetName = exportModuleId !== 'all' 
         ? (modules.find(m => m.id === exportModuleId)?.course_code || "ClassList").replace(/[^a-zA-Z0-9_-]/g, '_')
         : "All_Users";

      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31));

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      setExportProgress("Generating Excel download...");
      
      await downloadFile(blob, `${sheetName}_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
      
      setShowExportModal(false);
    } catch (err: any) {
      alert("Export Error: " + err.message);
    } finally {
      setSubmitting(false);
      setExportProgress('');
    }
  };

  const triggerBrandingUpload = (platform: 'MOBILE' | 'DESKTOP') => {
    setBrandingPlatform(platform);
    brandingInputRef.current?.click();
  };

  const handleBrandingUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBranding(true);
    try {
        const toDelete = staticPhotos.filter(p => (p.platform || 'DESKTOP') === brandingPlatform).map(p => p.id);
        if (toDelete.length > 0) {
           await supabase.from('static_photos').delete().in('id', toDelete);
        }

        const uploadRes = await uploadToR2(file, `static/${Date.now()}_${brandingPlatform}.jpg`, file.type);
        if (!uploadRes.success) throw new Error("Failed to upload image: " + uploadRes.error);

        const { error } = await supabase.from('static_photos').insert([{ 
          image_data: uploadRes.publicUrl, 
          updated_at: new Date().toISOString(),
          platform: brandingPlatform
        }]);
        if (error) throw error;
        fetchData();
        alert(`${brandingPlatform} branding updated.`);
    } catch (err: any) { alert(err.message); }
    finally { setIsUploadingBranding(false); }
  };

  const deleteBrandingAsset = async (id: string) => {
    if (!confirm('Purge branding asset?')) return;
    const { error } = await supabase.from('static_photos').delete().eq('id', id);
    if (!error) fetchData();
  };

  const handleRemoveEntry = async (email: string) => {
    if (!confirm('Purge identity from index?')) return;
    const table = activeTab === 'BLACKLIST' ? 'blacklisted_emails' : 'allowed_users';
    await supabase.from(table).delete().eq('email', email);
    fetchData();
  };

  if (loading && activeTab !== 'DIAGNOSTICS' && users.length === 0) return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="px-2">
        <UserTableSkeleton />
        <UserTableSkeleton />
        <UserTableSkeleton />
        <UserTableSkeleton />
        <UserTableSkeleton />
        <UserTableSkeleton />
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-4">
        <div>
           <h1 className="text-3xl font-black tracking-tighter text-brand-text">Registry Hub</h1>
           <p className="text-[10px] font-black text-brand-muted uppercase tracking-[0.3em] mt-2 flex items-center gap-3"><Shield className="w-4 h-4 text-brand" /> Operational Node Control</p>
        </div>
        <div className="flex flex-wrap gap-2">
           {activeTab === 'MANAGEMENT' && (
             <button 
               onClick={() => setShowExportModal(true)} 
               disabled={submitting}
               className="flex items-center gap-3 px-6 py-3 bg-brand-surface border border-slate-200 dark:border-white/5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl text-brand-text hover:border-brand transition-all disabled:opacity-50"
             >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-500 shrink-0" />
                    <span>{exportProgress || 'Downloading...'}</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Export Excel</span>
                  </>
                )}
             </button>
           )}
           {activeTab === 'ALLOWED_LIST' && (
             <button onClick={() => setShowBulkModal('ENROLL')} className="flex items-center gap-3 px-6 py-3 bg-brand text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl border border-emerald-500">
                <UserPlus className="w-4 h-4" /> Bulk Enroll
             </button>
           )}
           {activeTab === 'BLACKLIST' && (
             <button onClick={() => setShowBulkModal('BLACKLIST')} className="flex items-center gap-3 px-6 py-3 bg-rose-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl border border-rose-500">
                <Ban className="w-4 h-4" /> Restrict Nodes
             </button>
           )}
        </div>
      </div>

      <div className="px-4">
        <div className="flex gap-1 p-1 bg-brand-island rounded-2xl w-full md:w-fit border dark:border-white/5 shadow-inner overflow-x-auto no-scrollbar">
          {(['MANAGEMENT', 'ALLOWED_LIST', 'BLACKLIST', 'PORTAL_BRANDING', 'POLICIES', 'RELEASES', 'DIAGNOSTICS', 'MODULES', 'ARCHIVE'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`px-6 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === tab ? 'bg-brand text-white shadow-xl border dark:border-white/10' : 'text-brand-muted dark:text-brand-text hover:text-brand'}`}>
              {tab.replace('ALLOWED_LIST', 'Authorized').replace('PORTAL_BRANDING', 'Branding').replace('POLICIES', 'Compliance').replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'RELEASES' ? (
        <AppReleaseManager />
      ) : activeTab === 'MODULES' ? (
        <CourseUnitsAdmin />
      ) : activeTab === 'PORTAL_BRANDING' ? (
        <div className="mx-4 bg-brand-surface rounded-[2.5rem] border border-slate-100 dark:border-white/5 p-8 shadow-xl">
           <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-black text-brand-text uppercase">Identity Assets</h3>
              <div className="flex gap-2">
                 <button onClick={() => triggerBrandingUpload('DESKTOP')} disabled={isUploadingBranding} className="bg-brand text-white px-6 py-3 rounded-2xl font-black text-[10px] uppercase flex items-center gap-2 shadow-lg disabled:opacity-50">
                    {isUploadingBranding && brandingPlatform === 'DESKTOP' ? <UnifiedLoader size="sm" variant="light" /> : <><Monitor className="w-4 h-4" /> Set Desktop BG</>}
                 </button>
                 <button onClick={() => triggerBrandingUpload('MOBILE')} disabled={isUploadingBranding} className="bg-brand text-white px-6 py-3 rounded-2xl font-black text-[10px] uppercase flex items-center gap-2 shadow-lg disabled:opacity-50">
                    {isUploadingBranding && brandingPlatform === 'MOBILE' ? <UnifiedLoader size="sm" variant="light" /> : <><Smartphone className="w-4 h-4" /> Set Mobile BG</>}
                 </button>
              </div>
              <input type="file" ref={brandingInputRef} className="hidden" accept="image/*" onChange={handleBrandingUpload} />
           </div>
           
           <div className="space-y-8">
              {['DESKTOP', 'MOBILE'].map((p) => {
                 const photos = staticPhotos.filter(ph => (ph.platform || 'DESKTOP') === p);
                 return (
                    <div key={p}>
                       <h4 className="text-[10px] font-black text-brand-muted uppercase tracking-[0.3em] mb-4">{p} Environments</h4>
                       <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                          {photos.map(photo => (
                            <div key={photo.id} className="relative aspect-square rounded-3xl overflow-hidden group border dark:border-white/10 shadow-sm bg-brand-island">
                               <img src={photo.image_data} className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                               <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <button onClick={() => deleteBrandingAsset(photo.id)} className="p-3 bg-rose-600 text-white rounded-2xl shadow-xl active:scale-90"><Trash2 className="w-5 h-5" /></button>
                               </div>
                            </div>
                          ))}
                          {photos.length === 0 && (
                             <div className="col-span-full py-10 text-center text-brand-muted/30 uppercase font-black tracking-widest italic text-[9px] border-2 border-dashed border-slate-100 dark:border-white/5 rounded-2xl">
                                No {p} assets configured
                             </div>
                          )}
                       </div>
                    </div>
                 );
              })}
           </div>
        </div>
      ) : activeTab === 'POLICIES' ? (
        <div className="mx-4 bg-brand-surface rounded-[2.5rem] border border-slate-100 dark:border-white/5 p-6 md:p-8 shadow-xl flex flex-col h-[80vh] md:h-[700px]">
           <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4 shrink-0">
              <div className="flex gap-4 items-center">
                 <h3 className="text-xl font-black text-brand-text uppercase flex items-center gap-3">
                    <FileCheck className="w-6 h-6 text-brand" /> Legal Compliance
                 </h3>
                 <span className="px-3 py-1 bg-brand-island rounded-lg text-[9px] font-black uppercase tracking-widest text-brand-muted">System Version: v{policyData.version}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                 <button onClick={() => setEditMode('PRIVACY')} className={`px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${editMode === 'PRIVACY' ? 'bg-brand text-white' : 'bg-brand-island text-brand-muted hover:bg-brand/10'}`}>Privacy</button>
                 <button onClick={() => setEditMode('TERMS')} className={`px-5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${editMode === 'TERMS' ? 'bg-brand text-white' : 'bg-brand-island text-brand-muted hover:bg-brand/10'}`}>Terms</button>
                 <button onClick={handleSavePolicy} disabled={submitting} className="ml-auto md:ml-4 px-6 py-2 bg-emerald-600 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg flex items-center gap-2 hover:bg-emerald-500 active:scale-95 transition-all">
                    {submitting ? <UnifiedLoader size="sm" variant="light" /> : <Save className="w-4 h-4" />} Publish Updates
                 </button>
              </div>
           </div>
           
           {/* Responsive Editor Layout */}
           <div className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">
              <div className="flex-1 flex flex-col gap-2 min-h-0">
                 <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Editor (Markdown Supported)</p>
                 <textarea 
                   className="flex-1 w-full p-6 bg-slate-900 text-slate-300 font-mono text-xs rounded-2xl border border-white/10 outline-none focus:ring-4 focus:ring-brand/20 resize-none"
                   value={editMode === 'PRIVACY' ? policyData.privacy : policyData.terms}
                   onChange={e => setPolicyData(prev => ({ ...prev, [editMode === 'PRIVACY' ? 'privacy' : 'terms']: e.target.value }))}
                   placeholder="# Heading&#10;* List Item&#10;**Bold Text**"
                 />
              </div>
              <div className="flex-1 flex flex-col gap-2 bg-brand-island dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-white/5 overflow-hidden min-h-0">
                 <div className="p-3 border-b dark:border-white/5 bg-brand-surface dark:bg-white/5 flex justify-between items-center shrink-0">
                    <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest">Live Preview</p>
                    <Globe className="w-3 h-3 text-brand-muted" />
                 </div>
                 <div className="flex-1 p-6 overflow-y-auto">
                    <PolicyViewer content={editMode === 'PRIVACY' ? policyData.privacy : policyData.terms} />
                 </div>
              </div>
           </div>
        </div>
      ) : activeTab === 'MANAGEMENT' ? (
        <div className="bg-brand-surface rounded-[2.5rem] border border-slate-200 dark:border-white/5 shadow-2xl overflow-hidden min-h-[500px] mx-4 relative">
          <div className="p-6 border-b dark:border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-brand-island/30 backdrop-blur-sm z-10 relative">
            <div className="relative max-w-sm w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted" />
                <input type="text" placeholder="Filter node registry..." className="w-full pl-12 pr-6 py-4 bg-brand-surface rounded-2xl border dark:border-white/5 text-[11px] font-bold outline-none focus:ring-4 focus:ring-brand/5 text-brand-text placeholder:text-brand-muted/40" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            </div>
            <span className="text-[10px] font-black text-brand-muted uppercase tracking-widest">{totalUsers} Operational Identities</span>
          </div>

          {sortedUsers.length === 0 ? (
             <EmptyState 
                icon={UserX}
                title="No users found"
                description="No users match your current search or filter. Try adjusting your criteria."
                action={{ label: "Clear Filters", icon: X, onClick: () => setSearchTerm('') }}
             />
          ) : (
          <div className="overflow-x-auto no-scrollbar relative z-0">
            <table className="w-full text-left table-auto">
                <thead className="bg-brand-island/50 text-[8px] font-black uppercase tracking-[0.25em] text-brand-muted border-b dark:border-white/5">
                  <tr>
                    <th onClick={() => handleSort('full_name')} className="px-8 py-6 sticky left-0 bg-brand-surface z-10 text-brand-muted cursor-pointer hover:text-brand transition-colors">
                       <div className="flex items-center gap-2">Identity Node {sortConfig.key === 'full_name' && (sortConfig.direction === 'ASC' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</div>
                    </th>
                    <th onClick={() => handleSort('login_count')} className="px-6 py-6 text-center text-brand-muted cursor-pointer hover:text-brand transition-colors">
                       <div className="flex items-center justify-center gap-1">Logins {sortConfig.key === 'login_count' && (sortConfig.direction === 'ASC' ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />)}</div>
                    </th>
                    <th onClick={() => handleSort('ai_tokens_used')} className="px-6 py-6 text-center text-brand-muted cursor-pointer hover:text-brand transition-colors">
                       <div className="flex items-center justify-center gap-1">Tokens {sortConfig.key === 'ai_tokens_used' && (sortConfig.direction === 'ASC' ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />)}</div>
                    </th>
                    <th className="px-6 py-6 text-center text-brand-muted">Views</th>
                    <th className="px-6 py-6 text-center text-brand-muted">Grabs</th>
                    <th className="px-6 py-6 text-center text-brand-muted">Chats</th>
                    <th className="px-8 py-6 text-right text-brand-muted">Directives</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {sortedUsers.map(user => (
                    <tr key={user.id} className={`hover:bg-brand-island/40 transition-colors group ${user.is_locked ? 'bg-rose-900/5' : ''}`}>
                      <td className="px-8 py-5 sticky left-0 bg-brand-surface group-hover:bg-brand-island transition-colors z-10">
                        <div className="flex items-center gap-5">
                            <img src={user.profile_picture || `https://picsum.photos/seed/${user.id}/40`} className="w-12 h-12 rounded-[1.25rem] object-cover border border-slate-200 dark:border-white/10" />
                            <div className="truncate">
                                <p className="font-black text-brand-text text-[13px] truncate">{user.full_name}</p>
                                <p className="text-[8px] text-brand font-black uppercase mt-1 tracking-widest">@{user.username}</p>
                            </div>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-center font-black text-brand-text opacity-70 text-xs">{user.login_count || 0}</td>
                      <td className="px-6 py-5 text-center font-black text-emerald-500 tabular-nums text-xs">{(user.ai_tokens_used || 0).toLocaleString()}</td>
                      <td className="px-6 py-5 text-center font-black text-sky-500 text-xs">{user.resource_views_count || 0}</td>
                      <td className="px-6 py-5 text-center font-black text-amber-500 text-xs">{user.resource_downloads_count || 0}</td>
                      <td className="px-6 py-5 text-center font-black text-purple-500 text-xs">{user.ai_chats_count || 0}</td>
                      <td className="px-8 py-5 text-right">
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setShowUserDetail(user)} className="p-2.5 bg-brand-island rounded-xl text-brand-muted hover:text-brand transition-all"><Eye className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
            </table>
          </div>
          )}
          <div className="p-4 border-t dark:border-white/5 flex items-center justify-between bg-brand-island/30">
            <button 
              onClick={() => setPage(p => Math.max(0, p - 1))} 
              disabled={page === 0}
              className="px-4 py-2 bg-brand-surface border dark:border-white/5 rounded-xl text-[10px] font-black uppercase tracking-widest text-brand-text disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-[10px] font-black text-brand-muted uppercase tracking-widest">
              Page {page + 1} of {Math.ceil(totalUsers / pageSize)}
            </span>
            <button 
              onClick={() => setPage(p => p + 1)} 
              disabled={(page + 1) * pageSize >= totalUsers}
              className="px-4 py-2 bg-brand-surface border dark:border-white/5 rounded-xl text-[10px] font-black uppercase tracking-widest text-brand-text disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      ) : activeTab === 'ARCHIVE' ? (
        <SemesterArchiver />
      ) : activeTab === 'DIAGNOSTICS' ? (
        <div className="mx-4 bg-brand-surface rounded-[2.5rem] border border-slate-100 dark:border-white/5 p-8 shadow-xl space-y-8">
           <div>
              <h3 className="text-xl font-black text-brand-text uppercase flex items-center gap-3">
                 <Activity className="w-6 h-6 text-brand" /> Hub Connectivity Diagnostics
              </h3>
              <p className="text-[9px] font-black text-brand-muted uppercase tracking-[0.3em] mt-2">Checking Registry Signal Paths</p>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DiagnosticCard 
                icon={Sparkles} 
                label="Gemini AI (Edge)" 
                status={diagStatus.ai} 
                value="Secure Link" 
              />
              <DiagnosticCard 
                icon={Database} 
                label="R2 Storage Config (Edge)" 
                status={diagStatus.r2} 
                value="Secure Link" 
              />
           </div>
        </div>
      ) : (
        <div className="mx-4 bg-brand-surface rounded-[2.5rem] border border-slate-100 dark:border-white/5 p-8 shadow-xl">
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(activeTab === 'ALLOWED_LIST' ? allowedUsers : blacklistedUsers).map(item => (
                <div key={item.email} className="p-6 bg-brand-island rounded-3xl border dark:border-white/5 flex items-center justify-between group">
                   <div className="truncate">
                      <p className="text-[11px] font-black text-brand-text truncate">{item.email}</p>
                      {item.reason && <p className="text-[8px] text-rose-500 font-bold uppercase mt-1">Ref: {item.reason}</p>}
                   </div>
                   <button onClick={() => handleRemoveEntry(item.email)} className="p-2 text-brand-muted hover:text-rose-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
              {(activeTab === 'ALLOWED_LIST' ? allowedUsers : blacklistedUsers).length === 0 && (
                <div className="col-span-full py-20 text-center text-brand-muted/30 uppercase font-black tracking-widest italic">No Registry Entries Found</div>
              )}
           </div>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
           <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={() => setShowBulkModal(null)}></div>
           <div className="bg-brand-surface rounded-[3rem] w-full max-w-xl p-10 relative shadow-2xl animate-in zoom-in-95 border border-white/5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-8">
                 <h2 className="text-2xl font-black text-brand-text uppercase leading-none">{showBulkModal === 'ENROLL' ? 'Bulk Registry Enrollment' : 'Bulk Node Restriction'}</h2>
                 <button onClick={() => setShowBulkModal(null)} className="p-3 bg-brand-island rounded-2xl"><X className="w-5 h-5 text-brand-muted" /></button>
              </div>
              <p className="text-[10px] font-black text-brand-muted uppercase tracking-widest mb-6 leading-relaxed italic">Identify academic emails separated by new lines or commas. The system will mass-synchronize these identifiers to the hub {showBulkModal === 'ENROLL' ? 'whitelist' : 'blacklist'}.</p>
              <textarea 
                className="w-full p-6 bg-brand-island dark:bg-slate-800 rounded-3xl border dark:border-white/5 text-[11px] font-mono font-bold outline-none focus:ring-4 focus:ring-brand/10 text-brand-text resize-none shadow-inner"
                rows={8}
                placeholder="name@university.edu&#10;eng.civil@example.com"
                value={bulkInput}
                onChange={e => setBulkInput(e.target.value)}
              />
              <button onClick={handleBulkSubmit} disabled={submitting} className={`w-full mt-8 py-5 rounded-[2rem] font-black uppercase text-xs tracking-widest shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all ${showBulkModal === 'ENROLL' ? 'bg-brand text-white' : 'bg-rose-600 text-white'}`}>
                 {submitting ? <UnifiedLoader size="sm" variant="light" /> : <><ShieldCheck className="w-5 h-5" /> {showBulkModal === 'ENROLL' ? 'Authorize Enrollment' : 'Authorize Restriction'}</>}
              </button>
           </div>
        </div>
      )}

      {showUserDetail && (
        <UserAdminProfileView 
          user={showUserDetail} 
          onClose={() => setShowUserDetail(null)} 
          onUpdate={fetchData} 
        />
      )}

      {showExportModal && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
           <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={() => setShowExportModal(false)}></div>
           <div className="bg-brand-surface rounded-[3.5rem] w-full max-w-xl p-10 relative shadow-2xl animate-in zoom-in-95 border border-white/5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-8">
                <div>
                   <h2 className="text-2xl font-black text-brand-text uppercase leading-none">Export Node Telemetry</h2>
                   <p className="text-[9px] font-black text-brand-muted uppercase tracking-[0.3em] mt-3">Registry Signal Scraper</p>
                </div>
                <button onClick={() => setShowExportModal(false)} className="p-3 bg-brand-island hover:bg-rose-500/10 hover:text-rose-500 rounded-2xl transition-all"><X className="w-5 h-5 text-brand-muted" /></button>
              </div>
              <div className="space-y-6">
                 
                 {/* Module Filter */}
                 <div className="bg-brand-island p-4 rounded-3xl border dark:border-white/5">
                    <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-2 mb-2 block flex items-center gap-2"><Filter className="w-3 h-3" /> Export Context</label>
                    <select 
                      className="w-full p-3 bg-brand-surface dark:bg-slate-800 rounded-2xl font-black text-[10px] uppercase outline-none text-brand-text border border-transparent focus:border-brand transition-all"
                      value={exportModuleId}
                      onChange={e => setExportModuleId(e.target.value)}
                    >
                       <option value="all">All Registered Students</option>
                       {modules.map(m => (
                          <option key={m.id} value={m.id}>{m.course_code}: {m.course_name}</option>
                       ))}
                    </select>
                    <p className="text-[8px] font-bold text-brand-muted mt-2 ml-2 italic">
                       * Selecting a specific unit will filter for enrolled students + retakers of that unit.
                    </p>
                 </div>

                 <div className="space-y-2">
                    <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-2">Fields</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {availableColumns.map(col => (
                          <button key={col.key} onClick={() => setSelectedColumns(prev => prev.includes(col.key) ? prev.filter(k => k !== col.key) : [...prev, col.key])} className={`p-4 rounded-2xl border transition-all flex items-center gap-3 text-left ${selectedColumns.includes(col.key) ? 'bg-brand/10 border-brand text-brand' : 'bg-brand-island border-transparent text-brand-muted opacity-60'}`}>
                             {selectedColumns.includes(col.key) ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                             <span className="text-[10px] font-black uppercase tracking-tight">{col.label}</span>
                          </button>
                        ))}
                    </div>
                 </div>
                 {submitting && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center gap-3 animate-pulse">
                       <Loader2 className="w-5 h-5 text-emerald-500 animate-spin shrink-0" />
                       <div className="space-y-0.5">
                          <p className="text-[10px] font-black uppercase text-emerald-500 tracking-wider">Downloading & Compiling Users</p>
                          <p className="text-[9px] font-bold text-brand-muted">{exportProgress || 'Preparing Excel sheet...'}</p>
                       </div>
                    </div>
                 )}

                 <button 
                   onClick={handleExportXLSX} 
                   disabled={submitting} 
                   className="w-full py-5 bg-brand text-white font-black rounded-[2rem] shadow-xl uppercase text-xs tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50"
                 >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>{exportProgress || 'Generating Excel Report...'}</span>
                      </>
                    ) : (
                      <>
                        <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Download Excel (.xlsx) Report</span>
                      </>
                    )}
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const DiagnosticCard = ({ icon: Icon, label, status, value }: any) => {
  const isOk = status === 'ACTIVE' || status === 'CONNECTED' || status.includes('SECURE');
  return (
    <div className="p-6 bg-brand-island dark:bg-black/20 rounded-3xl border border-slate-100 dark:border-white/5 space-y-4">
       <div className="flex items-center justify-between">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isOk ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
             <Icon className="w-5 h-5" />
          </div>
          <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded border ${isOk ? 'bg-emerald-500 text-white border-emerald-400' : 'bg-rose-500 text-white border-rose-400'}`}>
             {status}
          </span>
       </div>
       <div>
          <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest">{label}</p>
          <p className="text-[11px] font-mono font-bold text-brand-text truncate mt-1">{value}</p>
       </div>
    </div>
  );
};

export default UsersAdmin;
