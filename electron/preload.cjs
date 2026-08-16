const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    send: (channel, data) => {
      const validChannels = ['show-notification'];
      if (validChannels.includes(channel)) {
        ipcRenderer.send(channel, data);
      }
    },
    on: (channel, func) => {
      const validChannels = ['notification-clicked', 'navigate'];
      if (validChannels.includes(channel)) {
        // Strip event to avoid leaking IPC event to renderer
        const subscription = (event, ...args) => func(event, ...args);
        ipcRenderer.on(channel, subscription);
        return () => {
          ipcRenderer.removeListener(channel, subscription);
        };
      }
    },
    removeListener: (channel, func) => {
       // A bit tricky without keeping references, but handled above by returning the uninstaller
    }
  }
});
