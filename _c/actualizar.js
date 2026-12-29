/* CENTINELA web · actualiza las primeras versiones, en las que no se abría Ajustes. La descarga es la misma de pantalla.js. */
'use strict';
const $ = i => document.getElementById(i), ESTADO = 'centinela-estado', hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const guardada = async () => { const r = await (await caches.open(ESTADO)).match('/version'); return r ? r.text() : ''; };
async function ultima(){ const r = await fetch('/version.json?red=1', { cache: 'no-store' }); if(!r.ok) throw Error('sin conexión'); return r.json(); }
async function bajar(info, avance){ const c = await caches.open('centinela-' + info.version), total = Object.values(info.archivos).reduce((a, x) => a + x.t, 0); let hecho = 0;
  const viejo = await guardada(), copia = viejo && viejo !== info.version ? await caches.open('centinela-' + viejo) : null, lista = Object.entries(info.archivos);
  const uno = async ([ruta, x]) => { let b = null; for(const d of [c, copia]){ const r = d && await d.match(ruta); if(r){ const y = await r.arrayBuffer(); if(hex(await crypto.subtle.digest('SHA-256', y)) === x.h){ b = y; if(d === c){ hecho += x.t; avance(hecho / total); return; } break; } } }
    for(let i = 0; !b; i++){ try{ const r = await fetch(ruta + '?red=' + x.h.slice(0, 8), { cache: i ? 'reload' : 'no-cache' }); if(!r.ok) throw Error(ruta); const y = await r.arrayBuffer(); if(hex(await crypto.subtle.digest('SHA-256', y)) !== x.h) throw Error('huella ' + ruta); b = y; }catch(e){ if(i >= 2) throw e; await new Promise(r => setTimeout(r, 900 * (i + 1))); } }
    await c.put(ruta, new Response(b, { headers: { 'Content-Type': x.m, 'Content-Length': String(b.byteLength), ...(ruta === '/_c/motor.js' ? { 'Content-Security-Policy': "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'" } : {}) } })); hecho += x.t; avance(hecho / total); };
  const cola = lista.slice(), hilo = async () => { while(cola.length) await uno(cola.shift()); }; await Promise.all([hilo(), hilo(), hilo()]);
  await c.put('/info', new Response(JSON.stringify(info))); await (await caches.open(ESTADO)).put('/version', new Response(info.version));
  for(const k of await caches.keys()) if(k.startsWith('centinela-') && k !== ESTADO && k !== 'centinela-' + info.version) await caches.delete(k); }
$('si').onclick = async () => { $('si').disabled = true; $('no').hidden = true; $('ba').hidden = false; $('es').textContent = 'Descargando… No cierres la app.';
  try{ const i = await ultima(); await bajar(i, x => { $('ba').value = x; }); $('es').textContent = 'Lista. Abriendo la versión ' + i.version + '…'; location.replace('/'); }
  catch(e){ console.error(e); $('es').textContent = 'No se pudo descargar. Comprueba la conexión y vuelve a pulsar. Tu versión de ahora sigue funcionando. (' + String(e.message).slice(0, 80) + ')'; $('si').disabled = false; $('no').hidden = false; $('ba').hidden = true; } };
