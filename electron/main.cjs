const { app, BrowserWindow, ipcMain, Notification, Menu, shell } = require('electron');
const path = require('path');

const isDev = !app.isPackaged;

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
    },
  });

  win.webContents.session.on('will-download', (event, item, webContents) => {
    // Ask user where to save the file
    item.setSaveDialogOptions({
      title: 'Save Downloaded File',
      defaultPath: path.join(app.getPath('downloads'), item.getFilename())
    });
  });

  win.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self';" +
          "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net;" +
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.tailwindcss.com;" +
          "font-src 'self' data: https://fonts.gstatic.com;" +
          "img-src 'self' data: blob: https:;" +
          "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.r2.cloudflarestorage.com https://generativelanguage.googleapis.com;" +
          "media-src 'self' blob:;" +
          "frame-src 'none';"
        ]
      }
    });
  });

  const template = [
    {
      label: 'Application',
      submenu: [
        {
          label: 'Notifications',
          click: () => { win.webContents.send('navigate', '/notifications'); }
        },
        { type: 'separator' },
        {
          label: 'Uninstall',
          click: () => {
             shell.openExternal('ms-settings:appsfeatures');
          }
        },
        { role: 'quit' }
      ]
    },
    {
      label: 'Quick Links',
      submenu: [
        { label: 'Resources', click: () => { win.webContents.send('navigate', '/resources'); } },
        { label: 'Courses', click: () => { win.webContents.send('navigate', '/courses'); } },
        { label: 'Profile', click: () => { win.webContents.send('navigate', '/profile'); } }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Email Support',
          click: async () => { await shell.openExternal('mailto:agaba@kelvinsunday.site'); }
        },
        {
          label: 'Call Us',
          click: async () => { await shell.openExternal('tel:+256708344240'); }
        },
        {
          label: 'WhatsApp',
          click: async () => { await shell.openExternal('https://wa.me/256708344240'); }
        }
      ]
    }
  ];
  
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  if (isDev) {
    win.loadURL('http://localhost:3000');
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.on('show-notification', (event, { title, body, extra }) => {
  if (Notification.isSupported()) {
    const notif = new Notification({ title, body });
    notif.on('click', () => {
      event.sender.send('notification-clicked', extra);
    });
    notif.show();
  }
});
