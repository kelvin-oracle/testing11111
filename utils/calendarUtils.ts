
import { 
  eachDayOfInterval, 
  getDay, 
  set, 
  parse, 
  isSameDay, 
  format,
  addMinutes,
  parseISO
} from 'date-fns';
import { createEvents, EventAttributes, DateArray } from 'ics';

export interface DBEvent {
  id: string;
  title: string;
  event_type: 'LECTURE' | 'LAB' | 'TEST' | 'HOLIDAY';
  day_of_week?: number; // 1 (Mon) - 7 (Sun)
  start_time: string; // "08:00:00"
  end_time: string; // "10:00:00"
  specific_date?: string; // YYYY-MM-DD
  start_date?: string; // YYYY-MM-DD
  end_date?: string; // YYYY-MM-DD
  lecturer?: string;
  location?: string;
}

export interface RBCEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: {
    type: string;
    lecturer?: string;
    location?: string;
    isHoliday?: boolean;
    startDate?: string;
    endDate?: string;
  };
}

/**
 * Extracts clean location and optional custom start/end date range from encoded location string
 * Format: "CEDAT Room 142A [2026-08-01..2026-11-10]"
 */
export const parseLocationAndRange = (locationStr?: string) => {
  if (!locationStr) return { cleanLocation: '', startDate: null, endDate: null };
  const match = locationStr.match(/^(.*?)(?:\s*\[(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})\])?$/);
  if (match) {
    return {
      cleanLocation: (match[1] || '').trim(),
      startDate: match[2] || null,
      endDate: match[3] || null
    };
  }
  return { cleanLocation: locationStr, startDate: null, endDate: null };
};

export const formatLocationWithRange = (cleanLocation: string, startDate?: string, endDate?: string) => {
  const loc = (cleanLocation || '').trim();
  if (startDate && endDate) {
    return `${loc} [${startDate}..${endDate}]`.trim();
  }
  return loc;
};

/**
 * Maps DB Day (1=Mon ... 7=Sun) to date-fns/JS Day (0=Sun, 1=Mon ... 6=Sat)
 */
const mapDbDayToJsDay = (dbDay: number) => {
  return dbDay === 7 ? 0 : dbDay;
};

const parseTime = (date: Date, timeStr: string): Date => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return set(date, { hours, minutes, seconds: 0 });
};

export const generateSemesterEvents = (
  dbEvents: DBEvent[],
  semesterStart: Date,
  semesterEnd: Date
): RBCEvent[] => {
  const generatedEvents: RBCEvent[] = [];
  
  // 1. Identify Holidays first to handle overrides
  const holidays = dbEvents.filter(e => e.event_type === 'HOLIDAY' && e.specific_date);
  
  // 2. Identify One-Off Events (Tests/Exams)
  const specificEvents = dbEvents.filter(e => e.specific_date && e.event_type !== 'HOLIDAY');

  // 3. Loop through every day of the semester
  const allDays = eachDayOfInterval({ start: semesterStart, end: semesterEnd });

  allDays.forEach(currentDate => {
    const dateStr = format(currentDate, 'yyyy-MM-dd');
    const dayOfWeek = getDay(currentDate); // 0-6

    // A. Check for Holiday on this date
    const holiday = holidays.find(h => h.specific_date === dateStr);
    if (holiday) {
      generatedEvents.push({
        id: `${holiday.id}_${dateStr}`,
        title: `HOLIDAY: ${holiday.title}`,
        start: parseTime(currentDate, '00:00'),
        end: parseTime(currentDate, '23:59'),
        resource: { 
          type: 'HOLIDAY', 
          location: '', 
          lecturer: '',
          isHoliday: true
        }
      });
      // If it's a holiday, skip generating recurring lectures for this day
      return; 
    }

    // B. Check for Specific Events (Tests)
    const tests = specificEvents.filter(e => e.specific_date === dateStr);
    tests.forEach(test => {
      const { cleanLocation } = parseLocationAndRange(test.location);
      generatedEvents.push({
        id: `${test.id}_${dateStr}`,
        title: test.title,
        start: parseTime(currentDate, test.start_time),
        end: parseTime(currentDate, test.end_time),
        resource: {
          type: test.event_type,
          location: cleanLocation,
          lecturer: test.lecturer
        }
      });
    });

    // C. Check for Recurring Events (Lectures/Labs)
    const recurring = dbEvents.filter(e => 
      !e.specific_date && 
      e.day_of_week !== undefined && 
      mapDbDayToJsDay(e.day_of_week!) === dayOfWeek
    );

    recurring.forEach(evt => {
      const { cleanLocation, startDate, endDate } = parseLocationAndRange(evt.location);

      // Restrict weekly events to custom Start Date and End Date if specified for lecture
      const effectiveStart = evt.start_date || startDate;
      const effectiveEnd = evt.end_date || endDate;

      if (effectiveStart && dateStr < effectiveStart) return;
      if (effectiveEnd && dateStr > effectiveEnd) return;

      generatedEvents.push({
        id: `${evt.id}_${dateStr}`,
        title: evt.title,
        start: parseTime(currentDate, evt.start_time),
        end: parseTime(currentDate, evt.end_time),
        resource: {
          type: evt.event_type,
          location: cleanLocation,
          lecturer: evt.lecturer,
          startDate: effectiveStart || undefined,
          endDate: effectiveEnd || undefined
        }
      });
    });
  });

  return generatedEvents;
};

/**
 * Generates an ICS file with unique deterministic UIDs for all synced events.
 */
export const generateICSFile = async (
  events: RBCEvent[]
): Promise<Blob | null> => {
  
  const icsEvents: EventAttributes[] = [];

  const getDateArray = (date: Date): DateArray => {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()];
  };

  events.forEach(evt => {
    const uid = `cch-evt-${evt.id}@civilclasshub.com`;

    if (evt.resource.isHoliday) {
       icsEvents.push({
        uid,
        title: evt.title,
        start: [evt.start.getFullYear(), evt.start.getMonth() + 1, evt.start.getDate()],
        end: [evt.end.getFullYear(), evt.end.getMonth() + 1, evt.end.getDate()],
        description: "Civil Hub - Public Holiday",
        calName: "Civil Hub"
       });
       return;
    }

    const descriptionParts = [
      `Type: ${evt.resource.type}`,
      evt.resource.lecturer ? `Lecturer: ${evt.resource.lecturer}` : null,
      'Source: Civil Class Hub'
    ].filter(Boolean);

    icsEvents.push({
      uid,
      title: evt.title,
      description: descriptionParts.join('\n'),
      start: getDateArray(evt.start),
      end: getDateArray(evt.end),
      location: evt.resource.location || "CEDAT",
      calName: "Civil Hub",
      alarms: [
        { 
          action: 'display', 
          description: `Upcoming: ${evt.title}`, 
          trigger: { minutes: 30, before: true }
        }
      ]
    });
  });

  return new Promise((resolve, reject) => {
    createEvents(icsEvents, (error, value) => {
      if (error) {
        console.error(error);
        reject(error);
        return;
      }
      if (value) {
        const blob = new Blob([value], { type: 'text/calendar;charset=utf-8' });
        resolve(blob);
      } else {
        resolve(null);
      }
    });
  });
};

/**
 * Generates an ICS file with METHOD:CANCEL and STATUS:CANCELLED
 * matching the unique deterministic UIDs to wipe synced events from external calendars.
 */
export const generateCancelICSFile = async (
  events: RBCEvent[]
): Promise<Blob | null> => {
  const cancelEvents: EventAttributes[] = events.map(evt => {
    const getDateArray = (date: Date): DateArray => {
      return [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()];
    };

    return {
      uid: `cch-evt-${evt.id}@civilclasshub.com`,
      title: `CANCELLED: ${evt.title}`,
      status: 'CANCELLED',
      method: 'CANCEL',
      start: getDateArray(evt.start),
      end: getDateArray(evt.end),
      description: "Sync cancellation requested from Civil Class Hub.",
      calName: "Civil Hub"
    };
  });

  return new Promise((resolve, reject) => {
    createEvents(cancelEvents, (error, value) => {
      if (error) {
        console.error("Cancel ICS Error:", error);
        reject(error);
        return;
      }
      if (value) {
        const blob = new Blob([value], { type: 'text/calendar;charset=utf-8' });
        resolve(blob);
      } else {
        resolve(null);
      }
    });
  });
};
