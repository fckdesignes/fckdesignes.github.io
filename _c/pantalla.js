/* CENTINELA web · instalación, activación, entrega de documentos y ajustes. */
'use strict';
const $ = i => document.getElementById(i), cont = $('cont'), L = Licencia, ESTADO = 'centinela-estado';
const nodo = (t, p, ...h) => { const e = document.createElement(t); for(const k in p || {}) k in e && k !== 'list' ? e[k] = p[k] : e.setAttribute(k, p[k]); e.append(...h); return e; };
const pinta = (...h) => cont.replaceChildren(...h), boton = (t, f, se) => nodo('button', { type: 'button', textContent: t, className: se ? 'se' : '', onclick: f });
const p = (t, c) => nodo('p', { textContent: t, className: c || '' });
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const MEM = {};          // copia de lo que usa Ajustes, para que se abra aunque el almacén no conteste
let motor = null, marco = null, version = null, datosLic = null, docs = [];
const guardada = async () => { const r = await (await caches.open(ESTADO)).match('/version'); return r ? r.text() : ''; };
const deCopia = async (v, r) => (await caches.open('centinela-' + v)).match(r);

/* ---- descarga: cada archivo se comprueba con su huella ---- */
async function ultima(){ const r = await fetch('/version.json?red=1', { cache: 'no-store' }); if(!r.ok) throw Error('sin conexión'); return r.json(); }
async function bajar(info, avance){ const c = await caches.open('centinela-' + info.version), total = Object.values(info.archivos).reduce((a, x) => a + x.t, 0); let hecho = 0;
  const viejo = await guardada(), copia = viejo && viejo !== info.version ? await caches.open('centinela-' + viejo) : null, lista = Object.entries(info.archivos);
  const uno = async ([ruta, x]) => { let b = null; for(const d of [c, copia]){ const r = d && await d.match(ruta); if(r){ const y = await r.arrayBuffer(); if(hex(await crypto.subtle.digest('SHA-256', y)) === x.h){ b = y; if(d === c){ hecho += x.t; avance(hecho / total); return; } break; } } }
    for(let i = 0; !b; i++){ try{ const r = await fetch(ruta + '?red=' + x.h.slice(0, 8), { cache: i ? 'reload' : 'no-cache' }); if(!r.ok) throw Error(ruta); const y = await r.arrayBuffer(); if(hex(await crypto.subtle.digest('SHA-256', y)) !== x.h) throw Error('huella ' + ruta); b = y; }catch(e){ if(i >= 2) throw e; await new Promise(r => setTimeout(r, 900 * (i + 1))); } }
    await c.put(ruta, new Response(b, { headers: { 'Content-Type': x.m, 'Content-Length': String(b.byteLength), ...(ruta === '/_c/motor.js' ? { 'Content-Security-Policy': "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'" } : {}) } })); hecho += x.t; avance(hecho / total); };
  const cola = lista.slice(), hilo = async () => { while(cola.length) await uno(cola.shift()); }; await Promise.all([hilo(), hilo(), hilo()]);
  await c.put('/info', new Response(JSON.stringify(info))); await (await caches.open(ESTADO)).put('/version', new Response(info.version));
  for(const k of await caches.keys()) if(k.startsWith('centinela-') && k !== ESTADO && k !== 'centinela-' + info.version) await caches.delete(k); }

/* ---- pantallas ---- */
function comoInstalar(){ const s = nodo('span', {}); s.innerHTML = '<svg class="comp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M5 11v9h14v-9"/></svg>';
  pinta(p('Para usarla hay que añadirla a la pantalla de inicio. Así funciona sin internet y no se pierde lo guardado.'), nodo('ol', {}, nodo('li', {}, 'Ábrela en ', nodo('b', { textContent: 'Safari' }), ' (no dentro de WhatsApp).'), nodo('li', {}, 'Pulsa ', nodo('b', { textContent: 'Compartir ' }), s, '. Si no lo ves, está en el botón de los tres puntos.'), nodo('li', {}, 'Elige ', nodo('b', { textContent: 'Añadir a pantalla de inicio' }), ' y pulsa Añadir.'), nodo('li', {}, 'Abre CENTINELA desde el icono nuevo.')), p('La activación se hace después, ya desde el icono.', 'nota')); }
function fallo(t, otra){ pinta(p(t, 'mal'), boton('Volver a intentarlo', () => location.reload()), ...(otra ? [otra] : [])); }
async function preparar(){ let v = await guardada(), info = null;
  if(v){ const r = await deCopia(v, '/info'); if(r) info = await r.json(); if(info) for(const f in info.archivos) if(!await deCopia(v, f)){ info = null; break; } }
  if(!info){ const b = nodo('progress', { max: 1, value: 0 }), t = p('Descargando la app. Solo se hace la primera vez.'); pinta(t, b, p('Son unos 30 MB: mejor con wifi. No cierres la app.', 'nota')); info = await ultima(); await bajar(info, x => { b.value = x; }); }
  return info; }
async function activar(motivo){ const s = await L.solicitud(), caja = nodo('textarea', { id: 'cod', placeholder: 'CTNA4.…', autocapitalize: 'off', spellcheck: false }), m = p(motivo || 'Esta app necesita un código personal, que solo sirve en este móvil.', motivo ? 'mal' : ''), hecho = nodo('span', { className: 'bien' });
  const copiar = async () => { try{ await navigator.clipboard.writeText(s); hecho.textContent = 'Solicitud copiada.'; }catch(e){ const t = nodo('textarea', { value: s, readOnly: true }); hecho.replaceWith(t); t.select(); } };
  const b = boton('Activar', async () => { b.disabled = true; m.className = ''; m.textContent = 'Comprobando…'; try{ await L.activar(caja.value, async k => { await L.abrir(k, await programa()); }); await arrancar(); }catch(e){ console.error(e); b.disabled = false; m.className = 'mal'; m.textContent = e instanceof L.Fallo ? e.message : 'No se pudo activar. Inténtalo otra vez.'; scrollTo(0, 0); } });
  pinta(m, p('1. Envía tu solicitud a quien te dio la app. No lleva datos tuyos.'), ...(navigator.share ? [boton('Enviar solicitud', () => navigator.share({ text: s }).catch(() => {}))] : []), boton('Copiar solicitud', copiar, true), hecho, nodo('label', { htmlFor: 'cod', textContent: '2. Pega aquí el código que te manden' }), caja, b); }
const programa = async () => new Uint8Array(await (await deCopia(version.version, '/_c/centinela.dat')).arrayBuffer());

/* ---- arranque del programa ---- */
async function arrancar(){ datosLic = await L.vigente(); const prog = await L.abrir(datosLic.clave, await programa()), t = p('Abriendo…'); pinta(t);
  const lic = 'licencia ' + datosLic.numero + (datosLic.caduca ? ' hasta el ' + L.fecha(datosLic.caduca) : ''), [config, datos, escudos] = await Promise.all([L.lee('config'), L.lee('datos'), L.lee('escudos')]); MEM.datos = datos; MEM.escudos = escudos;
  motor = new Worker('/_c/motor.js'); await new Promise((ok, mal) => { motor.onerror = e => mal(Error(e.message || 'motor')); motor.onmessage = e => { const m = e.data; if(m.tipo === 'paso') t.textContent = m.t; else if(m.tipo === 'listo') ok(); else if(m.tipo === 'fallo') mal(Error(m.t)); };
    motor.postMessage({ tipo: 'arranca', programa: prog, licencia: lic, config, datos: datos !== false, escudos: !version.escudos && escudos && escudos.es && escudos.gc ? escudos : null, paquetes: version.paquetes }, [prog]); });
  motor.onerror = e => console.error('motor', e.message); motor.onmessage = e => { const m = e.data; if(m.tipo === 'config') L.pon('config', m.config).catch(x => console.error(x)); else if(m.tipo === 'error') console.error(m.t); };
  marco = nodo('iframe', { src: '/', title: 'Centinela', allow: 'camera; clipboard-write' }); $('app').replaceChildren(marco); marco.onload = () => { $('app').hidden = false; $('hoja').hidden = true; };
  if(datosLic.caduca && datosLic.caduca - L.hoy() <= 5) aviso('Tu licencia vale hasta el ' + L.fecha(datosLic.caduca) + '. Pide la renovación a quien te dio la app.', 'La licencia caduca pronto');
  L.consultar().then(() => L.anulada(datosLic)).then(si => { if(si) location.reload(); }).catch(() => {}); }
/* las peticiones llegan del reparto (sw.js) y las contesta el programa */
navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => { const m = e.data; if(m.tipo !== 'pide') return; const sale = e.ports[0]; if(!motor){ sale.postMessage({ estado: 503, cab: {}, body: null }); return; }
  const c = new MessageChannel(); c.port1.onmessage = x => { const r = x.data, d = (r.cab || {})['Content-Disposition'] || ''; if(m.marco && d.startsWith('attachment')){ const n = d.match(/filename\*=UTF-8''([^;]+)/i) || d.match(/filename="?([^";]+)/i); documento(r.body, n ? decodeURIComponent(n[1]) : 'documento', r.cab['Content-Type']); sale.postMessage({ nada: true }); } else sale.postMessage(r, r.body ? [r.body] : []); };
  motor.postMessage({ tipo: 'pide', puerto: c.port2, metodo: m.metodo, ruta: m.ruta, cab: m.cab, body: m.body }, [c.port2, ...(m.body ? [m.body] : [])]); });

/* ---- panel ---- */
let alCerrar = null; function panel(t, ...h){ $('pt').textContent = t; $('pc').replaceChildren(...h); $('capa').hidden = false; const b = $('pc').querySelector('button'); if(b) b.focus(); }
function cierra(){ $('capa').hidden = true; $('pc').replaceChildren(); const f = alCerrar; alCerrar = null; if(f) f(); if(marco) marco.focus(); }
$('capa').addEventListener('click', e => { if(e.target === $('capa') && !docs.length) cierra(); }); addEventListener('keydown', e => { if(e.key === 'Escape' && !$('capa').hidden) cierra(); });
const aviso = (t, tit) => panel(tit || 'Aviso', p(t), boton('Aceptar', cierra));
const TIPOS = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf', zip: 'application/zip', json: 'application/json' };
function documento(datos, nombre, tipo){ nombre = nombre.replace(/[\\/:*?"<>|]/g, '_'); docs.push(new File([datos], nombre, { type: TIPOS[nombre.split('.').pop().toLowerCase()] || tipo || 'application/octet-stream' })); verDocs(); }
function verDocs(){ alCerrar = () => { docs = []; }; const est = p('', 'bien');
  const baja = fs => fs.forEach(f => { const u = URL.createObjectURL(f), a = nodo('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); });
  const da = async fs => { est.textContent = ''; if(!(navigator.canShare && navigator.canShare({ files: fs }))){ baja(fs); est.textContent = 'Descargado. Búscalo en la carpeta Descargas.'; return; }
    try{ await navigator.share({ files: fs }); est.textContent = 'Hecho. Si elegiste «Guardar en Archivos», está en la app Archivos, en la carpeta que marcaste.'; }catch(e){ if(e.name === 'AbortError') est.textContent = 'No se ha guardado todavía. Pulsa otra vez y elige una opción.'; else{ console.error(e); baja(fs); est.textContent = 'Descargado. Búscalo en la app Archivos, en Descargas.'; } } };
  const varios = docs.length > 1;
  panel(varios ? 'Documentos listos' : 'Documento listo', p(varios ? docs.length + ' documentos. Todavía no están guardados.' : docs[0].name + '. Todavía no está guardado.'), boton(varios ? 'Guardar o enviar todos' : 'Guardar o enviar', () => da(docs.slice())),
    ...(ios ? [nodo('ul', { className: 'ops' }, nodo('li', {}, nodo('b', { textContent: 'Guardar en Archivos' }), ': se queda en el iPhone. Elige la carpeta Descargas.'), nodo('li', {}, nodo('b', { textContent: 'Word' }), ': lo abre para verlo o cambiarlo.'), nodo('li', {}, nodo('b', { textContent: 'WhatsApp, Correo, AirDrop' }), ': lo envía.'))] : []), est,
    ...(varios ? docs.map(f => nodo('div', { className: 'doc' }, nodo('span', { textContent: f.name }), boton('Guardar', () => da([f])))) : []), boton('Cerrar', cierra, true)); }

/* ---- contador de uso: solo recuentos, con permiso, y lo manda la propia persona ---- */
const mem = (k, v) => { try{ if(v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); }catch(e){} return null; };
const usoSi = () => mem('centinela_uso_no') !== '1';
function preguntaUso(){ if(mem('centinela_uso_preg') === '1' || !$('capa').hidden) return; const di = si => { mem('centinela_uso_no', si ? '' : '1'); mem('centinela_uso_preg', '1'); cierra(); };
  panel('¿Ayudas a mejorar la app?', p('Puede contar qué apartados y botones usas y cuánto tardas. No cuenta nada de lo que escribes, ni nombres ni casos.'), p('No se envía solo: lo mandas tú desde Ajustes si quieres, y puedes quitarlo cuando quieras.'), boton('Sí, contar el uso', () => di(true)), boton('No, gracias', () => di(false), true)); }
function informeUso(){ let o = null; try{ o = JSON.parse(mem('centinela_uso')); }catch(e){} if(!o || !o.c || !o.t) return '';
  const S = [['ab', 'Apartados abiertos'], ['do', 'Documentos descargados'], ['ti', 'Tiempo en cada parte'], ['fi', 'Partes abiertas'], ['pd', 'Veces que pulsa Descargar'], ['di', 'Diligencias que incluye'], ['fn', 'Ayudas que usa'], ['va', 'Casillas vacías al descargar'], ['ve', 'Documentos vistos antes'], ['er', 'Fallos de la pantalla']];
  return ['USO DE CENTINELA EN IPHONE (solo recuentos, sin datos de casos)', 'Versión: ' + version.version, 'Desde ' + o.desde + ', ' + o.dias + (o.dias === 1 ? ' día' : ' días') + ' de uso'].concat(S.map(([k, t]) => { const l = Object.entries(k === 'ti' ? o.t : o.c).filter(x => x[0].startsWith(k + '.') && /^[a-z]{2,3}(\.[a-z0-9_]{1,30}){1,3}$/.test(x[0]) && Number.isFinite(x[1])).sort((a, b) => b[1] - a[1]); return l.length ? '\n' + t + '\n' + l.map(x => x[0] + ' = ' + x[1] + (k === 'ti' ? ' s' : '')).join('\n') : ''; }).filter(Boolean)).join('\n'); }
async function enviaUso(){ const t = informeUso(); if(!t) return aviso('Todavía no hay nada contado.'); if(navigator.share){ try{ await navigator.share({ text: t }); return; }catch(e){ if(e.name === 'AbortError') return; } } try{ await navigator.clipboard.writeText(t); aviso('Informe copiado. Pégalo en un mensaje.'); }catch(e){ panel('Informe de uso', nodo('textarea', { value: t, readOnly: true }), boton('Cerrar', cierra, true)); } }

/* ---- versión nueva: se avisa al entrar, y solo se instala si la persona quiere ---- */
let mirada = false; async function hayNueva(){ if(mirada) return; mirada = true; let i; try{ i = await ultima(); }catch(e){ return; } if(i.version === version.version || mem('centinela_luego') === i.version || !$('capa').hidden) return;
  const est = p('', 'nota'), b = boton('Instalar ahora', async () => { b.disabled = true; try{ await bajar(i, x => { est.textContent = 'Descargando… ' + Math.round(x * 100) + ' %'; }); location.reload(); }catch(x){ est.textContent = 'No se pudo descargar. Sigues con la que tenías.'; b.disabled = false; } });
  panel('Hay una versión nueva', p('Tienes la ' + version.version + ' y ya está la ' + i.version + '. No se pierde nada de lo guardado ni hace falta otro código.'), b, est, boton('Ahora no', () => { mem('centinela_luego', i.version); cierra(); }, true)); }

/* ---- ajustes ---- */
const sinAlmacen = e => { console.error(e); aviso('El iPhone no ha dejado guardar el cambio. Cierra CENTINELA del todo, vuelve a abrirla e inténtalo otra vez.'); };
function ajustes(){ const datos = MEM.datos !== false, e = MEM.escudos || {}, est = p('', 'nota');
  const cambia = async si => { try{ await L.pon('datos', si); }catch(x){ return sinAlmacen(x); } MEM.datos = si; motor.postMessage({ tipo: 'datos', datos: si }); cierra(); marco.contentWindow.location.replace('/'); };
  const fila = (t, d, ...b) => nodo('div', { className: 'fila' }, nodo('b', { textContent: t }), p(d), ...b);
  const elige = k => { const i = nodo('input', { type: 'file', accept: 'image/png,image/jpeg' }); i.onchange = async () => { const f = i.files[0]; if(!f) return; if(f.size > 4e6) return aviso('La imagen es demasiado grande. Usa una de menos de 4 MB.'); const x = MEM.escudos || {}; x[k] = new Uint8Array(await f.arrayBuffer()); try{ await L.pon('escudos', x); }catch(y){ return sinAlmacen(y); } MEM.escudos = x; motor.postMessage({ tipo: 'escudos', [k]: x[k] }); ajustes(); }; i.click(); };
  const nueva = boton('Buscar versión nueva', async () => { nueva.disabled = true; est.textContent = 'Buscando…'; try{ const i = await ultima(); if(i.version === version.version){ est.textContent = 'Ya tienes la última.'; nueva.disabled = false; return; } est.textContent = 'Hay una versión nueva: ' + i.version + '.'; const b = boton('Instalarla ahora', async () => { b.disabled = true; try{ await bajar(i, x => { est.textContent = 'Descargando… ' + Math.round(x * 100) + ' %'; }); location.reload(); }catch(x){ est.textContent = 'No se pudo descargar. Sigues con la que tenías.'; b.disabled = false; } }); nueva.replaceWith(b); }catch(x){ est.textContent = 'No hay conexión.'; nueva.disabled = false; } }, true);
  let vez = 0; const act = datos ? boton('Usar sin datos personales', () => cambia(false), true) : boton('Permitir datos personales', ev => { if(!vez){ vez = 1; ev.target.textContent = 'Tengo autorización o son datos inventados: permitir'; return; } cambia(true); }, true);
  panel('Versión, licencia y datos', fila('Datos personales: ' + (datos ? 'permitidos' : 'apagados'), datos ? 'Se pueden escribir datos y leer documentos con la cámara. Todo se queda en este móvil.' : 'Los documentos salen con [HUECOS] para rellenar en el ordenador. La cámara está apagada. Actívalo solo con autorización de tu unidad, o para probar con datos inventados.', act),
    ...(version.escudos ? [] : [fila('Escudos de tus documentos', 'La app no los trae. Si los necesitas, elige las imágenes que uses en tus documentos oficiales. Se guardan solo en este móvil.', boton((e.es ? 'Cambiar' : 'Elegir') + ' escudo de España', () => elige('es'), true), boton((e.gc ? 'Cambiar' : 'Elegir') + ' emblema del Cuerpo', () => elige('gc'), true), ...(e.es || e.gc ? [boton('Quitar los escudos', async () => { await L.quita('escudos'); location.reload(); }, true)] : []))]),
    fila('Uso de la app: ' + (usoSi() ? 'se cuenta' : 'no se cuenta'), 'Solo veces y minutos, nunca lo que escribes. No sale de este móvil hasta que tú lo envías.', boton('Enviar informe de uso', enviaUso, true), boton(usoSi() ? 'Dejar de contar' : 'Contar el uso', () => { mem('centinela_uso_no', usoSi() ? '1' : ''); mem('centinela_uso_preg', '1'); ajustes(); }, true)),
    fila('Versión', version.version + ' · licencia ' + datosLic.numero + (datosLic.caduca ? ' hasta el ' + L.fecha(datosLic.caduca) : ''), nueva, est, boton('Cambiar el código de activación', () => { cierra(); $('app').hidden = true; $('hoja').hidden = false; activar('Pega el código nuevo. Mientras no lo hagas, sigue valiendo el que tienes.'); }, true)), boton('Cerrar', cierra, true)); }
let prep = 0; addEventListener('message', e => { if(e.origin !== location.origin || !marco || e.source !== marco.contentWindow) return; recibe(e.data || {}); });
function recibe(m){
  if(m.tipo === 'documento') documento(m.datos, m.nombre, m.tipoArchivo); else if(m.tipo === 'preparando') $('espera').hidden = m.n < 1; else if(m.tipo === 'aviso') aviso(m.t); else if(m.tipo === 'ajustes') ajustes(); else if(m.tipo === 'entrado'){ preguntaUso(); if($('capa').hidden) hayNueva(); } else if(m.tipo === 'enlace' && /^https:\/\//.test(m.u)) panel('Abrir enlace', p(m.u), nodo('a', { className: 'boton', href: m.u, target: '_blank', rel: 'noopener noreferrer', textContent: 'Abrir', onclick: () => setTimeout(cierra, 300) }), boton('Cancelar', cierra, true)); }

/* al esconderse el teclado, el iPhone puede dejar la pantalla desplazada: se devuelve a su sitio */
if(ios && window.visualViewport){ let t = 0; visualViewport.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if(innerHeight - visualViewport.height < 60 && $('hoja').hidden) scrollTo(0, 0); }, 120); }); }

/* ---- entrada ---- */
async function empieza(){
  if(!('serviceWorker' in navigator) || !window.indexedDB || !crypto.subtle || typeof WebAssembly !== 'object') return pinta(p(ios ? 'Abre esta dirección en Safari. Si ya estás en Safari, desactiva la navegación privada y actualiza iOS.' : 'Este navegador no sirve. Usa Safari, Chrome o Edge actualizados.', 'mal'));
  if(ios && !instalada) return comoInstalar();
  if(navigator.locks){ const libre = await new Promise(r => navigator.locks.request('centinela', { ifAvailable: true }, l => { r(!!l); return l ? new Promise(() => {}) : undefined; })); if(!libre) return fallo('CENTINELA ya está abierta en otra ventana. Ciérrala y vuelve a intentarlo.'); }
  await navigator.serviceWorker.register('/sw.js', { scope: '/' }); await navigator.serviceWorker.ready;
  if(!navigator.serviceWorker.controller) await new Promise(r => { navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }); setTimeout(r, 4000); });
  if(!navigator.serviceWorker.controller) return location.reload();
  if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  try{ version = await preparar(); }catch(e){ console.error(e); return fallo('No se pudo descargar la app. Comprueba la conexión.'); }
  L.emisor(version.emisor);
  try{ await arrancar(); }catch(e){ if(e instanceof L.Fallo) return activar(e.message); console.error(e); fallo('No se pudo abrir la app: ' + String(e.message).slice(-240)); } }
empieza().catch(e => { console.error(e); fallo('No se pudo abrir: ' + e.message); });
