const C = 'nhat-ngu-66aaef6ae5';
const FILES = ['./', 'index.html', 'am.json', 'vd.json', 'meo.json', 'net.json', 'asr-worker.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
// Cài từng file một: 1 file lỗi (mạng chập chờn) không làm hỏng cả bản cài; file nào chưa tải được thì giữ bản cũ đã có trong máy.
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => Promise.all(FILES.map(f => fetch(f, {cache:'no-cache'}).then(r => { if (!r.ok) throw 0; return c.put(f, r); }).catch(() => caches.match(f).then(old => old && c.put(f, old))))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nhat-ngu-') && k !== C && k !== 'nhat-ngu-font' && k !== 'nhat-ngu-am' && k !== 'nhat-ngu-lib').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Safari iPhone đòi trả lời từng đoạn (206) cho yêu cầu Range của <audio>; trả nguyên file (200) thì không phát được khi không mạng.
const ranged = (req, r) => { const rg = req.headers.get('range'), m = rg && /bytes=(\d*)-(\d*)/.exec(rg); if (!m || !r || r.status !== 200) return r;
  return r.arrayBuffer().then(buf => { const size = buf.byteLength; let a = m[1] === '' ? Math.max(0, size - (+m[2] || 0)) : +m[1], b = m[1] === '' || m[2] === '' ? size - 1 : Math.min(+m[2], size - 1);
    if (a >= size || a > b) return new Response(null, {status:416, headers:{'Content-Range':'bytes */' + size}});
    return new Response(buf.slice(a, b + 1), {status:206, statusText:'Partial Content', headers:{'Content-Type':r.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range':'bytes ' + a + '-' + b + '/' + size, 'Content-Length':String(b - a + 1), 'Accept-Ranges':'bytes'}}); }); };
// Mở nhanh từ bộ nhớ máy (chạy không mạng); có mạng thì lặng lẽ lấy bản mới cho lần mở sau.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin && u.pathname.includes('/am/') && u.pathname.endsWith('.mp3')) { // giọng đọc: lưu lâu dài, nghe lại không cần mạng
    e.respondWith(caches.open('nhat-ngu-am').then(c => c.match(u.pathname).then(hit => hit ? ranged(e.request, hit) : fetch(u.href).then(r => { if (r.status === 200) c.put(u.pathname, r.clone()); return ranged(e.request, r); }))));
    return;
  }
  if (u.origin === location.origin && u.pathname.includes('/lib/')) return; // thư viện bộ nghe AI: asr-worker.js tự lưu vào 'nhat-ngu-lib'
  if (u.origin === location.origin) {
    e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => {
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit || c.match('index.html'));
      return hit || net;
    })));
  } else if (u.hostname === 'cdn.jsdelivr.net') { // thư viện bộ nghe AI: lưu lại để chấm nói không cần mạng
    e.respondWith(caches.open('nhat-ngu-lib').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
  } else if (u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.open('nhat-ngu-font').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))));
  }
});
