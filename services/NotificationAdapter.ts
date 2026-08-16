import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export const showNotification = async (title: string, body: string, id: number = new Date().getTime(), extra: any = null) => {
  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            title,
            body,
            id,
            schedule: { at: new Date(Date.now() + 100) },
            sound: undefined,
            attachments: undefined,
            actionTypeId: extra?.type === 'MAIL' ? 'MAIL_ACTIONS' : (extra?.type === 'CUSTOM_BROADCAST' ? 'BROADCAST_ACTIONS' : ''),
            channelId: extra?.type === 'MAIL' ? 'mail' : 'default',
            extra: extra
          }
        ]
      });
    } catch (error) {
      console.error('Error showing local notification:', error);
    }
  } else if ((window as any).electron) {
    try {
      (window as any).electron.ipcRenderer.send('show-notification', { title, body, extra });
    } catch (error) {
      console.error('Error showing electron notification:', error);
    }
  } else {
    // Web fallback
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        const notif = new Notification(title, { body });
        if (extra && extra.type === 'MAIL' && extra.mailId) {
          notif.onclick = () => {
            window.location.hash = `/mail?id=${extra.mailId}`;
          };
        } else if (extra && extra.type === 'CUSTOM_BROADCAST') {
          notif.onclick = () => {
            window.dispatchEvent(new CustomEvent('show-broadcast-overlay', {
              detail: { subject: extra.subject, message: extra.message }
            }));
          };
        }
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            const notif = new Notification(title, { body });
            if (extra && extra.type === 'MAIL' && extra.mailId) {
              notif.onclick = () => {
                window.location.hash = `/mail?id=${extra.mailId}`;
              };
            } else if (extra && extra.type === 'CUSTOM_BROADCAST') {
              notif.onclick = () => {
                window.dispatchEvent(new CustomEvent('show-broadcast-overlay', {
                  detail: { subject: extra.subject, message: extra.message }
                }));
              };
            }
          }
        });
      }
    }
  }
};
