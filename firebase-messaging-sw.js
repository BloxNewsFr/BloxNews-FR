// ── Firebase Messaging Service Worker ──
// À placer à la RACINE du repo : /BloxNews-FR/firebase-messaging-sw.js

// Base réelle du site (GitHub Pages, Vercel, prévisualisation…).
// Déduite de l'URL du script pour être disponible dès son évaluation.
const APP_BASE = new URL('./', self.location.href).pathname;

// Le gestionnaire de clic doit être enregistré AVANT le chargement du SDK
// Firebase, sinon le SDK ajoute son propre comportement et la notification
// peut ouvrir deux fenêtres.
self.addEventListener('notificationclick', event => {
  // Empêche le gestionnaire interne de Firebase de traiter aussi ce clic.
  event.stopImmediatePropagation();
  event.notification.close();

  let target;
  try {
    target = new URL(event.notification.data?.url || `${APP_BASE}index.html`, self.location.origin);
  } catch {
    target = new URL(`${APP_BASE}index.html`, self.location.origin);
  }

  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (target.origin === self.location.origin) {
      for (const client of windows) {
        if ('focus' in client) {
          try { await client.navigate(target.href); } catch { /* ignore */ }
          return client.focus();
        }
      }
    }
    return clients.openWindow(target.href);
  })());
});

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey:            "AIzaSyBkJsHWyoiEeqmEktUlgcED-8mBPnar_0w",
  authDomain:        "blox-bulletin-comments.firebaseapp.com",
  databaseURL:       "https://blox-bulletin-comments-default-rtdb.firebaseio.com",
  projectId:         "blox-bulletin-comments",
  storageBucket:     "blox-bulletin-comments.appspot.com",
  messagingSenderId: "774633429491",
  appId:             "1:774633429491:web:d1f534a0df346fbea79a86",
});

const messaging = firebase.messaging();

// Notification reçue quand le site est en arrière-plan / fermé.
// Le Worker envoie un message « data-only » : c'est donc à nous de
// l'afficher (sur iOS, c'est aussi la seule voie fiable).
messaging.onBackgroundMessage(payload => {
  const { title, body, icon, badge, url } = payload.data || payload.notification || {};
  return self.registration.showNotification(title || 'Blox Leaks Network', {
    body:  body  || 'Nouvelle information disponible !',
    icon:  icon  || `${APP_BASE}icons/icon-192x192.png`,
    badge: badge || `${APP_BASE}icons/icon-96x96.png`,
    data:  { url: url || `${APP_BASE}index.html` },
    vibrate: [200, 100, 200],
    tag: 'bloxnews-push',
    renotify: true
  });
});
