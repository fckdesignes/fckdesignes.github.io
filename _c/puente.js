/* CENTINELA web · se añade a cada pantalla del programa: entrega los documentos a la app, prepara las fotos y aplica el modo sin datos personales. */
(function(){
'use strict';
const W = window.__centinela || {}, arriba = m => { try{ parent.recibe(m); }catch(e){ console.error(e); parent.postMessage(m, location.origin); } };
try{ if(localStorage.getItem('centinela_uso_no') === null) localStorage.setItem('centinela_uso_no', '1'); }catch(e){}       // el contador de uso, apagado hasta que la persona diga que sí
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
/* las opciones de la app de iPhone (versión nueva, licencia, datos personales, uso) van dentro de los Ajustes del programa */
const deApp = () => { try{ parent.ajustes(); }catch(e){ alert('No se ha podido abrir. Cierra CENTINELA del todo y vuelve a abrirla. (' + e.message + ')'); } };
window._ajustesMas = [{ t: 'Versión nueva, licencia y datos', d: 'Buscar versión nueva, código de activación, datos personales y uso', f: deApp }];
function inicio(){ if(location.pathname !== '/') return;
  setTimeout(() => { if(window.PinApp) PinApp.cuando(() => { let n = 0; const t = setInterval(() => { n = document.getElementById('un_capa') || document.getElementById('aviso_uso') || document.getElementById('pin_capa') ? 0 : n + 1; if(n > 4){ clearInterval(t); arriba({ tipo: 'entrado' }); } }, 200); });       // las preguntas, de una en una
  }, 0); }       // después de que el PIN haya cerrado la pantalla
addEventListener('DOMContentLoaded', () => { sinDatos(); inicio(); arriba({ tipo: 'pantalla', p: location.pathname }); });
})();
