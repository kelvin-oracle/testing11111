import React from 'react';
import { Link } from 'react-router-dom';
import { 
  X,
  FileText,
  BookOpen,
  Calendar,
  BrainCircuit,
  MessageSquare,
  Zap,
  LayoutGrid
} from 'lucide-react';

interface QuickActionsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const QuickActionsDrawer: React.FC<QuickActionsDrawerProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/60 z-[100] backdrop-blur-sm transition-opacity opacity-100"
        onClick={onClose}
      />
      
      {/* Mobile Slide-Up Sheet */}
      <div className={`fixed bottom-0 left-0 right-0 z-[101] bg-brand-surface rounded-t-[2.5rem] p-6 lg:hidden shadow-2xl transition-transform duration-300 transform translate-y-0 safe-bottom-nav border-t border-slate-200 dark:border-white/10`}>
         <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-white/10 mx-auto mb-6" />
         <h2 className="text-xl font-black text-brand-text uppercase tracking-tight mb-6 px-2">Quick Actions</h2>
         
         <div className="grid grid-cols-4 gap-4">
            <Link to="/assignments/create" onClick={onClose} className="flex flex-col items-center gap-2 group">
              <div className="w-14 h-14 rounded-2xl bg-brand/10 border border-brand/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"><FileText size={24} className="text-brand" /></div>
              <span className="text-[9px] font-black uppercase text-brand-text text-center tracking-widest leading-tight">Create<br/>Assignment</span>
            </Link>
            <Link to="/timetable" onClick={onClose} className="flex flex-col items-center gap-2 group">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"><Calendar size={24} className="text-indigo-500" /></div>
              <span className="text-[9px] font-black uppercase text-brand-text text-center tracking-widest leading-tight">Time<br/>Table</span>
            </Link>
            <Link to="/resources" onClick={onClose} className="flex flex-col items-center gap-2 group">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"><BookOpen size={24} className="text-amber-500" /></div>
              <span className="text-[9px] font-black uppercase text-brand-text text-center tracking-widest leading-tight">Find<br/>Resource</span>
            </Link>
         </div>
         
         <div className="mt-8 pt-6 border-t border-slate-100 dark:border-white/5 mx-2">
            <button onClick={onClose} className="w-full py-4 text-center text-xs font-black uppercase tracking-[0.2em] text-brand-muted hover:text-brand-text bg-brand-island rounded-xl active:scale-95 transition-all">Close Menu</button>
         </div>
      </div>

      {/* Desktop Slide-In from Right Sheet */}
      <div className={`hidden lg:flex fixed top-0 bottom-0 right-0 z-[101] w-80 bg-brand-surface shadow-2xl border-l border-slate-200 dark:border-white/10 flex-col transition-transform duration-300 transform translate-x-0`}>
         <div className="p-6 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
            <h2 className="text-lg font-black text-brand-text uppercase tracking-tight">Quick Actions</h2>
            <button onClick={onClose} className="p-2 rounded-xl hover:bg-brand-island text-brand-muted"><X className="w-5 h-5"/></button>
         </div>
         <div className="p-6 flex-1 overflow-y-auto space-y-4">
            <Link to="/assignments/create" onClick={onClose} className="flex items-center gap-4 p-4 rounded-2xl bg-brand/5 border border-brand/20 hover:bg-brand/10 transition-colors group">
               <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center shrink-0 shadow-lg"><FileText size={20} /></div>
               <div>
                  <h3 className="text-xs font-black uppercase tracking-tight text-brand-text group-hover:text-brand">New Assignment</h3>
                  <p className="text-[10px] text-brand-muted mt-0.5 max-w-[12rem] truncate">Create a new class assignment or test</p>
               </div>
            </Link>
            
            
            <Link to="/timetable" onClick={onClose} className="flex items-center gap-4 p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/20 hover:bg-indigo-500/10 transition-colors group">
               <div className="w-10 h-10 rounded-xl bg-indigo-500 text-white flex items-center justify-center shrink-0 shadow-lg"><Calendar size={20} /></div>
               <div>
                  <h3 className="text-xs font-black uppercase tracking-tight text-brand-text group-hover:text-indigo-500">Timetable</h3>
                  <p className="text-[10px] text-brand-muted mt-0.5 max-w-[12rem] truncate">View your scheduled classes</p>
               </div>
            </Link>
            
            <Link to="/resources" onClick={onClose} className="flex items-center gap-4 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 hover:bg-amber-500/10 transition-colors group">
               <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-lg"><BookOpen size={20} /></div>
               <div>
                  <h3 className="text-xs font-black uppercase tracking-tight text-brand-text group-hover:text-amber-500">Find Resources</h3>
                  <p className="text-[10px] text-brand-muted mt-0.5 max-w-[12rem] truncate">Search library of academic materials</p>
               </div>
            </Link>
         </div>
      </div>
    </>
  );
};

export default QuickActionsDrawer;
