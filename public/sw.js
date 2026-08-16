
const CACHE_NAME = 'civil-hub-cache-v4';
const DYNAMIC_CACHE = 'civil-hub-dynamic-v4';

// Assets to pre-cache immediately
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json'
];

// Install Event: Cache App Shell
self.addEventListener('install', (event) => {
  self.skipWaiting(); // Force the waiting service worker to become the active service worker.
});

// Activate Event: Cleanup Old Caches and Force Reload
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          // Delete ALL caches to fix the black screen issue
          return caches.delete(key);
        })
      );
    }).then(() => {
      return self.clients.claim(); // Take control of all clients immediately
    }).then(() => {
      // Force all clients to reload to get the fresh un-cached files
      return self.clients.matchAll({ type: 'window' }).then(windowClients => {
        windowClients.forEach(windowClient => {
          windowClient.navigate(windowClient.url);
        });
      });
    })
  );
});

// Fetch Event: Network First Strategy for now to ensure fresh code
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Handle synthetic request for app choice
  if (url.pathname === '/app-choice') {
    event.respondWith(
      caches.match('/app-choice').then((cachedResponse) => {
        return cachedResponse || new Response(JSON.stringify({ choice: null }), {
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // Skip non-GET requests and Supabase API calls
  if (event.request.method !== 'GET' || url.hostname.includes('supabase.co')) {
    return;
  }

  // Network First strategy to ensure we get the latest Vite modules
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        // Clone response to store in cache
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(DYNAMIC_CACHE).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // Fallback to cache if network fails
        return caches.match(event.request);
      })
  );
});

// Message Event: Store user choice
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SET_APP_CHOICE') {
    const choice = event.data.choice;
    caches.open(CACHE_NAME).then((cache) => {
      cache.put('/app-choice', new Response(JSON.stringify({ choice, timestamp: Date.now() }), {
        headers: { 'Content-Type': 'application/json' }
      }));
    });
  }
});
