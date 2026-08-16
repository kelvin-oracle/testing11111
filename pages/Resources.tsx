import MetaTags from '../components/MetaTags';
import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Resource, CourseUnit, Profile } from '../types';
import ResourceUploader from '../components/ResourceUploader';
import WebFileViewer from '../components/WebFileViewer';
import ResourceDetailOverlay from '../components/ResourceDetailOverlay';
import { 
  Search, Download, FileText, Eye, CloudUpload, Youtube, FileBox, FileSpreadsheet, FileImage,
  FileQuestion, Book, ChevronRight, Filter, Lightbulb, X, ExternalLink, Link as LinkIcon,
  MousePointer2, Send, Smartphone, File, NotebookText, ScrollText, ShieldAlert,
  FolderOpen, LayoutGrid, List, Plus, LayoutPanelTop
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import EmptyState from '../components/EmptyState';
import { ResourceCardSkeleton, SkeletonBar } from '../components/Skeletons';
import { downloadFile, listLocalFiles, openLocalFile, openLink } from '../services/downloadService';
import { registerBackInterceptor } from '../components/BackButtonHandler';
import { Capacitor } from '@capacitor/core';
import UploadProgressToast from '../components/UploadProgressToast';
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
type PathNode = { id: string, name: string, type: 'root' | 'course' | 'type' };

const Resources: React.FC = () => {
  const [selectedFilter, setSelectedFilter] = useState<'All' | 'Notes' | 'References' | 'Past Papers'>('All');
  const [searchParams] = useSearchParams();
  const [allResources, setAllResources] = useState<Resource[]>([]);
  const [pendingResources, setPendingResources] = useState<Resource[]>([]);
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [activeSemesterId, setActiveSemesterId] = useState<string | null>(null);
  
  const [path, setPath] = useState<PathNode[]>([{ id: 'root', name: 'Resources', type: 'root' }]);
  const [viewMode, setViewModeState] = useState<ViewMode>(() => (localStorage.getItem('civilhub_viewmode') as ViewMode) || 'grid');
  const setViewMode = (mode: ViewMode) => { setViewModeState(mode); localStorage.setItem('civilhub_viewmode', mode); };
  
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [viewingResource, setViewingResource] = useState<Resource | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  useEffect(() => {
    const cleanup = registerBackInterceptor(() => {
      if (viewingResource) {
        setViewingResource(null);
        return true;
      }
      if (path.length > 1) {
        navigateUp(path.length - 2);
        return true;
      }
      return false;
    });
    return cleanup;
  }, [viewingResource, path]);

  useEffect(() => {
    init();
    const channel = supabase.channel('resources-sync')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'resources' }, (payload) => {
          setAllResources(prev => [payload.new as Resource, ...prev]);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'resources' }, (payload) => {
          setAllResources(prev => prev.map(r => r.id === payload.new.id ? payload.new as Resource : r));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'resources' }, (payload) => {
          setAllResources(prev => prev.filter(r => r.id !== payload.old.id));
      })
      .subscribe();
    
    return () => { supabase.removeChannel(channel); };
  }, [isAdmin]);

  const init = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
        setCurrentUser(profile);
        setIsAdmin(profile?.role === 'ADMIN');
      }
      
      const { data: semData } = await supabase.from('semesters').select('id').eq('status', 'ACTIVE').limit(1).maybeSingle();
      if (semData) {
        setActiveSemesterId(semData.id);
      }
      
      let cmQuery = supabase.from('course_modules').select('*').order('course_code');
      if (semData) {
        cmQuery = cmQuery.eq('semester_id', semData.id);
      }
      const { data: cm } = await cmQuery;
      setModules(cm || []);
      
      let arQuery = supabase.from('resources').select('*').eq('status', 'APPROVED').eq('is_archived', false).order('uploaded_at', { ascending: false });
      if (semData) {
        arQuery = arQuery.eq('semester_id', semData.id);
      }
      const { data: ar } = await arQuery;
      setAllResources(ar || []);
      
      const viewId = searchParams.get('view_id');
      if (viewId && ar) {
        const targetRes = ar.find(r => r.id === viewId);
        if (targetRes) {
          if (Capacitor.isNativePlatform() || isElectronOrWindows()) {
            setViewingResource(targetRes);
          } else {
            window.open(targetRes.file_url.replace(/\?size=\d+/, '').replace(/&size=\d+/, ''), '_blank');
          }
        }
      }
      
      if (isAdmin) {
        let prQuery = supabase.from('resources').select('*').eq('status', 'PENDING').order('uploaded_at', { ascending: false });
        if (semData) {
          prQuery = prQuery.eq('semester_id', semData.id);
        }
        const { data: pr } = await prQuery;
        setPendingResources(pr || []);
      }
    } finally {
      setLoading(false);
    }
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
      setIsDownloading(true);
      await supabase.rpc('increment_downloads', { resource_id: resource.id });
      
      const ext = resource.file_url.split('.').pop()?.split('?')[0] || 'file';
      const safeName = resource.title.replace(/[^a-z0-9]/gi, '_') + '.' + ext;
      
      await downloadFile(resource.file_url, safeName);
      
    } catch (error) {
      console.error(error);
      window.open(resource.file_url, '_blank');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleResourceClick = async (res: Resource) => {
    await supabase.rpc('increment_views', { resource_id: res.id });
    setViewingResource(res);
  };

  const currentPath = path[path.length - 1];

  const navigateTo = (node: PathNode) => {
    setSelectedFilter('All');
    setPath([...path, node]);
    setViewingResource(null);
  };

  const navigateUp = (index: number) => {
    setSelectedFilter('All');
    setPath(path.slice(0, index + 1));
    setViewingResource(null);
  };

  const renderRoot = () => {
    // Get all resources that belong to the active modules
    const activeModuleIds = new Set(modules.map(m => m.id));
    const recentResources = allResources.filter(r => activeModuleIds.has(r.course_unit_id));

    return (
    <div className="space-y-8">
      <div>
        <h2 className="text-[10px] font-black text-brand-muted uppercase tracking-widest mb-4">Course Modules</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {modules.map(mod => (
            <div key={mod.id} onClick={() => navigateTo({ id: mod.id, name: mod.course_code, type: 'course' })} className="p-4 bg-brand-surface rounded-3xl border border-slate-100 dark:border-white/5 cursor-pointer hover:scale-105 hover:shadow-xl transition-all shadow-sm flex flex-col items-center justify-center text-center gap-2 aspect-square">
              <img src={folderIcon} className="w-16 h-16 opacity-80" alt="Folder" />
              <div>
                <h3 className="font-black text-[11px] text-brand-text line-clamp-2 uppercase tracking-widest leading-relaxed">{mod.course_code}</h3>
                <p className="text-[9px] text-brand-muted font-bold mt-1 tracking-wider line-clamp-1">{mod.course_name}</p>
              </div>
            </div>
          ))}
          {isAdmin && (
            <div onClick={() => navigateTo({ id: 'pending', name: 'Pending Approval', type: 'course' })} className="p-4 bg-amber-500/10 rounded-3xl border border-amber-500/20 cursor-pointer hover:scale-105 hover:shadow-xl transition-all shadow-sm flex flex-col items-center justify-center text-center gap-2 aspect-square">
              <img src={folderIcon} className="w-16 h-16 opacity-80 hue-rotate-[180deg]" alt="Folder" />
              <div>
                <h3 className="font-black text-[11px] text-amber-500 line-clamp-2 uppercase tracking-widest leading-relaxed">Pending</h3>
                <p className="text-[9px] text-amber-500/70 font-bold mt-1 tracking-wider">{pendingResources.length} items</p>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {recentResources.length > 0 && (
        <div>
          <h2 className="text-[10px] font-black text-brand-muted uppercase tracking-widest mb-4">Recent Files</h2>
          {renderFiles(recentResources)}
        </div>
      )}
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

    if (files.length === 0) return (
      <EmptyState 
        icon={Book}
        title="Nothing Here Yet"
        description="There are no resources matching the current filters."
      />
    );
    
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
    if (currentPath.id === 'pending') return pendingResources;
    if (currentPath.type === 'course') {
      return allResources.filter(r => r.course_unit_id === currentPath.id);
    }
    if (currentPath.type === 'type') {
      return allResources.filter(r => r.course_unit_id === path[1].id && r.type === currentPath.id);
    }
    return [];
  }, [currentPath, allResources, pendingResources, path]);

  const sectionTitle = useMemo(() => {
    if (path.length > 1) {
      return path[path.length - 1].name;
    }
    return selectedFilter !== 'All' ? `${selectedFilter} - Resources` : 'Academic Resources';
  }, [path, selectedFilter]);

  return (
    <>
      <MetaTags 
        title={`${sectionTitle} | Civil Class Hub`}
        description={`Explore ${sectionTitle} and study materials on Civil Class Hub.`}
        url={window.location.href}
      />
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

          {(currentPath.type === 'course' || currentPath.id === 'pending') && (
            <div className="flex bg-brand-island rounded-xl p-1 border dark:border-white/5 mr-2">
              <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-slate-900 dark:bg-white/10 text-brand-text' : 'text-brand-muted hover:text-brand-text'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-slate-900 dark:bg-white/10 text-brand-text' : 'text-brand-muted hover:text-brand-text'}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
          )}
          <button onClick={() => setShowUploadModal(true)} className="px-4 py-2 bg-brand text-white rounded-xl flex items-center gap-2 font-black uppercase tracking-widest text-[10px] shadow-lg hover:scale-105 active:scale-95 transition-all">
            <Plus className="w-4 h-4" /> Contribute
          </button>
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
              {currentPath.type === 'course' && renderFiles(currentFiles)}
              {currentPath.id === 'pending' && renderFiles(currentFiles)}
            </>
          )}
        </div>
        
        
      </div>

      
      {viewingResource && (
        <ResourceDetailOverlay
          resource={viewingResource}
          module={modules.find(m => m.id === viewingResource.course_unit_id)}
          isAdmin={isAdmin}
          onClose={() => setViewingResource(null)}
          onDownload={handleDownload}
          onDelete={handleDelete}
          onRefresh={init}
        />
      )}
      {showUploadModal && <ResourceUploader onClose={() => setShowUploadModal(false)} onSuccess={() => init()} modules={modules} isAdmin={isAdmin} currentUser={currentUser} activeSemesterId={activeSemesterId} />}

    </div>
    </>
  );
};

export default Resources;
