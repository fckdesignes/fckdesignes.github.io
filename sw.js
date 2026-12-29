/* CENTINELA web · reparte las peticiones: los archivos de la página salen de la copia guardada en el iPhone; todo lo demás lo contesta el programa,
   que corre en este mismo aparato. Este archivo no cambia de una versión a otra: así la app solo se actualiza cuando la persona lo pide.
   Rescate: en las tres primeras versiones no se abría Ajustes en el iPhone; a esas se les enseña al abrir una página que ofrece actualizar. */
'use strict';
const ESTADO = 'centinela-estado', espera = new Map();
const activa = async () => { const r = await (await caches.open(ESTADO)).match('/version'); return r ? r.text() : ''; };
addEventListener('install', e => e.waitUntil(skipWaiting()));
const RESCATE = /^P15-web[1-3]$/;
addEventListener('activate', e => e.waitUntil((async () => { await clients.claim(); if(!RESCATE.test(await activa())) return;
  for(const c of await clients.matchAll({ type: 'window' })) if(c.frameType !== 'nested') c.navigate('/').catch(() => {});       // sin esperarla: la página nueva espera a que esto acabe
  })()));
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if(u.origin !== location.origin || u.searchParams.has('red')) return;                       // red: descarga de una versión nueva, a propósito
  const marco = q.mode === 'navigate' && q.destination === 'iframe', pagina = q.mode === 'navigate' && !marco;
  if(pagina && !u.searchParams.has('seguir')) return e.respondWith(rescate().then(r => r || guardado('/index.html', q)));
  if(pagina || u.pathname.startsWith('/_c/')) return e.respondWith(guardado(pagina ? '/index.html' : u.pathname, q));
  if(u.pathname === '/sw.js' || u.pathname === '/version.json') return;
  e.respondWith(programa(q, u, marco));
});
async function guardado(ruta, q){
  const v = await activa(); if(v){ const r = await (await caches.open('centinela-' + v)).match(ruta); if(r) return r; }
  return fetch(ruta === '/index.html' ? '/index.html' : q, { cache: 'no-store' });
}
async function rescate(){ if(!RESCATE.test(await activa())) return null; try{ const c = new AbortController(), t = setTimeout(() => c.abort(), 6000), r = await fetch('/actualizar.html?red=1', { cache: 'no-store', signal: c.signal }); clearTimeout(t); return r.ok ? new Response(await r.blob(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : null; }catch(x){ return null; } }
const tope = async () => { const t = (await clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => { const p = new URL(c.url).pathname; return (p === '/' || p === '/index.html') && c.frameType !== 'nested'; }); return t[0]; };
async function programa(q, u, marco){
  try{
    const c = await tope(); if(!c) throw Error('sin app');
    const body = q.method === 'GET' || q.method === 'HEAD' ? null : await q.arrayBuffer(), cab = {};
    for(const k of ['content-type', 'x-vista', 'accept', 'if-none-match']) if(q.headers.get(k)) cab[k] = q.headers.get(k);
    const canal = new MessageChannel(), r = await new Promise((ok, mal) => { canal.port1.onmessage = m => ok(m.data); canal.port1.onmessageerror = mal; c.postMessage({ tipo: 'pide', marco, metodo: q.method, ruta: u.pathname + u.search, cab, body }, [canal.port2, ...(body ? [body] : [])]); });
    if(r.nada) return new Response(null, { status: 204 });                                    // el documento ya se ha entregado en la pantalla: el marco se queda donde estaba
    return new Response([204, 304].includes(r.estado) ? null : r.body, { status: r.estado, headers: r.cab });
  }catch(x){ return new Response('<!doctype html><meta charset="utf-8"><p style="font:18px system-ui;padding:24px">CENTINELA no está abierta. Ciérrala del todo y vuelve a abrirla desde su icono.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); }
}
