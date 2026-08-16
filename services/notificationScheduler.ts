
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { Assignment } from '../types';
import { RBCEvent } from '../utils/calendarUtils';

/**
 * Generates a consistent numeric ID from a string UUID for Android notifications
 */
const hashCode = (str: string): number => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash); // Ensure positive ID
};

export const initializeNotificationChannels = async () => {
  if (!Capacitor.isNativePlatform()) return;
  
  try {
    // Request Permissions first (Required for iOS and newer Android)
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
        console.warn("Notification permissions denied.");
        return;
    }

    await LocalNotifications.createChannel({
      id: 'deadlines',
      name: 'Assignment Deadlines',
      description: 'Critical assignment alerts',
      importance: 5, // MAX importance (Heads up display)
      visibility: 1,
      vibration: true,
      sound: 'clock_ticking.wav'
    });

    await LocalNotifications.createChannel({
      id: 'timetable',
      name: 'Class Schedule',
      description: 'Lecture and Lab reminders',
      importance: 4, 
      visibility: 1,
      vibration: true,
      sound: 'beep.wav'
    });

    await LocalNotifications.createChannel({
      id: 'mail',
      name: 'Mail Notifications',
      description: 'New mail alerts',
      importance: 4,
      visibility: 1,
      vibration: true,
      sound: 'beep.wav'
    });

    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'MAIL_ACTIONS',
          actions: [
            {
              id: 'open',
              title: 'Open',
              foreground: true
            },
            {
              id: 'dismiss',
              title: 'Dismiss',
              foreground: false,
              destructive: true
            }
          ]
        },
        {
          id: 'BROADCAST_ACTIONS',
          actions: [
            {
              id: 'view',
              title: 'View',
              foreground: true
            },
            {
              id: 'dismiss',
              title: 'Dismiss',
              foreground: false,
              destructive: true
            }
          ]
        }
      ]
    });
  } catch (e) {
    console.warn("Notification Init Error:", e);
  }
};

export const scheduleAssignmentReminders = async (assignments: Assignment[]) => {
  if (!Capacitor.isNativePlatform()) return;

  const now = new Date().getTime();
  const threeHoursMs = 3 * 60 * 60 * 1000;

  const notificationsToSchedule: any[] = [];

  for (const asg of assignments) {
    if (asg.is_closed) continue;

    const deadlineTime = new Date(asg.deadline).getTime();
    const fireTime = deadlineTime - threeHoursMs;

    if (fireTime > now) {
      const id = hashCode(asg.id);
      
      const notification: any = {
        id: id,
        title: '⏳ 3 Hours Remaining',
        body: `Submit "${asg.title}" before time runs out!`,
        largeBody: `The submission window for ${asg.title} closes in exactly 3 hours. Tap to upload your work immediately.`,
        schedule: { at: new Date(fireTime), allowWhileIdle: true },
        channelId: 'deadlines',
        smallIcon: 'ic_stat_notification',
        extra: {
          type: 'DEADLINE',
          assignmentId: asg.id
        },
        group: 'civil_hub_deadlines',
        groupSummary: true,
        autoCancel: true
      };

      notificationsToSchedule.push(notification);
    }
  }

  if (notificationsToSchedule.length > 0) {
    try {
      await LocalNotifications.schedule({ notifications: notificationsToSchedule });
    } catch (e) {
      console.error("[Scheduler] Failed to arm alarms:", e);
    }
  }
};

export const unscheduleTimetableNotifications = async () => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const timetableNotifs = pending.notifications.filter(n => n.extra && n.extra.type === 'TIMETABLE');
    if (timetableNotifs.length > 0) {
      await LocalNotifications.cancel({ notifications: timetableNotifs.map(n => ({ id: n.id })) });
      console.log(`[Scheduler] Unscheduled ${timetableNotifs.length} class reminders.`);
      return timetableNotifs.length;
    }
    return 0;
  } catch (e) {
    console.error("[Scheduler] Unschedule failed", e);
    return 0;
  }
};

export const scheduleTimetableNotifications = async (events: RBCEvent[]) => {
  if (!Capacitor.isNativePlatform()) return;

  const now = new Date();
  
  // 1. Cancel existing timetable notifications to prevent duplicates/stale data
  // Since we can't easily query by group in Capacitor without tracking IDs, we rely on hash codes.
  // Ideally, we clear the channel, but Capacitor API is limited. 
  // We will filter only the next 60 events to avoid system limits (Android limit is often 50-500 depending on OEM).
  
  // Filter for future events only
  const futureEvents = events
    .filter(e => e.start > now && !e.resource.isHoliday)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, 60); // Schedule next 60 classes to be safe with OS limits

  const notificationsToSchedule: any[] = [];

  for (const evt of futureEvents) {
    // 30 Minutes before
    const fireDate = new Date(evt.start.getTime() - 30 * 60 * 1000);
    
    // Only schedule if the 30min warning hasn't passed yet
    if (fireDate > now) {
       notificationsToSchedule.push({
          id: hashCode(evt.id), // Unique ID based on event ID + Date string
          title: `Upcoming: ${evt.title}`,
          body: `${evt.resource.type} in 30 mins at ${evt.resource.location || 'Unknown Location'}.`,
          largeBody: `Prepare for ${evt.title} (${evt.resource.type}).\nLecturer: ${evt.resource.lecturer || 'N/A'}\nVenue: ${evt.resource.location}`,
          schedule: { at: fireDate, allowWhileIdle: true },
          channelId: 'timetable',
          smallIcon: 'ic_stat_notification',
          extra: {
             type: 'TIMETABLE'
          },
          group: 'civil_hub_timetable',
          autoCancel: true
       });
    }
  }

  if (notificationsToSchedule.length > 0) {
    try {
       await LocalNotifications.schedule({ notifications: notificationsToSchedule });
       console.log(`[Scheduler] Armed ${notificationsToSchedule.length} class reminders.`);
       return notificationsToSchedule.length;
    } catch (e) {
       console.error("[Scheduler] Class sync failed", e);
       return 0;
    }
  }
  return 0;
};
