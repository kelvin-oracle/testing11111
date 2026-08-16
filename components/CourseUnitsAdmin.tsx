import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { CourseUnit, Semester } from '../types';
import { Plus, Trash2, Edit2, Check, X, BookOpen, Calendar, MapPin, Search } from 'lucide-react';

const CourseUnitsAdmin: React.FC = () => {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [loading, setLoading] = useState(true);

  // New Semester Form
  const [newSemName, setNewSemName] = useState('');
  const [newSemYear, setNewSemYear] = useState('');
  
  // New Module Form
  const [isAddingModule, setIsAddingModule] = useState(false);
  const [newModCode, setNewModCode] = useState('');
  const [newModName, setNewModName] = useState('');
  const [newModSemesterId, setNewModSemesterId] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const { getActiveCourseUnits } = await import('../services/courseService');
      const [semRes, modRes] = await Promise.all([
        supabase.from('semesters').select('*').order('created_at', { ascending: false }),
        getActiveCourseUnits()
      ]);
      if (semRes.data) setSemesters(semRes.data);
      if (modRes) setModules(modRes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSemester = async () => {
    if (!newSemName || !newSemYear) return alert("Fill semester name and year");
    const { error } = await supabase.from('semesters').insert([{
      name: newSemName,
      year: newSemYear,
      status: 'COMPLETED'
    }]);
    if (error) { alert(error.message); return; }
    setNewSemName('');
    setNewSemYear('');
    fetchData();
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    // If activating, we might want to deactivate all others depending on logic, 
    // but a basic toggle is fine for now if system handles multiple or specific current one.
    // We'll just toggle the boolean.
    const { error } = await supabase.from('semesters').update({ status: newStatus }).eq('id', id);
    if (error) alert(error.message);
    else fetchData();
  };

  const handleAddModule = async () => {
    if (!newModCode || !newModName || !newModSemesterId) return alert("Fill code, name and select a semester");
    const { error } = await supabase.from('course_modules').insert([{
      course_code: newModCode,
      course_name: newModName,
      semester_id: newModSemesterId
    }]);
    if (error) { alert(error.message); return; }
    setNewModCode('');
    setNewModName('');
    setNewModSemesterId('');
    setIsAddingModule(false);
    fetchData();
  };

  const handleDeleteModule = async (id: string) => {
    if (!confirm('Delete this course unit permanently?')) return;
    const { error } = await supabase.from('course_modules').delete().eq('id', id);
    if (error) alert(error.message);
    else fetchData();
  };

  return (
    <div className="mx-4 max-w-5xl xl:mx-auto space-y-8 pb-12 overflow-x-hidden">
      {/* Semesters Section */}
      <div className="bg-brand-surface border dark:border-white/5 rounded-3xl p-6 shadow-xl">
        <h2 className="text-sm font-black uppercase tracking-widest text-brand-muted mb-6 flex items-center gap-2">
          <Calendar className="w-4 h-4" /> Semesters & Terms
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {semesters.map(sem => (
            <div key={sem.id} className={`p-4 rounded-2xl border ${sem.status === 'ACTIVE' ? 'border-brand bg-brand/5' : 'border-slate-100 dark:border-white/5 bg-brand-island'}`}>
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-sm">{sem.name}</h3>
                <select
                  value={sem.status || 'ACTIVE'}
                  onChange={(e) => handleStatusChange(sem.id, e.target.value)}
                  className={`text-[9px] px-2 py-1 rounded outline-none font-bold uppercase tracking-widest ${
                    sem.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-600' : 
                    sem.status === 'COMPLETED' ? 'bg-slate-500/10 text-slate-500' : 
                    'bg-amber-500/10 text-amber-500'
                  }`}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="UPCOMING">Upcoming</option>
                </select>
              </div>
              <p className="text-xs text-brand-muted">Academic Year: {sem.year}</p>
            </div>
          ))}

          {/* New Semester Card */}
          <div className="p-4 rounded-2xl border border-dashed border-brand-muted/30 flex flex-col justify-center">
            <h3 className="text-xs font-bold text-brand-muted mb-3 uppercase tracking-widest">Register New Semester</h3>
            <input 
              placeholder="e.g. Year 3 Sem 1" 
              value={newSemName}
              onChange={e => setNewSemName(e.target.value)}
              className="bg-brand-island text-xs px-3 py-2 rounded-xl mb-2 focus:outline-none focus:ring-1 focus:ring-brand w-full"
            />
            <input 
              placeholder="e.g. 2024/2025" 
              value={newSemYear}
              onChange={e => setNewSemYear(e.target.value)}
              className="bg-brand-island text-xs px-3 py-2 rounded-xl mb-3 focus:outline-none focus:ring-1 focus:ring-brand w-full"
            />
            <button onClick={handleAddSemester} className="bg-brand text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1">
              <Plus className="w-4 h-4" /> Add Semester
            </button>
          </div>
        </div>
      </div>

      {/* Modules Section */}
      <div className="bg-brand-surface border dark:border-white/5 rounded-3xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mb-6">
          <h2 className="text-sm font-black uppercase tracking-widest text-brand-muted flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> Course Units / Modules
          </h2>
          <button 
            onClick={() => setIsAddingModule(!isAddingModule)}
            className="px-4 py-2 bg-brand-island rounded-xl text-brand text-xs font-bold flex items-center gap-2"
          >
            {isAddingModule ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {isAddingModule ? 'Cancel' : 'New Unit'}
          </button>
        </div>

        {isAddingModule && (
          <div className="bg-brand-island rounded-2xl p-4 mb-6 border border-brand/20 flex flex-col md:flex-row gap-4 items-end">
             <div className="flex-1 w-full space-y-1">
               <label className="text-[10px] uppercase font-bold tracking-widest text-brand-muted">Course Code</label>
               <input value={newModCode} onChange={e => setNewModCode(e.target.value)} placeholder="CIV 1101" className="w-full bg-brand-surface px-4 py-3 rounded-xl border dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-brand text-sm font-bold" />
             </div>
             <div className="flex-2 flex-[2] w-full space-y-1">
               <label className="text-[10px] uppercase font-bold tracking-widest text-brand-muted">Course Name</label>
               <input value={newModName} onChange={e => setNewModName(e.target.value)} placeholder="Engineering Mathematics I" className="w-full bg-brand-surface px-4 py-3 rounded-xl border dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-brand text-sm font-bold" />
             </div>
             <div className="flex-1 w-full space-y-1">
               <label className="text-[10px] uppercase font-bold tracking-widest text-brand-muted">Semester</label>
               <select value={newModSemesterId} onChange={e => setNewModSemesterId(e.target.value)} className="w-full bg-brand-surface px-4 py-3 rounded-xl border dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-brand text-sm font-bold">
                 <option value="">Select Semester...</option>
                 {semesters.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
               </select>
             </div>
             <button onClick={handleAddModule} className="h-11 px-6 bg-brand text-white rounded-xl font-bold flex items-center gap-2 whitespace-nowrap">
               <Check className="w-4 h-4" /> Save Unit
             </button>
          </div>
        )}

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left table-auto">
            <thead className="bg-brand-island/50 text-[10px] font-black uppercase tracking-[0.2em] text-brand-muted border-b dark:border-white/5">
              <tr>
                <th className="px-6 py-4">Code</th>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Semester mapping</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {modules.map(mod => {
                const mappedSem = semesters.find(s => s.id === mod.semester_id);
                return (
                  <tr key={mod.id} className="hover:bg-brand-island/30 transition-colors">
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs font-bold text-brand">{mod.course_code}</span>
                    </td>
                    <td className="px-6 py-4 text-sm font-bold opacity-90">{mod.course_name}</td>
                    <td className="px-6 py-4">
                      {mappedSem ? (
                        <span className="text-[10px] px-2 py-1 bg-brand/10 text-brand rounded font-bold uppercase tracking-widest">
                          {mappedSem.name}
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-1 bg-rose-500/10 text-rose-500 rounded font-bold uppercase tracking-widest">
                          Unmapped
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => handleDeleteModule(mod.id)} className="p-2 text-brand-muted hover:text-rose-500 hover:bg-rose-500/10 rounded-lg">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                )
              })}
              {modules.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-brand-muted font-bold">
                    No course units registered yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CourseUnitsAdmin;
