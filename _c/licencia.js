/* CENTINELA web · licencia ligada a este navegador. La clave privada la guarda el sistema y no se puede exportar.
   Código CTNA4: versión(1) número(4) emisión(2) caduca(2) huella(16) clave efímera(65) nonce(12) clave del programa cifrada(48) firma(64) */
'use strict';
const Licencia = (() => {
  const S = crypto.subtle, te = new TextEncoder(), CURVA = { name: 'ECDH', namedCurve: 'P-256' }, SIN_VER = 30, LISTA = 'https://raw.githubusercontent.com/fckdesignes/centinela-licencias/main/anuladas.txt';
  class Fallo extends Error {}
  const b64 = b => { let s = ''; for(const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const de = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), hoy = () => Math.floor(Date.now() / 864e5);
  const fecha = d => new Date(d * 864e5).toLocaleDateString('es-ES', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
  /* almacén */
  /* al volver de otra app, el iPhone puede dejar el almacén sin contestar: se espera un poco y se prueba otra vez */
  const bd = async (modo, f) => { for(let n = 0; ; n++){ try{ return await bd1(modo, f); }catch(e){ if(n >= 2) throw e; await new Promise(r => setTimeout(r, 150)); } } };
  const bd1 = (modo, f) => new Promise((ok, mal) => { setTimeout(() => mal(Error('El almacén del móvil no contesta')), 4000); const q = indexedDB.open('centinela', 1); q.onupgradeneeded = () => q.result.createObjectStore('x'); q.onerror = () => mal(q.error);
    q.onsuccess = () => { const t = q.result.transaction('x', modo), p = f(t.objectStore('x')); t.oncomplete = () => { q.result.close(); ok(p && p.result); }; t.onerror = t.onabort = () => { q.result.close(); mal(t.error); }; }; });
  const lee = k => bd('readonly', s => s.get(k)), pon = (k, v) => bd('readwrite', s => s.put(v, k)), quita = k => bd('readwrite', s => s.delete(k));
  let EMISOR = '';
  const emisor = () => S.importKey('spki', de(EMISOR), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  async function clave(){ let k = await lee('clave'); if(!k){ const n = await S.generateKey(CURVA, false, ['deriveBits']); k = { priv: n.privateKey, pub: new Uint8Array(await S.exportKey('raw', n.publicKey)) }; await pon('clave', k); k = await lee('clave'); } return k; }
  const solicitud = async () => 'CTNS4.' + b64((await clave()).pub);
  function leer(t){ const l = String(t || '').replace(/[\s\u200b\u200e\u200f\ufeff]/g, ''), g = l.match(/CTNA4\.([A-Za-z0-9_-]+)/);
    if(!g) throw new Fallo(/CTNA[1-3]\./.test(l) ? 'Ese código es para la app de otro móvil. Pide uno con la solicitud de abajo.' : 'No es un código de activación. Tiene que empezar por CTNA4.');
    if(g[1].length < 286) throw new Fallo('El código está incompleto. Cópialo entero.'); return de(g[1].slice(0, 286)); }
  const con = (ctx, b) => { const c = te.encode(ctx), r = new Uint8Array(c.length + b.length); r.set(c); r.set(b, c.length); return r; };
  async function comprobar(b, k, dia){
    if(!await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await emisor(), b.slice(150), con('CENTINELA-LIC-4', b.slice(0, 150)))) throw new Fallo('El código no es válido o está mal copiado.');
    const v = new DataView(b.buffer), d = { numero: v.getUint32(1), emision: v.getUint16(5), caduca: v.getUint16(7) }; if(b[0] !== 4) throw new Fallo('Este código es de otra versión de Centinela.');
    const huella = new Uint8Array(await S.digest('SHA-256', k.pub)).slice(0, 16);
    if(hex(huella) !== hex(b.slice(9, 25))) throw new Fallo('Este código es para otro móvil, o la app se ha vuelto a instalar. Pide uno nuevo con la solicitud de abajo.');
    if(dia < d.emision - 1) throw new Fallo('La fecha del móvil no es correcta. Ponla en hora y vuelve a abrir la app.');
    if(d.caduca && dia > d.caduca) throw new Fallo('La licencia caducó el ' + fecha(d.caduca) + '. Tus «Guardados» no se borran: siguen al renovarla, salvo los que hayan cumplido su plazo.');
    const z = await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', b.slice(25, 90), CURVA, false, []) }, k.priv, 256);
    const c = await S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: huella, info: te.encode('CENTINELA-CLAVE-4') }, await S.importKey('raw', z, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    d.clave = await S.importKey('raw', await S.decrypt({ name: 'AES-GCM', iv: b.slice(90, 102) }, c, b.slice(102, 150)), 'AES-GCM', false, ['decrypt']);
    const i = new Uint8Array(24); i.set(b.slice(1, 9)); i.set(huella, 8); d.id = hex(new Uint8Array(await S.digest('SHA-256', i)).slice(0, 8)); return d; }
  /* anuladas: lista pública firmada; se descarga, no se envía nada */
  const ANULADA = 'Esta licencia se ha anulado. Habla con quien te dio la app.';
  async function consultar(){ let t; try{ const c = new AbortController(), r = setTimeout(() => c.abort(), 8000), q = await fetch(LISTA, { cache: 'no-store', signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); t = q.status === 404 ? 'CENTINELA' : q.ok ? await q.text() : ''; clearTimeout(r); }catch(e){ return; }
    return aplicar(t); }
  async function aplicar(t){ const p = await lee('anuladas') || { f: 0, l: [], v: 0 }, g = t.replace(/\s/g, '').match(/CTNX1\.([A-Za-z0-9_-]+)/);
    if(!g){ if(t.startsWith('CENTINELA')){ p.v = Math.max(hoy(), p.v); await pon('anuladas', p); } return; }
    let b; try{ b = de(g[1]); }catch(e){ return; } if(b.length < 71 || b[0] !== 1) return; const v = new DataView(b.buffer), f = v.getUint32(1), n = v.getUint16(5), fin = 7 + n * 8;
    if(b.length !== fin + 64 || f < p.f || !await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await emisor(), b.slice(fin), con('CENTINELA-ANUL-1', b.slice(0, fin)))) return;
    await pon('anuladas', { f, l: Array.from({ length: n }, (_, i) => hex(b.slice(7 + i * 8, 15 + i * 8))), v: Math.max(hoy(), p.v) }); }
  async function anulada(d){ return ((await lee('anuladas') || { l: [] }).l).includes(d.id); }
  async function vigente(){ const t = await lee('codigo'); if(!t) throw new Fallo(''); const u = await lee('dia') || 0;
    if(hoy() < u - 1) throw new Fallo('La fecha del móvil es anterior a la última vez que se usó la app. Ponla en hora y vuelve a abrirla.');
    const d = await comprobar(leer(t), await clave(), hoy()); let v = (await lee('anuladas') || { v: 0 }).v; if(hoy() - v > SIN_VER){ await consultar(); v = (await lee('anuladas') || { v: 0 }).v; }
    if(await anulada(d)) throw new Fallo(ANULADA);
    if(hoy() - v > SIN_VER) throw new Fallo('Hace más de ' + SIN_VER + ' días que la app no puede comprobar la licencia. Conéctate a internet y vuelve a abrirla. No se ha borrado nada.');
    await pon('dia', Math.max(hoy(), u)); return d; }
  async function activar(t, abre){ const b = leer(t), d = await comprobar(b, await clave(), hoy()); await consultar(); if(await anulada(d)) throw new Fallo(ANULADA); await abre(d.clave);
    let u = await lee('dia') || 0; if(hoy() < u - 1){ let previa = 0; try{ const v = leer(await lee('codigo')); previa = v[5] * 256 + v[6]; }catch(e){} if(d.emision <= previa) throw new Fallo('La fecha del móvil es anterior a la última vez que se usó la app. Ponla en hora.'); u = 0; }
    await pon('codigo', 'CTNA4.' + b64(b)); await pon('dia', Math.max(hoy(), u)); return d; }
  async function abrir(clave, datos){ try{ return await S.decrypt({ name: 'AES-GCM', iv: datos.slice(0, 12) }, clave, datos.slice(12)); }catch(e){ throw new Fallo('El código no sirve para esta versión de la app, o el archivo está dañado.'); } }
  return { Fallo, solicitud, vigente, activar, abrir, consultar, anulada, fecha, hoy, lee, pon, quita, emisor: e => { EMISOR = e; } };
})();
