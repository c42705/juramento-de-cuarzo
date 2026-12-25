// Sirve los recursos incrustados cuando la pagina se abre como archivo
(() => {
  const M = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', json: 'application/json' }, usados = (window.RECURSOS_USADOS = new Set());
  const clave = (u) => { const s = String(u?.url ?? u), i = s.indexOf('assets/'); return i < 0 || s.startsWith('data:') ? null : decodeURIComponent(s.slice(i).split(/[?#]/)[0]); };
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...d, set(u) { const k = clave(u); if (k && RECURSOS[k]) { usados.add(k); d.set.call(this, `data:${M[k.split('.').pop()]};base64,${RECURSOS[k]}`); } else d.set.call(this, u); } });
  const f0 = window.fetch.bind(window);
  window.fetch = async (u, o) => { const k = clave(u); if (!k || !RECURSOS[k]) return f0(u, o); usados.add(k); const s = atob(RECURSOS[k]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new Response(b, { headers: { 'content-type': M[k.split('.').pop()] ?? 'application/octet-stream' } }); };
})();
