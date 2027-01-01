/* CENTINELA web · se añade a cada pantalla del programa: entrega los documentos a la app, prepara las fotos y aplica el modo sin datos personales. */
(function(){
'use strict';
const W = window.__centinela || {}, arriba = m => { try{ parent.recibe(m); }catch(e){ console.error(e); parent.postMessage(m, location.origin); } };
try{ if(localStorage.getItem('centinela_uso_no') === null) localStorage.setItem('centinela_uso_no', '1'); }catch(e){}       // el contador de uso, apagado hasta que la persona diga que sí
/* ---- FACE ID: la llave de lo guardado se cifra con un secreto que el iPhone solo entrega tras reconocer la cara (WebAuthn, extensión PRF).
   En el almacén solo queda la llave cifrada; el secreto no se guarda. Mismo trato que Huella.java en Android: pin.js no distingue. ---- */
{ const KC = 'centinela_cara', lee = () => { try{ return JSON.parse(localStorage.getItem(KC)) || {}; }catch(e){ return {}; } }, graba = o => { try{ localStorage.setItem(KC, JSON.stringify(o)); return true; }catch(e){ return false; } };
  const B = u => { let s = ''; new Uint8Array(u).forEach(x => { s += String.fromCharCode(x); }); return btoa(s); }, U = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), rnd = n => crypto.getRandomValues(new Uint8Array(n)), fin = (ok, d) => { if(window.huellaFin) window.huellaFin(ok, d); };
  const ipad = /iPad/.test(navigator.userAgent), ios = /iPhone|iPad/.test(navigator.userAgent), nombre = ios ? (ipad ? 'Face ID o Touch ID' : 'Face ID') : 'la cara o la huella';
  let puede = lee().si === 1, corta = null;
  (async () => { let si = false; try{ si = !!window.PublicKeyCredential && !!crypto.subtle && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if(si && PublicKeyCredential.getClientCapabilities){ const c = await PublicKeyCredential.getClientCapabilities(); if(c['extension:prf'] === false) si = false; } }catch(e){ si = false; }
    puede = si; const o = lee(); if((o.si === 1) !== si){ o.si = si ? 1 : 0; graba(o); } })();
  const llave = async (s, sal) => { const m = await crypto.subtle.importKey('raw', s, 'HKDF', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: sal, info: new TextEncoder().encode('CENTINELA-CARA-1') }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); };
  const seña = () => { if(corta) corta.abort(); corta = new AbortController(); return corta.signal; }, prf = c => { const r = c && c.getClientExtensionResults().prf; return r && r.results && r.results.first ? new Uint8Array(r.results.first) : null; };
  const pide = async o => prf(await navigator.credentials.get({ signal: seña(), publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: U(o.id), transports: ['internal'] }], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: U(o.s) } } } } }));
  const H = window.CentinelaHuella = { nombre, error: '', nota: ios ? 'Si no te reconoce, el iPhone pedirá su propio código: que no lo sepa nadie más.' : '', disponible: () => puede, hay: () => !!lee().c, dentro(){},
    quitar(){ const o = lee(); delete o.n; delete o.c; graba(o); },
    /* si la clave ya se creó pero no dio el secreto a la primera, se reutiliza: no se llenan las Contraseñas del iPhone de copias */
    async guardar(k){ H.error = ''; try{ const o = lee(); let s = null; if(!o.s){ o.s = B(rnd(32)); o.u = B(rnd(16)); }
        if(o.id && o.fallo) delete o.id;      // la vez anterior no salió: se crea otra, que sustituye a la vieja
        if(o.id){ o.fallo = 1; graba(o); s = await pide(o); }
        if(!o.id){ const c = await navigator.credentials.create({ signal: seña(), publicKey: { challenge: rnd(32), rp: { name: 'CENTINELA' }, user: { id: U(o.u), name: 'CENTINELA', displayName: 'CENTINELA' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000, extensions: { prf: { eval: { first: U(o.s) } } } } });
          const r = c.getClientExtensionResults().prf; s = prf(c); if(!s && !(r && r.enabled)){ H.error = 'Este iPhone no lo permite. Actualiza iOS o sigue con el PIN.'; return fin(false); } o.id = B(c.rawId); graba(o); if(!s) s = await pide(o); }
        if(!s || s.length < 32){ H.error = 'Este iPhone no lo permite. Actualiza iOS o sigue con el PIN.'; return fin(false); }
        const n = rnd(12); o.c = B(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: n }, await llave(s, U(o.s)), U(k))); o.n = B(n); delete o.fallo; fin(graba(o)); }
      catch(e){ if(e.name === 'AbortError') return; console.warn('cara', e.name); H.error = ios ? 'No se ha activado. Prueba otra vez. Si no sale, activa «Contraseñas y llavero» en los ajustes de iCloud del iPhone.' : ''; fin(false); } },
    async pedir(){ const o = lee(); try{ const s = await pide(o); fin(true, B(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: U(o.n) }, await llave(s, U(o.s)), U(o.c)))); }catch(e){ if(e.name === 'AbortError') return; /* la sustituye otra petición */ console.warn('cara', e.name); fin(false); } } }; }
if(navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.resolve();
const nombreDe = r => { const m = (r.headers.get('Content-Disposition') || '').match(/filename\*=UTF-8''([^;]+)/i) || (r.headers.get('Content-Disposition') || '').match(/filename="?([^";]+)/i); return m ? decodeURIComponent(m[1]) : 'documento'; };
const entrega = async (b, n) => arriba({ tipo: 'documento', nombre: n, tipoArchivo: b.type, datos: await b.arrayBuffer() });
/* fotos: siempre a un JPEG limpio, de 3400 px como mucho. El iPhone da HEIC (a veces con nombre o tipo de JPEG) y el programa no lo abre: se mira el contenido, no el nombre.
   Se abre primero como imagen, igual que en la pantalla: si se ve, se puede leer. */
const esImagen = f => /^image\//.test(f.type) || /\.(jpe?g|png|hei[cf]|webp|avif|tiff?|gif|bmp)$/i.test(f.name);
const aLienzo = (d, w, h) => new Promise((ok, mal) => { if(!w || !h) return mal(Error('sin medidas')); const k = Math.min(1, 3400 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); if(!x) return mal(Error('sin lienzo')); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(d, 0, 0, c.width, c.height); c.toBlob(b => { c.width = c.height = 0; b && b.type === 'image/jpeg' && b.size > 1000 ? ok(b) : mal(Error('sin JPEG')); }, 'image/jpeg', .93); });
const conImg = f => new Promise((ok, mal) => { const u = URL.createObjectURL(f), i = new Image(), fin = g => { clearTimeout(t); URL.revokeObjectURL(u); g(); }, t = setTimeout(() => fin(() => mal(Error('tarda'))), 20000); i.onload = () => aLienzo(i, i.naturalWidth, i.naturalHeight).then(b => fin(() => ok(b)), e => fin(() => mal(e))); i.onerror = () => fin(() => mal(Error('no se abre'))); i.src = u; });
const conBitmap = async f => { const i = await createImageBitmap(f); try{ return await aLienzo(i, i.width, i.height); } finally{ i.close(); } };
async function foto(f){ if(!(f instanceof Blob) || !f.size || !esImagen(f)) return f;
  try{ const h = new Uint8Array(await f.slice(0, 4).arrayBuffer()); if(h[0] === 0x89 && h[1] === 0x50 && f.size < 6e6) return f; }catch(e){}       // capturas en PNG: tal cual
  for(const m of [conImg, conBitmap]) try{ return new File([await m(f)], (f.name || 'foto').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }); }catch(e){ console.error('foto', e); }
  return f; }
async function conFotos(b){ if(!(b instanceof FormData)) return b; const r = new FormData(); for(const [k, v] of b) r.append(k, v instanceof File ? await foto(v) : v); return r; }
const F0 = window.fetch.bind(window); window.fetch = async (u, o) => F0(u, o && o.body instanceof FormData ? { ...o, body: await conFotos(o.body) } : o);
{ const env = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function(b){ if(b instanceof FormData && [...b.values()].some(v => v instanceof Blob)) conFotos(b).then(x => env.call(this, x), () => env.call(this, b)); else env.call(this, b); }; }
const FE = window.fetch;                       // sin pasar por el contador, que ya cuenta el envío del formulario
/* formularios que descargan un documento */
let trabajando = 0;
async function envia(f, boton){ let u = (boton && boton.getAttribute('formaction')) || f.getAttribute('action') || location.pathname; const d = new FormData(f); if(boton && boton.name) d.append(boton.name, boton.value);
  arriba({ tipo: 'preparando', n: ++trabajando }); try{ const r = await FE(u, { method: (f.method || 'post').toUpperCase(), body: d });
    if((r.headers.get('Content-Disposition') || '').startsWith('attachment')) await entrega(await r.blob(), nombreDe(r)); else { const t = await r.text(), x = new DOMParser().parseFromString(t, 'text/html').body.textContent.trim(); arriba({ tipo: 'aviso', t: x.slice(0, 400) || 'No se pudo preparar el documento.' }); } }
  catch(e){ arriba({ tipo: 'aviso', t: 'No se pudo preparar el documento. Inténtalo otra vez.' }); } finally{ arriba({ tipo: 'preparando', n: --trabajando }); } }
const alEnviar = e => { if(e.defaultPrevented) return; e.preventDefault(); envia(e.target, e.submitter); };       // siempre el último: antes valen las comprobaciones y el guardado del programa
addEventListener('submit', () => { removeEventListener('submit', alEnviar); addEventListener('submit', alEnviar); }, true);
HTMLFormElement.prototype.submit = function(){ envia(this, null); };
const clic = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function(){ if(this.hasAttribute('download') && /^(blob|data):/.test(this.href)){ const n = this.download || 'documento', h = this.href; F0(h).then(r => r.blob()).then(b => entrega(b, n)); return; } return clic.call(this); };
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if(!a || e.defaultPrevented) return; const u = new URL(a.href, location.href); if(a.hasAttribute('download') && /^(blob|data):/.test(a.href)){ e.preventDefault(); a.click(); } else if(u.origin !== location.origin && /^https?:$/.test(u.protocol)){ e.preventDefault(); arriba({ tipo: 'enlace', u: u.href }); } });
window.open = u => { arriba({ tipo: 'enlace', u: new URL(u, location.href).href }); return null; };
/* modo sin datos personales */
const HUECO = W.huecos || {}, OTROS = new RegExp(W.otros || '^$');
function tapa(raiz){ if(W.datos) return; for(const c of raiz.querySelectorAll ? raiz.querySelectorAll('input[name],textarea[name],input[type=file]') : []){
    const h = HUECO[c.name]; if(c.type === 'file'){ if(/image/.test(c.accept) || c.id === 'fotos' || c.name === 'io_foto'){ c.disabled = true; } continue; } if(c.type === 'hidden' || c.type === 'checkbox' || c.type === 'radio' || !(h !== undefined || OTROS.test(c.name))) continue;
    c.readOnly = true; c.classList.add('ct_no'); c.tabIndex = -1; c.setAttribute('aria-label', (c.getAttribute('aria-label') || c.name) + ': se rellena en el ordenador'); if(c.type !== 'date') c.placeholder = 'Se rellena en el ordenador'; const v = c.type === 'date' ? '' : h || ''; if(c.value !== v) c.value = v; } }
function sinDatos(){ if(W.datos) return; document.documentElement.classList.add('ct_sin'); const s = document.createElement('style');
  s.textContent = '.ct_no{opacity:.62;background:repeating-linear-gradient(135deg,transparent 0 7px,rgba(127,127,127,.16) 7px 14px)!important;cursor:not-allowed}.ct_av{margin:10px 12px;padding:10px 12px;border-radius:11px;border:1px solid #c9a227;background:rgba(201,162,39,.14);font-size:.9rem;line-height:1.4}html.ct_sin [data-ct-foto],html.ct_sin #cm_foto,html.ct_sin #cm_leer{display:none!important}'; document.head.appendChild(s);
  const f = document.querySelector('main form') || document.querySelector('form'); if(f){ const a = document.createElement('div'); a.className = 'ct_av'; a.setAttribute('role', 'note'); a.textContent = 'Modo sin datos personales. Nombres, documentos, domicilios y teléfonos salen como [HUECOS] y se rellenan en el ordenador. En los hechos escribe «el detenido» o «la víctima».'; (f.parentNode || document.body).insertBefore(a, f); }
  const fo = document.getElementById('fotos'); if(fo){ const caja = fo.closest('fieldset') || fo.closest('.card') || fo.parentElement; const n = caja.querySelectorAll('input[name],textarea[name],select[name]').length; (n > 3 ? fo.parentElement : caja).setAttribute('data-ct-foto', ''); }
  const io = document.querySelector('input[type=file][name=io_foto]'); if(io) (io.closest('fieldset') || io.parentElement).setAttribute('data-ct-foto', '');
  tapa(document); new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => tapa(n)))).observe(document.body, { childList: true, subtree: true }); setInterval(() => tapa(document), 1500); }
{ const s = document.createElement('style'); s.textContent = 'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}.vi_taller,.vi_taller *,.vi_hojas,.vi_hojas *{-webkit-hyphens:manual!important;hyphens:manual!important;-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important}'; (document.head || document.documentElement).appendChild(s); }       // Safari agranda la letra pequeña y parte palabras: descuadraba las tablas
/* las opciones de la app de iPhone (versión nueva, licencia, datos personales; el uso lo lleva ya el programa) van dentro de los Ajustes del programa */
const deApp = () => { try{ parent.ajustes(); }catch(e){ alert('No se ha podido abrir. Cierra CENTINELA del todo y vuelve a abrirla. (' + e.message + ')'); } };
window._ajustesMas = [{ t: 'Versión nueva, licencia y datos', d: 'Buscar versión nueva, código de activación y datos personales', f: deApp }];
function inicio(){ if(location.pathname !== '/') return;
  setTimeout(() => { if(window.PinApp) PinApp.cuando(() => { let n = 0; const t = setInterval(() => { n = document.getElementById('un_capa') || document.getElementById('aviso_uso') || document.getElementById('pin_capa') ? 0 : n + 1; if(n > 4){ clearInterval(t); arriba({ tipo: 'entrado' }); } }, 200); });       // las preguntas, de una en una
  }, 0); }       // después de que el PIN haya cerrado la pantalla
addEventListener('DOMContentLoaded', () => { sinDatos(); inicio(); arriba({ tipo: 'pantalla', p: location.pathname }); });
})();
/* ---------- FECHAS, HORAS Y CASILLAS EN EL IPHONE ----------
   Safari de iPhone: showPicker() no hace nada con fechas y horas (y no avisa); el teclado de números no tiene «/» ni «:»;
   al abrir el selector vacío pone ya el valor de hoy; a veces no manda «change» al salir de una casilla; y amplía la pantalla si la letra baja de 16 px. */
(function(){
const dos = v => String(v).padStart(2, '0'), esHora = e => e.placeholder === 'hh:mm' || /hora(?!rio)/i.test(e.name || ''), esFecha = e => e.placeholder === 'dd/mm/aaaa' || /fecha/i.test(e.name || '');
const vale = e => !!e && e.tagName === 'INPUT' && e.type === 'text' && !e.readOnly && (esHora(e) || esFecha(e)), nacio = e => e.name === 'fecha_nac' || /nacimiento/i.test(e.getAttribute('aria-label') || '');
/* lo tecleado, con sus separadores: 1130 → 11:30 · 930 → 09:30 · 010127 → 01/01/27 */
function hora(v){ let a = '', b = '', s = false; for(const c of v){ if(c >= '0' && c <= '9'){ if(s) b += c; else if(!a){ a = c; if(c > '2'){ a = '0' + c; s = true; } } else if(+(a + c) > 23){ a = '0' + a; s = true; b = c; } else{ a += c; s = true; } } else if(a && !s){ a = dos(a); s = true; } } return a + (s ? ':' : '') + b.slice(0, 2); }
function fecha(v){ const p = ['', '', ''], M = [31, 12]; let i = 0; for(const c of v){ if(c >= '0' && c <= '9'){ if(i === 2){ p[2] += c; continue; } if(!p[i]){ p[i] = c; if(+c > (i ? 1 : 3)){ p[i] = '0' + c; i++; } } else if(+(p[i] + c) > M[i]){ p[i] = '0' + p[i]; i++; if(i === 2) p[2] = c; else if(+c > 1){ p[1] = '0' + c; i = 2; } else p[1] = c; } else{ p[i] += c; i++; } } else if(i < 2 && p[i]){ p[i] = dos(p[i]); i++; } } return p[0] + (i > 0 ? '/' : '') + p[1] + (i > 1 ? '/' : '') + p[2].slice(0, 4); }
const raro = v => /[^\d\s:.,\/\-hH]/.test(v);
/* al salir: año de dos cifras, hora sin minutos, fecha sin año */
function completa(e){ let v = e.value.trim(), m; if(!v || raro(v)) return e.value; if(esHora(e)){ v = hora(v); if(m = v.match(/^(\d{1,2}):?$/)) v = dos(m[1]) + ':00'; else if(m = v.match(/^(\d\d):(\d)$/)) v = m[1] + ':0' + m[2]; return v; }
  v = fecha(v); const hy = new Date().getFullYear(); if(m = v.match(/^(\d\d)\/(\d{1,2})\/?$/)) return +m[2] ? m[1] + '/' + dos(m[2]) + (nacio(e) ? '' : '/' + hy) : v; if(m = v.match(/^(\d\d\/\d\d)\/(\d\d)$/)) return m[1] + '/' + (nacio(e) && +m[2] > hy % 100 ? 1900 + +m[2] : 2000 + +m[2]); return v; }
const avisa = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
addEventListener('input', ev => { const e = ev.target; if(!vale(e) || !/^insert/.test(ev.inputType || '') || raro(e.value) || e.selectionEnd !== e.value.length) return; const v = esHora(e) ? hora(e.value) : fecha(e.value); if(v !== e.value){ e.value = v; try{ e.setSelectionRange(v.length, v.length); }catch(x){} } }, true);
const teclado = e => { if(vale(e) && e.inputMode !== 'numeric') e.inputMode = 'numeric'; };
['touchstart', 'pointerdown', 'focusin'].forEach(t => addEventListener(t, ev => teclado(ev.target), { capture: true, passive: true }));
/* si al salir no ha llegado «change», se manda: de él dependen avisos, guardado y copias entre casillas */
let era = null, llego = false; const texto = e => e && ((e.tagName === 'INPUT' && /^(text|search|tel|email)$/.test(e.type)) || e.tagName === 'TEXTAREA');
addEventListener('focusin', ev => { if(texto(ev.target)){ era = { e: ev.target, v: ev.target.value }; llego = false; } }, true);
addEventListener('change', ev => { if(era && ev.target === era.e) llego = true; }, true);
addEventListener('focusout', ev => { const e = ev.target, x = era; if(vale(e)){ const v = completa(e); if(v !== e.value){ e.value = v; avisa(e, 'input'); } } if(x && x.e === e){ era = null; setTimeout(() => { if(!llego && e.isConnected && e.value !== x.v) avisa(e, 'change'); }, 0); } }, true);

/* el selector del iPhone se abre tocándolo de verdad: la casilla de fecha u hora, invisible, queda justo encima del botón */
const st = document.createElement('style'); st.textContent = '.pk .pkn{pointer-events:auto!important;opacity:.011!important;z-index:3;right:0!important;top:0!important;bottom:0;width:48px!important;min-width:48px;max-width:48px;height:100%!important;min-height:0!important;margin:0!important;padding:0!important;font-size:16px!important;-webkit-appearance:none;appearance:none;overflow:hidden;transform:none!important;color:transparent!important;background:transparent!important}.pk.pk_mia>input:not(.pkn){padding-right:50px}html.ct_letra input:not([type=checkbox]):not([type=radio]),html.ct_letra select,html.ct_letra textarea{font-size:16px!important}'; (document.head || document.documentElement).appendChild(st);
const SVG = h => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' + (h ? '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' : '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>') + '</svg>';
function prepara(w){ const n = w.querySelector('.pkn'), i = w.querySelector('input:not(.pkn)'), b = w.querySelector('.pkb'); if(!n || !i || n._ip) return; n._ip = true; const h = n.type === 'time'; let tocado = 0, vacio = false, veces = 0;
  n.removeAttribute('aria-hidden'); n.setAttribute('aria-label', h ? 'Elegir hora' : 'Elegir fecha');
  const pone = () => { const m = i.value.trim().match(h ? /^(\d{1,2})[:.](\d{2})$/ : /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/), v = !m ? '' : h ? dos(m[1]) + ':' + m[2] : m[3] + '-' + dos(m[2]) + '-' + dos(m[1]); if(n.value !== v) n.value = v; };
  const saca = () => n.value ? h ? n.value.slice(0, 5) : n.value.split('-').reverse().join('/') : '';
  ['touchstart', 'pointerdown'].forEach(t => n.addEventListener(t, () => { if(document.activeElement !== n) pone(); }, { passive: true }));
  n.addEventListener('focus', () => { pone(); tocado = Date.now(); vacio = !i.value.trim(); veces = 0; });
  const pasa = ev => { ev.stopImmediatePropagation(); const v = saca(); if(v === i.value) return; veces++; i.value = v; i.classList.remove('dudoso', 'cm_mal'); avisa(i, 'input'); avisa(i, 'change'); };
  n.addEventListener('input', pasa, true); n.addEventListener('change', pasa, true);
  /* una fecha de nacimiento que se ha quedado en «hoy» solo por abrir y cerrar no vale */
  n.addEventListener('blur', () => { if(!h && nacio(i) && vacio && veces === 1){ const d = new Date(); if(i.value === dos(d.getDate()) + '/' + dos(d.getMonth() + 1) + '/' + d.getFullYear()){ i.value = ''; n.value = ''; avisa(i, 'input'); avisa(i, 'change'); } } avisa(i, 'focusout'); });
  if(b){ b.tabIndex = -1; b.addEventListener('click', ev => { ev.stopImmediatePropagation(); ev.preventDefault(); pone(); n.focus(); n.click(); }, true); } }
function monta(){ document.querySelectorAll('main form input').forEach(i => { if(!vale(i) || i.closest('.pk') || !i.name) return; const w = document.createElement('div'), h = esHora(i); w.className = 'pk pk_mia'; i.before(w); w.append(i); w.insertAdjacentHTML('beforeend', '<button type="button" class="pkb">' + SVG(h) + '</button><input type="' + (h ? 'time' : 'date') + '" class="pkn" tabindex="-1">'); });
  document.querySelectorAll('.pk').forEach(prepara); document.querySelectorAll('input').forEach(teclado);
  const l = () => document.documentElement.classList.toggle('ct_letra', parseFloat(getComputedStyle(document.documentElement).fontSize) < 16); l(); new MutationObserver(l).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] }); }
if(document.readyState === 'loading') addEventListener('DOMContentLoaded', () => setTimeout(monta, 0)); else monta();
window.__campos = { hora, fecha, completa };
})();
