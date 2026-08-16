
import { Capacitor } from '@capacitor/core';
import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { Semester, CourseUnit, Resource } from '../types';
import WebFileViewer from '../components/WebFileViewer';
import ResourceDetailOverlay from '../components/ResourceDetailOverlay';
import { 
  FolderArchive, Eye, Download, ChevronRight, LayoutGrid, List, FileText, Youtube, ArrowLeft 
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { ResourceCardSkeleton } from '../components/Skeletons';
import { downloadFile } from '../services/downloadService';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import pdfIcon from '../icons/pdf17.svg';
import pdfDarkIcon from '../icons/pdf_dark.svg';
import docIcon from '../icons/word.svg';
import xlsIcon from '../icons/excel.svg';
import pptIcon from '../icons/pptx.svg';
import jpgIcon from '../icons/jpg.svg';
import genericIcon from '../icons/generic file.svg';
import folderIcon from '../icons/rodentia-icons_folder-black.svg';



const formatBytes = (bytes?: number) => {
  if (!bytes || isNaN(bytes)) return 'Unknown size';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const getFileSize = (url: string) => {
  try {
    if (!url.includes('size=')) return undefined;
    const sizeStr = url.split('size=')[1].split('&')[0];
    return parseInt(sizeStr, 10);
  } catch {
    return undefined;
  }
};

const isElectronOrWindows = () => {
  const userAgent = window.navigator.userAgent.toLowerCase();
  return userAgent.indexOf('electron/') > -1 || userAgent.indexOf('windows') > -1;
};

const toTitleCase = (str: string) => {
  if (!str) return '';
  return str.replace(/_/g, ' ').replace(/\./g, ' ').toLowerCase().replace(/\b\w/g, s => s.toUpperCase());
};

type ViewMode = 'grid' | 'list';
type PathNode = { id: string, name: string, type: 'root' | 'semester' | 'course' | 'type' };

const PastSemesters: React.FC = () => {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  
  const [path, setPath] = useState<PathNode[]>([{ id: 'root', name: 'Past Semesters', type: 'root' }]);
  const [selectedFilter, setSelectedFilter] = useState<'All' | 'Notes' | 'References' | 'Past Papers'>('All');
  const [viewMode, setViewModeState] = useState<ViewMode>(() => (localStorage.getItem('civilhub_viewmode') as ViewMode) || 'grid');
  const setViewMode = (mode: ViewMode) => { setViewModeState(mode); localStorage.setItem('civilhub_viewmode', mode); };
  
  const [loading, setLoading] = useState(true);
  const [bundlingState, setBundlingState] = useState<{ active: boolean, progress: number, currentFile: string, total: number, completed: number } | null>(null);
  const [viewingResource, setViewingResource] = useState<Resource | null>(null);

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    setLoading(true);
    try {
      const [semRes, modRes, resRes] = await Promise.all([
        supabase.from('semesters').select('*').eq('status', 'COMPLETED').order('created_at', { ascending: false }),
        supabase.from('course_modules').select('*').eq('is_archived', true),
        supabase.from('resources').select('*').eq('is_archived', true)
      ]);
      if (semRes.data) setSemesters(semRes.data);
      if (modRes.data) setModules(modRes.data);
      if (resRes.data) setResources(resRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const currentPath = path[path.length - 1];

  const navigateTo = (node: Omit<PathNode, 'type'> & { type: PathNode['type'] }) => {
    setPath(prev => [...prev, node]);
  };

  const navigateUp = (index: number) => {
    setPath(prev => prev.slice(0, index + 1));
    setViewingResource(null);
  };

  const getFileIcon = (url: string, size: number = 24) => {
    const fileName = url.split('?')[0].split('/').pop()?.toLowerCase() || '';
    const ext = fileName.split('.').pop();
    if (url.includes('youtube.com') || url.includes('youtu.be')) return <Youtube size={size} className="text-rose-600" />;
    
    
    if (ext === 'pdf') {
       return (
         <>
           <img src={pdfIcon} style={{ width: size, height: size }} alt={ext} className="block dark:hidden" />
           <img src={pdfDarkIcon} style={{ width: size, height: size }} alt={ext} className="hidden dark:block" />
         </>
       );
    }
    
    let src = genericIcon;
    if (ext === 'doc' || ext === 'docx') src = docIcon;
    else if (ext === 'xls' || ext === 'xlsx') src = xlsIcon;
    else if (ext === 'ppt' || ext === 'pptx') src = pptIcon;
    else if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') src = jpgIcon;
    
    return <img src={src} style={{ width: size, height: size }} alt={ext} />;

  };

  const handleResourceClick = async (res: Resource) => {
    await supabase.rpc('increment_views', { resource_id: res.id });
    setViewingResource(res);
  };

  
  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this resource?")) return;
    try {
      const { error } = await supabase.from('resources').delete().eq('id', id);
      if (error) throw error;
      setViewingResource(null);
      init();
    } catch (e: any) {
      alert("Failed to delete: " + e.message);
    }
  };

  const handleDownload = async (resource: Resource) => {
    try {
      await supabase.rpc('increment_downloads', { resource_id: resource.id });
      
      const ext = resource.file_url.split('.').pop()?.split('?')[0] || 'file';
      const safeName = resource.title.replace(/[^a-z0-9]/gi, '_') + '.' + ext;
      
      await downloadFile(resource.file_url, safeName);
      
    } catch (error) {
      console.error(error);
      window.open(resource.file_url, '_blank');
    }
  };

  
  const handleDownloadSemester = async (sem: Semester, e: React.MouseEvent) => {
    e.stopPropagation();
    const semResources = resources.filter(r => r.semester_id === sem.id);
    if (semResources.length === 0) {
      alert("No resources in this semester to download.");
      return;
    }
    
    // show toast
    setBundlingState({ active: true, progress: 0, currentFile: "Initializing bundle...", total: semResources.length, completed: 0 });
    const toastId = Math.random().toString(36).substring(7);
    const event = new CustomEvent('show-upload-toast', { 
      detail: { id: toastId, title: "Downloading " + sem.name + "...", progress: 0 } 
    });
    window.dispatchEvent(event);
    
    try {
      const zip = new JSZip();
      let completed = 0;
      
      for (const res of semResources) {
        if (!res.file_url) continue;
        
        let ext = res.file_url.split('.').pop()?.split('?')[0] || 'file';
        let safeName = res.title.replace(/[^a-z0-9]/gi, '_');
        
        if (res.file_url.startsWith('http') && !res.file_url.includes('supabase.co') && !res.file_url.includes(import.meta.env.VITE_R2_PUBLIC_DOMAIN || '')) {
            // It's an external link, create PDF
            const doc = new jsPDF();
            doc.setFontSize(20);
            doc.text(res.title, 20, 20);
            doc.setFontSize(12);
            doc.text("Link: " + res.file_url, 20, 30);
            const pdfBlob = doc.output('blob');
            const cName = modules.find(m => m.id === res.course_unit_id)?.course_name || ""; zip.file(`${safeName}_${cName}.pdf`, pdfBlob);
        } else {
            // Download file blob
            try {
                const response = await window.fetch(res.file_url);
                const blob = await response.blob();
                zip.file(safeName + "." + ext, blob);
            } catch (err) {
                console.error("Failed to download " + res.title, err);
            }
        }
        
        completed++;
        setBundlingState({ active: true, progress: Math.round((completed / semResources.length) * 100), currentFile: res.title, total: semResources.length, completed });
        window.dispatchEvent(new CustomEvent('update-upload-toast', {
          detail: { id: toastId, progress: Math.round((completed / semResources.length) * 100) }
        }));
      }
      
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      setBundlingState({ active: true, progress: 100, currentFile: "Compressing ZIP archive...", total: semResources.length, completed });
      saveAs(zipBlob, sem.name + '.zip');
      setBundlingState(null);
      
      window.dispatchEvent(new CustomEvent('remove-upload-toast', { detail: { id: toastId } }));
    } catch (e: any) {
      console.error(e);
      alert("Failed to create zip: " + e.message);
      setBundlingState(null);
      window.dispatchEvent(new CustomEvent('remove-upload-toast', { detail: { id: toastId } }));
    }
  };

  const renderRoot = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {semesters.map(sem => {
        // count archived resources in this semester
        const count = resources.filter(r => r.semester_id === sem.id).length;
        return (
        <div key={sem.id} className="flex flex-col gap-2">
          <div onClick={() => navigateTo({ id: sem.id, name: sem.name, type: 'semester' })} className="p-4 bg-brand-surface rounded-3xl border border-slate-100 dark:border-white/5 cursor-pointer hover:scale-105 hover:shadow-xl transition-all shadow-sm flex flex-col items-center justify-center text-center gap-2 aspect-square">
            <img src={folderIcon} className="w-16 h-16 opacity-80" alt="Folder" />
            <div>
              <h3 className="font-black text-[11px] text-brand-text line-clamp-2 uppercase tracking-widest leading-relaxed">{sem.name}</h3>
              <p className="text-[9px] text-brand-muted font-bold mt-1 tracking-wider">{count} Items</p>
            </div>
          </div>
          <button onClick={(e) => handleDownloadSemester(sem, e)} className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-xl bg-slate-900 dark:bg-white/10 text-white dark:text-brand-text font-black text-[9px] tracking-widest uppercase hover:opacity-80 transition-all shadow-sm border border-slate-800 dark:border-white/5">
            <Download className="w-3 h-3" /> Save As
          </button>
        </div>
      )})}
      {semesters.length === 0 && <div className="col-span-full py-12 text-center text-brand-muted font-bold">No past semesters found.</div>}
    </div>
  );

  const renderSemester = () => {
    const semId = currentPath.id;
    const semsModules = modules.filter(m => m.semester_id === semId);
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {semsModules.map(mod => (
          <div key={mod.id} onClick={() => navigateTo({ id: mod.id, name: mod.course_code, type: 'course' })} className="p-4 bg-brand-surface rounded-3xl border border-slate-100 dark:border-white/5 cursor-pointer hover:scale-105 hover:shadow-xl transition-all shadow-sm flex flex-col items-center justify-center text-center gap-2 aspect-square">
            <img src={folderIcon} className="w-16 h-16 opacity-80" alt="Folder" />
            <div>
              <h3 className="font-black text-[11px] text-brand-text line-clamp-2 uppercase tracking-widest leading-relaxed">{mod.course_code}</h3>
              <p className="text-[9px] text-brand-muted font-bold mt-1 tracking-wider line-clamp-1">{mod.course_name}</p>
            </div>
          </div>
        ))}
        {semsModules.length === 0 && <div className="col-span-full py-12 text-center text-brand-muted font-bold">No modules found for this semester.</div>}
      </div>
    );
  };


  const handleView = (res: Resource, e?: React.MouseEvent) => {
    e?.stopPropagation();
    handleResourceClick(res);
  };

  const handleDownloadClick = (res: Resource, e?: React.MouseEvent) => {
    e?.stopPropagation();
    handleDownload(res);
  };

  const renderFiles = (files: Resource[]) => {
    let filteredFiles = files;
    if (selectedFilter !== 'All') {
      filteredFiles = files.filter(f => f.type === selectedFilter);
    }
    files = filteredFiles;

    if (files.length === 0) return <div className="p-8 text-center text-brand-muted font-bold">No files found.</div>;
    
    if (viewMode === 'list') {
      return (
        <div className="flex flex-col gap-2">
          {files.map(res => {
            const size = res.bytes || getFileSize(res.file_url);
            return (
            <div key={res.id} onClick={(e) => handleView(res, e)} className={`flex items-center gap-4 p-4 rounded-2xl border transition-all cursor-pointer ${viewingResource?.id === res.id ? 'bg-brand/10 border-brand/20' : 'bg-brand-surface border-slate-100 dark:border-white/5 hover:border-slate-200 dark:hover:border-white/10'}`}>
              <div className="w-10 h-10 bg-brand-island rounded-xl flex items-center justify-center shrink-0">
                {getFileIcon(res.file_url, 20)}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm text-brand-text truncate">{res.title}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-[10px] text-brand-muted uppercase tracking-widest truncate">By {toTitleCase(res.uploaded_by)}</p>
                  <span className="text-[10px] text-brand-muted/50">•</span>
                  <p className="text-[10px] text-brand-muted font-mono">{formatBytes(size)}</p>
                </div>
              </div>
              <div className="text-[10px] text-brand-muted font-mono hidden md:block shrink-0 mr-4">{new Date(res.uploaded_at).toLocaleDateString()}</div>
              <div className="flex items-center gap-2 shrink-0">
                 <button onClick={(e) => handleView(res, e)} className="p-2 bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-brand hover:bg-brand/10 rounded-lg transition-colors" title="View">
                   <Eye className="w-4 h-4" />
                 </button>
                 <button onClick={(e) => handleDownloadClick(res, e)} className="p-2 bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-brand hover:bg-brand/10 rounded-lg transition-colors" title="Download">
                   <Download className="w-4 h-4" />
                 </button>
              </div>
            </div>
          )})}
        </div>
      );
    }
    
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {files.map(res => {
          const size = res.bytes || getFileSize(res.file_url);
          return (
          <div key={res.id} onClick={(e) => handleView(res, e)} className={`p-4 rounded-3xl border transition-all cursor-pointer hover:scale-[1.02] hover:shadow-xl flex flex-col gap-3 ${viewingResource?.id === res.id ? 'bg-brand/10 border-brand/20' : 'bg-brand-surface border-slate-100 dark:border-white/5'}`}>
            <div className="w-full h-24 bg-brand-island rounded-2xl flex items-center justify-center shadow-inner relative group overflow-hidden shrink-0">
              {getFileIcon(res.file_url, 40)}
              
              <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] opacity-0 md:group-hover:opacity-100 transition-all flex items-center justify-center gap-3">
                 <button onClick={(e) => handleView(res, e)} className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-xl backdrop-blur-md shadow-sm transition-all hover:scale-110" title="View">
                   <Eye className="w-5 h-5" />
                 </button>
                 <button onClick={(e) => handleDownloadClick(res, e)} className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-xl backdrop-blur-md shadow-sm transition-all hover:scale-110" title="Download">
                   <Download className="w-5 h-5" />
                 </button>
              </div>
            </div>
            <div className="w-full flex-1 flex flex-col justify-between text-left">
              <h3 className="font-bold text-[11px] text-brand-text line-clamp-2 leading-snug">{res.title}</h3>
              <div className="mt-2 flex flex-col gap-1">
                <p className="text-[9px] text-brand-muted uppercase tracking-widest truncate">By {toTitleCase(res.uploaded_by)}</p>
                <div className="flex items-center justify-between">
                  <p className="text-[9px] text-brand-muted font-mono">{formatBytes(size)}</p>
                  <p className="text-[9px] text-brand-muted font-mono">{new Date(res.uploaded_at).toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          </div>
        )})}
      </div>
    );
  };

  const currentFiles = useMemo(() => {
    if (currentPath.type === 'course') {
      const semId = path[1]?.id;
      const modId = currentPath.id;
      return resources.filter(r => r.semester_id === semId && r.course_unit_id === modId);
    }
    return [];
  }, [currentPath, resources, path]);


  return (
    <div className="mx-4 max-w-7xl xl:mx-auto space-y-6 pb-24 pt-4">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center text-sm font-black text-brand-muted uppercase tracking-widest overflow-x-auto no-scrollbar whitespace-nowrap">
          {path.map((node, i) => (
            <React.Fragment key={i}>
              <button onClick={() => navigateUp(i)} className={`hover:text-brand transition-colors ${i === path.length - 1 ? 'text-brand-text' : ''}`}>
                {node.name}
              </button>
              {i < path.length - 1 && <ChevronRight className="w-4 h-4 mx-2 text-slate-300 dark:text-slate-700 shrink-0" />}
            </React.Fragment>
          ))}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {currentPath.type === 'course' && (
            <div className="flex gap-2 mr-2 overflow-x-auto no-scrollbar">
              {['All', 'Notes', 'Past Papers', 'References'].map(f => (
                <button
                  key={f}
                  onClick={() => setSelectedFilter(f as any)}
                  className={`px-3 py-1.5 rounded-xl font-black uppercase tracking-widest text-[9px] transition-all whitespace-nowrap ${
                    selectedFilter === f 
                      ? 'bg-brand text-white' 
                      : 'bg-brand-island text-brand-muted hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
          {currentPath.type === 'course' && (
            <div className="flex bg-brand-island rounded-xl p-1 border dark:border-white/5">
              <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-slate-900 dark:bg-white/10 text-brand-text' : 'text-brand-muted hover:text-brand-text'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-slate-900 dark:bg-white/10 text-brand-text' : 'text-brand-muted hover:text-brand-text'}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex gap-6">
        <div className="flex-1">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <ResourceCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <>
              {currentPath.type === 'root' && renderRoot()}
              {currentPath.type === 'semester' && renderSemester()}
              {currentPath.type === 'course' && renderFiles(currentFiles)}
            </>
          )}
        </div>
</div>

      {viewingResource && (
        <ResourceDetailOverlay
          resource={viewingResource}
          module={modules.find(m => m.id === viewingResource.course_unit_id)}
          isAdmin={false}
          onClose={() => setViewingResource(null)}
          onDownload={handleDownload}
          onDelete={handleDelete}
        />
      )}
      {bundlingState && bundlingState.active && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4 animate-in zoom-in-95 duration-300">
            <div className="flex items-center gap-3 text-brand">
              <Download className="w-6 h-6 animate-bounce" />
              <h3 className="font-black text-lg text-white">Bundling Resources</h3>
            </div>
            
            <p className="text-sm text-brand-muted">Please stand by as we bundle the resources for you. {bundlingState.completed} of {bundlingState.total} files processed.</p>
            
            <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden">
              <div 
                className="bg-brand h-full transition-all duration-300 ease-out"
                style={{ width: `${bundlingState.progress}%` }}
              ></div>
            </div>
            
            <p className="text-xs font-mono text-slate-400 truncate mt-2">
              Processing: {bundlingState.currentFile}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default PastSemesters;

