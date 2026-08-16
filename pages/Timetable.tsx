
import React, { useState, useEffect } from 'react';
import { 
  format, 
  parse, 
  startOfWeek, 
  addDays, 
  isSameDay, 
  addWeeks, 
  subWeeks, 
  startOfMonth,
  endOfMonth,
  eachMonthOfInterval,
  setMonth,
  setYear,
  isWithinInterval
} from 'date-fns';
import { enUS } from 'date-fns/locale';
import { supabase } from '../supabaseClient';
import { 
  generateSemesterEvents, 
  generateICSFile, 
  generateCancelICSFile,
  parseLocationAndRange,
  formatLocationWithRange,
  DBEvent, 
  RBCEvent 
} from '../utils/calendarUtils';
import { notifyNewTest } from '../services/emailService';
import { scheduleTimetableNotifications, unscheduleTimetableNotifications } from '../services/notificationScheduler';
import { 
  CalendarDays, 
  Download, 
  ChevronLeft, 
  ChevronRight, 
  MapPin,
  User,
  Plus,
  X,
  Calendar as CalendarIcon,
  Save,
  Clock,
  Trash2,
  Pencil,
  ChevronDown,
  BookOpen,
  MoveHorizontal,
  Maximize2,
  BellRing,
  CalendarOff,
  BellOff
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import { TimetableSkeleton } from '../components/Skeletons';
import EmptyState from '../components/EmptyState';
import { CourseUnit } from '../types';
import { downloadFile } from '../services/downloadService';
import { Capacitor } from '@capacitor/core';

const Timetable: React.FC = () => {
  const [events, setEvents] = useState<RBCEvent[]>([]);
  const [rawEvents, setRawEvents] = useState<DBEvent[]>([]);
  const [modules, setModules] = useState<CourseUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [semesterSettings, setSemesterSettings] = useState<{ start: Date; end: Date } | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isAdmin, setIsAdmin] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Layout State
  const [colWidth, setColWidth] = useState(() => {
    const saved = localStorage.getItem('timetable_col_width');
    return saved ? parseInt(saved) : 225; // Default 225px
  });

  // UI State
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    lecturer: '',
    event_type: 'LECTURE' as 'LECTURE' | 'LAB' | 'TEST' | 'HOLIDAY',
    day_of_week: 1, // 1=Monday
    days_of_week: [1] as number[],
    start_time: '08:00',
    end_time: '10:00',
    specific_date: '',
    start_date: '',
    end_date: '',
    location: 'CEDAT Room 142A',
    is_recurring: true,
    course_unit_id: ''
  });

  useEffect(() => {
    fetchTimetableData();
  }, []);

  useEffect(() => {
    localStorage.setItem('timetable_col_width', colWidth.toString());
  }, [colWidth]);

  const [activeSemester, setActiveSemester] = useState<any>(null);

  const fetchTimetableData = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: prof } = await supabase.from('profiles').select('role').eq('id', user.id).single();
        setIsAdmin(prof?.role === 'ADMIN');
      }

      // 1. Get Active Semester & Modules
      const { getActiveCourseUnits } = await import('../services/courseService');
      const [semRes, modulesRes] = await Promise.all([
        supabase.from('semesters').select('*').eq('status', 'ACTIVE').limit(1).maybeSingle(),
        getActiveCourseUnits()
      ]);

      const semData = semRes.data;
      setActiveSemester(semData);

      const startStr = semData?.start_date || new Date().toISOString();
      const endStr = semData?.end_date || new Date(new Date().setMonth(new Date().getMonth() + 4)).toISOString();
      
      const start = new Date(startStr);
      const end = new Date(endStr);
      setSemesterSettings({ start, end });
      setModules(modulesRes || []);

      // 2. Get Events
      const { data: dbEvents } = await supabase.from('calendar_events').select('*');
      
      if (dbEvents) {
        setRawEvents(dbEvents as DBEvent[]);
        const generated = generateSemesterEvents(dbEvents as DBEvent[], start, end);
        setEvents(generated);
      }
    } catch (err) {
      console.error("Timetable Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    if (!semesterSettings || events.length === 0) return;
    setSyncing(true);
    try {
      const now = new Date();
      const maxDate = new Date(now.getTime() + 4 * 30 * 24 * 60 * 60 * 1000);
      const limitDate = semesterSettings.end ? new Date(Math.min(maxDate.getTime(), new Date(semesterSettings.end).getTime())) : maxDate;
      
      const futureEvents = events.filter(e => e.start > now && e.start <= limitDate);

      if (futureEvents.length === 0) {
        alert("No upcoming activities found to sync.");
        setSyncing(false);
        return;
      }

      let notifCount = 0;
      if (Capacitor.isNativePlatform()) {
         notifCount = await scheduleTimetableNotifications(futureEvents);
      }

      const blob = await generateICSFile(futureEvents);
      if (blob) {
        await downloadFile(blob, 'Civil_Hub_Schedule.ics');
        
        let msg = `Sync File Exported Successfully!\n• ${futureEvents.length} Future Activities exported with unique deterministic IDs.`;
        msg += `\n• Re-importing this file into Google Calendar or Apple Calendar will update existing entries without creating duplicates.`;
        if (Capacitor.isNativePlatform()) {
            msg += `\n• ${notifCount} Local Alerts Armed (30 min prior).`;
        }
        alert(msg);
      }
    } catch (e: any) {
      alert("Sync failed: " + e.message);
      console.error(e);
    } finally {
      setSyncing(false);
    }
  };

  const handleUnsync = async () => {
    if (!semesterSettings || events.length === 0) return;
    try {
      const now = new Date();
      const maxDate = new Date(now.getTime() + 4 * 30 * 24 * 60 * 60 * 1000);
      const limitDate = semesterSettings.end ? new Date(Math.min(maxDate.getTime(), new Date(semesterSettings.end).getTime())) : maxDate;
      
      const futureEvents = events.filter(e => e.start > now && e.start <= limitDate);

      let notifCount = 0;
      if (Capacitor.isNativePlatform()) {
        notifCount = await unscheduleTimetableNotifications();
      }

      const blob = await generateCancelICSFile(futureEvents.length > 0 ? futureEvents : events);
      if (blob) {
        await downloadFile(blob, 'Civil_Hub_Remove_Schedule.ics');
        let msg = `Sync Removal File Exported!\n• Import 'Civil_Hub_Remove_Schedule.ics' into Google Calendar, Apple Calendar, or Outlook to automatically delete all synced events with matching IDs.`;
        if (Capacitor.isNativePlatform()) {
          msg += `\n• ${notifCount} Local Mobile Alerts Cleared.`;
        }
        alert(msg);
      }
    } catch (e: any) {
      alert("Unsync failed: " + e.message);
    }
  };

  const handleOpenEdit = (event: RBCEvent) => {
    if (!isAdmin) return;
    
    // Extract parent ID from the instance ID (format: parentId_dateStr)
    const parentId = event.id.split('_')[0];
    const sourceEvent = rawEvents.find(e => e.id === parentId);
    
    if (sourceEvent) {
      setEditingId(parentId);
      const { cleanLocation, startDate, endDate } = parseLocationAndRange(sourceEvent.location);

      setFormData({
        title: sourceEvent.title,
        lecturer: sourceEvent.lecturer || '',
        event_type: sourceEvent.event_type,
        day_of_week: sourceEvent.day_of_week || 1,
        days_of_week: sourceEvent.day_of_week ? [sourceEvent.day_of_week] : [1],
        start_time: sourceEvent.start_time,
        end_time: sourceEvent.end_time,
        specific_date: sourceEvent.specific_date || '',
        start_date: startDate || sourceEvent.start_date || '',
        end_date: endDate || sourceEvent.end_date || '',
        location: cleanLocation || sourceEvent.location || '',
        is_recurring: !sourceEvent.specific_date,
        course_unit_id: '' 
      });
      setShowAddModal(true);
    }
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.start_time || !formData.end_time) {
      alert("Please fill in required fields.");
      return;
    }

    if (formData.is_recurring && (!formData.days_of_week || formData.days_of_week.length === 0)) {
      alert("Please select at least one day of the week.");
      return;
    }

    setSubmitting(true);
    try {
      const formattedLocation = formatLocationWithRange(
        formData.location, 
        formData.start_date, 
        formData.end_date
      );

      if (formData.is_recurring) {
        if (editingId) {
          const payload: any = {
            title: formData.title,
            lecturer: formData.lecturer,
            event_type: formData.event_type,
            start_time: formData.start_time,
            end_time: formData.end_time,
            location: formattedLocation,
            day_of_week: formData.days_of_week[0] || formData.day_of_week || 1,
            specific_date: null
          };
          const { error } = await supabase.from('calendar_events').update(payload).eq('id', editingId);
          if (error) throw error;
        } else {
          // Inserting new recurring class for one or multiple days of week
          const payloads = formData.days_of_week.map(day => ({
            title: formData.title,
            lecturer: formData.lecturer,
            event_type: formData.event_type,
            start_time: formData.start_time,
            end_time: formData.end_time,
            location: formattedLocation,
            day_of_week: day,
            specific_date: null
          }));

          const { error } = await supabase.from('calendar_events').insert(payloads);
          if (error) throw error;
        }
      } else {
        if (!formData.specific_date) throw new Error("Date required for one-off events.");
        const payload: any = {
          title: formData.title,
          lecturer: formData.lecturer,
          event_type: formData.event_type,
          start_time: formData.start_time,
          end_time: formData.end_time,
          location: formData.location,
          specific_date: formData.specific_date,
          day_of_week: null
        };

        if (editingId) {
          const { error } = await supabase.from('calendar_events').update(payload).eq('id', editingId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('calendar_events').insert([payload]);
          if (error) throw error;
        }

        // Notification Logic for New Tests
        if (formData.event_type === 'TEST') {
           supabase.from('profiles').select('email').then(async ({ data: students }) => {
              if (students && students.length > 0) {
                 const emails = students.map(s => s.email).filter(e => e);
                 await notifyNewTest(
                   emails,
                   formData.title,
                   "Timetable Update",
                   `${formData.specific_date} @ ${formData.start_time}`,
                   `${window.location.origin}/#/timetable`
                 );
              }
           });
        }
      }

      await fetchTimetableData();
      closeModal();
      alert(editingId ? "Class updated successfully." : "Class added to timetable.");

    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClass = async () => {
    if (!editingId) return;
    if (!confirm("Are you sure you want to delete this class? All instances will be removed.")) return;
    
    setSubmitting(true);
    try {
      const { error } = await supabase.from('calendar_events').delete().eq('id', editingId);
      if (error) throw error;
      await fetchTimetableData();
      closeModal();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const closeModal = () => {
    setShowAddModal(false);
    setEditingId(null);
    setFormData({
      title: '',
      lecturer: '',
      event_type: 'LECTURE',
      day_of_week: 1,
      days_of_week: [1],
      start_time: '08:00',
      end_time: '10:00',
      specific_date: '',
      start_date: '',
      end_date: '',
      location: 'CEDAT Room 142A',
      is_recurring: true,
      course_unit_id: ''
    });
  };

  const daysOfWeek = [
    { id: 1, label: 'Monday', shortLabel: 'Mon' },
    { id: 2, label: 'Tuesday', shortLabel: 'Tue' },
    { id: 3, label: 'Wednesday', shortLabel: 'Wed' },
    { id: 4, label: 'Thursday', shortLabel: 'Thu' },
    { id: 5, label: 'Friday', shortLabel: 'Fri' },
    { id: 6, label: 'Saturday', shortLabel: 'Sat' },
    { id: 7, label: 'Sunday', shortLabel: 'Sun' },
  ];

  // --- Custom Calendar Implementation ---
  
  const START_HOUR = 8; // 8 AM
  const END_HOUR = 17; // 5 PM
  const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
  const ROW_HEIGHT = 100; // px per hour

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  // Mon-Fri only (5 days)
  const weekDays = Array.from({ length: 5 }, (_, i) => addDays(weekStart, i));
  const eventsInPeriod = events.filter(e => weekDays.some(day => isSameDay(e.start, day)));

  const getEventStyle = (event: RBCEvent) => {
    const startMins = event.start.getHours() * 60 + event.start.getMinutes();
    const endMins = event.end.getHours() * 60 + event.end.getMinutes();
    const duration = endMins - startMins;
    
    // Relative to START_HOUR
    const relativeStartMins = startMins - (START_HOUR * 60);
    const topOffset = relativeStartMins * (ROW_HEIGHT / 60);
    const calculatedHeight = duration * (ROW_HEIGHT / 60);

    // Dark Text for Light Mode Compatibility
    let bgColor = 'bg-slate-100 border-slate-300 text-slate-900'; // Default High Contrast
    if (event.resource.type === 'LECTURE') bgColor = 'bg-white border-brand text-slate-900 shadow-sm dark:bg-slate-800 dark:border-brand/50 dark:text-white';
    if (event.resource.type === 'LAB') bgColor = 'bg-sky-50 border-sky-300 text-sky-900 dark:bg-sky-900/30 dark:border-sky-500/50 dark:text-sky-200';
    if (event.resource.type === 'TEST') bgColor = 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-900/30 dark:border-rose-500/50 dark:text-rose-200';
    if (event.resource.type === 'HOLIDAY') bgColor = 'bg-amber-100 border-amber-300 text-amber-900 striped-bg opacity-90 dark:bg-amber-900/30 dark:text-amber-200';

    return {
      top: `${topOffset}px`,
      minHeight: `${calculatedHeight}px`,
      className: `absolute inset-x-1 rounded-xl border-l-4 p-2 text-[10px] font-bold hover:scale-[1.02] transition-transform hover:z-50 cursor-pointer shadow-sm ${bgColor} hover:shadow-md h-auto overflow-hidden`
    };
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      setCurrentDate(new Date(e.target.value));
    }
  };

  if (loading) return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 p-2 animate-in fade-in duration-700">
      <div className="px-2">
        <TimetableSkeleton />
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 p-2 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-2 mb-2">
         <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-brand/10 rounded-2xl flex items-center justify-center border border-brand/20">
                <CalendarDays className="w-6 h-6 text-brand" />
            </div>
            <div>
                <h1 className="text-2xl font-black text-brand-text uppercase tracking-tight">Class Timetable</h1>
                <p className="text-[9px] font-black text-brand-muted uppercase tracking-[0.3em]">Semester Schedule</p>
            </div>
         </div>
      </div>

      <div className="bg-brand-surface dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-white/5 overflow-hidden flex flex-col h-[85vh]">
         {/* Toolbar */}
         <div className="p-3 border-b dark:border-white/5 flex flex-col md:flex-row items-center justify-between gap-4 bg-brand-island/50 dark:bg-black/20 backdrop-blur-md z-40">
            <div className="flex items-center gap-4 w-full md:w-auto">
               <div className="flex bg-brand-island dark:bg-slate-800 rounded-xl p-1 border dark:border-white/5 shadow-sm">
                  <button onClick={() => setCurrentDate(subWeeks(currentDate, 1))} className="p-2 hover:bg-white dark:hover:bg-white/10 rounded-lg transition-colors"><ChevronLeft className="w-5 h-5 text-brand-muted" /></button>
                  <div className="relative group">
                     <button className="px-4 h-full text-[10px] font-black uppercase tracking-widest text-brand hover:text-brand-text transition-colors flex items-center justify-center">
                        Select Date
                     </button>
                     <input 
                        type="date" 
                        className="absolute inset-0 opacity-0 cursor-pointer" 
                        onChange={handleDateChange}
                     />
                  </div>
                  <button onClick={() => setCurrentDate(addWeeks(currentDate, 1))} className="p-2 hover:bg-white dark:hover:bg-white/10 rounded-lg transition-colors"><ChevronRight className="w-5 h-5 text-brand-muted" /></button>
               </div>
               
               <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-transparent">
                  <h2 className="text-lg font-black text-brand-text uppercase tracking-tight">{format(currentDate, 'MMMM yyyy')}</h2>
               </div>
            </div>
            <div className="flex gap-2">
               {isAdmin && (
                 <button onClick={() => setShowAddModal(true)} className="bg-slate-900 dark:bg-brand text-white px-5 py-2.5 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-lg flex items-center gap-2 active:scale-95 transition-all">
                    <Plus className="w-3.5 h-3.5" /> Add Class
                 </button>
               )}
               <button 
                 onClick={handleSync} 
                 disabled={syncing || !activeSemester}
                 className="bg-brand-island dark:bg-white/5 border dark:border-white/10 text-brand-text px-5 py-2.5 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm hover:border-brand/30 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
               >
                 {syncing ? <UnifiedLoader size="sm" variant="light" /> : <><Download className="w-3.5 h-3.5" /> Sync All</>}
               </button>
               <button 
                 onClick={handleUnsync} 
                 disabled={!activeSemester}
                 className="bg-rose-500/10 text-rose-500 border border-rose-500/20 px-5 py-2.5 rounded-xl font-black text-[9px] uppercase tracking-widest shadow-sm hover:bg-rose-500/20 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
               >
                 <BellOff className="w-3.5 h-3.5" /> Unsync
               </button>
            </div>
         </div>

         {eventsInPeriod.length === 0 ? (
           <div className="flex-1 flex items-center justify-center p-4">
             <EmptyState 
                icon={CalendarOff}
                title="No classes scheduled"
                description="Your timetable is empty for this period. Check back when your schedule is set."
             />
           </div>
         ) : (
           <>
           {/* Calendar Grid Container (Scrollable) */}
           <div className="flex-1 overflow-auto relative custom-scrollbar bg-brand-surface dark:bg-slate-900">
              <div className="inline-block min-w-full">
                  
                  {/* Sticky Header Row */}
                <div className="flex sticky top-0 z-30 bg-brand-surface dark:bg-slate-900 shadow-sm border-b dark:border-white/5">
                   {/* Top Left Corner */}
                   <div className="sticky left-0 z-40 w-16 shrink-0 bg-brand-surface dark:bg-slate-900 border-r dark:border-white/5"></div>
                   
                   {/* Day Headers */}
                   {weekDays.map(day => {
                      const isToday = isSameDay(day, new Date());
                      return (
                        <div 
                            key={day.toISOString()} 
                            style={{ width: colWidth, minWidth: colWidth }}
                            className={`shrink-0 py-2 text-center border-r border-b dark:border-white/5 last:border-r-0 ${isToday ? 'bg-brand/5' : ''}`}
                        >
                           <p className="text-[9px] font-black text-brand-muted uppercase tracking-widest">{format(day, 'EEEE')}</p>
                           <div className={`mx-auto w-7 h-7 flex items-center justify-center rounded-full mt-1 ${isToday ? 'bg-brand text-white shadow-lg' : 'text-brand-text font-bold'}`}>
                              {format(day, 'd')}
                           </div>
                        </div>
                      );
                   })}
                </div>

                {/* Body Rows */}
                <div className="flex relative">
                   {/* Sticky Time Column */}
                   <div className="sticky left-0 z-20 w-16 shrink-0 bg-brand-surface dark:bg-slate-900 border-r dark:border-white/5 shadow-[2px_0_10px_rgba(0,0,0,0.05)]">
                      {HOURS.map(hour => (
                         <div key={hour} className="border-b dark:border-white/5 text-[9px] font-black text-brand-muted text-right pr-2 pt-2 relative" style={{ height: `${ROW_HEIGHT}px` }}>
                            {hour > 12 ? hour - 12 : hour} {hour >= 12 ? 'PM' : 'AM'}
                         </div>
                      ))}
                   </div>

                   {/* Day Columns */}
                   <div className="flex">
                      {weekDays.map(day => (
                         <div 
                            key={day.toISOString()} 
                            style={{ width: colWidth, minWidth: colWidth }}
                            className="shrink-0 border-r dark:border-white/5 last:border-r-0 relative group"
                         >
                            {/* Grid Lines */}
                            <div className="absolute inset-0 flex flex-col pointer-events-none">
                               {HOURS.map(hour => (
                                  <div key={`line-${hour}`} className="border-b dark:border-white/5 w-full" style={{ height: `${ROW_HEIGHT}px` }}></div>
                               ))}
                            </div>
                            
                            {/* Day Hover Effect */}
                            <div className="absolute inset-0 group-hover:bg-brand/5 transition-colors pointer-events-none"></div>

                            {/* Events */}
                            {events.filter(e => isSameDay(e.start, day)).map(event => {
                               // Filter out events outside valid time range
                               if (event.end.getHours() <= START_HOUR || event.start.getHours() > END_HOUR) return null;
                               
                               const style = getEventStyle(event);
                               return (
                                  <div 
                                    key={event.id} 
                                    className={style.className} 
                                    style={{ top: style.top, minHeight: style.minHeight }}
                                    onClick={() => handleOpenEdit(event)}
                                  >
                                     <div className="flex flex-col h-full justify-between">
                                        <div className="font-black leading-tight text-[11px] uppercase tracking-tight break-words">{event.title}</div>
                                        <div className="flex flex-col gap-0.5 opacity-80 mt-1">
                                           {event.resource.location && (
                                              <div className="flex items-center gap-1">
                                                 <MapPin className="w-2.5 h-2.5 shrink-0" /> <span className="break-words">{event.resource.location}</span>
                                              </div>
                                           )}
                                           {event.resource.lecturer && (
                                              <div className="flex items-center gap-1">
                                                 <User className="w-2.5 h-2.5 shrink-0" /> <span className="break-words">{event.resource.lecturer}</span>
                                              </div>
                                           )}
                                           <div className="flex items-center gap-1 font-mono font-bold text-[8px]">
                                              <Clock className="w-2.5 h-2.5 shrink-0" /> {format(event.start, 'h:mm a')} - {format(event.end, 'h:mm a')}
                                           </div>
                                        </div>
                                     </div>
                                  </div>
                               );
                            })}
                         </div>
                      ))}
                   </div>
                </div>
            </div>
         </div>
         </>
         )}
      </div>

      {/* Admin Add/Edit Class Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
           <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md animate-in fade-in" onClick={closeModal}></div>
           <div className="bg-brand-surface dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg p-8 relative shadow-2xl animate-in zoom-in-95 border border-slate-200 dark:border-white/10 max-h-[90vh] overflow-y-auto no-scrollbar">
              <div className="flex items-center justify-between mb-6">
                 <h2 className="text-xl font-black text-brand-text uppercase tracking-tight">{editingId ? 'Edit Class' : 'Add New Class'}</h2>
                 <button onClick={closeModal} className="p-2 hover:bg-brand-island rounded-xl transition-all text-brand-muted"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={handleSaveClass} className="space-y-6">
                 
                 <div className="space-y-1">
                    <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Course Unit (Auto-fill)</label>
                    <div className="relative">
                      <BookOpen className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted" />
                      <select 
                        className="w-full pl-11 pr-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-black text-[10px] uppercase outline-none text-brand-text appearance-none"
                        value={formData.course_unit_id}
                        onChange={e => {
                           const mod = modules.find(m => m.id === e.target.value);
                           setFormData(prev => ({
                             ...prev,
                             course_unit_id: e.target.value,
                             title: mod ? `${mod.course_code}: ${mod.course_name}` : prev.title
                           }));
                        }}
                      >
                        <option value="">Select Module...</option>
                        {modules.map(m => <option key={m.id} value={m.id}>{m.course_code}: {m.course_name}</option>)}
                      </select>
                    </div>
                 </div>

                 <div className="space-y-1">
                    <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Class Title</label>
                    <input className="w-full px-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-bold outline-none text-brand-text focus:ring-4 focus:ring-brand/10 transition-all" placeholder="e.g. CIV 1206: Mechanics" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} required />
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                       <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Type</label>
                       <select className="w-full px-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-black text-[10px] uppercase outline-none text-brand-text" value={formData.event_type} onChange={e => setFormData({...formData, event_type: e.target.value as any})}>
                          <option value="LECTURE">Lecture</option>
                          <option value="LAB">Laboratory</option>
                          <option value="TEST">Test / Exam</option>
                          <option value="HOLIDAY">Holiday</option>
                       </select>
                    </div>
                    <div className="space-y-1">
                       <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Lecturer</label>
                       <input className="w-full px-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-bold outline-none text-brand-text" placeholder="(TMC/NR)" value={formData.lecturer} onChange={e => setFormData({...formData, lecturer: e.target.value})} />
                    </div>
                 </div>

                 <div className="p-1 bg-brand-island dark:bg-black/20 rounded-xl flex gap-1">
                    <button type="button" onClick={() => setFormData({...formData, is_recurring: true})} className={`flex-1 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${formData.is_recurring ? 'bg-white dark:bg-slate-800 text-brand shadow-sm' : 'text-brand-muted'}`}>Weekly</button>
                    <button type="button" onClick={() => setFormData({...formData, is_recurring: false})} className={`flex-1 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${!formData.is_recurring ? 'bg-white dark:bg-slate-800 text-brand shadow-sm' : 'text-brand-muted'}`}>One-Off Date</button>
                 </div>

                 <div>
                    {formData.is_recurring ? (
                       <div className="space-y-4">
                         <div className="space-y-1.5">
                           <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Days of Week (Select one or multiple)</label>
                           <div className="flex flex-wrap gap-1.5">
                             {daysOfWeek.map(d => {
                               const isSelected = formData.days_of_week.includes(d.id);
                               return (
                                 <button
                                   key={d.id}
                                   type="button"
                                   onClick={() => {
                                     let updated = [...formData.days_of_week];
                                     if (isSelected) {
                                       if (updated.length > 1) {
                                         updated = updated.filter(id => id !== d.id);
                                       }
                                     } else {
                                       updated.push(d.id);
                                     }
                                     setFormData({ ...formData, days_of_week: updated, day_of_week: updated[0] || 1 });
                                   }}
                                   className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                                     isSelected 
                                       ? 'bg-brand text-white border-brand shadow-sm scale-105' 
                                       : 'bg-brand-island dark:bg-black/20 text-brand-muted border-transparent hover:border-brand/20'
                                   }`}
                                 >
                                   {d.shortLabel}
                                 </button>
                               );
                             })}
                           </div>
                         </div>

                         <div className="space-y-2 p-3.5 bg-brand-island/50 dark:bg-black/20 rounded-2xl border border-slate-200 dark:border-white/5">
                           <div className="flex items-center justify-between">
                             <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest flex items-center gap-1.5">
                               <CalendarIcon className="w-3.5 h-3.5 text-brand" /> Lecture Effective Date Window
                             </label>
                             <span className="text-[8px] font-semibold text-brand-muted">e.g. 1st Aug to 10th Nov</span>
                           </div>
                           <div className="grid grid-cols-2 gap-3 pt-1">
                             <div>
                               <label className="text-[8px] font-black text-brand-muted uppercase tracking-wider block mb-1 ml-0.5">Start Date</label>
                               <input 
                                 type="date" 
                                 className="w-full px-3 py-2.5 bg-brand-surface dark:bg-slate-900 rounded-xl border dark:border-white/10 text-[11px] font-bold outline-none text-brand-text" 
                                 value={formData.start_date} 
                                 onChange={e => setFormData({ ...formData, start_date: e.target.value })} 
                               />
                             </div>
                             <div>
                               <label className="text-[8px] font-black text-brand-muted uppercase tracking-wider block mb-1 ml-0.5">End Date</label>
                               <input 
                                 type="date" 
                                 className="w-full px-3 py-2.5 bg-brand-surface dark:bg-slate-900 rounded-xl border dark:border-white/10 text-[11px] font-bold outline-none text-brand-text" 
                                 value={formData.end_date} 
                                 onChange={e => setFormData({ ...formData, end_date: e.target.value })} 
                               />
                             </div>
                           </div>
                           <p className="text-[9px] text-brand-muted italic pt-0.5">
                             If left blank, lectures run automatically across the entire semester duration.
                           </p>
                         </div>
                       </div>
                    ) : (
                       <div className="space-y-1">
                         <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Specific Date</label>
                         <div className="relative">
                            <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted" />
                            <input type="date" className="w-full pl-11 pr-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-bold outline-none text-brand-text" value={formData.specific_date} onChange={e => setFormData({...formData, specific_date: e.target.value})} />
                         </div>
                       </div>
                    )}
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                       <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Start Time</label>
                       <input type="time" className="w-full px-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-bold outline-none text-brand-text text-center" value={formData.start_time} onChange={e => setFormData({...formData, start_time: e.target.value})} required />
                    </div>
                    <div className="space-y-1">
                       <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">End Time</label>
                       <input type="time" className="w-full px-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-bold outline-none text-brand-text text-center" value={formData.end_time} onChange={e => setFormData({...formData, end_time: e.target.value})} required />
                    </div>
                 </div>

                 <div className="space-y-1">
                    <label className="text-[9px] font-black text-brand-muted uppercase tracking-widest ml-1">Location</label>
                    <input className="w-full px-5 py-3.5 bg-brand-island dark:bg-black/20 rounded-2xl border dark:border-white/5 font-bold outline-none text-brand-text" placeholder="CEDAT Room 142A" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} />
                 </div>

                 <div className="flex gap-2">
                    {editingId && (
                      <button type="button" onClick={handleDeleteClass} className="px-6 py-4 bg-rose-500/10 text-rose-500 rounded-[2rem] font-black uppercase text-[10px] tracking-widest hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center">
                         <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button type="submit" disabled={submitting} className="flex-1 py-4 bg-slate-900 dark:bg-brand text-white rounded-[2rem] font-black uppercase text-[10px] tracking-widest shadow-xl hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-3">
                       {submitting ? <UnifiedLoader size="sm" variant="light" /> : editingId ? <><Save className="w-4 h-4" /> Update Class</> : <><Save className="w-4 h-4" /> Save to Timetable</>}
                    </button>
                 </div>
              </form>
           </div>
        </div>
      )}
      
      <style>{`
        .striped-bg { background-image: linear-gradient(45deg,rgba(255,255,255,.15) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.15) 50%,rgba(255,255,255,.15) 75%,transparent 75%,transparent); background-size: 1rem 1rem; }
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: rgba(156, 163, 175, 0.3);
          border-radius: 20px;
        }
        .custom-scrollbar::-webkit-scrollbar-corner {
          background: transparent;
        }
      `}</style>
    </div>
  );
};

export default Timetable;
