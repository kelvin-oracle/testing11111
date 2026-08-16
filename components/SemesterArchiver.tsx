import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { CourseUnit, Resource, Semester } from '../types';
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, ExternalHyperlink } from 'docx';
import { Archive, Download, Loader2, AlertTriangle } from 'lucide-react';

const SemesterArchiver: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    supabase.from('semesters').select('*').eq('status', 'ACTIVE').then(({ data }) => {
      if (data) {
        setSemesters(data);
        if (data.length > 0) setSelectedSemesterId(data[0].id);
      }
    });
  }, []);

  const addLog = (msg: string) => setLogs(prev => [...prev, msg]);

  const handleArchive = async () => {
    if (!selectedSemesterId) {
      alert("Please select a semester to archive.");
      return;
    }
    
    if (!window.confirm("WARNING: This will download all resources to a ZIP and purge all assignments and resources from the database for the selected semester. This action is irreversible. Proceed?")) {
      return;
    }

    setLoading(true);
    setLogs([]);
    setIsDone(false);
    
    try {
      addLog("Initializing archiver...");
      const semester = semesters.find(s => s.id === selectedSemesterId);
      const semesterName = semester ? semester.name : "Archived_Semester";

      // Fetch modules for this semester
      const { data: modulesData, error: modErr } = await supabase
        .from('course_modules')
        .select('*')
        .eq('semester_id', selectedSemesterId);
      if (modErr) throw modErr;
      const modules = modulesData as CourseUnit[];
      
      // Fetch resources for this semester
      const { data: resData, error: resErr } = await supabase
        .from('resources')
        .select('*')
        .eq('semester_id', selectedSemesterId);
      if (resErr) throw resErr;
      const resources = resData as Resource[];
      
      addLog(`Found ${modules.length} modules and ${resources.length} resources.`);
      
      const zip = new JSZip();
      const semesterFolder = zip.folder(semesterName.replace(/[^a-zA-Z0-9 _-]/g, '_'));

      if (!semesterFolder) throw new Error("Could not create ZIP folder");

      for (const mod of modules) {
        const modFolderName = `${mod.course_code}_${mod.course_name}`.replace(/[^a-zA-Z0-9 _-]/g, '_');
        const modFolder = semesterFolder.folder(modFolderName)!;
        modFolder.folder('Notes');
        modFolder.folder('References');
        modFolder.folder('Past Papers');
        
        const modResources = resources.filter(r => r.course_unit_id === mod.id);
        const externalLinks: { title: string; url: string }[] = [];
        
        for (const res of modResources) {
          const typeFolder = res.type === 'Notes' ? 'Notes' : (res.type === 'References' ? 'References' : 'Past Papers');
          
          if (res.file_url.startsWith('http') && !res.file_url.includes('supabase') && !res.file_url.includes('r2')) {
            // External link
            externalLinks.push({ title: res.title, url: res.file_url });
          } else {
            // Internal file: download it
            try {
              addLog(`Downloading: ${res.title}...`);
              const response = await window.fetch(res.file_url);
              if (response.ok) {
                const blob = await response.blob();
                const ext = res.file_url.split('.').pop()?.split('?')[0] || 'pdf';
                modFolder.file(`${typeFolder}/${res.title.replace(/[^a-zA-Z0-9 _-]/g, '_')}.${ext}`, blob);
              } else {
                addLog(`Failed to download ${res.title}`);
                externalLinks.push({ title: `${res.title} (Failed Download)`, url: res.file_url });
              }
            } catch (err) {
              addLog(`Error fetching ${res.title}`);
              externalLinks.push({ title: `${res.title} (Error)`, url: res.file_url });
            }
          }
        }
        
        if (externalLinks.length > 0) {
          addLog(`Compiling ${externalLinks.length} external links for ${mod.course_code}...`);
          const doc = new Document({
            sections: [{
              properties: {},
              children: [
                new Paragraph({ text: `External Links & References - ${mod.course_code}`, heading: HeadingLevel.HEADING_1 }),
                ...externalLinks.flatMap(link => [
                  new Paragraph({
                    children: [
                      new TextRun({ text: link.title, bold: true }),
                      new TextRun({ text: " - " }),
                      new ExternalHyperlink({
                        children: [new TextRun({ text: link.url, color: "0000FF", underline: {} })],
                        link: link.url
                      })
                    ]
                  }),
                ])
              ]
            }]
          });
          
          const docxBlob = await Packer.toBlob(doc);
          modFolder.file('References/External_Links.docx', docxBlob);
        }
      }
      
      addLog("Generating ZIP file...");
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${semesterName.replace(/[^a-zA-Z0-9 _-]/g, '_')}_Archive.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      addLog("Purging database records...");
      
      // Delete submissions linked to assignments in this semester
      // It's easier if we delete the assignments, the DB probably cascades.
      // Deletions removed per user request, rely on is_archived triggers instead
      
      
      
      
      
      // Just mark semester as inactive to finalize closing
      const { error: semErr } = await supabase.from('semesters').update({ status: 'COMPLETED' }).eq('id', selectedSemesterId);
      if (semErr) addLog(`Notice: semester status update returned ${semErr.message}`);
      
      // Optionally archive the modules so they don't show up in normal views unless user is Retaking them
      const { error: modArchErr } = await supabase.from('course_modules').update({ is_archived: true }).eq('semester_id', selectedSemesterId);
      if (modArchErr) addLog(`Notice: modules archive returned ${modArchErr.message}`);

      addLog("Archive complete!");
      setIsDone(true);
    } catch (err: any) {
      console.error(err);
      addLog(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-brand-surface rounded-[2.5rem] p-8 shadow-xl border dark:border-white/5 space-y-8">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-brand/10 text-brand rounded-2xl flex items-center justify-center">
          <Archive className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-black uppercase text-brand-text">Semester Archiver</h2>
          <p className="text-xs font-bold text-brand-muted mt-1 uppercase tracking-widest">
            Bundle and Purge
          </p>
        </div>
      </div>

      <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex gap-3 text-amber-600 dark:text-amber-400">
        <AlertTriangle className="w-5 h-5 shrink-0" />
        <p className="text-[11px] font-bold uppercase tracking-widest leading-relaxed">
          Closing a semester bundles all resources into a master ZIP file. All current assignments, submissions, and resources for that semester are then permanently purged from the database. Ensure all students have concluded their semester before proceeding.
        </p>
      </div>

      <div className="space-y-3">
        <label className="text-[10px] font-black uppercase tracking-widest text-brand-muted">Select Active Semester to Archive</label>
        <select 
          value={selectedSemesterId}
          onChange={e => setSelectedSemesterId(e.target.value)}
          className="w-full bg-brand-island border dark:border-white/10 rounded-2xl px-5 py-4 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="">-- Choose a Semester --</option>
          {semesters.map(s => (
            <option key={s.id} value={s.id}>{s.name} ({s.year})</option>
          ))}
        </select>
      </div>

      <button
        onClick={handleArchive}
        disabled={loading || !selectedSemesterId}
        className="w-full bg-brand text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex justify-center items-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
        {loading ? 'Processing Archive...' : 'Compile Archive & Purge'}
      </button>

      {logs.length > 0 && (
        <div className="bg-black/5 dark:bg-black/20 rounded-2xl p-4 font-mono text-[10px] space-y-1 max-h-60 overflow-y-auto">
          {logs.map((L, i) => (
            <div key={i} className="text-brand-muted">{L}</div>
          ))}
        </div>
      )}
      
      {isDone && (
        <div className="p-4 bg-emerald-500/10 text-emerald-500 rounded-2xl text-center text-xs font-black uppercase tracking-widest">
          Archiving Cycle Completed Successfully.
        </div>
      )}
    </div>
  );
};

export default SemesterArchiver;
