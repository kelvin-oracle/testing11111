import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { Profile, Semester, CourseUnit } from '../types';
import { BookOpen, Check, AlertTriangle, ArrowRight } from 'lucide-react';

export default function RetakerRegistration({ profile, onComplete }: { profile: Profile, onComplete: () => void }) {
  const [activeSemester, setActiveSemester] = useState<Semester | null>(null);
  const [courseUnits, setCourseUnits] = useState<CourseUnit[]>([]);
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      // Get the active semester
      const { data: semData } = await supabase.from('semesters').select('*').eq('status', 'ACTIVE').limit(1).single();
      if (semData) {
        setActiveSemester(semData);
        // Get courses for this semester
        const { data: cuData } = await supabase.from('course_modules').select('*').eq('semester_id', semData.id);
        if (cuData) setCourseUnits(cuData);
      }
      setLoading(false);
    }
    load();
  }, []);

  const toggleUnit = (id: string) => {
    setSelectedUnits(prev => prev.includes(id) ? prev.filter(u => u !== id) : [...prev, id]);
  };

  
  const handleSkip = () => {
    if (activeSemester) {
      localStorage.setItem('skip_retake_' + activeSemester.id, 'true');
      onComplete();
    }
  };
  
  const handleSave = async () => {
    if (!activeSemester) return;
    setSaving(true);
    
    // Update retake courses
    const updatedRetakes = Array.from(new Set([...(profile.retake_courses || []), ...selectedUnits]));

    const { error } = await supabase.from('profiles').update({
      retake_courses: updatedRetakes
    }).eq('id', profile.id);

    setSaving(false);
    if (!error) {
      onComplete();
    } else {
      alert("Error saving: " + error.message);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white font-bold">Loading semester data...</div>;

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-200">
      <div className="max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl">
        <div className="w-16 h-16 bg-amber-500/20 text-amber-500 rounded-2xl flex items-center justify-center mb-6">
          <AlertTriangle className="w-8 h-8" />
        </div>
        
        <h1 className="text-3xl font-black uppercase tracking-tight text-white mb-2">Semester Registration Required</h1>
        <p className="text-sm font-medium text-slate-400 mb-8 leading-relaxed">
          Welcome back! A new active semester (<span className="text-amber-500 font-bold">{activeSemester?.name}</span>) has been detected. 
          As a registered retaker, please select the specific course units you will be retaking this semester to gain access to the dashboard and relevant resources.
        </p>

        <div className="space-y-3 mb-8 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
          {courseUnits.map(unit => (
            <div 
              key={unit.id}
              onClick={() => toggleUnit(unit.id)}
              className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-4 ${selectedUnits.includes(unit.id) ? 'border-amber-500 bg-amber-500/10' : 'border-slate-800 bg-slate-950 hover:border-slate-700'}`}
            >
              <div className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${selectedUnits.includes(unit.id) ? 'bg-amber-500 text-white' : 'bg-slate-800 text-slate-800'}`}>
                <Check className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">{unit.course_name}</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{unit.course_code}</p>
              </div>
            </div>
          ))}
          {courseUnits.length === 0 && <p className="text-slate-500 italic">No course units available for this semester.</p>}
        </div>

        <button 
          onClick={handleSave}
          disabled={saving || selectedUnits.length === 0}
          className="w-full py-4 bg-amber-500 text-slate-950 font-black uppercase tracking-widest text-sm rounded-xl disabled:opacity-50 transition-all flex items-center justify-center gap-2 hover:bg-amber-400"
        >
          {saving ? 'Saving...' : 'Confirm Registration'} <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
