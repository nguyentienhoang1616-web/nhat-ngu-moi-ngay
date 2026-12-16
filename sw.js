const C = 'nhat-ngu-35f761b92d';
const FILES = ['./', 'index.html', 'am.json', 'vd.json', 'net.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nhat-ngu-') && k !== C && k !== C + '-font' && k !== 'nhat-ngu-am' && k !== 'nhat-ngu-lib').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Mở nhanh từ bộ nhớ máy (chạy không mạng); có mạng thì lặng lẽ lấy bản mới cho lần mở sau.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin && u.pathname.includes('/am/') && u.pathname.endsWith('.mp3')) { // giọng đọc: lưu lâu dài, nghe lại không cần mạng
    e.respondWith(caches.open('nhat-ngu-am').then(c => c.match(u.pathname).then(hit => hit || fetch(u.href).then(r => { if (r.status === 200) c.put(u.pathname, r.clone()); return r; }))));
    return;
  }
  if (u.origin === location.origin) {
    e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => {
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit || c.match('index.html'));
      return hit || net;
    })));
  } else if (u.hostname === 'cdn.jsdelivr.net') { // thư viện bộ nghe AI: lưu lại để chấm nói không cần mạng
    e.respondWith(caches.open('nhat-ngu-lib').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
  } else if (u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.open(C + '-font').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))));
  }
});
