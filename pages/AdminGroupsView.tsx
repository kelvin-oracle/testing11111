
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { supabase } from '../supabaseClient';
import { CourseUnit, Profile, Group } from '../types';
import { 
  ArrowLeft, 
  Trash2, 
  Users, 
  Award, 
  Edit3, 
  X, 
  UserPlus, 
  Search,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Layers,
  Loader2,
  FileSpreadsheet,
  CheckSquare,
  Square,
  ArrowRightLeft,
  ShieldCheck,
  LayoutGrid,
  Copy
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { GroupCardSkeleton } from '../components/Skeletons';
import { downloadFile } from '../services/downloadService';

const AdminGroupsView: React.FC = () => {
  const navigate = useNavigate();
  const [groups, setGroups] = useState<any[]>([]);
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedUnit, setSelectedUnit] = useState<string>('');
  const [expandedSets, setExpandedSets] = useState<string[]>([]);

  // Copy Collection State
  const [copyModal, setCopyModal] = useState<{ colId: string, colName: string } | null>(null);
  const [copyTargetUnit, setCopyTargetUnit] = useState<string>('');
  const [copyNewName, setCopyNewName] = useState<string>('');
  const [copying, setCopying] = useState(false);
  const [downloadingSet, setDownloadingSet] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const waiter = new Promise(resolve => setTimeout(resolve, 2000));
    try {
      const { getActiveCourseUnits } = await import('../services/courseService');
      const [gRes, mData, cRes] = await Promise.all([
        supabase.from('groups').select(`*, group_members(profiles!user_id(*))`),
        getActiveCourseUnits(),
        supabase.from('group_collections').select('*')
      ]);
      
      // Map collections to include their course code
      const enhancedGroups = (gRes.data || []).map((g: any) => {
          const col = (cRes.data || []).find(c => c.id === g.collection_id);
          return { ...g, collection_name: col?.name || 'Legacy Set' };
      });

      setGroups(enhancedGroups);
      setModules(mData);
    } finally {
      await waiter;
      setLoading(false);
    }
  };

  const handleDeleteSet = async (collectionId: string) => {
    if (!confirm('Deleting this set will remove all groups and members. Continue?')) return;
    setLoading(true);
    try {
        const { data: groupsToDelete } = await supabase.from('groups').select('id').eq('collection_id', collectionId);
        const groupIds = groupsToDelete?.map(g => g.id) || [];
        
        if (groupIds.length > 0) {
            await supabase.from('group_members').delete().in('group_id', groupIds);
            await supabase.from('groups').delete().in('id', groupIds);
        }
        await supabase.from('group_collections').delete().eq('id', collectionId);
        fetchData();
    } catch (err: any) { alert(err.message); }
    finally { setLoading(false); }
  };

  const toggleSet = (collectionId: string) => {
    setExpandedSets(prev => prev.includes(collectionId) ? prev.filter(s => s !== collectionId) : [...prev, collectionId]);
  };

  const handleDownloadExcel = async (setName: string) => {
    setDownloadingSet(setName);
    try {
      const targetGroups = groups.filter(g => g.collection_name === setName);
      
      const rows: any[] = [];

      targetGroups.forEach(g => {
        const groupTitle = g.name.toUpperCase().includes('GROUP') ? g.name.toUpperCase() : `GROUP ${g.name.toUpperCase()}`;
        rows.push({
          "S/N": groupTitle,
          "FULL NAME": "",
          "STUDENT NUMBER": "",
          "REGISTRATION NUMBER": "",
          "ROLE": ""
        });

        const members = [...(g.group_members || [])].sort((a, b) => {
          if (g.leader_id === a.profiles.id) return -1;
          if (g.leader_id === b.profiles.id) return 1;
          return (a.profiles.full_name || '').localeCompare(b.profiles.full_name || '');
        });

        let sn = 1;
        members.forEach((gm: any) => {
          const p = gm.profiles || {};
          const isLeader = g.leader_id === p.id;
          
          rows.push({
            "S/N": sn++,
            "FULL NAME": p.full_name?.toUpperCase() || '',
            "STUDENT NUMBER": p.student_number || '-',
            "REGISTRATION NUMBER": p.reg_number || '-',
            "ROLE": isLeader ? 'GROUP LEADER' : 'MEMBER'
          });
        });

        rows.push({ "S/N": "", "FULL NAME": "", "STUDENT NUMBER": "", "REGISTRATION NUMBER": "", "ROLE": "" });
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet['!cols'] = [
        { wch: 18 },
        { wch: 32 },
        { wch: 20 },
        { wch: 25 },
        { wch: 18 }
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, setName.substring(0, 31));

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      await downloadFile(blob, `${setName.replace(/[^a-zA-Z0-9_-]/g, '_')}_Roster.xlsx`);
    } catch (err: any) {
      alert("Failed to export Excel roster: " + err.message);
    } finally {
      setDownloadingSet(null);
    }
  };

  const handleCopyCollection = async () => {
    if (!copyModal || !copyTargetUnit || !copyNewName) return alert('Please fill all fields');
    setCopying(true);
    try {
      // 1. Create new collection
      const { data: newCol, error: colErr } = await supabase.from('group_collections').insert([{
        name: copyNewName,
        course_unit_id: copyTargetUnit
      }]).select().single();
      
      if (colErr) throw colErr;

      // 2. Get original groups
      const { data: oldGroups } = await supabase.from('groups').select(`*, group_members(profiles!user_id(*))`).eq('collection_id', copyModal.colId);
      
      if (oldGroups) {
        for (const oldGroup of oldGroups) {
          // Filter members based on target unit
          const eligibleMembers = oldGroup.group_members.filter((gm: any) => {
             const p = gm.profiles;
             if (p.is_retaker) {
                return p.retake_courses?.includes(copyTargetUnit);
             }
             return true;
          });

          // Determine leader
          let newLeaderId = oldGroup.leader_id;
          if (newLeaderId) {
             const leaderStillEligible = eligibleMembers.some((gm: any) => gm.profiles.id === newLeaderId);
             if (!leaderStillEligible) {
                newLeaderId = eligibleMembers.length > 0 ? eligibleMembers[0].profiles.id : null;
             }
          }

          // Create new group
          const { data: newGroup, error: gErr } = await supabase.from('groups').insert([{
             name: oldGroup.name,
             collection_id: newCol.id,
             course_unit_id: copyTargetUnit,
             leader_id: newLeaderId
          }]).select().single();

          if (gErr) throw gErr;

          // Insert members
          if (eligibleMembers.length > 0) {
             const membersToInsert = eligibleMembers.map((gm: any) => ({
                group_id: newGroup.id,
                user_id: gm.profiles.id
             }));
             await supabase.from('group_members').insert(membersToInsert);
          }
        }
      }

      setCopyModal(null);
      fetchData();
      alert('Collection copied and filtered successfully!');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setCopying(false);
    }
  };

  const filteredGroups = selectedUnit ? groups.filter(g => g.course_unit_id === selectedUnit) : groups;
  const groupedData = filteredGroups.reduce((acc: any, g) => {
    const colId = g.collection_id || 'uncategorized';
    if (!acc[colId]) acc[colId] = { name: g.collection_name, items: [] };
    acc[colId].items.push(g);
    return acc;
  }, {});

  if (loading) return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="space-y-3 px-2">
        <GroupCardSkeleton />
        <GroupCardSkeleton />
        <GroupCardSkeleton />
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4 animate-in fade-in duration-500 pb-20 px-2">
      <div className="flex items-center justify-between py-3 px-2">
        <button onClick={() => navigate('/groups')} className="flex items-center gap-2 text-brand-muted hover:text-brand-text transition-colors font-black text-[9px] uppercase tracking-widest">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>
        <div className="flex items-center gap-3">
          <select 
            className="bg-brand-surface dark:bg-white/5 border border-slate-200 dark:border-white/10 px-4 py-2 rounded-xl text-[10px] font-black uppercase outline-none focus:ring-4 focus:ring-brand/5 transition-all shadow-sm text-brand-text"
            value={selectedUnit}
            onChange={e => setSelectedUnit(e.target.value)}
          >
            <option value="">All Students</option>
            {modules.map(m => <option key={m.id} value={m.id}>{m.course_code}: {m.course_name}</option>)}
          </select>
          <button onClick={fetchData} className="p-2.5 bg-slate-900 dark:bg-brand text-white rounded-xl shadow-lg active:scale-95 transition-transform"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="space-y-3 px-2">
        {Object.entries(groupedData).map(([colId, col]: [string, any]) => (
          <div key={colId} className="bg-brand-surface dark:bg-white/5 rounded-[2rem] border border-slate-100 dark:border-white/10 shadow-xl overflow-hidden transition-all">
            <div className="flex items-center justify-between p-6 hover:bg-slate-50 dark:hover:bg-white/5">
              <button onClick={() => toggleSet(colId)} className="flex flex-1 items-center gap-4 text-left">
                <div className="w-10 h-10 bg-brand/10 rounded-xl flex items-center justify-center text-brand"><Layers className="w-5 h-5" /></div>
                <div className="flex-1">
                  <h3 className="text-[13px] font-black text-brand-text uppercase tracking-tight">{col.name}</h3>
                  <p className="text-[7px] font-black text-brand-muted uppercase tracking-[0.3em] mt-1">{col.items.length} Active Groups</p>
                </div>
                {expandedSets.includes(colId) ? <ChevronDown className="w-4 h-4 text-brand" /> : <ChevronRight className="w-4 h-4 text-brand-muted" />}
              </button>
              
              <div className="flex gap-2 ml-4">
                <button 
                  onClick={() => navigate(`/groups/edit/${colId}`)}
                  className="p-2.5 bg-slate-900 dark:bg-brand text-white rounded-xl hover:scale-105 transition-all shadow-sm flex items-center gap-2 font-black text-[8px] uppercase px-4"
                  title="Edit Set"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Set
                </button>
                <button 
                  onClick={() => {
                    setCopyModal({ colId, colName: col.name });
                    setCopyNewName(`${col.name} Copy`);
                    setCopyTargetUnit('');
                  }}
                  className="p-2 bg-blue-500/10 text-blue-500 rounded-xl hover:bg-blue-500 hover:text-white transition-all shadow-sm"
                  title="Copy Collection"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleDownloadExcel(col.name)}
                  disabled={downloadingSet === col.name}
                  className="p-2 bg-emerald-500/10 text-emerald-600 rounded-xl hover:bg-emerald-500 hover:text-white transition-all shadow-sm disabled:opacity-50"
                  title="Download Excel (.xlsx)"
                >
                  {downloadingSet === col.name ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4" />
                  )}
                </button>
                <button 
                  onClick={() => handleDeleteSet(colId)}
                  className="p-2 bg-rose-500/10 text-rose-500 rounded-xl hover:bg-rose-500 hover:text-white transition-all shadow-sm"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {expandedSets.includes(colId) && (
              <div className="px-6 pb-6 animate-in slide-in-from-top-2 space-y-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {col.items.map((group: any) => (
                      <div key={group.id} className="p-5 bg-brand-island dark:bg-black/20 rounded-[2rem] border border-slate-100 dark:border-white/5">
                         <div className="flex items-center justify-between mb-4 border-b dark:border-white/5 pb-3">
                            <span className="text-[10px] font-black text-brand-text uppercase">{group.name}</span>
                            <span className="text-[8px] font-bold text-brand-muted">{group.group_members?.length || 0} Members</span>
                         </div>
                         <div className="space-y-2">
                            {group.group_members?.map((gm: any) => (
                              <div key={gm.profiles.id} className="flex items-center justify-between group">
                                 <div className="flex items-center gap-3">
                                    <img src={gm.profiles.profile_picture || `https://picsum.photos/seed/${gm.profiles.id}/20`} className="w-6 h-6 rounded-lg object-cover grayscale" />
                                    <span className={`text-[10px] font-bold ${group.leader_id === gm.profiles.id ? 'text-brand' : 'text-brand-text/60'}`}>{gm.profiles.full_name}</span>
                                 </div>
                                 {group.leader_id === gm.profiles.id && <Award className="w-3 h-3 text-brand" />}
                              </div>
                            ))}
                         </div>
                      </div>
                    ))}
                 </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Copy Collection Modal */}
      {copyModal && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
           <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={() => setCopyModal(null)}></div>
           <div className="bg-brand-surface rounded-[3rem] w-full max-w-md p-10 relative shadow-2xl animate-in zoom-in-95 border border-white/5">
              <div className="flex items-center justify-between mb-8">
                 <h2 className="text-2xl font-black text-brand-text uppercase leading-none">Copy Collection</h2>
                 <button onClick={() => setCopyModal(null)} className="p-3 bg-brand-island rounded-2xl"><X className="w-5 h-5 text-brand-muted" /></button>
              </div>
              
              <div className="space-y-6">
                <div>
                  <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-2 mb-2 block">Source Collection</label>
                  <div className="w-full p-4 bg-brand-island dark:bg-slate-800 rounded-2xl font-black text-[11px] text-brand-text/50 uppercase">
                    {copyModal.colName}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-2 mb-2 block">Target Course Unit</label>
                  <select 
                    className="w-full p-4 bg-brand-island dark:bg-slate-800 rounded-2xl font-black text-[11px] uppercase outline-none text-brand-text border border-transparent focus:border-brand transition-all"
                    value={copyTargetUnit}
                    onChange={e => setCopyTargetUnit(e.target.value)}
                  >
                    <option value="">Select Target Unit</option>
                    {modules.map(m => <option key={m.id} value={m.id}>{m.course_code}: {m.course_name}</option>)}
                  </select>
                  <p className="text-[8px] font-bold text-brand-muted mt-2 ml-2 italic">
                    * Members who do not take this target unit (e.g., retakers of other units) will be automatically excluded from the copied groups.
                  </p>
                </div>

                <div>
                  <label className="text-[10px] font-black text-brand-muted uppercase tracking-widest ml-2 mb-2 block">New Collection Name</label>
                  <input 
                    type="text"
                    className="w-full p-4 bg-brand-island dark:bg-slate-800 rounded-2xl font-black text-[11px] uppercase outline-none text-brand-text border border-transparent focus:border-brand transition-all"
                    value={copyNewName}
                    onChange={e => setCopyNewName(e.target.value)}
                    placeholder="e.g., Year 2 Project Groups"
                  />
                </div>

                <button 
                  onClick={handleCopyCollection} 
                  disabled={copying || !copyTargetUnit || !copyNewName} 
                  className="w-full mt-4 py-5 bg-brand text-white font-black rounded-[2rem] shadow-xl uppercase text-xs tracking-widest flex items-center justify-center gap-3 active:scale-95 transition-all disabled:opacity-50"
                >
                  {copying ? <UnifiedLoader size="sm" variant="light" /> : <><Copy className="w-5 h-5" /> Copy & Filter Members</>}
                </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default AdminGroupsView;
