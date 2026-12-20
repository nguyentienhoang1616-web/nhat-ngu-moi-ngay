/* Bộ nghe AI (Whisper) chạy ở luồng riêng — giao diện không bị đứng, không làm sập trang.
   Thư viện transformers.js 3.8.1 để sẵn trong lib/ (cùng trang web), tự lưu vào bộ nhớ máy (cache 'nhat-ngu-lib')
   nên lần sau dùng được khi không có mạng. Mô hình Whisper lưu ở cache 'transformers-cache'.
   Điện thoại: chạy bằng CPU (wasm, q8) — KHÔNG dùng WebGPU vì iPhone/Android dễ hết bộ nhớ và sập trang. */
const LIB = new URL('lib/', self.location.href).href;
let T = null, P = null, KEY = '';
async function libUrl(name, type){
  const url = LIB + name, c = await caches.open('nhat-ngu-lib');
  let r = await c.match(url);
  if (!r) { r = await fetch(url); if (!r.ok) throw new Error('lib ' + name + ' ' + r.status); await c.put(url, r.clone()); }
  return URL.createObjectURL(new Blob([await r.arrayBuffer()], {type}));
}
async function lib(){
  if (T) return T;
  const mod = await import(await libUrl('transformers.min.js', 'text/javascript'));
  mod.env.allowLocalModels = false; mod.env.useBrowserCache = true;
  const w = mod.env.backends.onnx.wasm;
  w.numThreads = 1; w.proxy = false;
  w.wasmPaths = {mjs: await libUrl('ort-wasm-simd-threaded.jsep.mjs', 'text/javascript'), wasm: await libUrl('ort-wasm-simd-threaded.jsep.wasm', 'application/wasm')};
  T = mod; return T;
}
self.onmessage = async e => {
  const m = e.data || {};
  if (m.type === 'load') {
    try {
      const t = await lib();
      const key = m.model + '|' + (m.mob ? 'm' : 'd') + '|' + (m.enc || '');
      if (P && KEY === key) { self.postMessage({type:'ready', dev:P._dev}); return; }
      if (P) { try { await P.dispose(); } catch (er) {} P = null; }
      let n = 0;
      const prog = p => {
        if (p.status === 'progress' && p.total) self.postMessage({type:'prog', file:p.file, loaded:p.loaded, total:p.total});
        else if (p.status === 'done' && /\.onnx$/.test(p.file || '') && ++n === 2) self.postMessage({type:'init'});
      };
      let dev = 'wasm';
      if (!m.mob && self.navigator.gpu) { // máy tính có card đồ hoạ: nhanh hơn
        try { const ad = await self.navigator.gpu.requestAdapter(); if (ad) { P = await t.pipeline('automatic-speech-recognition', m.model, {device:'webgpu', dtype:{encoder_model:'fp32', decoder_model_merged:'q4'}, progress_callback:prog}); dev = 'webgpu'; } } catch (er) { P = null; }
      }
      if (!P) { n = 0; P = await t.pipeline('automatic-speech-recognition', m.model, {device:'wasm', dtype:m.enc === 'fp32' ? {encoder_model:'fp32', decoder_model_merged:'q8'} : 'q8', progress_callback:prog}); }
      P._dev = dev; KEY = key;
      try { await P(new Float32Array(16000), {language:'japanese', task:'transcribe', max_new_tokens:4}); } catch (er) {} // khởi động trước cho lần nói đầu nhanh
      self.postMessage({type:'ready', dev});
    } catch (er) { self.postMessage({type:'err', msg:String(er && er.message || er)}); }
  } else if (m.type === 'asr') {
    try {
      if (!P) throw new Error('chưa tải bộ nghe');
      const out = await P(m.pcm, {language:m.lang || 'japanese', task:'transcribe', max_new_tokens:96});
      self.postMessage({type:'text', id:m.id, text:String(out && out.text || '')});
    } catch (er) { self.postMessage({type:'text', id:m.id, err:String(er && er.message || er)}); }
  }
};
