/* CENTINELA web · el programa (Python) y el lector de texto (Tesseract), en un hilo aparte de este mismo móvil. */
'use strict';
let py = null, pide = null, ocr = null, cola = Promise.resolve();
const trae = async r => { const q = await fetch('/_c/' + r); if(!q.ok) throw Error('Falta ' + r); return new Uint8Array(await q.arrayBuffer()); };
const di = t => postMessage({ tipo: 'paso', t });
async function arrancar(m){
  di('Abriendo Python…'); const { loadPyodide } = await import('/_c/py/pyodide.mjs');
  py = await loadPyodide({ indexURL: '/_c/py/', stdout: () => {}, stderr: () => {} });
  di('Abriendo el programa…'); py.FS.mkdirTree('/paq'); for(const f of m.paquetes) py.unpackArchive(await trae('py/' + f), 'zip', { extractDir: '/paq' });
  py.registerJsModule('centinela_js', { leer: (b, idioma, psm, lista, tsv) => leer(b, idioma, psm, lista, tsv) });
  py.runPython("import sys; sys.path[:0] = ['/paq']"); const a = py.pyimport('arranque_web');
  a.iniciar(py.toPy(new Uint8Array(m.programa)), m.licencia, m.config || '', !!m.datos); if(m.escudos) a.escudos(py.toPy(m.escudos.es), py.toPy(m.escudos.gc)); m.programa = null;
  pide = a.pide; self.arr = a; }
/* Tesseract, sin salir de este hilo: Python lo llama y espera la respuesta */
async function abrirOcr(){ if(ocr) return; if(!self.TesseractCore) importScripts('/_c/ocr/nucleo.js'); const T = await self.TesseractCore({ locateFile: () => '/_c/ocr/nucleo.wasm', print: () => {}, printErr: () => {} });
  for(const l of ['spa', 'eng']) T.FS.writeFile(l + '.traineddata', await trae('ocr/' + l + '.traineddata')); ocr = { T, api: {} }; }       // solo vale cuando está entero: si se corta a medias, la próxima vez se carga otra vez
function leer(b, idioma, psm, lista, tsv){ const { T, api } = ocr, bytes = b.toJs ? b.toJs() : b; if(b.destroy) b.destroy();
  if(!api[idioma]){ const a = new T.TessBaseAPI(); if(a.Init(null, idioma, 1) !== 0) throw Error('idioma ' + idioma); api[idioma] = a; } const a = api[idioma];
  a.SetVariable('tessedit_char_whitelist', lista || ''); a.SetPageSegMode(psm); T.FS.writeFile('/input', bytes); try{ if(a.SetImageFile(1, 0) === 1) throw Error('imagen'); a.Recognize(null); return tsv ? a.GetTSVText(0) : a.GetUTF8Text(); } finally{ a.Clear(); T.FS.unlink('/input'); } }
async function atender(m){
  if(m.ruta.startsWith('/ocr')) await abrirOcr();
  const r = pide(m.metodo, m.ruta, py.toPy(m.cab), m.body ? py.toPy(new Uint8Array(m.body)) : undefined), [estado, cab, body, config] = r.toJs({ dict_converter: Object.fromEntries }); r.destroy();
  if(config !== undefined && config !== null) postMessage({ tipo: 'config', config });
  const copia = body.slice(); m.puerto.postMessage({ estado, cab, body: copia.buffer }, [copia.buffer]); }
onmessage = e => { const m = e.data;
  if(m.tipo === 'arranca') arrancar(m).then(() => postMessage({ tipo: 'listo' }), x => postMessage({ tipo: 'fallo', t: String(x && x.message || x).slice(-600) }));
  else if(m.tipo === 'pide') cola = cola.then(() => atender(m)).catch(x => { const t = new TextEncoder().encode('Fallo del programa'); m.puerto.postMessage({ estado: 500, cab: { 'Content-Type': 'text/plain; charset=utf-8' }, body: t.buffer }); postMessage({ tipo: 'error', t: String(x && x.message || x).slice(-600) }); });
  else if(m.tipo === 'datos') cola = cola.then(() => self.arr.con_datos(!!m.datos));
  else if(m.tipo === 'escudos') cola = cola.then(() => self.arr.escudos(m.es ? py.toPy(m.es) : undefined, m.gc ? py.toPy(m.gc) : undefined)); };
