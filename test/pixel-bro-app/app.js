'use strict';
/* ==========================================================================
   Pixel Bro – moderner Pixel-Art- & Animations-Editor
   ========================================================================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nativeApi = window.native || null; // Electron-Brücke (preload.js)
const APP_VERSION = '1.12.0';

/* ---------- Farben ---------- */
const pack = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
const unpack = (u) => [u & 255, (u >>> 8) & 255, (u >>> 16) & 255, u >>> 24];
const hex2 = (n) => n.toString(16).padStart(2, '0');
function toHex(u, withAlpha = false) {
  const [r, g, b, a] = unpack(u);
  return '#' + hex2(r) + hex2(g) + hex2(b) + (withAlpha && a !== 255 ? hex2(a) : '');
}
function parseHex(str) {
  let s = String(str).trim().replace(/^#/, '');
  if (s.length === 3 || s.length === 4) s = [...s].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return null;
  const n = (i) => parseInt(s.slice(i, i + 2), 16);
  return pack(n(0), n(2), n(4), s.length === 8 ? n(6) : 255);
}
const cssColor = (u) => { const [r, g, b, a] = unpack(u); return `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`; };

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToRgb(h, s, l) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const hue = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)].map((v) => Math.round(v * 255));
}

/* ---------- Paletten ---------- */
const PALETTES = {
  'Bro 32': ['000000', '222034', '45283c', '663931', '8f563b', 'df7126', 'd9a066', 'eec39a', 'fbf236', '99e550', '6abe30', '37946e', '4b692f', '524b24', '323c39', '3f3f74', '306082', '5b6ee1', '639bff', '5fcde4', 'cbdbfc', 'ffffff', '9badb7', '847e87', '696a6a', '595652', '76428a', 'ac3232', 'd95763', 'd77bba', '8f974a', '8a6f30'],
  'PICO-8': ['000000', '1d2b53', '7e2553', '008751', 'ab5236', '5f574f', 'c2c3c7', 'fff1e8', 'ff004d', 'ffa300', 'ffec27', '00e436', '29adff', '83769c', 'ff77a8', 'ffccaa'],
  'Endesga 32': ['be4a2f', 'd77643', 'ead4aa', 'e4a672', 'b86f50', '733e39', '3e2731', 'a22633', 'e43b44', 'f77622', 'feae34', 'fee761', '63c74d', '3e8948', '265c42', '193c3e', '124e89', '0099db', '2ce8f5', 'ffffff', 'c0cbdc', '8b9bb4', '5a6988', '3a4466', '262b44', '181425', 'ff0044', '68386c', 'b55088', 'f6757a', 'e8b796', 'c28569'],
  'Sweetie 16': ['1a1c2c', '5d275d', 'b13e53', 'ef7d57', 'ffcd75', 'a7f070', '38b764', '257179', '29366f', '3b5dc9', '41a6f6', '73eff7', 'f4f4f4', '94b0c2', '566c86', '333c57'],
  'Game Boy': ['0f380f', '306230', '8bac0f', '9bbc0f'],
  // GB Studio (laut gbstudio.dev): Sprites = 3 Farben + #65FF00 für Transparenz, kein #306850
  'GB Studio – Sprites': ['071821', '86c06c', 'e0f8cf', '65ff00'],
  // GB Studio Hintergründe: alle 4 Stufen (dunkel → hell), kein #65FF00
  'GB Studio – Hintergründe': ['071821', '306850', '86c06c', 'e0f8cf'],
  'Graustufen': ['000000', '222222', '444444', '666666', '888888', 'aaaaaa', 'cccccc', 'eeeeee', 'ffffff'],
};

/* ---------- Zustand ---------- */
let doc;            // { w, h, fps, layers: [{ name, visible, opacity, frames: [Uint32Array] }] } – Ebene 0 = unten
let cur = { layer: 0, frame: 0 };
let fileInfo = { path: null, name: 'unbenannt' };
let dirty = false;

const settings = {
  tool: 'pen',
  size: 1,
  filled: false,
  pixelPerfect: true,
  contiguous: true,
  shade: 10,
  mirrorX: false,
  mirrorY: false,
  grid: true,
  onion: false,
  fillPreview: true,
  loupe: false,
  loupeZoom: 14,
  tile: false,
  tileGrid: 0,
  tileGridSize: 16, // zuletzt gewählte Kachelgröße – der Knopf oben schaltet damit an/aus (seit 1.11.3)
  primary: pack(255, 0, 77),
  secondary: 0,
  recent: [],
  palette: PALETTES['Bro 32'].map(parseHex),
  paletteName: 'Bro 32',
  theme: 'dark',
  playing: true,
  autoUpdate: true,
  center: false,
  gradSteps: 4,
  gradDither: true,
  sprayDensity: 6,
  lang: 'de',
  gbMode: 'color',   // GB-Studio-Prüfung: 'color' (Game Boy Color) oder 'classic' (Game Boy)
  gbSprite: false,   // klassisch: #65FF00 als Transparenz erlauben
  gbLabels: true,    // GB-Prüfung im Bild: Palettennummern auf den Kacheln zeigen
  gbUi: null,        // GBC: Palette 8 (Text/UI) der Szene, 4 HEX-Werte wie in GB Studio angezeigt – null = GB-Studio-Vorgabe
  exportFormat: 'png', // zuletzt benutztes Export-Format: 'png' | 'sheet' | 'gif' | 'code'
  codeExport: null,  // Einstellungen „Als Code exportieren“ (Format, Schwellwert, Invertieren, Transparenzfarbe)
};

const view = { zoom: 16, ox: 0, oy: 0 };
let sel = null;     // { mask: Uint8Array(w*h) }
let float = null;   // { data: Uint32Array, mask: Uint8Array, w, h, x, y }
let clipboard = null;
const history = { undo: [], redo: [], max: 120 };

/* ---------- Dokument ---------- */
function createDoc(w, h) {
  return { w, h, fps: 8, layers: [makeLayer(t('Ebene') + ' 1', w, h, 1)], tags: [], tag: -1 };
}
function makeLayer(name, w, h, frames) {
  return { name, visible: true, opacity: 1, frames: Array.from({ length: frames }, () => new Uint32Array(w * h)) };
}
const frameCount = () => doc.layers[0].frames.length;
const curBuf = () => doc.layers[cur.layer].frames[cur.frame];

function snapshot() {
  return {
    w: doc.w, h: doc.h, fps: doc.fps,
    layers: doc.layers.map((l) => ({ ...l, frames: l.frames.map((f) => f.slice()) })),
    tags: (doc.tags || []).map((g) => ({ ...g })), tag: doc.tag ?? -1,
    cur: { ...cur },
  };
}
function restore(s) {
  doc = { w: s.w, h: s.h, fps: s.fps, layers: s.layers.map((l) => ({ ...l, frames: l.frames.map((f) => f.slice()) })),
    tags: (s.tags || []).map((g) => ({ ...g })), tag: s.tag ?? -1 };
  if (doc.tag >= doc.tags.length) doc.tag = -1;
  cur = { ...s.cur };
  cur.layer = clamp(cur.layer, 0, doc.layers.length - 1);
  cur.frame = clamp(cur.frame, 0, frameCount() - 1);
  if (sel && sel.mask.length !== doc.w * doc.h) sel = null;
}
function pushUndo() {
  history.undo.push(snapshot());
  if (history.undo.length > history.max) history.undo.shift();
  history.redo.length = 0;
  markDirty();
}
function undo() {
  commitFloat(false);
  if (!history.undo.length) return toast('Nichts zum Rückgängigmachen');
  history.redo.push(snapshot());
  restore(history.undo.pop());
  afterStructureChange();
}
function redo() {
  commitFloat(false);
  if (!history.redo.length) return toast('Nichts zum Wiederholen');
  history.undo.push(snapshot());
  restore(history.redo.pop());
  afterStructureChange();
}
function markDirty() {
  const was = dirty;
  dirty = true;
  if (!was) updateTitle(); else document.title.startsWith('●') || updateTitle();
  scheduleAutosave();
}
function updateTitle() {
  document.title = (emptyState ? 'Pixel Bro' : `${dirty ? '● ' : ''}${fileInfo.name === 'unbenannt' ? t('unbenannt') : fileInfo.name} – Pixel Bro`) + ' (Testversion)';
  renderTabs();
}

/* ---------- Tabs: mehrere Bilder gleichzeitig offen (seit 1.6.0) ----------
   Das aktive Bild liegt wie bisher in den globalen Variablen (doc, cur, fileInfo, dirty, history, sel, view).
   Beim Wechseln wird der Stand in tabs[activeTab] gesichert und der andere Tab geladen. Die Zwischenablage
   (clipboard) ist für alle Tabs gleich – so lässt sich etwas von einem Bild ins andere kopieren. */
const tabs = [];
let activeTab = 0;
let tabSeq = 1, curTabId = 1; // feste Nummer je Tab (für die Vorlage)
function captureTab() {
  return { id: curTabId, doc, cur: { ...cur }, fileInfo: { ...fileInfo }, dirty, undo: history.undo, redo: history.redo, sel, view: { ...view }, ref: { ...ref } };
}
function applyTab(tb) {
  float = null;
  curTabId = tb.id || ++tabSeq;
  Object.assign(ref, tb.ref || { id: 0, opacity: 0.4 }); // Vorlage gehört zum Tab
  refCache.key = '';
  doc = tb.doc; cur = { ...tb.cur }; fileInfo = { ...tb.fileInfo }; dirty = tb.dirty; sel = tb.sel;
  history.undo = tb.undo; history.redo = tb.redo;
  if (tb.view) Object.assign(view, tb.view);
  if (typeof gbView !== 'undefined') gbView.filter = -1;
  selPathCache.key = null;
  syncDocUI();
  updateTitle();
  if (!tb.view) zoomFit(); else showZoom(view.zoom);
  afterStructureChange();
}
const tabLabel = (tb) => (tb.fileInfo.name === 'unbenannt' ? t('unbenannt') : tb.fileInfo.name).replace(/\.pixelbro$/i, '');
/** Ist der aktive Tab ein leeres, unverändertes „unbenannt“? Dann darf er für ein neues Bild wiederverwendet werden. */
function activeTabIsBlank() {
  return !dirty && !fileInfo.path && fileInfo.name === 'unbenannt' && !history.undo.length
    && doc.layers.length === 1 && doc.layers[0].frames.length === 1 && !doc.layers[0].frames[0].some((u) => u);
}
/** Vor dem Öffnen/Anlegen eines Bildes: neuen Tab anlegen (außer der aktuelle ist leer).
    force = immer einen neuen Tab (Knopf + / Strg+T) */
function prepareNewTab(force = false) {
  commitFloat(false);
  if (!tabs.length) return;
  if (emptyState) { setEmptyState(false); curTabId = ++tabSeq; ref.id = 0; history.undo = []; history.redo = []; return; }
  if (!force && activeTabIsBlank()) return;
  tabs[activeTab] = captureTab();
  tabs.push(null);
  activeTab = tabs.length - 1;
  curTabId = ++tabSeq;
  ref.id = 0; refCache.key = ''; updateRefHud(); // neuer Tab startet ohne Vorlage
  history.undo = []; history.redo = [];
}
function switchTab(i) {
  if (i === activeTab || i < 0 || i >= tabs.length) return;
  commitFloat(false);
  tabs[activeTab] = captureTab();
  activeTab = i;
  applyTab(tabs[i]);
  updateRefHud();
  scheduleAutosave();
}
function newTab() {
  prepareNewTab(true);
  newDocument(32, 32);
}
/* Leerer Startbildschirm, wenn der letzte Tab geschlossen ist (wie bei Pyxel Edit / Aseprite).
   Intern bleibt ein leeres Dokument, damit nichts kaputtgeht – es ist nur verdeckt und gesperrt. */
let emptyState = false;
const EMPTY_OK = new Set(['new', 'open', 'import', 'tab-new', 'recent', 'guide', 'shortcuts', 'whats-new', 'about', 'update-check', 'toggle-autoupdate', 'toggle-theme', 'lang-de', 'lang-en', 'toggle-loupe']);
function setEmptyState(on) {
  emptyState = on;
  $('#empty-state').hidden = !on;
  document.body.classList.toggle('no-tabs', on);
  if (on && typeof gbView !== 'undefined' && gbView.on) setGbView(false);
  renderTabs();
  updateTitle();
}
async function closeTab(i) {
  if (i === activeTab) commitFloat(false);
  const tb = i === activeTab ? captureTab() : tabs[i];
  if (tb.dirty) {
    if (i !== activeTab) switchTab(i);
    const r = await modal({ title: 'Tab schließen', body: `<p>${t('„{name}“ hat ungespeicherte Änderungen.', { name: tabLabel(tb) })}</p>`,
      actions: [{ label: 'Abbrechen', value: null }, { label: 'Nicht speichern', value: 'drop' }, { label: 'Speichern …', value: 'save', primary: true }] });
    if (!r) return;
    if (r === 'save' && !(await saveProject(false))) return;
    i = activeTab;
  }
  // Vorlage geschlossen → in allen Tabs entfernen, die sie benutzt haben
  if (ref.id === tb.id) ref.id = 0;
  for (const o of tabs) if (o && o.ref && o.ref.id === tb.id) o.ref.id = 0;
  tabs.splice(i, 1);
  if (!tabs.length) { // letzter Tab zu → leerer Startbildschirm
    tabs.push(null); activeTab = 0; curTabId = ++tabSeq; ref.id = 0;
    history.undo = []; history.redo = [];
    newDocument(32, 32);
    setEmptyState(true);
    scheduleAutosave();
    return;
  }
  if (i < activeTab) activeTab--;
  else if (i === activeTab) { activeTab = Math.min(i, tabs.length - 1); applyTab(tabs[activeTab]); }
  refCache.key = '';
  requestRender();
  renderTabs();
  updateRefHud();
  scheduleAutosave();
}
/* ---------- Vorlage: ein anderer Tab scheint halb durchsichtig über dem Bild (seit 1.7.0) ---------- */
const ref = { id: 0, opacity: 0.4 };
const refCache = { key: '', canvas: null };
const refTab = () => (ref.id && ref.id !== curTabId ? tabs.find((tb) => tb && tb.id === ref.id) : null);
/** Komposit eines (anderen) Dokuments als Canvas */
function docCanvas(d, f) {
  const c = document.createElement('canvas');
  c.width = d.w; c.height = d.h;
  const cc = c.getContext('2d'), t2 = document.createElement('canvas');
  t2.width = d.w; t2.height = d.h;
  const tc = t2.getContext('2d');
  for (const L of d.layers) {
    if (!L.visible) continue;
    tc.putImageData(bufToImageData(L.frames[Math.min(f, L.frames.length - 1)], d.w, d.h), 0, 0);
    cc.globalAlpha = L.opacity; cc.drawImage(t2, 0, 0);
  }
  return c;
}
function refCanvas() {
  const tb = refTab();
  if (!tb) return null;
  const f = Math.min(cur.frame, tb.doc.layers[0].frames.length - 1);
  const key = tb.id + ':' + f;
  if (refCache.key !== key) { refCache.key = key; refCache.canvas = docCanvas(tb.doc, f); }
  return refCache.canvas;
}
function updateRefHud() {
  const hud = $('#ref-hud');
  if (!hud) return;
  const tb = refTab();
  hud.hidden = !tb;
  if (tb) $('#ref-hud-name').textContent = tabLabel(tb);
}
async function referenceDialog() {
  if (tabs.length < 2) return toast(t('Öffne zuerst ein zweites Bild in einem Tab – das kann dann als Vorlage durchscheinen'));
  tabs[activeTab] = captureTab();
  const others = tabs.filter((tb) => tb.id !== curTabId);
  const body = el(`<p class="hint">${t('Ein anderes Bild scheint halb durchsichtig über diesem Bild – zum Abzeichnen oder Vergleichen. Es wird nicht mitgespeichert.')}</p>
    <div class="field"><label>${t('Vorlage')}</label><select id="rf">
      <option value="0">${t('Keine')}</option>
      ${others.map((tb) => `<option value="${tb.id}" ${tb.id === ref.id ? 'selected' : ''}>${tabLabel(tb).replace(/</g, '&lt;')} (${tb.doc.w} × ${tb.doc.h})</option>`).join('')}
    </select></div>
    <div class="field"><label>${t('Deckkraft')} <span id="ro-v" class="mono">${Math.round(ref.opacity * 100)} %</span></label>
      <input type="range" id="ro" min="10" max="90" step="5" value="${Math.round(ref.opacity * 100)}"></div>`);
  if (!ref.id && others.length) body.querySelector('#rf').value = String(others[others.length - 1].id);
  const ro = body.querySelector('#ro');
  ro.oninput = () => { body.querySelector('#ro-v').textContent = ro.value + ' %'; };
  const ok = await modal({ title: 'Vorlage aus anderem Tab', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Übernehmen', value: true, primary: true }] });
  if (!ok) return;
  ref.id = +body.querySelector('#rf').value;
  ref.opacity = +ro.value / 100;
  refCache.key = '';
  updateRefHud();
  requestRender();
}

function renderTabs() {
  const box = $('#tabs');
  if (!box || !tabs.length) return;
  if (emptyState) { box.innerHTML = ''; return; }
  tabs[activeTab] = captureTab();
  box.innerHTML = tabs.map((tb, i) => `<div class="tab${i === activeTab ? ' active' : ''}" role="tab" data-i="${i}" title="${tb.fileInfo.path || tabLabel(tb)} · ${tb.doc.w} × ${tb.doc.h} px">
      <span class="tab-name">${tb.dirty ? '<i class="tab-dot"></i>' : ''}${tabLabel(tb).replace(/</g, '&lt;')}</span>
      <button class="tab-close" data-close="${i}" title="${t('Tab schließen (Strg+W)')}">×</button></div>`).join('');
}
/** Tab von Position from nach to verschieben (Reihenfolge per Ziehen, seit 1.7.7) */
function moveTab(from, to) {
  if (from === to || from < 0 || to < 0 || from >= tabs.length || to >= tabs.length) return;
  tabs[activeTab] = captureTab();
  const act = tabs[activeTab];
  const [moved] = tabs.splice(from, 1);
  tabs.splice(to, 0, moved);
  activeTab = tabs.indexOf(act);
  renderTabs();
  scheduleAutosave();
}
let tabDrag = null;
$('#tabs').addEventListener('pointerdown', (e) => {
  const c = e.target.closest('[data-close]');
  if (c) { e.preventDefault(); return; }
  const tb = e.target.closest('.tab');
  if (!tb) return;
  if (e.button === 1) { e.preventDefault(); closeTab(+tb.dataset.i); return; }
  if (e.button !== 0) return;
  switchTab(+tb.dataset.i);
  // Gedrückt halten und zur Seite ziehen verschiebt den Tab
  tabDrag = { i: +tb.dataset.i, x: e.clientX, on: false };
  $('#tabs').setPointerCapture(e.pointerId);
});
$('#tabs').addEventListener('pointermove', (e) => {
  if (!tabDrag) return;
  if (!tabDrag.on && Math.abs(e.clientX - tabDrag.x) < 6) return;
  tabDrag.on = true;
  const els = [...$('#tabs').querySelectorAll('.tab')];
  els.forEach((el, i) => el.classList.toggle('dragging', i === tabDrag.i));
  // Über die Mitte des Nachbar-Tabs gezogen → Plätze tauschen
  const next = els[tabDrag.i + 1], prev = els[tabDrag.i - 1];
  const mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
  let to = tabDrag.i;
  if (next && e.clientX > mid(next)) to = tabDrag.i + 1;
  else if (prev && e.clientX < mid(prev)) to = tabDrag.i - 1;
  if (to !== tabDrag.i) {
    moveTab(tabDrag.i, to);
    tabDrag.i = to;
    $('#tabs').querySelectorAll('.tab')[to].classList.add('dragging');
  }
});
const endTabDrag = () => {
  if (!tabDrag) return;
  tabDrag = null;
  $('#tabs').querySelectorAll('.tab.dragging').forEach((el) => el.classList.remove('dragging'));
};
$('#tabs').addEventListener('pointerup', endTabDrag);
$('#tabs').addEventListener('pointercancel', endTabDrag);
$('#tabs').addEventListener('click', (e) => { const c = e.target.closest('[data-close]'); if (c) closeTab(+c.dataset.close); });
$('#tab-new').addEventListener('click', () => run('tab-new')); // + fragt nach der Größe (Fenster „Neues Bild“)
$('#ref-hud-close').addEventListener('click', () => { ref.id = 0; updateRefHud(); requestRender(); });

/* ---------- Canvas & Rendering ---------- */
const canvas = $('#canvas');
const ctx = canvas.getContext('2d');
const stage = $('#stage');
const comp = document.createElement('canvas');   // Komposit eines Frames
const compCtx = comp.getContext('2d');
const tmp = document.createElement('canvas');    // Zwischenpuffer pro Ebene
const tmpCtx = tmp.getContext('2d');
let checkerPattern = null;

function bufToImageData(buf, w, h) {
  return new ImageData(new Uint8ClampedArray(buf.buffer, buf.byteOffset, w * h * 4), w, h);
}

/** Zeichnet Frame f aller sichtbaren Ebenen auf target (w×h). */
function drawComposite(targetCtx, f, includeFloat = true) {
  const { w, h } = doc;
  if (tmp.width !== w || tmp.height !== h) { tmp.width = w; tmp.height = h; }
  targetCtx.clearRect(0, 0, w, h);
  doc.layers.forEach((layer, li) => {
    if (!layer.visible) return;
    tmpCtx.putImageData(bufToImageData(layer.frames[f], w, h), 0, 0);
    targetCtx.globalAlpha = layer.opacity;
    targetCtx.drawImage(tmp, 0, 0);
    if (includeFloat && float && li === cur.layer && f === cur.frame) {
      const fc = document.createElement('canvas');
      fc.width = float.w; fc.height = float.h;
      fc.getContext('2d').putImageData(bufToImageData(float.data, float.w, float.h), 0, 0);
      targetCtx.drawImage(fc, float.x, float.y);
    }
  });
  targetCtx.globalAlpha = 1;
}

function compositeCanvas(f, includeFloat = true) {
  const c = document.createElement('canvas');
  c.width = doc.w; c.height = doc.h;
  drawComposite(c.getContext('2d'), f, includeFloat);
  return c;
}

/* ---------- Lupe (seit 1.8.2) ----------
   Kleines Fenster unten links in der Zeichenfläche, zeigt die Stelle unter dem Mauszeiger stark vergrößert –
   praktisch bei großen Bildern, wenn man weit herausgezoomt etwas auswählt oder verschiebt. */
const loupeEl = $('#loupe'), loupeCanvas = $('#loupe-canvas'), loupeCtx = loupeCanvas.getContext('2d');
let loupeLast = null;
function drawLoupe() {
  const on = settings.loupe && !emptyState;
  loupeEl.hidden = !on;
  if (!on) return;
  if (hover) loupeLast = { x: hover.wx ?? hover.x, y: hover.wy ?? hover.y };
  const dpr = devicePixelRatio, size = loupeCanvas.clientWidth || 180;
  const cw = Math.round(size * dpr);
  if (loupeCanvas.width !== cw) { loupeCanvas.width = cw; loupeCanvas.height = cw; }
  const lc = loupeCtx;
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg') || '#0b0d14';
  lc.fillRect(0, 0, cw, cw);
  const p = loupeLast || { x: Math.floor(doc.w / 2), y: Math.floor(doc.h / 2) };
  // Lupen-Zoom = Bildschirmpunkte pro Sprite-Pixel; daraus die Anzahl der sichtbaren Pixel (ungerade, damit der Pixel unter dem Mauszeiger mittig sitzt)
  let LOUPE_PX = Math.max(5, Math.round(size / clamp(settings.loupeZoom || 14, 4, 32)));
  if (!(LOUPE_PX % 2)) LOUPE_PX++;
  const cell = cw / LOUPE_PX, half = Math.floor(LOUPE_PX / 2);
  const sx = p.x - half, sy = p.y - half;
  // Schachbrett nur im Bild, dann der Bildausschnitt scharf vergrößert
  const x0 = Math.max(0, -sx) * cell, y0 = Math.max(0, -sy) * cell;
  const x1 = Math.min(LOUPE_PX, doc.w - sx) * cell, y1 = Math.min(LOUPE_PX, doc.h - sy) * cell;
  if (x1 > x0 && y1 > y0) {
    lc.save(); lc.beginPath(); lc.rect(x0, y0, x1 - x0, y1 - y0); lc.clip();
    const cs = Math.max(4, Math.round(cell / 2));
    for (let yy = 0; yy < cw; yy += cs) for (let xx = 0; xx < cw; xx += cs) {
      lc.fillStyle = ((xx / cs + yy / cs) & 1) ? '#2a2d38' : '#353946'; lc.fillRect(xx, yy, cs, cs);
    }
    lc.imageSmoothingEnabled = false;
    lc.drawImage(comp, sx, sy, LOUPE_PX, LOUPE_PX, 0, 0, cw, cw);
    // Pixelraster
    lc.strokeStyle = 'rgba(124,92,255,.35)'; lc.lineWidth = 1;
    lc.beginPath();
    for (let i = 1; i < LOUPE_PX; i++) { const v = Math.round(i * cell) + 0.5; lc.moveTo(v, 0); lc.lineTo(v, cw); lc.moveTo(0, v); lc.lineTo(cw, v); }
    lc.stroke();
    lc.restore();
  }
  // Auswahl / schwebender Inhalt
  const b = selBox();
  if (b) {
    lc.setLineDash([Math.round(4 * dpr), Math.round(3 * dpr)]);
    lc.lineWidth = Math.max(1, Math.round(dpr)); lc.strokeStyle = '#fff';
    lc.strokeRect(Math.round((b.x - sx) * cell) + 0.5, Math.round((b.y - sy) * cell) + 0.5, Math.round(b.w * cell) - 1, Math.round(b.h * cell) - 1);
    lc.setLineDash([]);
  }
  // Pixel unter dem Mauszeiger – bei Werkzeugen mit Pinselgröße der ganze Pinsel
  // (gleiche Werkzeuge wie beim Cursor auf der Zeichenfläche; Sprühdose zeigt ihren Kreis)
  const lt = activeTool();
  const bs = ['pen', 'eraser', 'dither', 'shade', 'line', 'rect', 'ellipse', 'replace'].includes(lt) ? Math.max(1, settings.size | 0) : 1;
  const bo = Math.floor((bs - 1) / 2);
  const hx = Math.round((half - bo) * cell), hs = Math.round(bs * cell);
  lc.lineWidth = Math.max(2, Math.round(2 * dpr));
  lc.strokeStyle = 'rgba(0,0,0,.7)'; lc.strokeRect(hx - 1, hx - 1, hs + 2, hs + 2);
  lc.strokeStyle = '#fff'; lc.strokeRect(hx + 1, hx + 1, hs - 2, hs - 2);
  if (lt === 'spray') {
    lc.beginPath(); lc.arc((half + 0.5) * cell, (half + 0.5) * cell, sprayRadius() * cell, 0, Math.PI * 2);
    lc.strokeStyle = 'rgba(0,0,0,.6)'; lc.stroke();
    lc.setLineDash([4 * dpr, 4 * dpr]); lc.strokeStyle = 'rgba(255,255,255,.9)'; lc.stroke(); lc.setLineDash([]);
  }
  $('#loupe-pos').textContent = hover ? `${p.x}, ${p.y}` : '';
  // Liegt der Mauszeiger über der Lupe, weicht sie nach rechts aus
  if (hover) {
    const lw = loupeEl.offsetWidth, lh = loupeEl.offsetHeight;
    const mx = view.ox + (hover.x + 0.5) * view.zoom, my = view.oy + (hover.y + 0.5) * view.zoom;
    loupeEl.classList.toggle('right', mx < lw + 50 && my > stage.clientHeight - lh - 90);
  }
}

function makeChecker() {
  const css = getComputedStyle(document.documentElement);
  const a = css.getPropertyValue('--checker-a').trim(), b = css.getPropertyValue('--checker-b').trim();
  const p = document.createElement('canvas');
  const s = 8 * devicePixelRatio;
  p.width = p.height = s * 2;
  const pc = p.getContext('2d');
  pc.fillStyle = a; pc.fillRect(0, 0, s * 2, s * 2);
  pc.fillStyle = b; pc.fillRect(s, 0, s, s); pc.fillRect(0, s, s, s);
  checkerPattern = ctx.createPattern(p, 'repeat');
}

let renderQueued = false;
function requestRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

let hover = null; // { x, y } in Sprite-Koordinaten
let antsOffset = 0;

// Knöpfe „Auswahl drehen / spiegeln“ nur zeigen, solange etwas ausgewählt oder eingefügt ist
let xformShown = null;
function updateXformButtons() {
  const has = !!(sel || float);
  if (has === xformShown) return;
  xformShown = has;
  $('#opt-xform').hidden = !has;
}
// Größe der Auswahl unten in der Statusleiste (seit 1.11.2), solange etwas ausgewählt oder eingefügt ist
let selStatusShown = null;
function updateSelStatus() {
  const b = (sel || float) ? selBox() : null;
  const txt = b ? t('Auswahl {w} × {h} px', { w: b.w, h: b.h }) : '';
  if (txt === selStatusShown) return;
  selStatusShown = txt;
  const el = $('#status-sel');
  el.textContent = txt; el.hidden = !txt;
}
function render() {
  updateXformButtons();
  updateSelStatus();
  const dpr = devicePixelRatio;
  const cw = Math.round(stage.clientWidth * dpr), ch = Math.round(stage.clientHeight * dpr);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; makeChecker(); }
  if (!checkerPattern) makeChecker();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  const { w, h } = doc;
  const z = view.zoom;
  const W = w * z, H = h * z;

  if (comp.width !== w || comp.height !== h) { comp.width = w; comp.height = h; }
  drawComposite(compCtx, cur.frame);

  const copies = settings.tile ? [-1, 0, 1] : [0];

  // Schachbrett-Hintergrund
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = checkerPattern;
  const minC = copies[0], span = copies.length;
  ctx.fillRect(Math.round((view.ox + minC * W) * dpr), Math.round((view.oy + minC * H) * dpr), Math.round(W * span * dpr), Math.round(H * span * dpr));
  ctx.restore();

  // Zwiebelhaut
  if (settings.onion && frameCount() > 1) {
    const draws = [[cur.frame - 1, 0.32], [cur.frame + 1, 0.16]];
    for (const [f, a] of draws) {
      if (f < 0 || f >= frameCount()) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(compositeCanvas(f, false), view.ox, view.oy, W, H);
    }
    ctx.globalAlpha = 1;
  }

  for (const cy of copies) for (const cx of copies) {
    ctx.globalAlpha = (cx || cy) ? 0.55 : 1;
    ctx.drawImage(comp, view.ox + cx * W, view.oy + cy * H, W, H);
  }
  ctx.globalAlpha = 1;
  // Vorlage aus anderem Tab, oben links ausgerichtet, halb durchsichtig
  const rc = refCanvas();
  if (rc) { // nur innerhalb des eigenen Bildes zeigen
    const cw2 = Math.min(rc.width, w), ch2 = Math.min(rc.height, h);
    ctx.globalAlpha = ref.opacity;
    ctx.drawImage(rc, 0, 0, cw2, ch2, view.ox, view.oy, cw2 * z, ch2 * z);
    ctx.globalAlpha = 1;
  }

  // Pixelraster
  if (settings.grid && z >= 6) {
    ctx.beginPath();
    // leicht lila: auf hellen und dunklen Bildern sichtbar
    ctx.strokeStyle = 'rgba(124, 92, 255, .32)';
    ctx.lineWidth = 1 / dpr;
    for (let x = 1; x < w; x++) { const px = Math.round((view.ox + x * z) * dpr) / dpr; ctx.moveTo(px, view.oy); ctx.lineTo(px, view.oy + H); }
    for (let y = 1; y < h; y++) { const py = Math.round((view.oy + y * z) * dpr) / dpr; ctx.moveTo(view.ox, py); ctx.lineTo(view.ox + W, py); }
    ctx.stroke();
  }
  // Kachelraster
  if (settings.tileGrid > 1 && settings.tileGrid * z >= 4) { // weit herausgezoomt wären die Linien nur noch ein Teppich
    const t = settings.tileGrid;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(124,92,255,.55)';
    ctx.lineWidth = 1;
    for (let x = t; x < w; x += t) { ctx.moveTo(view.ox + x * z, view.oy); ctx.lineTo(view.ox + x * z, view.oy + H); }
    for (let y = t; y < h; y += t) { ctx.moveTo(view.ox, view.oy + y * z); ctx.lineTo(view.ox + W, view.oy + y * z); }
    ctx.stroke();
  }
  // GB-Studio-Paletten: Kacheln mit Palettennummer
  if (gbView.on) drawGbOverlay(z);
  // Mittellinien (waagerecht + senkrecht durch die Bildmitte)
  if (settings.center) {
    const mx = Math.round((view.ox + (w * z) / 2) * dpr) / dpr + 0.5 / dpr;
    const my = Math.round((view.oy + (h * z) / 2) * dpr) / dpr + 0.5 / dpr;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(79, 209, 255, .85)';
    ctx.lineWidth = 1;
    ctx.moveTo(mx, view.oy); ctx.lineTo(mx, view.oy + H);
    ctx.moveTo(view.ox, my); ctx.lineTo(view.ox + W, my);
    ctx.stroke();
  }
  // Rahmen
  ctx.strokeStyle = settings.theme === 'light' ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(view.ox - 0.5, view.oy - 0.5, W + 1, H + 1);

  // Auswahl
  drawFillPreview();
  drawSelectionOutline();
  drawScaleHandles();
  drawLoupe();

  // Formvorschau der Auswahl während des Ziehens
  if (drag && drag.selRect) {
    const r = drag.selRect;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(view.ox + r.x * z + 0.5, view.oy + r.y * z + 0.5, r.w * z - 1, r.h * z - 1);
    ctx.setLineDash([]);
  }

  // Verlauf: Richtungslinie während des Ziehens
  if (drag && drag.tool === 'gradient') {
    const a = drag.start, b = drag.endSnap || drag.end;
    const ax = view.ox + (a.x + 0.5) * z, ay = view.oy + (a.y + 0.5) * z, bx = view.ox + (b.x + 0.5) * z, by = view.oy + (b.y + 0.5) * z;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    for (const [px, py, c] of [[ax, ay, drag.c0], [bx, by, drag.c1]]) {
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = (c >>> 24) ? cssColor(c | 0xff000000) : '#fff'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
  }
  // Sprühdose: Kreis zeigt den Sprühbereich
  if (hover && !isPanning && activeTool() === 'spray') {
    const rr = sprayRadius() * z;
    ctx.beginPath();
    ctx.arc(view.ox + (hover.x + 0.5) * z, view.oy + (hover.y + 0.5) * z, rr, 0, Math.PI * 2);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.stroke();
    ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(); ctx.setLineDash([]);
  }
  // Cursor
  if (hover && !isPanning && ['pen', 'eraser', 'dither', 'shade', 'line', 'rect', 'ellipse', 'replace'].includes(activeTool())) {
    const s = settings.size, o = Math.floor((s - 1) / 2);
    const x = view.ox + (hover.x - o) * z, y = view.oy + (hover.y - o) * z;
    if (activeTool() !== 'eraser' && activeTool() !== 'shade') {
      ctx.fillStyle = cssColor(settings.primary);
      ctx.globalAlpha = 0.5;
      ctx.fillRect(x, y, s * z, s * z);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(0,0,0,.6)';
    ctx.strokeRect(x - 0.5, y - 0.5, s * z + 1, s * z + 1);
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.strokeRect(x + 0.5, y + 0.5, s * z - 1, s * z - 1);
  }

  updateScrollbars();
}

/* ---------- Scrollleisten der Zeichenfläche ---------- */
const SCROLL_PAD = 48; // so weit darf man über den Bildrand hinaus scrollen
const scrollbars = {
  h: { el: $('#sbar-h'), axis: 'x' },
  v: { el: $('#sbar-v'), axis: 'y' },
};
/** Liefert für eine Achse: sichtbare Größe, Gesamtgröße, aktuelle Scrollposition und ob etwas abgeschnitten ist.
    Der Scrollbereich umfasst Bild (+ Rand) UND den sichtbaren Bereich – so erscheint die Leiste, sobald ein Teil
    des Bildes aus dem Fenster ragt, auch wenn das Bild eigentlich kleiner als das Fenster ist (z. B. verschoben). */
function scrollMetrics(axis) {
  const copies = settings.tile ? 3 : 1;
  const first = settings.tile ? -1 : 0;
  const size = (axis === 'x' ? doc.w : doc.h) * view.zoom;
  const origin = axis === 'x' ? view.ox : view.oy;
  const visible = axis === 'x' ? stage.clientWidth : stage.clientHeight;
  const contentStart = origin + first * size;      // linke/obere Kante des Inhalts
  const contentEnd = contentStart + size * copies;
  const start = Math.min(contentStart - SCROLL_PAD, 0);
  const end = Math.max(contentEnd + SCROLL_PAD, visible);
  const total = end - start;
  const pos = -start;                               // 0 = ganz links/oben
  const cut = contentStart < -0.5 || contentEnd > visible + 0.5;
  return { visible, total, pos, max: Math.max(0, total - visible), cut };
}
function setScrollPos(axis, pos) {
  const m = scrollMetrics(axis);
  pos = clamp(pos, 0, m.max);
  const shift = Math.round(m.pos - pos);            // Inhalt um so viel verschieben
  if (axis === 'x') view.ox += shift; else view.oy += shift;
  requestRender();
}
function updateScrollbars() {
  for (const sb of Object.values(scrollbars)) {
    const m = scrollMetrics(sb.axis);
    const show = m.cut && m.max > 1;
    sb.el.hidden = !show;
    if (!show) continue;
    const track = sb.axis === 'x' ? sb.el.clientWidth : sb.el.clientHeight;
    const len = Math.max(28, track * m.visible / m.total);
    const at = clamp(m.pos / m.max, 0, 1) * (track - len);
    const thumb = sb.el.firstElementChild;
    if (sb.axis === 'x') { thumb.style.width = len + 'px'; thumb.style.left = at + 'px'; }
    else { thumb.style.height = len + 'px'; thumb.style.top = at + 'px'; }
    sb.track = track; sb.len = len;
  }
}
for (const sb of Object.values(scrollbars)) {
  const thumb = sb.el.firstElementChild;
  const coord = (e) => (sb.axis === 'x' ? e.clientX : e.clientY);
  thumb.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    thumb.setPointerCapture(e.pointerId);
    thumb.classList.add('dragging');
    let last = coord(e);
    const move = (ev) => {
      // schrittweise: der Scrollbereich ändert sich beim Verschieben mit, deshalb immer vom aktuellen Stand aus
      const m = scrollMetrics(sb.axis);
      const d = coord(ev) - last; last = coord(ev);
      setScrollPos(sb.axis, m.pos + d * m.total / Math.max(1, sb.track));
    };
    const up = () => {
      thumb.classList.remove('dragging');
      thumb.removeEventListener('pointermove', move);
      thumb.removeEventListener('pointerup', up);
      thumb.removeEventListener('pointercancel', up);
    };
    thumb.addEventListener('pointermove', move);
    thumb.addEventListener('pointerup', up);
    thumb.addEventListener('pointercancel', up);
  });
  // Klick in die Leiste blättert eine Seite in diese Richtung
  sb.el.addEventListener('pointerdown', (e) => {
    if (e.target !== sb.el) return;
    const r = thumb.getBoundingClientRect();
    const before = sb.axis === 'x' ? e.clientX < r.left : e.clientY < r.top;
    const m = scrollMetrics(sb.axis);
    setScrollPos(sb.axis, m.pos + (before ? -1 : 1) * m.visible * 0.85);
  });
}

let selPathCache = { key: null, path: null };
function selectionSegments() {
  // Liefert Kanten der Maske (in Sprite-Koordinaten)
  let mask, mw, mh, ox, oy;
  if (float) { mask = float.mask; mw = float.w; mh = float.h; ox = float.x; oy = float.y; }
  else if (sel) { mask = sel.mask; mw = doc.w; mh = doc.h; ox = 0; oy = 0; }
  else return null;
  const key = mask;
  if (selPathCache.key !== key) {
    const segs = [];
    const at = (x, y) => x >= 0 && y >= 0 && x < mw && y < mh && mask[y * mw + x];
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      if (!mask[y * mw + x]) continue;
      if (!at(x, y - 1)) segs.push(x, y, x + 1, y);
      if (!at(x, y + 1)) segs.push(x, y + 1, x + 1, y + 1);
      if (!at(x - 1, y)) segs.push(x, y, x, y + 1);
      if (!at(x + 1, y)) segs.push(x + 1, y, x + 1, y + 1);
    }
    selPathCache = { key, segs };
  }
  return { segs: selPathCache.segs, ox, oy };
}
function drawSelectionOutline() {
  const s = selectionSegments();
  if (!s) return;
  const z = view.zoom;
  ctx.beginPath();
  const { segs, ox, oy } = s;
  for (let i = 0; i < segs.length; i += 4) {
    ctx.moveTo(Math.round(view.ox + (segs[i] + ox) * z) + 0.5, Math.round(view.oy + (segs[i + 1] + oy) * z) + 0.5);
    ctx.lineTo(Math.round(view.ox + (segs[i + 2] + ox) * z) + 0.5, Math.round(view.oy + (segs[i + 3] + oy) * z) + 0.5);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#000';
  ctx.setLineDash([]);
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = -antsOffset;
  ctx.stroke();
  ctx.setLineDash([]);
}
setInterval(() => { if (sel || float) { antsOffset = (antsOffset + 1) % 8; requestRender(); } }, 90);

/* ---------- Ansicht ---------- */
// Unter 100 % (seit 1.9.3): große Bilder (z. B. 960 × 859) passen komplett aufs Fenster
const ZOOMS = [0.25, 0.5, 0.75, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64, 80];
function setZoom(z, cx, cy) {
  z = clamp(z, ZOOMS[0], ZOOMS[ZOOMS.length - 1]);
  if (cx === undefined) { cx = stage.clientWidth / 2; cy = stage.clientHeight / 2; }
  const sx = (cx - view.ox) / view.zoom, sy = (cy - view.oy) / view.zoom;
  view.zoom = z;
  view.ox = Math.round(cx - sx * z);
  view.oy = Math.round(cy - sy * z);
  showZoom(z);
  requestRender();
}
// Zoom oben an der Zeichenfläche und unten in der Infoleiste anzeigen
function showZoom(z) {
  const txt = Math.round(z * 100) + '%';
  $('#zoom-label').textContent = txt;
  $('#status-zoom').textContent = 'Zoom ' + txt;
}
function zoomStep(dir, cx, cy) {
  let i = ZOOMS.findIndex((z) => z >= view.zoom);
  if (i < 0) i = ZOOMS.length - 1;
  if (ZOOMS[i] !== view.zoom && dir < 0) i++;
  setZoom(ZOOMS[clamp(i + dir, 0, ZOOMS.length - 1)], cx, cy);
}
function zoomFit() {
  const pad = 60;
  const sw = stage.clientWidth - pad, sh = stage.clientHeight - pad;
  let z = ZOOMS[0];
  for (const cand of ZOOMS) if (doc.w * cand <= sw && doc.h * cand <= sh) z = cand;
  view.zoom = z;
  view.ox = Math.round((stage.clientWidth - doc.w * z) / 2);
  view.oy = Math.round((stage.clientHeight - doc.h * z) / 2);
  showZoom(z);
  requestRender();
}

/* ---------- Pixel-Zugriff ---------- */
function inSel(x, y) { return !sel || sel.mask[y * doc.w + x] === 1; }
function wrapXY(x, y) {
  if (settings.tile) { x = ((x % doc.w) + doc.w) % doc.w; y = ((y % doc.h) + doc.h) % doc.h; }
  return [x, y];
}
function setPx(buf, x, y, color, rec) {
  [x, y] = wrapXY(x, y);
  if (x < 0 || y < 0 || x >= doc.w || y >= doc.h || !inSel(x, y)) return;
  const i = y * doc.w + x;
  if (buf[i] === color) return;
  if (rec) rec.push(i, buf[i]);
  buf[i] = color;
}
function mirrorPoints(x, y) {
  const pts = [[x, y]];
  // Spiegeln nur bei Werkzeugen, die den Schalter zeigen – sonst würde z. B. der Radierer unsichtbar gespiegelt
  if (!(TOOL_OPTIONS[activeTool()] || []).includes('mirror')) return pts;
  const mx = doc.w - 1 - x, my = doc.h - 1 - y;
  if (settings.mirrorX) pts.push([mx, y]);
  if (settings.mirrorY) pts.push([x, my]);
  if (settings.mirrorX && settings.mirrorY) pts.push([mx, my]);
  return pts;
}
function stamp(buf, x, y, colorFn, rec) {
  const s = settings.size, o = Math.floor((s - 1) / 2);
  for (const [px, py] of mirrorPoints(x, y)) {
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
      const tx = px - o + dx, ty = py - o + dy;
      setPx(buf, tx, ty, colorFn(tx, ty), rec);
    }
  }
}
/** Ersetzen-Pinsel: nur Pixel mit der Startfarbe bekommen die neue Farbe, alles andere bleibt */
function replaceAt(d, x, y) {
  if (d.from === d.to) return;
  stamp(d.buf, x, y, (tx, ty) => {
    const [wx, wy] = wrapXY(tx, ty);
    if (wx < 0 || wy < 0 || wx >= doc.w || wy >= doc.h) return 0;
    const cur2 = d.buf[wy * doc.w + wx];
    return cur2 === d.from ? d.to : cur2;
  });
}
function bresenham(x0, y0, x1, y1, cb) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    cb(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function getComposedPixel(x, y) {
  [x, y] = wrapXY(x, y);
  if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) return null;
  const i = y * doc.w + x;
  if (curBuf()[i] >>> 24) return curBuf()[i];
  for (let l = doc.layers.length - 1; l >= 0; l--) {
    const L = doc.layers[l];
    if (L.visible && L.frames[cur.frame][i] >>> 24) return L.frames[cur.frame][i];
  }
  return 0;
}

/* ---------- Werkzeuge ---------- */
let drag = null;
let isPanning = false;
let spaceDown = false, altDown = false, shiftDown = false;

function activeTool() {
  if (spaceDown) return 'hand';
  if (altDown && ['pen', 'eraser', 'bucket', 'dither', 'line', 'rect', 'ellipse', 'gradient', 'spray', 'replace'].includes(settings.tool)) return 'picker';
  return settings.tool;
}

function spritePos(e) {
  const r = canvas.getBoundingClientRect();
  const fx = (e.clientX - r.left - view.ox) / view.zoom;
  const fy = (e.clientY - r.top - view.oy) / view.zoom;
  return { x: Math.floor(fx), y: Math.floor(fy), fx, fy };
}

function onPointerDown(e) {
  if (e.button === 1 || activeTool() === 'hand') {
    isPanning = true;
    drag = { pan: true, sx: e.clientX, sy: e.clientY, ox: view.ox, oy: view.oy };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = CURSORS.grabbing;
    return;
  }
  if (e.button !== 0 && e.button !== 2) return;
  closeMenus();
  canvas.setPointerCapture(e.pointerId);
  const p = spritePos(e);
  const right = e.button === 2;
  const tool = activeTool();
  const color = right ? settings.secondary : settings.primary;

  // Eck-Anfasser der Auswahl: Größe ändern (½ · 1 · 2× · 3× · 4×)
  const hd = e.button === 0 && handleAt(e);
  if (hd && ensureScaleBase() && float.base) {
    drag = { tool: 'scale', h: hd, x0: float.x, y0: float.y, x1: float.x + float.w, y1: float.y + float.h };
    if (settings.tool !== 'move') setTool('move');
    requestRender();
    return;
  }
  // Text-Werkzeug: in den eingefügten Text klicken = verschieben
  const onFloat = float && p.x >= float.x && p.y >= float.y && p.x < float.x + float.w && p.y < float.y + float.h;
  if (tool === 'text' && onFloat) {
    drag = { tool: 'move', start: p, fx: float.x, fy: float.y };
    requestRender();
    return;
  }
  if (tool !== 'move' && tool !== 'picker') commitFloat(false);

  switch (tool) {
    case 'gradient': {
      const region = gradientRegion(p.x, p.y);
      if (!region) break;
      pushUndo();
      const c0 = right ? settings.secondary : settings.primary, c1 = right ? settings.primary : settings.secondary;
      addRecent(c0);
      drag = { tool, start: p, end: p, buf: curBuf(), backup: curBuf().slice(), region, c0, c1 };
      applyGradient(drag, e.shiftKey);
      break;
    }
    case 'spray': {
      pushUndo();
      addRecent(color);
      const d = { tool, color, pos: p, buf: curBuf(), last: 0 };
      drag = d;
      sprayAt(d);
      d.timer = setInterval(() => { if (drag !== d) return; sprayAt(d); requestRender(); scheduleUI(); }, 60);
      break;
    }
    case 'text':
      textDialog(p);
      break;
    case 'replace': {
      // Ersetzen-Pinsel: übermalt nur die Farbe, auf die zuerst geklickt wurde
      const [qx, qy] = wrapXY(p.x, p.y);
      if (qx < 0 || qy < 0 || qx >= doc.w || qy >= doc.h) break;
      pushUndo();
      addRecent(color);
      drag = { tool, from: curBuf()[qy * doc.w + qx], to: color, last: p, buf: curBuf() };
      replaceAt(drag, p.x, p.y);
      break;
    }
    case 'pen':
    case 'eraser': {
      pushUndo();
      const c = tool === 'eraser' ? 0 : color;
      if (tool === 'pen') addRecent(c);
      drag = { tool, color: c, last: p, pts: [], buf: curBuf() };
      plotPP(drag, p.x, p.y);
      break;
    }
    case 'dither': {
      pushUndo();
      const a = right ? settings.secondary : settings.primary, b = right ? settings.primary : settings.secondary;
      drag = { tool, last: p, buf: curBuf(), fn: (x, y) => (((x + y) & 1) ? b : a) };
      stamp(drag.buf, p.x, p.y, drag.fn);
      break;
    }
    case 'shade': {
      pushUndo();
      drag = { tool, last: p, buf: curBuf(), done: new Set(), darken: right || e.shiftKey };
      shadeAt(drag, p.x, p.y);
      break;
    }
    case 'bucket':
      pushUndo();
      addRecent(color);
      floodFill(curBuf(), p.x, p.y, color, settings.contiguous && !e.shiftKey);
      afterPaint();
      break;
    case 'picker': {
      const c = getComposedPixel(p.x, p.y);
      if (c !== null) { right ? (settings.secondary = c) : (settings.primary = c); updateColorUI(); }
      drag = { tool: 'picker', right };
      break;
    }
    case 'line':
    case 'rect':
    case 'ellipse':
      pushUndo();
      addRecent(color);
      drag = { tool, color, start: p, buf: curBuf(), backup: curBuf().slice() };
      drawShape(p, e.shiftKey);
      break;
    case 'select':
      drag = { tool, start: p, add: e.shiftKey, sub: e.ctrlKey, moved: false };
      break;
    case 'wand':
      magicWand(p.x, p.y, e.shiftKey, e.ctrlKey);
      break;
    case 'move':
      if (!float) liftSelection();
      drag = { tool, start: p, fx: float.x, fy: float.y };
      break;
  }
  requestRender();
}

function onPointerMove(e) {
  const p = spritePos(e);
  const inside = p.x >= 0 && p.y >= 0 && p.x < doc.w && p.y < doc.h;
  hover = settings.tile ? (() => { const [x, y] = wrapXY(p.x, p.y); return { x: p.x, y: p.y, wx: x, wy: y }; })() : (inside ? { x: p.x, y: p.y } : null);
  updateStatusPos(p);

  if (!drag) {
    const hd = handleAt(e);
    const want = !hd ? '' : hd[0] === 0.5 ? 'ns-resize' : hd[1] === 0.5 ? 'ew-resize' : (hd[0] === hd[1] ? 'nwse-resize' : 'nesw-resize');
    if (want !== (canvas.dataset.hcur || '')) { canvas.dataset.hcur = want; if (want) canvas.style.cursor = want; else updateCursor(); }
    requestRender(); return;
  }
  if (drag.pan) {
    view.ox = drag.ox + (e.clientX - drag.sx);
    view.oy = drag.oy + (e.clientY - drag.sy);
    requestRender();
    return;
  }
  // Zwischenpunkte für schnelle Bewegungen nutzen
  const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of (events.length ? events : [e])) {
    const q = spritePos(ev);
    handleDragPoint(q, ev);
  }
  requestRender();
  scheduleUI();
}

function handleDragPoint(p, e) {
  switch (drag.tool) {
    case 'gradient':
      drag.end = p;
      applyGradient(drag, e.shiftKey);
      break;
    case 'spray':
      drag.pos = p;
      if (performance.now() - drag.last > 30) sprayAt(drag);
      break;
    case 'pen':
    case 'eraser':
      bresenham(drag.last.x, drag.last.y, p.x, p.y, (x, y) => plotPP(drag, x, y));
      drag.last = p;
      break;
    case 'dither':
      bresenham(drag.last.x, drag.last.y, p.x, p.y, (x, y) => stamp(drag.buf, x, y, drag.fn));
      drag.last = p;
      break;
    case 'replace':
      bresenham(drag.last.x, drag.last.y, p.x, p.y, (x, y) => replaceAt(drag, x, y));
      drag.last = p;
      break;
    case 'shade':
      bresenham(drag.last.x, drag.last.y, p.x, p.y, (x, y) => shadeAt(drag, x, y));
      drag.last = p;
      break;
    case 'picker': {
      const c = getComposedPixel(p.x, p.y);
      if (c !== null) { drag.right ? (settings.secondary = c) : (settings.primary = c); updateColorUI(); }
      break;
    }
    case 'line':
    case 'rect':
    case 'ellipse':
      drawShape(p, e.shiftKey);
      break;
    case 'select': {
      const r = normRect(drag.start, p);
      drag.selRect = r;
      drag.moved = true;
      break;
    }
    case 'move':
      float.x = drag.fx + (p.x - drag.start.x);
      float.y = drag.fy + (p.y - drag.start.y);
      break;
    case 'scale': {
      // Anfasser ziehen: Größe in Pixel-Schritten, die gegenüberliegende Seite bleibt stehen
      const [cx, cy] = drag.h, d = drag;
      let x = d.x0, y = d.y0, nw = d.x1 - d.x0, nh = d.y1 - d.y0;
      if (cx === 1) nw = Math.max(1, Math.round(p.fx) - d.x0);
      if (cx === 0) { nw = Math.max(1, d.x1 - Math.round(p.fx)); x = d.x1 - nw; }
      if (cy === 1) nh = Math.max(1, Math.round(p.fy) - d.y0);
      if (cy === 0) { nh = Math.max(1, d.y1 - Math.round(p.fy)); y = d.y1 - nh; }
      setFloatSmart(nw, nh, x, y);
      break;
    }
  }
}

function onPointerUp(e) {
  if (!drag) return;
  if (drag.timer) clearInterval(drag.timer);
  if (drag.pan) {
    isPanning = false;
    updateCursor();
  } else if (drag.tool === 'select') {
    if (!drag.moved) {
      if (!drag.add) sel = null;
    } else {
      const r = clipRect(drag.selRect);
      if (r) {
        const mask = (drag.add || drag.sub) && sel ? sel.mask.slice() : new Uint8Array(doc.w * doc.h);
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) mask[y * doc.w + x] = drag.sub ? 0 : 1;
        setSelection(mask);
      }
    }
  } else if (drag.tool === 'picker' || drag.tool === 'scale') {
    // nichts
  } else if (drag.tool !== 'move') {
    afterPaint();
  }
  drag = null;
  requestRender();
  scheduleUI(true);
}

function normRect(a, b) {
  const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y);
  return { x: x0, y: y0, w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
}
function clipRect(r) {
  const x0 = clamp(r.x, 0, doc.w), y0 = clamp(r.y, 0, doc.h);
  const x1 = clamp(r.x + r.w, 0, doc.w), y1 = clamp(r.y + r.h, 0, doc.h);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function plotPP(d, x, y) {
  const last = d.pts[d.pts.length - 1];
  if (last && last.x === x && last.y === y) return;
  const rec = [];
  stamp(d.buf, x, y, () => d.color, rec);
  d.pts.push({ x, y, rec });
  if (settings.pixelPerfect && settings.size === 1 && d.pts.length >= 3) {
    const n = d.pts.length;
    const a = d.pts[n - 3], b = d.pts[n - 2], c = d.pts[n - 1];
    if (Math.abs(a.x - c.x) === 1 && Math.abs(a.y - c.y) === 1 &&
        (b.x === a.x || b.y === a.y) && (b.x === c.x || b.y === c.y)) {
      for (let i = b.rec.length - 2; i >= 0; i -= 2) d.buf[b.rec[i]] = b.rec[i + 1];
      d.pts.splice(n - 2, 1);
    }
  }
  if (d.pts.length > 4) d.pts.splice(0, d.pts.length - 4);
}

function shadeAt(d, x, y) {
  const amt = (d.darken ? -1 : 1) * settings.shade / 100;
  const s = settings.size, o = Math.floor((s - 1) / 2);
  for (const [px, py] of mirrorPoints(x, y)) {
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
      let [tx, ty] = wrapXY(px - o + dx, py - o + dy);
      if (tx < 0 || ty < 0 || tx >= doc.w || ty >= doc.h || !inSel(tx, ty)) continue;
      const i = ty * doc.w + tx;
      if (d.done.has(i)) continue;
      d.done.add(i);
      const [r, g, b, a] = unpack(d.buf[i]);
      if (!a) continue;
      const [hh, ss, ll] = rgbToHsl(r, g, b);
      const [nr, ng, nb] = hslToRgb(hh, ss, clamp(ll + amt, 0, 1));
      d.buf[i] = pack(nr, ng, nb, a);
    }
  }
}

function drawShape(p, constrain) {
  const d = drag;
  d.buf.set(d.backup);
  let { x: x0, y: y0 } = d.start;
  let x1 = p.x, y1 = p.y;
  if (constrain) {
    const dx = x1 - x0, dy = y1 - y0;
    if (d.tool === 'line') {
      const adx = Math.abs(dx), ady = Math.abs(dy);
      if (adx > ady * 2) y1 = y0;
      else if (ady > adx * 2) x1 = x0;
      else { const m = Math.max(adx, ady); x1 = x0 + Math.sign(dx) * m; y1 = y0 + Math.sign(dy) * m; }
    } else {
      const m = Math.max(Math.abs(dx), Math.abs(dy));
      x1 = x0 + (dx < 0 ? -m : m); y1 = y0 + (dy < 0 ? -m : m);
    }
  }
  const col = () => d.color;
  const put = (x, y) => stamp(d.buf, x, y, col);
  if (d.tool === 'line') {
    bresenham(x0, y0, x1, y1, put);
    return;
  }
  const L = Math.min(x0, x1), R = Math.max(x0, x1), T = Math.min(y0, y1), B = Math.max(y0, y1);
  if (d.tool === 'rect') {
    for (let y = T; y <= B; y++) for (let x = L; x <= R; x++) {
      const edge = x === L || x === R || y === T || y === B;
      if (settings.filled || edge) (edge ? put : (xx, yy) => setPxMirror(d.buf, xx, yy, d.color))(x, y);
    }
    return;
  }
  // Ellipse
  const cx = (L + R + 1) / 2, cy = (T + B + 1) / 2, rx = (R - L + 1) / 2, ry = (B - T + 1) / 2;
  const inside = (x, y) => {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
    return nx * nx + ny * ny <= 1.0001;
  };
  for (let y = T; y <= B; y++) for (let x = L; x <= R; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (edge) put(x, y);
    else if (settings.filled) setPxMirror(d.buf, x, y, d.color);
  }
}
function setPxMirror(buf, x, y, color) {
  for (const [px, py] of mirrorPoints(x, y)) setPx(buf, px, py, color);
}

/* ---------- Verlauf ---------- */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Bereich für den Verlauf: die Auswahl – oder wie beim Füllen alle Pixel mit der Farbe unter dem Startpunkt. */
function gradientRegion(x, y) {
  [x, y] = wrapXY(x, y);
  const { w, h } = doc;
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  const out = [];
  if (sel) {
    for (let i = 0; i < sel.mask.length; i++) if (sel.mask[i]) out.push(i);
    return out.length ? Int32Array.from(out) : null;
  }
  const buf = curBuf();
  const target = buf[y * w + x];
  if (!settings.contiguous) {
    for (let i = 0; i < buf.length; i++) if (buf[i] === target) out.push(i);
    return Int32Array.from(out);
  }
  const seen = new Uint8Array(w * h);
  const stack = [y * w + x];
  while (stack.length) {
    const i = stack.pop();
    if (seen[i]) continue;
    seen[i] = 1;
    if (buf[i] !== target) continue;
    out.push(i);
    const px = i % w, py = (i / w) | 0;
    if (px > 0) stack.push(i - 1);
    if (px < w - 1) stack.push(i + 1);
    if (py > 0) stack.push(i - w);
    if (py < h - 1) stack.push(i + w);
  }
  return Int32Array.from(out);
}
/** Mischt zwei Farben (f = 0 → a, f = 1 → b). Transparente Farben übernehmen den Farbton der anderen. */
function mixColor(a, b, f) {
  const A = unpack(a), B = unpack(b);
  if (!A[3]) { A[0] = B[0]; A[1] = B[1]; A[2] = B[2]; }
  if (!B[3]) { B[0] = A[0]; B[1] = A[1]; B[2] = A[2]; }
  const m = (i) => Math.round(A[i] + (B[i] - A[i]) * f);
  const alpha = m(3);
  return alpha ? pack(m(0), m(1), m(2), alpha) : 0;
}
function applyGradient(d, constrain) {
  d.buf.set(d.backup);
  const { w } = doc;
  let ex = d.end.x, ey = d.end.y;
  if (constrain) { // in 45°-Schritten einrasten
    const dx = ex - d.start.x, dy = ey - d.start.y, adx = Math.abs(dx), ady = Math.abs(dy);
    if (adx > ady * 2) ey = d.start.y;
    else if (ady > adx * 2) ex = d.start.x;
    else { const m = Math.max(adx, ady); ex = d.start.x + Math.sign(dx) * m; ey = d.start.y + Math.sign(dy) * m; }
  }
  d.endSnap = { x: ex, y: ey };
  const dx = ex - d.start.x, dy = ey - d.start.y, len2 = dx * dx + dy * dy;
  const n = clamp(settings.gradSteps | 0, 2, 16);
  const colors = Array.from({ length: n }, (_, k) => mixColor(d.c0, d.c1, k / (n - 1)));
  for (const i of d.region) {
    const x = i % w, y = (i / w) | 0;
    const tt = len2 ? clamp(((x - d.start.x) * dx + (y - d.start.y) * dy) / len2, 0, 1) : 0;
    const level = tt * (n - 1);
    let k;
    if (settings.gradDither) {
      const base = Math.floor(level);
      k = level - base > (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? base + 1 : base;
    } else k = Math.round(level);
    d.buf[i] = colors[clamp(k, 0, n - 1)];
  }
}

/* ---------- Sprühdose ---------- */
const sprayRadius = () => 2 + settings.size * 1.5;
function sprayAt(d) {
  d.last = performance.now();
  const r = sprayRadius();
  const n = clamp(settings.sprayDensity | 0, 1, 40);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
    const x = Math.floor(d.pos.x + 0.5 + Math.cos(a) * rr), y = Math.floor(d.pos.y + 0.5 + Math.sin(a) * rr);
    for (const [px, py] of mirrorPoints(x, y)) setPx(d.buf, px, py, d.color);
  }
}

/* ---------- Text (Pixel-Schrift, 5 px hoch) ---------- */
const FONT = {
  A: '.#./#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '.##/#../#../#../.##', D: '##./#.#/#.#/#.#/##.',
  E: '###/#../##./#../###', F: '###/#../##./#../#..', G: '.##/#../#.#/#.#/.##', H: '#.#/#.#/###/#.#/#.#',
  I: '###/.#./.#./.#./###', J: '..#/..#/..#/#.#/.#.', K: '#.#/#.#/##./#.#/#.#', L: '#../#../#../#../###',
  M: '#...#/##.##/#.#.#/#...#/#...#', N: '#..#/##.#/#.##/#..#/#..#', O: '.#./#.#/#.#/#.#/.#.', P: '##./#.#/##./#../#..',
  Q: '.#./#.#/#.#/##./.##', R: '##./#.#/##./#.#/#.#', S: '.##/#../.#./..#/##.', T: '###/.#./.#./.#./.#.',
  U: '#.#/#.#/#.#/#.#/###', V: '#.#/#.#/#.#/#.#/.#.', W: '#...#/#...#/#.#.#/##.##/#...#', X: '#.#/#.#/.#./#.#/#.#',
  Y: '#.#/#.#/.#./.#./.#.', Z: '###/..#/.#./#../###',
  0: '###/#.#/#.#/#.#/###', 1: '.#./##./.#./.#./###', 2: '##./..#/.#./#../###', 3: '##./..#/.#./..#/##.',
  4: '#.#/#.#/###/..#/..#', 5: '###/#../##./..#/##.', 6: '.##/#../###/#.#/###', 7: '###/..#/.#./.#./.#.',
  8: '###/#.#/###/#.#/###', 9: '###/#.#/###/..#/##.',
  ' ': '.../.../.../.../...', '.': '././././#', ',': './././#/#', '!': '#/#/#/./#', '?': '##./..#/.#./.../.#.',
  ':': './#/./#/.', ';': './#/./#/#', '-': '.../.../###/.../...', '+': '.../.#./###/.#./...', '=': '.../###/.../###/...',
  '/': '..#/..#/.#./#../#..', '(': '.#/#./#./#./.#', ')': '#./.#/.#/.#/#.', "'": '#/#/././.', '"': '#.#/#.#/.../.../...',
  '*': '.../#.#/.#./#.#/...', '_': '.../.../.../.../###', '%': '#.#/..#/.#./#../#.#', '<': '..#/.#./#../.#./..#',
  '>': '#../.#./..#/.#./#..', '#': '#.#/###/#.#/###/#.#', '&': '.#./#.#/.#./#.#/.##', '@': '.#./#.#/###/#../.##',
};
const UMLAUT = { 'Ä': 'A', 'Ö': 'O', 'Ü': 'U' };
function textPixels(text, spacing, color, scale = 1) {
  const lines = text.toUpperCase().replace(/ß/g, 'SS').replace(/\r/g, '').split('\n');
  const glyphs = (ch) => {
    const base = UMLAUT[ch] || ch;
    const g = (FONT[base] || FONT['?']).split('/');
    return { rows: g, w: Math.max(...g.map((r) => r.length)), dots: !!UMLAUT[ch] };
  };
  const pts = [];
  let maxW = 0;
  lines.forEach((line, li) => {
    let x = 0;
    const top = li * 8 + 2; // 2 Reihen Platz für Umlaut-Punkte
    for (const ch of line) {
      const g = glyphs(ch);
      g.rows.forEach((row, ry) => [...row].forEach((c, rx) => { if (c === '#') pts.push([x + rx, top + ry]); }));
      if (g.dots) { pts.push([x, top - 2]); pts.push([x + g.w - 1, top - 2]); }
      x += g.w + spacing;
    }
    maxW = Math.max(maxW, x - spacing);
  });
  if (!pts.length) return null;
  const minX = Math.min(...pts.map((q) => q[0])), minY = Math.min(...pts.map((q) => q[1]));
  const maxX = Math.max(...pts.map((q) => q[0])), maxY = Math.max(...pts.map((q) => q[1]));
  // Schriftgröße: jeder Schrift-Pixel wird zu einem Block aus scale × scale Pixeln
  const w = (maxX - minX + 1) * scale, h = (maxY - minY + 1) * scale;
  if (w * h > 4096 * 4096) return null;
  const data = new Uint32Array(w * h), mask = new Uint8Array(w * h);
  for (const [x, y] of pts) {
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      const i = ((y - minY) * scale + dy) * w + (x - minX) * scale + dx;
      data[i] = color; mask[i] = 1;
    }
  }
  return { data, mask, w, h };
}
let lastText = '';
let lastTextSpacing = 1;
let lastTextScale = 2;
const TEXT_SCALES = [1, 2, 3, 4, 5, 6, 8, 10];
async function textDialog(p) {
  const body = el(`<div class="field"><label>Text</label><textarea id="tx" rows="3" maxlength="400" spellcheck="false"></textarea></div>
    <div class="field-row">
      <div class="field"><label>Schriftgröße</label><select id="tsc">${TEXT_SCALES.map((s) => `<option value="${s}">${s}× – ${5 * s} px</option>`).join('')}</select></div>
      <div class="field"><label>Zeichenabstand</label><select id="tsp"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></div>
    </div>
    <p class="hint">Großbuchstaben, Ziffern, Umlaute und einfache Satzzeichen · Enter = neue Zeile · Farbe: Primärfarbe</p>
    <p class="hint">Schriftgröße = Höhe der Buchstaben im Bild · Zeichenabstand wächst mit der Schriftgröße · Kleinbuchstaben werden als Großbuchstaben gezeichnet.</p>`);
  body.querySelector('#tx').value = lastText;
  body.querySelector('#tsp').value = String(lastTextSpacing);
  body.querySelector('#tsc').value = String(lastTextScale);
  const ok = await modal({ title: 'Text einfügen', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Einfügen', value: true, primary: true }] });
  if (!ok) return;
  lastText = body.querySelector('#tx').value;
  lastTextSpacing = parseInt(body.querySelector('#tsp').value) || 0;
  lastTextScale = parseInt(body.querySelector('#tsc').value) || 1;
  const px = textPixels(lastText, lastTextSpacing, settings.primary, lastTextScale);
  if (!px) return;
  commitFloat(false);
  pushUndo();
  addRecent(settings.primary);
  float = { ...px, x: p.x, y: p.y, text: true }; // Text: nach dem Festsetzen keine Auswahl übrig lassen
  sel = null;
  requestRender();
  scheduleUI(true);
  toast('Text eingefügt – mit der Maus verschieben, Enter setzt ihn fest');
}

/* ---------- Füll-Vorschau (seit 1.9.4) ----------
   Mit dem Füll-Eimer über dem Bild: die Fläche, die ein Klick füllen würde, wird lila hervorgehoben –
   so sieht man vorher, ob sie z. B. über ein einzelnes Pixel an der Tür mit anderen Bereichen zusammenhängt.
   Berücksichtigt „Zusammenhängend“, Umschalt (= alle Pixel der Farbe) und die Auswahl. Die Fläche wird nur neu
   berechnet, wenn der Mauszeiger sie verlässt oder sich am Bild etwas ändert. */
const fillPrev = { key: null, mask: null, canvas: document.createElement('canvas') };
function fillRegion(buf, x, y, contiguous) {
  const { w, h } = doc, mask = new Uint8Array(w * h), target = buf[y * w + x];
  if (!contiguous) { for (let i = 0; i < buf.length; i++) if (buf[i] === target && (!sel || sel.mask[i])) mask[i] = 1; return mask; }
  const stack = [y * w + x];
  while (stack.length) {
    const i = stack.pop();
    if (mask[i] || buf[i] !== target || (sel && !sel.mask[i])) continue;
    mask[i] = 1;
    const px = i % w;
    if (px > 0) stack.push(i - 1);
    if (px < w - 1) stack.push(i + 1);
    if (i >= w) stack.push(i - w);
    if (i < w * (h - 1)) stack.push(i + w);
  }
  return mask;
}
function drawFillPreview() {
  if (settings.fillPreview === false || activeTool() !== 'bucket' || drag || !hover || float) return;
  const x = hover.wx ?? hover.x, y = hover.wy ?? hover.y;
  if (x < 0 || y < 0 || x >= doc.w || y >= doc.h || !inSel(x, y)) return;
  const contiguous = settings.contiguous && !shiftDown;
  const key = [doc.w, doc.h, cur.layer, cur.frame, contiguous, sel ? 1 : 0, curTabId].join(',');
  const i = y * doc.w + x;
  if (fillPrev.key !== key || !fillPrev.mask || !fillPrev.mask[i]) {
    fillPrev.mask = fillRegion(curBuf(), x, y, contiguous);
    fillPrev.key = key;
    const c = fillPrev.canvas; c.width = doc.w; c.height = doc.h;
    const img = c.getContext('2d').createImageData(doc.w, doc.h), d = new Uint32Array(img.data.buffer);
    const col = pack(124, 92, 255, 120);
    for (let k = 0; k < d.length; k++) if (fillPrev.mask[k]) d[k] = col;
    c.getContext('2d').putImageData(img, 0, 0);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fillPrev.canvas, view.ox, view.oy, doc.w * view.zoom, doc.h * view.zoom);
}
function floodFill(buf, x, y, color, contiguous) {
  if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) return;
  const { w, h } = doc;
  const target = buf[y * w + x];
  if (target === color) return;
  if (!contiguous) {
    for (let i = 0; i < buf.length; i++) if (buf[i] === target && (!sel || sel.mask[i])) buf[i] = color;
    return;
  }
  const stack = [y * w + x];
  const seen = new Uint8Array(w * h);
  while (stack.length) {
    const i = stack.pop();
    if (seen[i]) continue;
    seen[i] = 1;
    if (buf[i] !== target || (sel && !sel.mask[i])) continue;
    buf[i] = color;
    const px = i % w, py = (i / w) | 0;
    if (px > 0) stack.push(i - 1);
    if (px < w - 1) stack.push(i + 1);
    if (py > 0) stack.push(i - w);
    if (py < h - 1) stack.push(i + w);
  }
}

function magicWand(x, y, add, sub) {
  commitFloat(false);
  if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) { if (!add) setSelection(null); return; }
  const buf = curBuf(), { w, h } = doc;
  const target = buf[y * w + x];
  const mask = (add || sub) && sel ? sel.mask.slice() : new Uint8Array(w * h);
  const val = sub ? 0 : 1;
  if (!settings.contiguous) {
    for (let i = 0; i < buf.length; i++) if (buf[i] === target) mask[i] = val;
  } else {
    const seen = new Uint8Array(w * h);
    const stack = [y * w + x];
    while (stack.length) {
      const i = stack.pop();
      if (seen[i] || buf[i] !== target) continue;
      seen[i] = 1; mask[i] = val;
      const px = i % w, py = (i / w) | 0;
      if (px > 0) stack.push(i - 1);
      if (px < w - 1) stack.push(i + 1);
      if (py > 0) stack.push(i - w);
      if (py < h - 1) stack.push(i + w);
    }
  }
  setSelection(mask);
}

function setSelection(mask) {
  if (mask && !mask.some((v) => v)) mask = null;
  sel = mask ? { mask } : null;
  fillPrev.key = null;
  requestRender();
}

/* ---------- Schwebende Auswahl (Verschieben, Einfügen) ---------- */
function selBounds(mask, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function extract(buf, mask) {
  const { w, h } = doc;
  const m = mask || new Uint8Array(w * h).fill(1);
  const b = selBounds(m, w, h);
  if (!b) return null;
  const data = new Uint32Array(b.w * b.h), fm = new Uint8Array(b.w * b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const si = (b.y + y) * w + b.x + x;
    if (m[si]) { data[y * b.w + x] = buf[si]; fm[y * b.w + x] = 1; }
  }
  return { data, mask: fm, w: b.w, h: b.h, x: b.x, y: b.y };
}
function liftSelection() {
  pushUndo();
  const buf = curBuf();
  float = extract(buf, sel ? sel.mask : null);
  if (!float) { float = { data: new Uint32Array(1), mask: new Uint8Array(1), w: 1, h: 1, x: 0, y: 0 }; }
  const m = sel ? sel.mask : null;
  for (let i = 0; i < buf.length; i++) if (!m || m[i]) buf[i] = 0;
  sel = null;
}
function commitFloat(keepSelection = true) {
  if (!float) return;
  if (float.text) keepSelection = false;
  const buf = curBuf(), { w, h } = doc;
  const mask = keepSelection ? new Uint8Array(w * h) : null;
  for (let y = 0; y < float.h; y++) for (let x = 0; x < float.w; x++) {
    const tx = float.x + x, ty = float.y + y;
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
    const fi = y * float.w + x;
    if (!float.mask[fi]) continue;
    if (float.data[fi] >>> 24) buf[ty * w + tx] = float.data[fi];
    if (mask) mask[ty * w + tx] = 1;
  }
  float = null;
  sel = null;
  if (mask) setSelection(mask);
  afterPaint();
}

function copySel() {
  if (float) clipboard = { ...float, data: float.data.slice(), mask: float.mask.slice() };
  else clipboard = extract(curBuf(), sel ? sel.mask : null);
  if (clipboard) toast('Kopiert');
  return !!clipboard;
}
function cutSel() {
  if (!copySel()) return;
  deleteSel();
}
function pasteClip() {
  if (!clipboard) return toast('Zwischenablage ist leer');
  commitFloat(false);
  pushUndo();
  float = { ...clipboard, data: clipboard.data.slice(), mask: clipboard.mask.slice() };
  float.x = clamp(float.x, 0, Math.max(0, doc.w - float.w));
  float.y = clamp(float.y, 0, Math.max(0, doc.h - float.h));
  sel = null;
  setTool('move');
  requestRender();
  scheduleUI(true);
}
function deleteSel() {
  if (float) { float = null; sel = null; afterPaint(); return; }
  pushUndo();
  const buf = curBuf();
  for (let i = 0; i < buf.length; i++) if (!sel || sel.mask[i]) buf[i] = 0;
  afterPaint();
}
function nudge(dx, dy) {
  if (!float) liftSelection();
  float.x += dx; float.y += dy;
  requestRender();
  scheduleUI(true);
}

/* ---------- Bild-Transformationen ---------- */
function transformBuf(buf, w, h, kind) {
  const out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = buf[y * w + x];
    if (kind === 'h') out[y * w + (w - 1 - x)] = v;
    else if (kind === 'v') out[(h - 1 - y) * w + x] = v;
    else if (kind === 'r') out[x * h + (h - 1 - y)] = v; // 90° im Uhrzeigersinn, neue Breite = h
  }
  return out;
}
function transformMask(m, w, h, kind) {
  const u = transformBuf(Uint32Array.from(m), w, h, kind);
  return Uint8Array.from(u);
}
/* ---------- Auswahl skalieren (seit 1.7.0): nur saubere Stufen ½ · 1 · 2× · 3× · 4×, Pixel bleiben scharf ---------- */
const SCALE_STEPS = [0.5, 1, 2, 3, 4];
function scaleBuf(src, w, h, nw, nh, Type) {
  const out = new Type(nw * nh);
  for (let y = 0; y < nh; y++) {
    const sy = Math.min(h - 1, Math.floor((y * h) / nh));
    for (let x = 0; x < nw; x++) out[y * nw + x] = src[sy * w + Math.min(w - 1, Math.floor((x * w) / nw))];
  }
  return out;
}
function ensureScaleBase() {
  if (!float) { if (!sel) return false; liftSelection(); }
  if (!float || float.text) return !!float;
  if (!float.base) float.base = { data: float.data.slice(), mask: float.mask.slice(), w: float.w, h: float.h, scale: 1 };
  return true;
}
/** fix: welcher Punkt bleibt stehen – { x, y, ax, ay } mit ax/ay = 0 (links/oben), 0.5 (Mitte), 1 (rechts/unten) */
function setFloatScale(s, fix) {
  const b = float.base;
  const nw = Math.max(1, Math.round(b.w * s)), nh = Math.max(1, Math.round(b.h * s));
  if (nw > 1024 || nh > 1024) { toast(t('Zu groß – höchstens 1024 × 1024 px')); return false; }
  if (s === b.scale && nw === float.w && nh === float.h) return true;
  float.data = scaleBuf(b.data, b.w, b.h, nw, nh, Uint32Array);
  float.mask = scaleBuf(b.mask, b.w, b.h, nw, nh, Uint8Array);
  float.x = Math.round(fix.x - fix.ax * nw); float.y = Math.round(fix.y - fix.ay * nh);
  float.w = nw; float.h = nh; b.scale = s;
  selPathCache.key = null;
  status(t('Auswahl {s}', { s: s === 0.5 ? '½' : s + '×' }) + ` · ${nw} × ${nh} px`);
  requestRender();
  return true;
}
function stepSelectionScale(dir) {
  if (!ensureScaleBase() || !float.base) return;
  const i = SCALE_STEPS.indexOf(float.base.scale || 1);
  const s = SCALE_STEPS[clamp((i < 0 ? 1 : i) + dir, 0, SCALE_STEPS.length - 1)];
  if (s === float.base.scale) return toast(dir > 0 ? t('Größer geht nicht (4×)') : t('Kleiner geht nicht (½)'));
  setFloatScale(s, { x: float.x + float.w / 2, y: float.y + float.h / 2, ax: 0.5, ay: 0.5 });
  if (settings.tool !== 'move') setTool('move');
  scheduleUI(true);
}
/* Stauchen/Strecken in Pixel-Schritten (seit 1.7.4): Beim Kleinerziehen fallen Zeilen/Spalten weg, die ihrer
   Nachbarin gleichen (z. B. das einfarbige Mittelstück eines Karts) – Räder, Ränder und Details bleiben.
   Beim Größerziehen werden solche Zeilen/Spalten verdoppelt. Gerechnet wird immer vom Original (float.base). */
function smartResizeAxis(data, mask, w, h, nw, horiz) {
  // horiz = true: Spalten ändern (Breite w → nw), sonst Zeilen (Höhe h → nw)
  const n = horiz ? w : h, len = horiz ? h : w;
  let lines = [];
  for (let i = 0; i < n; i++) {
    const d = new Uint32Array(len), m = new Uint8Array(len);
    for (let j = 0; j < len; j++) { const k = horiz ? j * w + i : i * w + j; d[j] = mask[k] ? data[k] : 0; m[j] = mask[k]; }
    lines.push({ d, m });
  }
  const diff = (a, b) => { let c = 0; for (let j = 0; j < len; j++) if (a.d[j] !== b.d[j] || a.m[j] !== b.m[j]) c++; return c; };
  const pick = () => {
    // Zeile/Spalte, die ihrer Nachbarin am ähnlichsten ist; bei Gleichstand aus der längsten gleichförmigen Strecke
    // (z. B. das lange rote Mittelstück statt dem kurzen Cockpit), dann möglichst mittig
    const same = [false];
    for (let i = 1; i < lines.length; i++) same.push(diff(lines[i], lines[i - 1]) === 0);
    const run = new Array(lines.length).fill(1);
    for (let i = 1; i < lines.length; i++) if (same[i]) run[i] = run[i - 1] + 1;
    for (let i = lines.length - 2; i >= 0; i--) if (same[i + 1]) run[i] = run[i + 1];
    let best = -1, bs = Infinity, br = -1, bc = Infinity;
    const mid = (lines.length - 1) / 2;
    for (let i = 1; i < lines.length; i++) {
      const s = same[i] ? 0 : diff(lines[i], lines[i - 1]), r = run[i], c = Math.abs(i - 0.5 - mid);
      if (s < bs || (s === bs && (r > br || (r === br && c < bc)))) { best = i; bs = s; br = r; bc = c; }
    }
    return best;
  };
  while (lines.length > nw && lines.length > 1) lines.splice(pick(), 1);
  while (lines.length < nw) { const i = lines.length > 1 ? pick() : 0; lines.splice(i, 0, lines[i]); }
  const W = horiz ? lines.length : w, H = horiz ? h : lines.length;
  const od = new Uint32Array(W * H), om = new Uint8Array(W * H);
  lines.forEach((l, i) => { for (let j = 0; j < len; j++) { const k = horiz ? j * W + i : i * W + j; od[k] = l.d[j]; om[k] = l.m[j]; } });
  return { data: od, mask: om, w: W, h: H };
}
/** Scharf skalieren (nächster Pixel) – für große Größenänderungen, bei denen Pixel-Schritte zu lange dauern */
function nearestResize(b, nw, nh) {
  const data = new Uint32Array(nw * nh), mask = new Uint8Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    const sy = Math.min(b.h - 1, Math.floor(y * b.h / nh));
    for (let x = 0; x < nw; x++) { const k = sy * b.w + Math.min(b.w - 1, Math.floor(x * b.w / nw)); data[y * nw + x] = b.data[k]; mask[y * nw + x] = b.mask[k]; }
  }
  return { data, mask, w: nw, h: nh };
}
function smartResize(b, nw, nh) {
  // Pixel-Schritte sind für kleine Korrekturen gedacht (z. B. Kart 2 px kürzer). Bei großen Auswahlen/Sprüngen
  // wäre das zu viel Rechnerei (fror bei 512 × 512 → 50 × 50 ein) – dann scharf skalieren
  const work = Math.abs(nw - b.w) * b.w * b.h + Math.abs(nh - b.h) * b.w * b.h;
  if (work > 4e6) return nearestResize(b, nw, nh);
  let r = { data: b.data, mask: b.mask, w: b.w, h: b.h };
  if (nw !== r.w) r = smartResizeAxis(r.data, r.mask, r.w, r.h, nw, true);
  if (nh !== r.h) r = smartResizeAxis(r.data, r.mask, r.w, r.h, nh, false);
  return r;
}
function setFloatSmart(nw, nh, x, y) {
  nw = clamp(nw, 1, 1024); nh = clamp(nh, 1, 1024);
  if (nw === float.w && nh === float.h && x === float.x && y === float.y) return;
  const r = smartResize(float.base, nw, nh);
  float.data = r.data; float.mask = r.mask; float.w = r.w; float.h = r.h; float.x = x; float.y = y;
  float.base.scale = 0; // ×2 / ÷2 rechnen danach wieder vom Original
  selPathCache.key = null;
  status(`${float.base.w} × ${float.base.h} → ${nw} × ${nh} px`);
  requestRender();
}

const SCALE_HANDLES = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]];
/** Rahmen der Auswahl (schwebend oder markiert) in Sprite-Koordinaten */
function selBox() {
  if (float) return { x: float.x, y: float.y, w: float.w, h: float.h };
  if (!sel) return null;
  if (sel.box === undefined) sel.box = selBounds(sel.mask, doc.w, doc.h);
  return sel.box;
}
/** Welcher Eck-Anfasser liegt unter dem Mauszeiger? → [cx, cy] (0 = links/oben, 1 = rechts/unten) */
function handleAt(e) {
  if (!['move', 'select'].includes(activeTool()) || (float && float.text)) return null;
  const b = selBox();
  if (!b) return null;
  const r = canvas.getBoundingClientRect();
  const mx = e.clientX - r.left, my = e.clientY - r.top, z = view.zoom;
  for (const [cx, cy] of SCALE_HANDLES) {
    const hx = view.ox + (b.x + cx * b.w) * z, hy = view.oy + (b.y + cy * b.h) * z;
    if (Math.abs(mx - hx) <= 7 && Math.abs(my - hy) <= 7) return [cx, cy];
  }
  return null;
}
function drawScaleHandles() {
  if (!['move', 'select'].includes(activeTool()) || (float && float.text) || (drag && drag.selRect)) return;
  const b = selBox();
  if (!b) return;
  const z = view.zoom;
  for (const [cx, cy] of SCALE_HANDLES) {
    if ((cx === 0.5 && b.w * z < 28) || (cy === 0.5 && b.h * z < 28)) continue; // kleine Auswahl: nur Ecken
    const hx = Math.round(view.ox + (b.x + cx * b.w) * z), hy = Math.round(view.oy + (b.y + cy * b.h) * z);
    ctx.fillStyle = '#7c5cff'; ctx.fillRect(hx - 4, hy - 4, 8, 8);
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.strokeRect(hx - 4.5, hy - 4.5, 9, 9);
  }
}

function transform(kind) {
  if (sel || float) {
    if (!float) liftSelection();
    float.data = transformBuf(float.data, float.w, float.h, kind);
    float.mask = transformMask(float.mask, float.w, float.h, kind);
    if (float.base) { // Ausgangsbild fürs Skalieren mitdrehen/-spiegeln
      const b = float.base;
      b.data = transformBuf(b.data, b.w, b.h, kind); b.mask = transformMask(b.mask, b.w, b.h, kind);
      if (kind === 'r') [b.w, b.h] = [b.h, b.w];
    }
    if (kind === 'r') {
      const cx = float.x + float.w / 2, cy = float.y + float.h / 2;
      [float.w, float.h] = [float.h, float.w];
      float.x = Math.round(cx - float.w / 2); float.y = Math.round(cy - float.h / 2);
    }
    selPathCache.key = null;
    requestRender();
    scheduleUI(true);
    return;
  }
  pushUndo();
  const { w, h } = doc;
  for (const L of doc.layers) L.frames = L.frames.map((f) => transformBuf(f, w, h, kind));
  if (kind === 'r') { doc.w = h; doc.h = w; sel = null; }
  afterStructureChange();
  toast(kind === 'r' ? 'Sprite um 90° gedreht' : 'Sprite gespiegelt');
}

function resizeDoc(nw, nh, mode, anchor) {
  commitFloat(false);
  pushUndo();
  const { w, h } = doc;
  const [ax, ay] = anchor;
  const offX = Math.round((nw - w) * ax), offY = Math.round((nh - h) * ay);
  for (const L of doc.layers) {
    L.frames = L.frames.map((f) => {
      const out = new Uint32Array(nw * nh);
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        let sx, sy;
        if (mode === 'scale') { sx = Math.floor(x * w / nw); sy = Math.floor(y * h / nh); }
        else { sx = x - offX; sy = y - offY; }
        if (sx >= 0 && sy >= 0 && sx < w && sy < h) out[y * nw + x] = f[sy * w + sx];
      }
      return out;
    });
  }
  doc.w = nw; doc.h = nh;
  sel = null;
  afterStructureChange();
  zoomFit();
}

/* ---------- Kontur, Schlagschatten, Farbrampe (seit 1.9.0) ----------
   Kontur und Schatten wirken auf die aktuelle Ebene (wahlweise alle Frames) und nur innerhalb der Auswahl.
   Die Ergebnisse sind normale Pixel – die GB-Studio-Prüfung (Farbe und klassisch) erfasst sie automatisch. */
/** Farbton h (0–1) um höchstens deg Grad Richtung target (Grad) drehen */
function hueToward(h, target, deg) {
  const cur = h * 360;
  const d = ((target - cur + 540) % 360) - 180;
  return (((cur + Math.sign(d) * Math.min(Math.abs(d), deg)) % 360) + 360) % 360 / 360;
}
/** Dunklere Konturfarbe aus einer Nachbarfarbe: Helligkeit −35 %, Farbton leicht Richtung Blau */
function darkerShade(u) {
  const [r, g, b] = unpack(u);
  const [h, s, l] = rgbToHsl(r, g, b);
  const [nr, ng, nb] = hslToRgb(s < 0.04 ? h : hueToward(h, 240, 12), s, l * 0.65);
  return pack(nr, ng, nb, 255);
}
/** Farbwahl für Dialoge: Farbfeld + HEX-Feld, gibt { html, get } zurück */
function fxColorField(id, label, value) {
  const html = `<div class="field"><label>${t(label)}</label><div class="fx-color"><input type="color" id="${id}-c" value="${toHex(value)}"><input type="text" id="${id}-h" class="mono" maxlength="7" spellcheck="false" value="${toHex(value).toUpperCase()}" data-nofocus></div></div>`;
  const wire = (body) => {
    const c = body.querySelector(`#${id}-c`), hx = body.querySelector(`#${id}-h`);
    c.oninput = () => { hx.value = c.value.toUpperCase(); };
    hx.oninput = () => { const v = parseHex(hx.value); if (v !== null) c.value = toHex(v); };
    hx.onkeydown = (e) => e.stopPropagation();
    return () => parseHex(hx.value) ?? parseHex(c.value);
  };
  return { html, wire };
}
/** Umschalter mit Knöpfen (wie Game Boy Color / klassisch) */
function fxSeg(id, opts, active) {
  return `<div class="gb-mode fx-seg" id="${id}" role="group">${opts.map(([v, label]) => `<button type="button" class="gb-mode-btn${v === active ? ' active' : ''}" data-v="${v}">${t(label)}</button>`).join('')}</div>`;
}
function wireSeg(body, id, onChange) {
  const box = body.querySelector('#' + id);
  box.querySelectorAll('button').forEach((b) => b.onclick = () => {
    box.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    if (onChange) onChange(b.dataset.v);
  });
  return () => box.querySelector('.active').dataset.v;
}
/** Welche Frames der aktuellen Ebene bearbeitet werden */
function fxFrames(all) {
  const L = doc.layers[cur.layer];
  return all ? L.frames : [L.frames[cur.frame]];
}
const fxAllFramesField = () => frameCount() > 1
  ? `<label class="toggle fx-all"><input type="checkbox" id="fx-all"><span>${t('Auf alle Frames anwenden ({n})', { n: frameCount() })}</span></label>` : '';

async function outlineDialog() {
  commitFloat(false);
  const fx = settings.fx || (settings.fx = {});
  const col = fxColorField('ol', 'Konturfarbe', fx.outlineColor ?? settings.primary);
  const body = el(`<div class="field"><label>${t('Farbe')}</label>${fxSeg('ol-mode', [['fixed', 'Feste Farbe'], ['shade', 'Farbig (dunkler)']], fx.outlineMode || 'fixed')}</div>
    <div id="ol-fixed">${col.html}</div>
    <p class="hint" id="ol-shade-hint" hidden>${t('Jeder Konturpixel bekommt eine dunklere Version der Nachbarfarbe.')}<br>${t('(Helligkeit −35 %, Farbton leicht Richtung Blau)')}</p>
    ${fxAllFramesField()}
    <p class="hint">${t('1 Pixel um alle nicht-transparenten Pixel der aktuellen Ebene (oben, unten, links, rechts)')}${sel ? ' · ' + t('nur in der Auswahl') : ''}.</p>`);
  const getCol = col.wire(body);
  const sync = (m) => { body.querySelector('#ol-fixed').hidden = m !== 'fixed'; body.querySelector('#ol-shade-hint').hidden = m !== 'shade'; };
  const getMode = wireSeg(body, 'ol-mode', sync);
  sync(fx.outlineMode || 'fixed');
  const ok = await modal({ title: 'Kontur', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Kontur ziehen', value: true, primary: true }] });
  if (!ok) return;
  const mode = getMode(), color = getCol() ?? settings.primary;
  const all = !!(body.querySelector('#fx-all') && body.querySelector('#fx-all').checked);
  Object.assign(fx, { outlineMode: mode, outlineColor: color }); saveSettings();
  pushUndo();
  let n = 0;
  for (const buf of fxFrames(all)) n += applyOutline(buf, mode, color);
  afterPaint();
  toast(n ? t('Kontur gezogen – {n} Pixel', { n }) : t('Keine Stelle für eine Kontur gefunden'));
}
function applyOutline(buf, mode, color) {
  const src = buf.slice(), { w, h } = doc;
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (src[y * w + x] >>> 24) > 0;
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (op(x, y) || !inSel(x, y)) continue;
    const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => op(a, b));
    if (!nb.length) continue;
    if (mode === 'shade') {
      // häufigste Nachbarfarbe nehmen (bei Gleichstand die erste)
      const cnt = new Map();
      for (const [a, b] of nb) { const u = src[b * w + a] | 0xff000000; cnt.set(u >>> 0, (cnt.get(u >>> 0) || 0) + 1); }
      let best = 0, bn = -1;
      for (const [u, c] of cnt) if (c > bn) { best = u; bn = c; }
      buf[y * w + x] = darkerShade(best);
    } else buf[y * w + x] = color;
    n++;
  }
  return n;
}

async function shadowDialog() {
  commitFloat(false);
  const fx = settings.fx || (settings.fx = {});
  const col = fxColorField('sh', 'Schattenfarbe', fx.shadowColor ?? parseHex('#222034'));
  const body = el(`<div class="field"><label>${t('Art')}</label>${fxSeg('sh-mode', [['drop', 'Schlagschatten'], ['ground', 'Bodenschatten']], fx.shadowMode || 'drop')}</div>
    <div class="field-row" id="sh-drop"><div class="field"><label>${t('Versatz X')}</label><input type="number" id="sh-x" min="-16" max="16" value="${fx.shadowX ?? 1}"></div>
      <div class="field"><label>${t('Versatz Y')}</label><input type="number" id="sh-y" min="-16" max="16" value="${fx.shadowY ?? 1}"></div></div>
    <div class="field-row" id="sh-ground" hidden><div class="field"><label>${t('Breite (% vom Objekt)')}</label><input type="number" id="sh-w" min="20" max="200" value="${fx.groundW ?? 90}"></div>
      <div class="field"><label>${t('Höhe (px)')}</label><input type="number" id="sh-h" min="1" max="64" value="${fx.groundH ?? 3}"></div></div>
    ${col.html}
    ${fxAllFramesField()}
    <p class="hint" id="sh-hint"></p>`);
  const getCol = col.wire(body);
  const hints = { drop: t('Die Form des Objekts wird versetzt in der Schattenfarbe gezeichnet – nur auf transparente Pixel, das Objekt bleibt unverändert.'),
    ground: t('Flache Ellipse unter dem Objekt (an der untersten Zeile) – nur auf transparente Pixel.') };
  const sync = (m) => { body.querySelector('#sh-drop').hidden = m !== 'drop'; body.querySelector('#sh-ground').hidden = m !== 'ground'; body.querySelector('#sh-hint').textContent = hints[m] + (sel ? ' ' + t('Nur das Objekt in der Auswahl.') : ''); };
  const getMode = wireSeg(body, 'sh-mode', sync);
  sync(fx.shadowMode || 'drop');
  const ok = await modal({ title: 'Schatten', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Schatten zeichnen', value: true, primary: true }] });
  if (!ok) return;
  const num = (id, d, a, b) => clamp(parseInt(body.querySelector(id).value) || d, a, b);
  const o = { mode: getMode(), color: getCol() ?? parseHex('#222034'), dx: num('#sh-x', 0, -16, 16), dy: num('#sh-y', 0, -16, 16), gw: num('#sh-w', 90, 20, 200), gh: num('#sh-h', 3, 1, 64) };
  if (o.mode === 'drop' && !o.dx && !o.dy) return toast('Versatz 0/0 – der Schatten läge unter dem Objekt');
  const all = !!(body.querySelector('#fx-all') && body.querySelector('#fx-all').checked);
  Object.assign(fx, { shadowMode: o.mode, shadowColor: o.color, shadowX: o.dx, shadowY: o.dy, groundW: o.gw, groundH: o.gh }); saveSettings();
  pushUndo();
  let n = 0;
  for (const buf of fxFrames(all)) n += applyShadow(buf, o);
  afterPaint();
  toast(n ? t('Schatten gezeichnet – {n} Pixel', { n }) : t('Kein Platz für einen Schatten (keine transparenten Pixel daneben)'));
}
function applyShadow(buf, o) {
  const src = buf.slice(), { w, h } = doc;
  const solid = (i) => (src[i] >>> 24) > 0;
  let n = 0;
  const put = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (solid(i) || buf[i] === o.color) return; // nur auf transparente Pixel
    buf[i] = o.color; n++;
  };
  if (o.mode === 'drop') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(y * w + x) && inSel(x, y)) put(x + o.dx, y + o.dy);
    return n;
  }
  // Bodenschatten: Ellipse unter dem Objekt (Umriss des Objekts in der Auswahl)
  let x0 = w, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(y * w + x) && inSel(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  if (x1 < 0) return 0;
  const ew = Math.max(2, Math.round((x1 - x0 + 1) * o.gw / 100)), eh = Math.max(1, o.gh);
  // Ellipse sitzt größtenteils unter dem Objekt, ein Drittel überlappt die unterste Zeile (wirkt wie Schatten an den Füßen)
  const cx = (x0 + x1 + 1) / 2, cy = y1 + 1 + eh / 2 - Math.floor(eh / 3);
  const rx = ew / 2, ry = eh / 2;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
    if (nx * nx + ny * ny <= 1) put(x, y);
  }
  return n;
}

/** Farbrampe aus einer Grundfarbe: dunkler → Farbton Richtung 240°, heller → Richtung 60°, Mitteltöne etwas satter.
 *  Die Grundfarbe selbst bleibt genau erhalten und sitzt in der Mitte. */
function buildRamp(base, steps) {
  const [r, g, b] = unpack(base);
  const [h, s, l] = rgbToHsl(r, g, b);
  const mid = Math.floor((steps - 1) / 2);
  const lMin = Math.max(0.06, l * 0.28), lMax = Math.min(0.94, l + (1 - l) * 0.72);
  const out = [];
  for (let i = 0; i < steps; i++) {
    if (i === mid) { out.push(pack(r, g, b, 255)); continue; }
    const dark = i < mid;
    const k = dark ? (mid - i) / mid : (i - mid) / (steps - 1 - mid); // 0 = Grundfarbe, 1 = äußerste Stufe
    const nl = dark ? l - (l - lMin) * k : l + (lMax - l) * k;
    const nh = s < 0.04 ? h : hueToward(h, dark ? 240 : 60, (dark ? 28 : 22) * k);
    const ns = Math.min(1, s * (1.14 - 0.3 * k)); // nah an der Mitte satter, an den Enden etwas weniger
    const [cr, cg, cb] = hslToRgb(nh, ns, nl);
    out.push(pack(cr, cg, cb, 255));
  }
  return out;
}
async function rampDialog() {
  const fx = settings.fx || (settings.fx = {});
  const col = fxColorField('rp', 'Grundfarbe', settings.primary);
  const steps0 = clamp(fx.rampSteps || 5, 3, 7);
  const body = el(`${col.html}
    <div class="field"><label>${t('Stufen')}</label><div class="fx-steps"><input type="range" id="rp-n" min="3" max="7" value="${steps0}"><span id="rp-nv" class="mono">${steps0}</span></div></div>
    <div class="fx-ramp" id="rp-out"></div>
    <p class="hint">${t('Dunklere Stufen werden kühler (Richtung Blau), hellere wärmer (Richtung Gelb), die Mitte etwas kräftiger. Klick auf eine Farbe = Primärfarbe.')}</p>`);
  const getCol = col.wire(body);
  let ramp = [];
  const draw = () => {
    const n = +body.querySelector('#rp-n').value;
    body.querySelector('#rp-nv').textContent = n;
    ramp = buildRamp(getCol() ?? settings.primary, n);
    const out = body.querySelector('#rp-out');
    out.innerHTML = ramp.map((u, i) => `<button type="button" class="fx-rsw" data-i="${i}" style="background:${toHex(u)}" title="${toHex(u).toUpperCase()}"></button>`).join('');
    out.querySelectorAll('.fx-rsw').forEach((b) => b.onclick = () => { settings.primary = ramp[+b.dataset.i]; updateColorUI(); toast(t('Primärfarbe: {hex}', { hex: toHex(settings.primary).toUpperCase() })); });
  };
  body.querySelector('#rp-n').oninput = draw;
  body.querySelector('#rp-c').addEventListener('input', draw);
  body.querySelector('#rp-h').addEventListener('input', draw);
  draw();
  const ok = await modal({ title: 'Farbrampe', body, actions: [{ label: 'Schließen', value: false }, { label: 'In Palette übernehmen', value: true, primary: true }] });
  fx.rampSteps = +body.querySelector('#rp-n').value; saveSettings();
  if (!ok) return;
  if (isLivePalette()) settings.palette = settings.palette.slice(); // „Benutzte Farben“ → eigene Palette
  const add = ramp.filter((u) => !settings.palette.includes(u));
  if (!add.length) return toast('Alle Farben der Rampe sind schon in der Palette');
  const hadCustom = !!currentCustom();
  settings.palette.push(...add);
  paletteEdited(); // bei Vorlagen entsteht eine eigene Kopie (eigene Meldung)
  if (hadCustom) toast(t('{n} Farben der Rampe zur Palette hinzugefügt', { n: add.length }));
}

function replaceColor() {
  commitFloat(false);
  pushUndo();
  const from = settings.primary, to = settings.secondary;
  let n = 0;
  for (const L of doc.layers) for (const f of L.frames) for (let i = 0; i < f.length; i++) if (f[i] === from) { f[i] = to; n++; }
  afterPaint();
  toast(t('{n} Pixel ersetzt (Primär → Sekundär)', { n }));
}
/** Ersetzt eine Farbe in allen Ebenen und Frames (Doppelklick in der Live-Palette). */
async function replaceColorDialog(from) {
  // Neue Farbe: HEX eintippen/einfügen, eine Farbe aus dem Bild anklicken oder frei wählen
  const others = [...usedCounts.keys()].filter((c) => c !== from);
  const body = el(`
    <div class="rc-row">
      <div class="rc-side"><label>Alte Farbe</label><div class="rc-sw" style="background:${cssColor(from)}"></div><span class="mono">${toHex(from).toUpperCase()}</span></div>
      <div class="rc-arrow">→</div>
      <div class="rc-side"><label>Neue Farbe</label><div class="rc-sw" id="rc-prev" style="background:${cssColor(from)}"></div>
        <div class="rc-hexrow"><input type="text" id="rc-hex" class="mono" maxlength="7" spellcheck="false" value="${toHex(from).toUpperCase()}">
          <label class="icon-btn small rc-pick" title="Farbwähler"><svg viewBox="0 0 24 24"><circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.7 1.7-1.7H16c3.1 0 5.6-2.5 5.6-5.6C21.6 6 17.4 2 12 2z"/></svg><input type="color" id="rc-native" value="${toHex(from).slice(0, 7)}"></label>
        </div>
      </div>
    </div>
    <div class="field rc-field"><label>${others.length ? 'Farben im Bild – zum Übernehmen anklicken' : 'Neue Farbe wählen'}</label><div class="rc-colors"><button type="button" class="rc-c rc-clear" data-c="0" title="${t('Transparent – Farbe aus dem Bild löschen')}"></button>${others.map((c) => `<button type="button" class="rc-c" data-c="${c}" style="background:${cssColor(c)}" title="${toHex(c).toUpperCase()} · ${usedCounts.get(c) || 0} Pixel"></button>`).join('')}</div><p class="hint">${t('Das erste Feld (kariert) = transparent: löscht die Farbe überall, wie mit dem Radierer.')}</p></div>
    <p class="hint">${t('Betrifft')} ${usedCounts.get(from) || 0} ${t('Pixel in allen Ebenen und Frames. Die Deckkraft bleibt erhalten.')}</p>`);
  const hex = body.querySelector('#rc-hex'), nat = body.querySelector('#rc-native'), prev = body.querySelector('#rc-prev');
  let chosen = from;
  const show = (c, from_) => {
    chosen = c;
    prev.style.background = c === 0 ? '' : cssColor(c);
    prev.classList.toggle('rc-clear', c === 0);
    if (from_ !== 'hex') hex.value = c === 0 ? t('Transparent') : toHex(c).toUpperCase();
    if (from_ !== 'native' && c !== 0) nat.value = toHex(c).slice(0, 7);
    hex.classList.remove('bad');
    body.querySelectorAll('.rc-c').forEach((b) => b.classList.toggle('active', +b.dataset.c === c));
  };
  hex.oninput = () => {
    const c = parseHex(hex.value.length === 6 && !hex.value.startsWith('#') ? '#' + hex.value : hex.value);
    if (c === null || !/^#?[0-9a-f]{6}$/i.test(hex.value.trim())) { hex.classList.add('bad'); return; }
    show(c, 'hex');
  };
  hex.onkeydown = (e) => e.stopPropagation(); // Strg+V usw. gehören dem Textfeld
  nat.oninput = () => show(parseHex(nat.value), 'native');
  body.querySelectorAll('.rc-c').forEach((b) => b.onclick = () => show(+b.dataset.c >>> 0));
  const ok = await modal({ title: 'Farbe überall ersetzen', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Ersetzen', value: true, primary: true }] });
  if (!ok) return;
  const [r, g, b] = unpack(chosen);
  const to = chosen === 0 ? 0 : pack(r, g, b, unpack(from)[3]); // transparent = Farbe löschen
  if (to === from) return;
  commitFloat(false);
  pushUndo();
  let n = 0;
  for (const L of doc.layers) for (const f of L.frames) for (let i = 0; i < f.length; i++) if (f[i] === from) { f[i] = to; n++; }
  if (to) { // beim Löschen (transparent) bleiben Primär-/Sekundärfarbe unverändert
    if (settings.primary === from) settings.primary = to;
    if (settings.secondary === from) settings.secondary = to;
  }
  afterPaint();
  updateColorUI();
  toast(to ? t('{n} Pixel umgefärbt', { n }) : t('Farbe gelöscht – {n} Pixel sind jetzt transparent', { n }));
}

/* ---------- Ebenen ---------- */
function layerCmd(cmd) {
  commitFloat(false);
  const n = frameCount();
  switch (cmd) {
    case 'layer-add':
      pushUndo();
      doc.layers.splice(cur.layer + 1, 0, makeLayer(uniqueLayerName(), doc.w, doc.h, n));
      cur.layer++;
      break;
    case 'layer-dup': {
      pushUndo();
      const L = doc.layers[cur.layer];
      doc.layers.splice(cur.layer + 1, 0, { ...L, name: L.name + ' ' + t('Kopie'), frames: L.frames.map((f) => f.slice()) });
      cur.layer++;
      break;
    }
    case 'layer-del':
      if (doc.layers.length === 1) return toast('Die letzte Ebene kann nicht gelöscht werden');
      pushUndo();
      doc.layers.splice(cur.layer, 1);
      cur.layer = clamp(cur.layer - 1, 0, doc.layers.length - 1);
      break;
    case 'layer-up':
      if (cur.layer >= doc.layers.length - 1) return;
      pushUndo();
      [doc.layers[cur.layer], doc.layers[cur.layer + 1]] = [doc.layers[cur.layer + 1], doc.layers[cur.layer]];
      cur.layer++;
      break;
    case 'layer-down':
      if (cur.layer === 0) return;
      pushUndo();
      [doc.layers[cur.layer], doc.layers[cur.layer - 1]] = [doc.layers[cur.layer - 1], doc.layers[cur.layer]];
      cur.layer--;
      break;
    case 'layer-merge': {
      if (cur.layer === 0) return toast('Keine Ebene darunter');
      pushUndo();
      const top = doc.layers[cur.layer], bot = doc.layers[cur.layer - 1];
      const c = document.createElement('canvas'); c.width = doc.w; c.height = doc.h;
      const cc = c.getContext('2d', { willReadFrequently: true });
      bot.frames = bot.frames.map((bf, f) => {
        cc.clearRect(0, 0, doc.w, doc.h);
        tmp.width = doc.w; tmp.height = doc.h;
        tmpCtx.putImageData(bufToImageData(bf, doc.w, doc.h), 0, 0);
        cc.globalAlpha = bot.opacity; cc.drawImage(tmp, 0, 0);
        if (top.visible) {
          tmpCtx.putImageData(bufToImageData(top.frames[f], doc.w, doc.h), 0, 0);
          cc.globalAlpha = top.opacity; cc.drawImage(tmp, 0, 0);
        }
        cc.globalAlpha = 1;
        return new Uint32Array(cc.getImageData(0, 0, doc.w, doc.h).data.buffer);
      });
      bot.opacity = 1;
      doc.layers.splice(cur.layer, 1);
      cur.layer--;
      break;
    }
  }
  afterStructureChange();
}
function uniqueLayerName() {
  let i = doc.layers.length + 1;
  while (doc.layers.some((l) => l.name === 'Ebene ' + i || l.name === 'Layer ' + i)) i++;
  return t('Ebene') + ' ' + i;
}

/* ---------- Frames ---------- */
function frameCmd(cmd) {
  commitFloat(false);
  switch (cmd) {
    case 'frame-add':
      pushUndo();
      for (const L of doc.layers) L.frames.splice(cur.frame + 1, 0, new Uint32Array(doc.w * doc.h));
      tagsInsert(cur.frame + 1);
      cur.frame++;
      break;
    case 'frame-dup':
      pushUndo();
      for (const L of doc.layers) L.frames.splice(cur.frame + 1, 0, L.frames[cur.frame].slice());
      tagsInsert(cur.frame + 1);
      cur.frame++;
      break;
    case 'frame-del':
      if (frameCount() === 1) return toast('Der letzte Frame kann nicht gelöscht werden');
      pushUndo();
      for (const L of doc.layers) L.frames.splice(cur.frame, 1);
      tagsDelete(cur.frame);
      cur.frame = clamp(cur.frame, 0, frameCount() - 1);
      break;
    case 'frame-prev': cur.frame = (cur.frame - 1 + frameCount()) % frameCount(); break;
    case 'frame-next': cur.frame = (cur.frame + 1) % frameCount(); break;
  }
  afterStructureChange();
}
function moveFrame(from, to) {
  if (from === to) return;
  commitFloat(false);
  pushUndo();
  for (const L of doc.layers) { const [f] = L.frames.splice(from, 1); L.frames.splice(to, 0, f); }
  tagsDelete(from); tagsInsert(to);
  cur.frame = to;
  afterStructureChange();
}

/* ---------- Animationen (Tags, seit 1.8.0) ----------
   Benannte Frame-Bereiche wie in Aseprite, z. B. „Idle“ 1–5, „Laufen“ 6–9. Farbige Balken über der Zeitleiste;
   Klick spielt nur diese Animation in der Vorschau ab, Doppelklick bearbeitet. doc.tags = [{ name, from, to, color }]
   (Frame-Nummern ab 0, „bis“ eingeschlossen), doc.tag = gerade abgespielte Animation (-1 = alle Frames). */
const TAG_COLORS = ['#7c5cff', '#ff6b9a', '#3ccf91', '#ffb340', '#4fb3ff', '#e05cff', '#ff7a45', '#9aa3b5'];
const docTags = () => doc.tags || (doc.tags = []);
/** Neuer Frame an Position p: Animationen dahinter rutschen weiter, eine Animation, in der (oder direkt am Ende von der)
 *  eingefügt wird, wird länger – z. B. letzten Lauf-Frame duplizieren */
function tagsInsert(p) {
  for (const g of docTags()) {
    if (g.from >= p) { g.from++; g.to++; } else if (p <= g.to + 1) g.to++;
  }
  // Ende einer Animation darf nicht in die nächste hineinwachsen
  const list = [...docTags()].sort((a, b) => a.from - b.from);
  for (let i = 1; i < list.length; i++) if (list[i - 1].to >= list[i].from) list[i - 1].to = list[i].from - 1;
}
function tagsDelete(p) {
  const list = docTags();
  for (const g of list) {
    if (p < g.from) { g.from--; g.to--; } else if (p <= g.to) g.to--;
  }
  const keep = list.filter((g) => g.to >= g.from);
  if (keep.length !== list.length) { const act = list[doc.tag]; doc.tags = keep; doc.tag = act ? keep.indexOf(act) : -1; }
}
/** Bereich der gerade abgespielten Animation (oder alle Frames) */
function playRange() {
  const g = doc.tag >= 0 && docTags()[doc.tag];
  const n = frameCount();
  if (!g) return [0, n - 1];
  return [clamp(g.from, 0, n - 1), clamp(g.to, 0, n - 1)];
}
function setPlayTag(i) {
  doc.tag = doc.tag === i ? -1 : i;
  const g = docTags()[doc.tag];
  if (g) { commitFloat(false); cur.frame = clamp(g.from, 0, frameCount() - 1); previewFrame = cur.frame; }
  afterStructureChange();
  updatePreviewTag();
}
function updatePreviewTag() {
  const b = $('#preview-tag');
  if (!b) return;
  const g = doc.tag >= 0 && docTags()[doc.tag];
  b.hidden = !g;
  if (g) { b.textContent = g.name; b.style.setProperty('--tag', g.color); }
}
async function tagDialog(i) {
  const tags = docTags();
  const old = i >= 0 ? tags[i] : null;
  const n = frameCount();
  const inTag = tags.findIndex((g) => cur.frame >= g.from && cur.frame <= g.to);
  const from0 = old ? old.from : cur.frame, to0 = old ? old.to : cur.frame;
  let color = old ? old.color : TAG_COLORS[tags.length % TAG_COLORS.length];
  const body = el(`<div class="field"><label>Name</label><input type="text" id="tg-name" maxlength="40" placeholder="${t('z. B. Laufen, Springen, Schlag')}" value="${old ? old.name.replace(/"/g, '&quot;') : ''}"></div>
    <div class="field-row"><div class="field"><label>Von Frame</label><input type="number" id="tg-from" min="1" max="${n}" value="${from0 + 1}"></div>
    <div class="field"><label>Bis Frame</label><input type="number" id="tg-to" min="1" max="${n}" value="${to0 + 1}"></div></div>
    <div class="field"><label>Farbe</label><div class="tag-colors">${TAG_COLORS.map((c) => `<button type="button" class="tag-color${c === color ? ' active' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}</div></div>
    <p class="hint">${t('Klick auf den Balken über der Zeitleiste spielt nur diese Animation ab, Doppelklick bearbeitet sie.')}</p>`);
  body.querySelectorAll('.tag-color').forEach((b) => b.onclick = () => {
    color = b.dataset.c; body.querySelectorAll('.tag-color').forEach((x) => x.classList.toggle('active', x === b));
  });
  const nameIn = body.querySelector('#tg-name');
  nameIn.addEventListener('keydown', (e) => e.stopPropagation());
  setTimeout(() => nameIn.focus(), 50);
  const actions = [{ label: 'Abbrechen', value: false }, { label: old ? 'Speichern' : 'Anlegen', value: true, primary: true }];
  if (old) actions.unshift({ label: 'Löschen', value: 'del', danger: true });
  if (!old && inTag >= 0) body.prepend(el(`<p class="hint">${t('Frame {f} gehört schon zu „{name}“.', { f: cur.frame + 1, name: tags[inTag].name })}</p>`));
  const r = await modal({ title: old ? 'Animation bearbeiten' : 'Neue Animation', body, actions });
  if (!r) return;
  if (r === 'del') {
    pushUndo();
    tags.splice(i, 1);
    doc.tag = doc.tag === i ? -1 : doc.tag > i ? doc.tag - 1 : doc.tag;
    afterStructureChange(); updatePreviewTag();
    return toast(t('Animation „{name}“ gelöscht – die Frames bleiben', { name: old.name }));
  }
  const name = nameIn.value.trim() || t('Animation {n}', { n: tags.length + (old ? 0 : 1) });
  let a = clamp((parseInt(body.querySelector('#tg-from').value) || 1) - 1, 0, n - 1);
  let b = clamp((parseInt(body.querySelector('#tg-to').value) || 1) - 1, 0, n - 1);
  if (b < a) [a, b] = [b, a];
  const clash = tags.find((g) => g !== old && a <= g.to && b >= g.from);
  if (clash) return toast(t('Überschneidet sich mit „{name}“ (Frames {a}–{b})', { name: clash.name, a: clash.from + 1, b: clash.to + 1 }));
  pushUndo();
  if (old) Object.assign(old, { name, from: a, to: b, color });
  else { tags.push({ name, from: a, to: b, color }); doc.tag = tags.length - 1; }
  tags.sort((x, y) => x.from - y.from);
  if (!old) doc.tag = tags.findIndex((g) => g.name === name && g.from === a);
  afterStructureChange(); updatePreviewTag();
}
function tagMenu(x, y, i) {
  closeMenus();
  const m = document.createElement('div');
  m.className = 'menu-list';
  m.style.cssText = `display:block;position:fixed;left:${x}px;top:${y - 110}px;min-width:200px`;
  m.id = 'ctx-menu';
  [[doc.tag === i ? 'Alle Frames abspielen' : 'Nur diese Animation abspielen', () => setPlayTag(i)], ['Bearbeiten …', () => tagDialog(i)],
   ['Löschen', async () => { pushUndo(); const g = docTags().splice(i, 1)[0]; doc.tag = doc.tag === i ? -1 : doc.tag > i ? doc.tag - 1 : doc.tag; afterStructureChange(); updatePreviewTag(); toast(t('Animation „{name}“ gelöscht – die Frames bleiben', { name: g.name })); }]]
    .forEach(([label, fn]) => {
      const b = document.createElement('button');
      b.innerHTML = `<span>${t(label)}</span>`;
      b.onclick = () => { m.remove(); fn(); };
      m.appendChild(b);
    });
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('pointerdown', function h(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', h); } }), 0);
}

/* ---------- UI-Aktualisierung ---------- */
function afterPaint() {
  fillPrev.key = null; // Bild geändert → Füll-Vorschau neu berechnen
  scheduleGbCheck();
  markDirty();
  requestRender();
  scheduleUI(true);
}
function afterStructureChange() {
  fillPrev.key = null;
  scheduleGbCheck();
  updatePreviewTag();
  selPathCache.key = null;
  requestRender();
  updateStatus();
  scheduleUI(true);
}

let uiTimer = null, uiLast = 0;
function scheduleUI(now = false) {
  if (now) { clearTimeout(uiTimer); uiTimer = null; updatePanels(); return; }
  if (uiTimer) return;
  const wait = Math.max(0, 150 - (performance.now() - uiLast));
  uiTimer = setTimeout(() => { uiTimer = null; updatePanels(); }, wait);
}
function updatePanels() {
  uiLast = performance.now();
  renderLayers();
  renderFrames();
  updateStatus();
  refreshUsedPalette();
}

const thumbSrc = document.createElement('canvas');
/** Vorschaubild in Anzeigegröße zeichnen: kleine Bilder scharf vergrößern, große Bilder sauber verkleinern
 *  (sonst fallen beim Verkleinern ganze Pixelreihen weg und das Bild wirkt verzerrt). */
function thumbInto(c, drawFn, size) {
  const { w, h } = doc;
  thumbSrc.width = w; thumbSrc.height = h;
  const sctx = thumbSrc.getContext('2d');
  sctx.clearRect(0, 0, w, h);
  drawFn(sctx);
  const px = Math.round(size * (window.devicePixelRatio || 1));
  const fit = Math.min(px / w, px / h);
  const scale = fit >= 1 ? Math.floor(fit) : fit;
  const dw = Math.max(1, Math.round(w * scale)), dh = Math.max(1, Math.round(h * scale));
  c.width = dw; c.height = dh;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = scale < 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(thumbSrc, 0, 0, dw, dh);
  c.classList.toggle('smooth', scale < 1);
  const dpr = window.devicePixelRatio || 1;
  c.style.width = Math.min(size, dw / dpr) + 'px'; c.style.height = Math.min(size, dh / dpr) + 'px';
}

function renderLayers() {
  const list = $('#layers');
  const editing = list.querySelector('input');
  if (editing) return; // nicht während der Umbenennung neu aufbauen
  list.innerHTML = '';
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const L = doc.layers[i];
    const row = document.createElement('div');
    row.className = 'layer' + (i === cur.layer ? ' active' : '') + (L.visible ? '' : ' hidden-layer');
    const c = document.createElement('canvas');
    thumbInto(c, (cc) => cc.putImageData(bufToImageData(L.frames[cur.frame], doc.w, doc.h), 0, 0), 30);
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = layerLabel(L.name);
    name.dataset.i18nSkip = '';
    name.title = 'Doppelklick zum Umbenennen';
    const vis = document.createElement('button');
    vis.className = 'vis';
    vis.title = L.visible ? 'Ausblenden' : 'Einblenden';
    vis.innerHTML = L.visible
      ? '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="m3 3 18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.4 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.4"/><path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6"/></svg>';
    vis.onclick = (e) => { e.stopPropagation(); L.visible = !L.visible; markDirty(); requestRender(); scheduleUI(true); };
    row.onclick = () => { if (cur.layer !== i) { commitFloat(false); cur.layer = i; scheduleUI(true); requestRender(); } };
    name.ondblclick = (e) => {
      e.stopPropagation();
      const inp = document.createElement('input');
      inp.value = L.name;
      name.textContent = '';
      name.appendChild(inp);
      inp.focus(); inp.select();
      const done = (ok) => { if (ok && inp.value.trim()) { L.name = inp.value.trim(); markDirty(); } inp.remove(); scheduleUI(true); };
      inp.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); };
      inp.onblur = () => done(true);
    };
    row.append(c, name, vis);
    list.appendChild(row);
  }
  const op = Math.round(doc.layers[cur.layer].opacity * 100);
  $('#layer-opacity').value = op;
  $('#layer-opacity-val').textContent = op + '%';
}

let dragFrame = null;
function renderFrames() {
  const outer = $('#frames');
  const scroll = outer.scrollLeft;
  outer.innerHTML = '';
  const tags = docTags();
  outer.classList.toggle('has-tags', tags.length > 0);
  if (tags.length) {
    const row = document.createElement('div');
    row.className = 'tag-row';
    tags.forEach((g, i) => {
      const bar = document.createElement('button');
      bar.className = 'tag-bar' + (doc.tag === i ? ' active' : '');
      bar.style.left = (g.from * 80) + 'px';
      bar.style.width = ((g.to - g.from + 1) * 80 - 8) + 'px';
      bar.style.setProperty('--tag', g.color);
      bar.dataset.i18nSkip = '';
      bar.innerHTML = `<span>${g.name.replace(/</g, '&lt;')}</span>`;
      bar.title = t('{name} · Frames {a}–{b} – Klick: nur diese Animation abspielen · Doppelklick: bearbeiten', { name: g.name, a: g.from + 1, b: g.to + 1 });
      let clickT = null;
      bar.onclick = () => { clearTimeout(clickT); clickT = setTimeout(() => setPlayTag(i), 220); };
      bar.ondblclick = () => { clearTimeout(clickT); tagDialog(i); };
      bar.oncontextmenu = (e) => { e.preventDefault(); tagMenu(e.clientX, e.clientY, i); };
      row.appendChild(bar);
    });
    outer.appendChild(row);
  }
  const box = document.createElement('div');
  box.className = 'frame-row';
  outer.appendChild(box);
  const [pa, pb] = playRange();
  for (let f = 0; f < frameCount(); f++) {
    const el = document.createElement('div');
    const ft = tags.find((g) => f >= g.from && f <= g.to);
    el.className = 'frame' + (f === cur.frame ? ' active' : '') + (doc.tag >= 0 && (f < pa || f > pb) ? ' off-tag' : '') + (ft ? ' in-tag' : '');
    if (ft) el.style.setProperty('--tag', ft.color);
    el.draggable = true;
    const c = document.createElement('canvas');
    thumbInto(c, (cc) => drawComposite(cc, f), 68);
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = f + 1;
    el.append(c, num);
    el.onclick = () => { if (cur.frame !== f) { commitFloat(false); cur.frame = f; afterStructureChange(); } };
    el.ondragstart = (e) => { dragFrame = f; e.dataTransfer.effectAllowed = 'move'; };
    el.ondragover = (e) => { e.preventDefault(); el.classList.add('drag-over'); };
    el.ondragleave = () => el.classList.remove('drag-over');
    el.ondrop = (e) => { e.preventDefault(); el.classList.remove('drag-over'); if (dragFrame !== null) moveFrame(dragFrame, f); dragFrame = null; };
    el.oncontextmenu = (e) => { e.preventDefault(); cur.frame = f; frameMenu(e.clientX, e.clientY); };
    box.appendChild(el);
  }
  const add = document.createElement('button');
  add.className = 'frame-add';
  add.title = 'Neuer Frame';
  add.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
  add.onclick = () => frameCmd('frame-add');
  box.appendChild(add);
  outer.scrollLeft = scroll;
}
function frameMenu(x, y) {
  closeMenus();
  const m = document.createElement('div');
  m.className = 'menu-list';
  m.style.cssText = `display:block;position:fixed;left:${x}px;top:${y - 175}px;min-width:200px`;
  m.id = 'ctx-menu';
  [['Frame duplizieren', 'frame-dup'], ['Neuer Frame danach', 'frame-add'], ['Animation benennen …', 'tag-new'], ['Frame löschen', 'frame-del']].forEach(([t, c]) => {
    const b = document.createElement('button');
    b.innerHTML = `<span>${t}</span>`;
    b.onclick = () => { m.remove(); if (c === 'tag-new') tagDialog(-1); else frameCmd(c); };
    m.appendChild(b);
  });
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('pointerdown', function h(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', h); } }), 0);
}

function updateStatus() {
  $('#status-size').textContent = `${doc.w} × ${doc.h} px`;
  $('#status-frame').textContent = `Frame ${cur.frame + 1}/${frameCount()} · ${layerLabel(doc.layers[cur.layer].name)}`;
  $('#undo-state') && null;
}
function updateStatusPos(p) {
  const [x, y] = wrapXY(p.x, p.y);
  const inside = x >= 0 && y >= 0 && x < doc.w && y < doc.h;
  let text = inside ? `x ${x}  y ${y}` : '–';
  if (drag && drag.start && ['line', 'rect', 'ellipse', 'select'].includes(drag.tool)) {
    const r = normRect(drag.start, p);
    text += `   ${r.w} × ${r.h}`;
  }
  $('#status-pos').textContent = text;
}

/* ---------- Vorschau ---------- */
const previewCanvas = $('#preview');
const pctx = previewCanvas.getContext('2d');
let previewFrame = 0, previewLast = 0;
function previewLoop(t) {
  requestAnimationFrame(previewLoop);
  const interval = 1000 / doc.fps;
  const [pa, pb] = playRange();
  if (settings.playing && pb > pa) {
    if (t - previewLast < interval) return;
    previewLast = t;
    previewFrame = previewFrame < pa || previewFrame >= pb ? pa : previewFrame + 1;
  } else if (settings.playing && pb === pa) {
    previewFrame = pa;
  } else {
    previewFrame = cur.frame;
    if (t - previewLast < 100) return;
    previewLast = t;
  }
  const box = previewCanvas.parentElement;
  // Ganzes Bild zeigen: kleine Bilder ganzzahlig vergrößern, große Bilder passend verkleinern
  const fit = Math.min((box.clientWidth - 12) / doc.w, (box.clientHeight - 12) / doc.h);
  if (pv.w !== doc.w || pv.h !== doc.h) resetPreviewZoom();
  pv.base = fit >= 1 ? Math.floor(fit) : fit; // Bildschirm-Pixel pro Sprite-Pixel ohne Zoom
  if (pv.zoom > 1) { drawPreviewZoomed(box); return; }
  previewCanvas.classList.remove('zoomed');
  const s = fit >= 1 ? Math.floor(fit) : 1;
  if (previewCanvas.width !== doc.w * s || previewCanvas.height !== doc.h * s) {
    previewCanvas.width = doc.w * s; previewCanvas.height = doc.h * s;
  }
  const cssW = fit >= 1 ? doc.w * s : Math.max(1, Math.floor(doc.w * fit));
  const cssH = fit >= 1 ? doc.h * s : Math.max(1, Math.floor(doc.h * fit));
  if (previewCanvas.style.width !== cssW + 'px' || previewCanvas.style.height !== cssH + 'px') {
    previewCanvas.style.width = cssW + 'px'; previewCanvas.style.height = cssH + 'px';
    previewCanvas.classList.toggle('smooth', fit < 1);
  }
  if (comp.width !== doc.w || comp.height !== doc.h) { comp.width = doc.w; comp.height = doc.h; }
  const c = compositeCanvas(Math.min(previewFrame, frameCount() - 1));
  pctx.imageSmoothingEnabled = false;
  pctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  pctx.drawImage(c, 0, 0, previewCanvas.width, previewCanvas.height);
}

/* ---------- Vorschau-Zoom ----------
   Mausrad über der Vorschau zoomt zur Mausposition, Ziehen verschiebt den Ausschnitt,
   Doppelklick (oder Klick auf die Zoom-Anzeige) zeigt wieder das ganze Bild. */
const pv = { zoom: 1, cx: 0, cy: 0, w: 0, h: 0, base: 1, drag: null };
const PV_ZOOMS = [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32];
function resetPreviewZoom() {
  pv.zoom = 1; pv.cx = doc.w / 2; pv.cy = doc.h / 2; pv.w = doc.w; pv.h = doc.h;
  const lbl = $('#preview-zoom');
  if (lbl) lbl.hidden = true;
  previewLast = 0;
}
function clampPreviewCenter() {
  pv.cx = clamp(pv.cx, 0, doc.w); pv.cy = clamp(pv.cy, 0, doc.h);
}
function drawPreviewZoomed(box) {
  const dpr = window.devicePixelRatio || 1;
  const W = box.clientWidth, H = box.clientHeight;
  if (previewCanvas.width !== Math.round(W * dpr) || previewCanvas.height !== Math.round(H * dpr)) {
    previewCanvas.width = Math.round(W * dpr); previewCanvas.height = Math.round(H * dpr);
  }
  if (previewCanvas.style.width !== W + 'px' || previewCanvas.style.height !== H + 'px') {
    previewCanvas.style.width = W + 'px'; previewCanvas.style.height = H + 'px';
  }
  previewCanvas.classList.remove('smooth');
  previewCanvas.classList.add('zoomed');
  if (comp.width !== doc.w || comp.height !== doc.h) { comp.width = doc.w; comp.height = doc.h; }
  const c = compositeCanvas(Math.min(previewFrame, frameCount() - 1));
  const k = pv.base * pv.zoom * dpr;
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.imageSmoothingEnabled = false;
  pctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  pctx.setTransform(k, 0, 0, k, previewCanvas.width / 2 - pv.cx * k, previewCanvas.height / 2 - pv.cy * k);
  pctx.drawImage(c, 0, 0);
  pctx.setTransform(1, 0, 0, 1, 0, 0);
}
function setPreviewZoom(z, mx, my) {
  const box = previewCanvas.parentElement;
  const old = pv.base * pv.zoom;
  // Punkt unter der Maus (in Sprite-Pixeln) – ohne Zoom liegt das Bild mittig in der Box
  if (mx !== undefined && pv.zoom > 1) {
    const px = pv.cx + (mx - box.clientWidth / 2) / old, py = pv.cy + (my - box.clientHeight / 2) / old;
    pv.zoom = z;
    const nk = pv.base * pv.zoom;
    pv.cx = px - (mx - box.clientWidth / 2) / nk; pv.cy = py - (my - box.clientHeight / 2) / nk;
  } else if (mx !== undefined) {
    const r = previewCanvas.getBoundingClientRect(), b = box.getBoundingClientRect();
    pv.cx = clamp((mx - (r.left - b.left)) / old, 0, doc.w);
    pv.cy = clamp((my - (r.top - b.top)) / old, 0, doc.h);
    pv.zoom = z;
  } else pv.zoom = z;
  if (pv.zoom <= 1) return resetPreviewZoom();
  clampPreviewCenter();
  const lbl = $('#preview-zoom');
  lbl.hidden = false;
  lbl.textContent = (Number.isInteger(pv.zoom) ? pv.zoom : pv.zoom.toFixed(1)) + '×';
  previewLast = 0;
}
(function initPreviewZoom() {
  const box = previewCanvas.parentElement;
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    const b = box.getBoundingClientRect();
    let i = PV_ZOOMS.findIndex((z) => z >= pv.zoom);
    if (i < 0) i = PV_ZOOMS.length - 1;
    i = clamp(i + (e.deltaY < 0 ? 1 : -1), 0, PV_ZOOMS.length - 1);
    setPreviewZoom(PV_ZOOMS[i], e.clientX - b.left, e.clientY - b.top);
  }, { passive: false });
  box.addEventListener('pointerdown', (e) => {
    if (pv.zoom <= 1 || e.button !== 0) return;
    pv.drag = { x: e.clientX, y: e.clientY, cx: pv.cx, cy: pv.cy };
    box.setPointerCapture(e.pointerId);
    box.classList.add('dragging');
  });
  box.addEventListener('pointermove', (e) => {
    if (!pv.drag) return;
    const k = pv.base * pv.zoom;
    pv.cx = pv.drag.cx - (e.clientX - pv.drag.x) / k;
    pv.cy = pv.drag.cy - (e.clientY - pv.drag.y) / k;
    clampPreviewCenter();
    previewLast = 0;
  });
  const end = () => { pv.drag = null; box.classList.remove('dragging'); };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  box.addEventListener('dblclick', resetPreviewZoom);
  $('#preview-zoom').addEventListener('click', resetPreviewZoom);
})();

/* ---------- Farben-UI ---------- */
function updateColorUI() {
  $('#color-primary').style.setProperty('--c', cssColor(settings.primary));
  $('#color-secondary').style.setProperty('--c', cssColor(settings.secondary));
  const [, , , a] = unpack(settings.primary);
  $('#color-input').value = toHex(settings.primary).slice(0, 7);
  if (document.activeElement !== $('#hex-input')) $('#hex-input').value = toHex(settings.primary, true).toUpperCase();
  $('#alpha-input').value = a;
  $('#alpha-val').textContent = Math.round(a / 2.55) + '%';
  $$('.swatch').forEach((s) => {
    const u = Number(s.dataset.color);
    s.classList.toggle('is-primary', u === settings.primary);
    s.classList.toggle('is-secondary', u === settings.secondary && u !== settings.primary);
  });
  requestRender();
}
function addRecent(c) {
  if (!(c >>> 24)) return;
  settings.recent = [c, ...settings.recent.filter((x) => x !== c)].slice(0, 12);
  renderRecent();
  saveSettings();
}
function renderRecent() {
  const box = $('#recent-colors');
  box.innerHTML = '';
  for (const c of settings.recent) {
    const b = document.createElement('button');
    b.style.background = cssColor(c);
    b.title = toHex(c, true).toUpperCase();
    b.onclick = () => { settings.primary = c; updateColorUI(); };
    b.oncontextmenu = (e) => { e.preventDefault(); settings.secondary = c; updateColorUI(); };
    box.appendChild(b);
  }
}
/* Live-Palette „Benutzte Farben“: erkennt automatisch alle Farben im Sprite */
const USED = 'Benutzte Farben';
let usedKey = null;
let usedCounts = new Map();
const isLivePalette = () => settings.paletteName === USED;
function usedColors() {
  const m = new Map();
  for (const L of doc.layers) for (const f of L.frames) {
    for (let i = 0; i < f.length; i++) { const u = f[i]; if (u >>> 24) m.set(u, (m.get(u) || 0) + 1); }
  }
  return m;
}
function colorSortKey(u) {
  const [r, g, b] = unpack(u);
  const [h, sat, l] = rgbToHsl(r, g, b);
  return sat < 0.12 ? [-1, l] : [Math.round(h * 12), l]; // Grautöne zuerst, dann nach Farbton
}
function refreshUsedPalette(force = false) {
  if (!isLivePalette() || !doc) return;
  usedCounts = usedColors();
  const colors = [...usedCounts.keys()].sort((a, b) => {
    const ka = colorSortKey(a), kb = colorSortKey(b);
    return ka[0] - kb[0] || ka[1] - kb[1];
  });
  const key = colors.join(',');
  if (force || key !== usedKey) {
    usedKey = key;
    settings.palette = colors;
    renderPalette();
  } else {
    $$('#palette .swatch').forEach((sw) => { sw.title = swatchTitle(Number(sw.dataset.color)); });
  }
}
function swatchTitle(c) {
  const hex = toHex(c, true).toUpperCase();
  if (!isLivePalette()) return hex;
  return `${hex} · ${usedCounts.get(c) || 0} Pixel`;
}

function renderPalette() {
  $('#pal-add').title = isLivePalette() ? t('Benutzte Farben als eigene Palette speichern – auch in anderen Tabs nutzbar') : t('Primärfarbe zur Palette hinzufügen (bei Vorlagen: als eigene Kopie)');
  const box = $('#palette');
  box.innerHTML = '';
  const live = isLivePalette();
  $('#palette-hint').textContent = live
    ? 'Erkennt automatisch alle Farben im Sprite · Klick: Primär · Rechtsklick: Sekundär · Doppelklick: Farbe überall ersetzen'
    : 'Klick: Primär · Rechtsklick: Sekundär · Strg+Klick: entfernen';
  if (live && !settings.palette.length) {
    box.innerHTML = '<p class="hint palette-empty">Noch keine Farben benutzt – fang einfach an zu zeichnen.</p>';
  }
  settings.palette.forEach((c, idx) => {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.dataset.color = c;
    b.style.background = cssColor(c);
    b.title = swatchTitle(c);
    if (live) b.ondblclick = () => replaceColorDialog(c);
    b.onclick = (e) => {
      if (e.ctrlKey && !live) { settings.palette.splice(idx, 1); paletteEdited(); return; }
      settings.primary = c; updateColorUI();
    };
    b.oncontextmenu = (e) => { e.preventDefault(); settings.secondary = c; updateColorUI(); };
    box.appendChild(b);
  });
  const sel = $('#palette-select');
  sel.innerHTML = '';
  const addOption = (parent, value, text) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    if (value === settings.paletteName) o.selected = true;
    parent.appendChild(o);
    return o;
  };
  addOption(sel, USED, '★ Benutzte Farben (live)');
  const gPre = document.createElement('optgroup');
  gPre.label = 'Vorlagen';
  for (const name of Object.keys(PALETTES)) addOption(gPre, name, name);
  sel.appendChild(gPre);
  const gOwn = document.createElement('optgroup');
  gOwn.label = t('Eigene Paletten ({n}/{max})', { n: customPalettes.length, max: MAX_CUSTOM_PALETTES });
  for (const c of customPalettes) addOption(gOwn, CUSTOM_PREFIX + c.id, `${c.name} (${c.colors.length})`).dataset.i18nSkip = '';
  if (!customPalettes.length) {
    const o = document.createElement('option');
    o.disabled = true;
    o.textContent = 'Noch keine';
    gOwn.appendChild(o);
  }
  sel.appendChild(gOwn);
  const own = isCustomPalette();
  $('#pal-rename').disabled = !own;
  $('#pal-delete').disabled = !own;
  if (!live) {
    $('#palette-hint').textContent = own
      ? 'Klick: Primär · Rechtsklick: Sekundär · Strg+Klick: entfernen'
      : 'Klick: Primär · Rechtsklick: Sekundär · Ändern legt eine eigene Kopie an';
    if (own && !settings.palette.length) box.innerHTML = '<p class="hint palette-empty">Leer – füge mit + die Primärfarbe hinzu oder übernimm Farben aus dem Bild.</p>';
  }
  updateColorUI();
}
/* ---------- Eigene Paletten (mehrere, mit Namen) ---------- */
const MAX_CUSTOM_PALETTES = 20;
const CUSTOM_PREFIX = 'custom:';
let customPalettes = []; // [{ id, name, colors: [u32] }]

function loadCustomPalettes() {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem('pixelbro-test.customPalettes') || 'null'); } catch (e) { stored = null; }
  customPalettes = Array.isArray(stored) ? stored : [];
  // Übernahme der alten einzelnen „Eigene Palette“ (vor 1.2.0) – nur ein einziges Mal:
  // nur wenn es die neue Liste noch gar nicht gibt, danach wird die alte Palette gelöscht.
  // (Bis 1.2.3 lief das bei jeder leeren Liste – gelöschte Paletten kamen beim Neustart zurück.)
  if (stored === null) {
    try {
      const old = JSON.parse(localStorage.getItem('pixelbro-test.customPalette') || 'null');
      if (Array.isArray(old) && old.length) customPalettes.push({ id: newPaletteId(), name: 'Eigene Palette 1', colors: old });
    } catch (e) { /* ignorieren */ }
  }
  try { localStorage.removeItem('pixelbro-test.customPalette'); } catch (e) { /* ignorieren */ }
  customPalettes = customPalettes.filter((c) => c && c.id && Array.isArray(c.colors));
  saveCustomPalettes();
}
function saveCustomPalettes() {
  try { localStorage.setItem('pixelbro-test.customPalettes', JSON.stringify(customPalettes)); } catch (e) { /* ignorieren */ }
}
function newPaletteId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
const isCustomPalette = (name = settings.paletteName) => String(name).startsWith(CUSTOM_PREFIX);
const currentCustom = () => customPalettes.find((c) => CUSTOM_PREFIX + c.id === settings.paletteName) || null;
function nextPaletteName() {
  let i = customPalettes.length + 1;
  while (customPalettes.some((c) => c.name === t('Eigene Palette') + ' ' + i)) i++;
  return t('Eigene Palette') + ' ' + i;
}
function selectPalette(name) {
  settings.paletteName = name;
  if (name === USED) { refreshUsedPalette(true); saveSettings(); return; }
  const custom = currentCustom();
  if (custom) settings.palette = custom.colors.slice();
  else if (PALETTES[name]) settings.palette = PALETTES[name].map(parseHex);
  else { settings.paletteName = 'Bro 32'; settings.palette = PALETTES['Bro 32'].map(parseHex); }
  renderPalette();
  saveSettings();
}
/** Legt eine neue eigene Palette an und wählt sie aus. Gibt null zurück, wenn das Limit erreicht ist. */
function createCustomPalette(name, colors) {
  if (customPalettes.length >= MAX_CUSTOM_PALETTES) {
    toast(t('Maximal {max} eigene Paletten – lösch eine, um Platz zu machen', { max: MAX_CUSTOM_PALETTES }));
    return null;
  }
  const pal = { id: newPaletteId(), name: (name || '').trim() || nextPaletteName(), colors: colors.slice() };
  customPalettes.push(pal);
  saveCustomPalettes();
  selectPalette(CUSTOM_PREFIX + pal.id);
  return pal;
}
/** Nach einer Änderung an settings.palette: eigene Palette speichern – bei Vorlagen eine eigene Kopie anlegen. */
function paletteEdited() {
  const custom = currentCustom();
  if (custom) {
    custom.colors = settings.palette.slice();
    saveCustomPalettes();
    renderPalette();
    saveSettings();
    return;
  }
  const pal = createCustomPalette(nextPaletteName(), settings.palette);
  if (pal) toast(t('Eigene Kopie „{name}“ angelegt – die Vorlage bleibt unverändert', { name: pal.name }));
  else selectPalette(settings.paletteName); // Änderung verwerfen
}
async function askPaletteName(title, value, actions) {
  const body = el(`<div class="field"><label>Name der Palette</label><input type="text" id="pal-name" maxlength="40"></div>`);
  body.querySelector('#pal-name').value = value;
  const res = await modal({ title, body, actions: actions || [{ label: 'Abbrechen', value: false }, { label: 'OK', value: true, primary: true }] });
  if (!res) return null;
  return { action: res, name: body.querySelector('#pal-name').value.trim() || value };
}
async function newPaletteDialog() {
  if (customPalettes.length >= MAX_CUSTOM_PALETTES) return createCustomPalette('', []);
  const r = await askPaletteName('Neue Palette', nextPaletteName(), [{ label: 'Abbrechen', value: false }, { label: 'Anlegen', value: true, primary: true }]);
  if (!r) return;
  const pal = createCustomPalette(r.name, []);
  if (pal) toast(t('„{name}“ angelegt – füge mit + die Primärfarbe hinzu oder übernimm Farben aus dem Bild', { name: pal.name }));
}
async function renamePaletteDialog() {
  const custom = currentCustom();
  if (!custom) return toast('Nur eigene Paletten lassen sich umbenennen');
  const r = await askPaletteName('Palette umbenennen', custom.name, [{ label: 'Abbrechen', value: false }, { label: 'Umbenennen', value: true, primary: true }]);
  if (!r) return;
  custom.name = r.name;
  saveCustomPalettes();
  renderPalette();
}
async function deletePaletteDialog() {
  const custom = currentCustom();
  if (!custom) return toast('Nur eigene Paletten lassen sich löschen');
  const body = el('<p data-i18n-skip></p>');
  body.firstChild.textContent = t('Die Palette {name} mit {n} Farben wird gelöscht. Deine Bilder bleiben unverändert.', { name: `„${custom.name}“`, n: custom.colors.length });
  const ok = await modal({ title: 'Palette löschen?', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Löschen', value: true, primary: true }] });
  if (!ok) return;
  customPalettes = customPalettes.filter((c) => c !== custom);
  saveCustomPalettes();
  selectPalette('Bro 32');
  toast(t('„{name}“ gelöscht', { name: custom.name }));
}
async function paletteFromImageDialog() {
  const set = new Set();
  for (const L of doc.layers) for (const f of L.frames) for (const u of f) if (u >>> 24) set.add(u);
  if (!set.size) return toast('Das Bild enthält noch keine Farben');
  if (set.size > 256) return toast(t('Zu viele Farben ({n}) – maximal 256', { n: set.size }));
  const colors = [...set].sort((a, b) => rgbToHsl(...unpack(a).slice(0, 3))[0] - rgbToHsl(...unpack(b).slice(0, 3))[0]);
  const custom = currentCustom();
  const defName = fileInfo.name && fileInfo.name !== 'unbenannt' ? baseName() : nextPaletteName();
  const actions = [{ label: 'Abbrechen', value: false }];
  if (custom) actions.push({ label: t('„{name}“ ersetzen', { name: custom.name }), value: 'replace' });
  actions.push({ label: 'Als neue Palette', value: 'new', primary: true });
  const r = await askPaletteName(t('{n} Farben aus dem Bild übernehmen', { n: set.size }), defName, actions);
  if (!r) return;
  if (r.action === 'replace' && custom) {
    custom.colors = colors;
    custom.name = r.name;
    saveCustomPalettes();
    selectPalette(CUSTOM_PREFIX + custom.id);
    toast(t('„{name}“ mit {n} Farben ersetzt', { name: custom.name, n: set.size }));
  } else {
    const pal = createCustomPalette(r.name, colors);
    if (pal) toast(t('Neue Palette „{name}“ mit {n} Farben', { name: pal.name, n: set.size }));
  }
}
/** Projektpalette beim Öffnen: passende Palette auswählen oder als eigene Palette anlegen. */
function adoptProjectPalette(colors, projectName) {
  if (!colors.length || isLivePalette()) return;
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const custom = customPalettes.find((c) => same(c.colors, colors));
  if (custom) return selectPalette(CUSTOM_PREFIX + custom.id);
  const preset = Object.keys(PALETTES).find((k) => same(PALETTES[k].map(parseHex), colors));
  if (preset) return selectPalette(preset);
  if (customPalettes.length < MAX_CUSTOM_PALETTES) createCustomPalette(t('Projekt') + ' ' + projectName.replace(/\.[^.]+$/, ''), colors);
}

/* ---------- GB-Studio-Prüfung (Game Boy Color / Game Boy klassisch) ----------
   Game Boy Color: Hintergründe bestehen aus 8×8-Kacheln, jede Kachel nutzt genau eine Palette mit 4 Farben.
     7 Paletten sind frei, die 8. ist für Text/UI reserviert. Die Farben werden zu möglichst wenigen
     4er-Paletten zusammengefasst. Dazu: verschiedene Kacheln (max. 384).
   Game Boy (klassisch): nur die 4 Grüntöne erlaubt (bei Sprites zusätzlich #65FF00 als Transparenz),
     verschiedene Kacheln (max. 192). Fremde Farben werden markiert und gezählt. */
const GB_TILE = 8, GB_COLORS = 4, GB_MAX_PALETTES = 7;
const GB_TILE_LIMIT = { color: 384, classic: 192 };
const GB_CLASSIC_COLORS = ['e0f8cf', '86c06c', '306850', '071821'].map(parseHex);
const GB_SPRITE_TRANSPARENT = parseHex('65ff00');
const GB_HUES = ['#7c5cff', '#22c3e6', '#3ddc84', '#ffb020', '#ff5ca8', '#a0e000', '#ff7a45', '#4f8bff', '#c58cff', '#00d0a0'];
const gbView = { on: false, result: null, timer: null, filter: -1 }; // filter: nur diese Palette im Bild zeigen (-1 = alle)
const pl = (n, one, many, vars = {}) => t(n === 1 ? one : many, { n, ...vars });
const gbMode = () => (settings.gbMode === 'classic' ? 'classic' : 'color');

/* GB Studio rechnet Farben vor dem Einteilen in die echten GBC-Farben um (Farbkorrektur „Standard“,
   lib/color/reverseColorCorrection.ts). Zwei Farben, die dabei gleich werden, zählen als eine. */
let gbcLut = null;
const gbcCanonCache = new Map();
function gbcCanonical(u) {
  const [r, g, b] = unpack(u);
  const key = (r << 16) | (g << 8) | b;
  if (gbcCanonCache.has(key)) return gbcCanonCache.get(key);
  if (!gbcLut) {
    gbcLut = new Map();
    for (let R = 0; R < 32; R++) for (let G = 0; G < 32; G++) for (let B = 0; B < 32; B++) {
      const corrected = ((((R * 13 + G * 2 + B) >> 1) << 16) | ((G * 3 + B) << 9) | ((R * 3 + G * 2 + B * 11) >> 1)) >>> 0;
      gbcLut.set(corrected, (R << 10) | (G << 5) | B);
    }
  }
  let res = gbcLut.get(key);
  if (res === undefined) {
    let bd = Infinity;
    for (const [c2, raw] of gbcLut) {
      const dr = r - ((c2 >> 16) & 255), dg = g - ((c2 >> 8) & 255), db = b - (c2 & 255);
      const d = dr * dr + dg * dg + db * db;
      if (d < bd) { bd = d; res = raw; }
    }
  }
  gbcCanonCache.set(key, res);
  return res;
}

/* Verschiedene Kacheln wie GB Studio zählen (compileImages.ts, autoColor.ts, autoFlip.ts):
   - Eine Kachel speichert nur Farbnummern 0–3. Gleiches Muster mit anderer Palette = dieselbe Kachel.
   - Die Farbnummer kommt aus der Palette, die GB Studio der Kachel gibt (nach Helligkeit einsortiert,
     fillVariablePalette); Farben, die nicht drin sind, nehmen die ähnlichste.
   - Im Farbmodus erkennt GB Studio gespiegelte Kacheln (waagerecht, senkrecht, beides) – „Auto Tile Flip“.
   - Nur ganze 8×8-Kacheln zählen (Reste am Rand schneidet GB Studio ab). */
// Palette 8 (Text/UI): so, wie GB Studio die Farben anzeigt („Hex-Farbe“). Vorgabe-UI von GB Studio:
const GB_UI_DEFAULT = ['f4e8cc', '9ac8bd', '4f6c6d', '0f2a37'];
const gbUiDisplay = () => (Array.isArray(settings.gbUi) && settings.gbUi.length === 4 && settings.gbUi.every((h) => parseHex(h)) ? settings.gbUi : GB_UI_DEFAULT).map((h) => h.replace('#', '').toLowerCase());
const gbUiRaw = () => gbUiDisplay().map((h) => gbcHex(parseHex('#' + h)));
const GB_EMPTY_PALETTE = ['f8f8f8', 'a0a0a0', '585858', '080808'];
function gbcHex(u) {
  if (!u) return '000000';
  const raw = gbcCanonical(u);
  return [(raw >> 10) & 31, (raw >> 5) & 31, raw & 31].map((v) => Math.round((v / 31) * 255).toString(16).padStart(2, '0')).join('');
}
function hexLabL(hex) {
  const v = [0, 2, 4].map((i) => { const c = parseInt(hex.substr(i, 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  const y = 0.2126729 * v[0] + 0.7151522 * v[1] + 0.072175 * v[2];
  return 116 * (y > 0.008856452 ? Math.cbrt(y) : y / 0.12841855 + 0.137931034) - 16;
}
const hexDist = (a, b) => [0, 2, 4].reduce((s2, i) => s2 + Math.abs(parseInt(a.substr(i, 2), 16) - parseInt(b.substr(i, 2), 16)), 0);
function gbsFillPalette(hexes) {
  const A = [100, 66, 33, 0];
  const slot = (hex) => { const g = parseInt(hex.substr(2, 2), 16); return g < 65 ? 3 : g < 130 ? 2 : g < 205 ? 1 : 0; };
  const colors = hexes.map((hex) => ({ hex, l: hexLabL(hex) })).sort((a, b) => b.l - a.l)
    .map((c2) => ({ ...c2, index: slot(c2.hex) })).sort((a, b) => a.index - b.index);
  const res = [undefined, undefined, undefined, undefined], overflow = [];
  for (let i = 0; i < colors.length;) {
    const s2 = colors[i].index, start = i;
    while (i < colors.length && colors[i].index === s2) i++;
    const group = colors.slice(start, i).sort((a, b) => Math.abs(a.l - A[s2]) - Math.abs(b.l - A[s2]));
    if (res[s2] === undefined) res[s2] = group[0].hex; else overflow.push(group[0]);
    overflow.push(...group.slice(1));
  }
  overflow.sort((a, b) => Math.abs(a.l - A[a.index]) - Math.abs(b.l - A[b.index]));
  for (const c2 of overflow) {
    let k = -1;
    for (let i = c2.index + 1; i < 4 && k < 0; i++) if (res[i] === undefined) k = i;
    for (let i = c2.index - 1; i >= 0 && k < 0; i--) if (res[i] === undefined) k = i;
    if (k >= 0) res[k] = c2.hex;
  }
  return res.map((x) => x || '000000');
}
// Paletten so, wie GB Studio sie ablegt (setUIPalette): Platz = Nummer % 8. Ab 8 Paletten braucht GB Studio
// Platz 8 für die Text-/UI-Palette: die Palette unter den ersten 7, die ihr am ähnlichsten ist, bekommt deren Farben,
// Palette 8 rückt auf ihren Platz. replaced = diese Palette (sonst -1).
function gbsSlots(palettes) {
  let pals = palettes.map((p) => gbsFillPalette([...new Set(p.map(gbcHex))]));
  let slotOf = (i) => i % 8, replaced = -1;
  const ui = gbUiRaw();
  if (pals.length < 8) {
    pals = pals.slice(0, 7);
    while (pals.length < 7) pals.push(GB_EMPTY_PALETTE);
    pals.push(ui);
  } else {
    let ri = 0, best = Infinity;
    for (let i = 0; i <= Math.min(6, pals.length - 1); i++) {
      const d = [0, 1, 2, 3].reduce((s2, k) => s2 + hexDist(pals[i][k], ui[k]), 0);
      if (d < best) { best = d; ri = i; }
    }
    const at7 = pals[7];
    pals = pals.slice(0, 8); pals[ri] = at7; pals[7] = ui;
    slotOf = (i) => { const m = i % 8; return m === ri ? 7 : m === 7 ? ri : m; };
    replaced = ri;
  }
  return { pals, slotOf, replaced };
}
function gbsTileCount(tiles, slots, cols, rows, w, h) {
  const { pals, slotOf } = slots;
  const fullCols = Math.floor(w / GB_TILE), fullRows = Math.floor(h / GB_TILE);
  const plain = new Set(), flipped = new Set();
  let flip = 0;
  const N = GB_TILE;
  for (let ty = 0; ty < fullRows; ty++) for (let tx = 0; tx < fullCols; tx++) {
    const tile = tiles[ty * cols + tx];
    const pal = pals[slotOf(Math.max(0, tile.gbs))];
    const cache = new Map();
    const idx = tile.pixels.map((u) => {
      if (cache.has(u)) return cache.get(u);
      const hex = gbcHex(u);
      let bi = 0, bd = Infinity;
      pal.forEach((c2, i) => { const d = hexDist(hex, c2); if (d < bd) { bd = d; bi = i; } });
      cache.set(u, bi);
      return bi;
    });
    const key = (fx, fy) => { let k = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) k += idx[(fy ? N - 1 - y : y) * N + (fx ? N - 1 - x : x)]; return k; };
    const k0 = key(false, false);
    plain.add(k0);
    const vs = [k0, key(true, false), key(false, true), key(true, true)];
    if (!vs.some((k) => flipped.has(k))) { flipped.add(k0); flip++; }
  }
  return { plain: plain.size, flip };
}

// Wie viele Paletten bildet GB Studio, wenn Farbe from durch to ersetzt wird? (für geprüfte Tausch-Vorschläge)
/* Paletten zusammenlegen genau wie GB Studio (compressPalettes): immer das erste Paar (i, j), das zusammen
   höchstens 4 Farben hat, wird zu i vereinigt, j fällt weg – dann von vorn. Schneller nachgebaut (seit 1.9.3):
   Paare vor i und vor j wurden schon geprüft und passen auch nach dem Vergrößern von i nicht (eine größere
   Palette passt erst recht nicht) – also geht es bei (i, j) weiter statt ganz von vorn. Gleiches Ergebnis,
   aber auch bei tausenden Farbkombinationen (große Bilder, 960 × 859) in Sekundenbruchteilen statt Minuten. */
function gbsMerge(palettes, origins) {
  const unionSize = (a, b) => { let n = a.length; for (const u of b) if (!a.includes(u)) { if (++n > GB_COLORS) return n; } return n; };
  for (let i = 0; i < palettes.length; i++) {
    for (let j = i + 1; j < palettes.length;) {
      if (unionSize(palettes[i], palettes[j]) <= GB_COLORS) {
        for (const u of palettes[j]) if (!palettes[i].includes(u)) palettes[i].push(u);
        if (origins) { origins[i] = origins[i].concat(origins[j]); origins.splice(j, 1); }
        palettes.splice(j, 1);
      } else j++;
    }
  }
  return palettes;
}
function gbsPaletteCount(tiles, from, to) {
  const seen = new Set(), sets = [];
  for (const tile of tiles) {
    const first = [];
    for (let u of tile.pixels) { if (u === from) u = to; if (u && !first.includes(u)) { first.push(u); if (first.length === GB_COLORS) break; } }
    if (!first.length) continue;
    const key = first.slice().sort().join(',');
    if (!seen.has(key)) { seen.add(key); sets.push(first); }
  }
  return gbsMerge(sets).length;
}

const gbClassicSlot = (g) => (g < 65 ? 3 : g < 130 ? 2 : g < 205 ? 1 : 0);

/** Farben im ganzen Dokument tauschen (alle Ebenen und Frames, Deckkraft bleibt). map: Farbe (deckend) → neue Farbe */
function gbRecolor(map) {
  commitFloat(false);
  pushUndo();
  let n = 0;
  for (const L of doc.layers) for (const f of L.frames) for (let i = 0; i < f.length; i++) {
    const u = f[i];
    if (!(u >>> 24)) continue;
    const to = map.get((u | 0xff000000) >>> 0);
    if (to === undefined) continue;
    const v = ((to & 0x00ffffff) | (u & 0xff000000)) >>> 0;
    if (v !== u) { f[i] = v; n++; }
  }
  for (const k of ['primary', 'secondary']) { const to = map.get(settings[k] >>> 0); if (to !== undefined) settings[k] = to; }
  afterPaint();
  updateColorUI();
  return n;
}

/** Überzählige Pixel (Kacheln mit mehr als 4 Farben) so umfärben, wie GB Studio es tut: ähnlichste Farbe der Kachel-Palette */
function gbFixExtraPixels(r) {
  commitFloat(false);
  pushUndo();
  let n = 0;
  const near = (u, list) => { const [a, b, c] = unpack(u); let best = list[0], bd = Infinity; for (const v of list) { const [x, y, z] = unpack(v); const d = Math.abs(a - x) + Math.abs(b - y) + Math.abs(c - z); if (d < bd) { bd = d; best = v; } } return best; };
  for (const tile of r.bad) {
    if (!tile.keep || !tile.keep.length) continue;
    tile.pixels.forEach((u, k) => {
      if (!u || tile.keep.includes(u)) return;
      const x = tile.tx * GB_TILE + (k % GB_TILE), y = tile.ty * GB_TILE + Math.floor(k / GB_TILE);
      if (x >= doc.w || y >= doc.h) return;
      const to = near(u, tile.keep), i = y * doc.w + x;
      for (let li = doc.layers.length - 1; li >= 0; li--) {
        const L = doc.layers[li];
        if (!L.visible) continue;
        const f = L.frames[cur.frame], v = f[i];
        if (!(v >>> 24)) continue;
        f[i] = ((to & 0x00ffffff) | (v & 0xff000000)) >>> 0; n++;
        break;
      }
    });
  }
  afterPaint();
  updateColorUI();
  return n;
}

function gbAnalyze() {
  const mode = gbMode();
  const { w, h } = doc;
  const c = compositeCanvas(cur.frame, false);
  const px = new Uint32Array(c.getContext('2d').getImageData(0, 0, w, h).data.buffer);
  const cols = Math.ceil(w / GB_TILE), rows = Math.ceil(h / GB_TILE);
  const solidRaw = (u) => ((u >>> 24) ? (u | 0xff000000) >>> 0 : 0); // Deckkraft spielt keine Rolle, 0 = transparent
  const repOf = new Map(), repByCanon = new Map();
  const solid = mode === 'classic' ? solidRaw : (u) => {
    u = solidRaw(u);
    if (!u) return 0;
    let rep = repOf.get(u);
    if (rep === undefined) {
      const k = gbcCanonical(u);
      rep = repByCanon.get(k);
      if (rep === undefined) { rep = u; repByCanon.set(k, u); }
      repOf.set(u, rep);
    }
    return rep;
  };
  const tiles = [];
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
    const set = new Set(), pixels = [];
    for (let y = ty * GB_TILE; y < ty * GB_TILE + GB_TILE; y++) {
      for (let x = tx * GB_TILE; x < tx * GB_TILE + GB_TILE; x++) {
        const u = x < w && y < h ? solid(px[y * w + x]) : 0;
        pixels.push(u);
        if (u) set.add(u);
      }
    }
    tiles.push({ tx, ty, colors: [...set], pixels, palette: -1 });
  }
  const res = { solid, mode, tiles, cols, rows, partial: w % GB_TILE !== 0 || h % GB_TILE !== 0, tileLimit: GB_TILE_LIMIT[mode] };

  if (mode === 'classic') {
    // Wie GB Studio (tileDataIndexFn): Der klassische Game Boy kennt nur 4 Stufen. GB Studio schaut nur auf den
    // Grünanteil: ab 205 hellste, ab 130 hell, ab 65 dunkel, darunter dunkelste Farbe. Genaue HEX-Codes sind egal.
    // Problem ist nur: eine Farbe liegt direkt an einer Grenze (rutscht leicht in die falsche Stufe) oder
    // zwei deutlich verschiedene Farben landen in derselben Stufe (werden im Spiel gleich).
    const allowed = new Set(GB_CLASSIC_COLORS);
    if (settings.gbSprite) allowed.add(GB_SPRITE_TRANSPARENT);
    const count = new Map();
    for (let i = 0; i < px.length; i++) { const u = solid(px[i]); if (u) count.set(u, (count.get(u) || 0) + 1); }
    const info = new Map();
    for (const u of count.keys()) {
      if (allowed.has(u)) { info.set(u, { slot: u === GB_SPRITE_TRANSPARENT ? -1 : GB_CLASSIC_COLORS.indexOf(u), exact: true }); continue; }
      const g = unpack(u)[1];
      const slot = gbClassicSlot(g);
      const edge = [65, 130, 205].some((th) => Math.abs(g - th) <= 6);
      info.set(u, { slot, exact: false, edge, target: GB_CLASSIC_COLORS[slot] });
    }
    // Deutlich verschiedene Farben in derselben Stufe?
    const bySlot = new Map();
    for (const [u, f] of info) if (f.slot >= 0) { if (!bySlot.has(f.slot)) bySlot.set(f.slot, []); bySlot.get(f.slot).push(u); }
    for (const list of bySlot.values()) {
      if (list.length < 2) continue;
      for (const a of list) for (const b of list) {
        if (a === b) continue;
        const A = unpack(a), B = unpack(b);
        if (Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2])) > 40) {
          const f = info.get(a); if (!f.exact) { f.merge = b; }
        }
      }
    }
    const foreign = [], mapped = [], bad = new Set();
    for (const [u, f] of info) {
      if (f.exact) continue;
      const entry = { u, n: count.get(u), target: f.target, edge: f.edge, merge: f.merge };
      if (f.edge || f.merge) { foreign.push(entry); bad.add(u); } else mapped.push(entry);
    }
    foreign.sort((a, b) => b.n - a.n); mapped.sort((a, b) => b.n - a.n);
    res.foreign = foreign.map((e) => [e.u, e.n]);
    res.foreignInfo = foreign;
    res.mapped = mapped;
    res.foreignPixels = [];
    if (bad.size) for (let i = 0; i < px.length; i++) if (bad.has(solid(px[i]))) res.foreignPixels.push(i);
    for (const tile of tiles) tile.foreign = tile.colors.some((u) => bad.has(u));
    // Kacheln zählen wie GB Studio: nach Stufe (Farbnummer), ohne Spiegeln (gibt es nur im Farbmodus)
    const slotKey = (u) => (u ? (info.get(u).slot < 0 ? 0 : info.get(u).slot) : 0);
    const fc = Math.floor(w / GB_TILE), fr = Math.floor(h / GB_TILE);
    const keys = new Set();
    for (let ty = 0; ty < fr; ty++) for (let tx = 0; tx < fc; tx++) keys.add(tiles[ty * cols + tx].pixels.map(slotKey).join(''));
    res.uniqueTiles = keys.size;
    res.ok = !res.foreignPixels.length && res.uniqueTiles <= res.tileLimit;
    return res;
  }

  const bad = tiles.filter((tile) => tile.colors.length > GB_COLORS);
  // Paletten genau so bilden wie GB Studio im Modus „Automatisch“ (autoColor.ts):
  // 1. pro Kachel die ersten 4 Farben in Lese-Reihenfolge, gleiche Farbsets nur einmal (Reihenfolge des ersten Auftretens)
  // 2. immer das erste Paar zusammenlegen, das zusammen höchstens 4 Farben hat – so lange, bis nichts mehr geht
  // Das ist nicht immer die kleinstmögliche Aufteilung – aber genau die, die GB Studio benutzt.
  const seenSets = new Set();
  const gbsSets = [];
  for (const tile of tiles) {
    const first = [];
    for (const u of tile.pixels) if (u && !first.includes(u)) { first.push(u); if (first.length === GB_COLORS) break; }
    if (!first.length) continue;
    const key = first.slice().sort().join(',');
    tile.setKey = key;
    if (!seenSets.has(key)) { seenSets.add(key); gbsSets.push(first); }
  }
  const palettes = gbsSets.map((p) => p.slice());
  const origins = gbsSets.map((p) => [p.slice().sort().join(',')]);
  gbsMerge(palettes, origins);
  // Welche Palette GB Studio jeder Kachel wirklich gibt
  const gbsOf = new Map();
  origins.forEach((keys, i) => keys.forEach((k) => gbsOf.set(k, i)));
  for (const tile of tiles) tile.gbs = tile.setKey !== undefined ? gbsOf.get(tile.setKey) : -1;
  const light = (u) => { const [r, g, b] = unpack(u); return r * 0.299 + g * 0.587 + b * 0.114; };
  palettes.forEach((p) => p.sort((a, b) => light(b) - light(a))); // hell → dunkel wie in GB Studio
  // Zuordnung Kachel → Palette. Passt eine Kachel in mehrere Paletten (z. B. nur Weiß + Dunkel),
  // bekommt sie die Palette ihrer Nachbarn – so zeigt das Bild, was beim Zeichnen gemeint war.
  // tile.multi = true: Die Kachel würde auch in andere Paletten passen (Anzeige „6+“).
  // Schnell nachschlagen: welche Paletten enthalten eine Farbe? (aufsteigend – gleiches Ergebnis wie alle durchgehen)
  const palsWith = new Map();
  palettes.forEach((p, i) => p.forEach((c2) => { let l = palsWith.get(c2); if (!l) palsWith.set(c2, l = []); l.push(i); }));
  for (const tile of tiles) {
    let cand = [];
    if (tile.colors.length && tile.colors.length <= GB_COLORS) {
      let base = null;
      for (const c2 of tile.colors) { const l = palsWith.get(c2) || []; if (!base || l.length < base.length) base = l; }
      cand = base.filter((i) => tile.colors.every((c2) => palettes[i].includes(c2)));
    }
    tile.candidates = cand;
    tile.multi = tile.candidates.length > 1;
    tile.palette = tile.candidates.length === 1 ? tile.candidates[0] : -1;
  }
  const at = (tx, ty) => (tx >= 0 && ty >= 0 && tx < cols && ty < rows ? tiles[ty * cols + tx] : null);
  const NB = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const tile of tiles) {
      if (!tile.multi) continue;
      const votes = new Map();
      NB.forEach(([dx, dy], k) => {
        const n = at(tile.tx + dx, tile.ty + dy);
        if (!n || n.palette < 0 || !tile.candidates.includes(n.palette)) return;
        // Wie viele Pixel laufen über die gemeinsame Kante mit derselben Farbe weiter? (zählt am meisten)
        let flow = 0;
        if (k < 4) for (let i = 0; i < GB_TILE; i++) {
          const a = dx ? tile.pixels[i * GB_TILE + (dx > 0 ? GB_TILE - 1 : 0)] : tile.pixels[(dy > 0 ? GB_TILE - 1 : 0) * GB_TILE + i];
          const b = dx ? n.pixels[i * GB_TILE + (dx > 0 ? 0 : GB_TILE - 1)] : n.pixels[(dy > 0 ? 0 : GB_TILE - 1) * GB_TILE + i];
          if (a && a === b) flow++;
        }
        votes.set(n.palette, (votes.get(n.palette) || 0) + flow * 3 + (k < 4 ? 2 : 1) + (n.multi ? 0 : 1));
      });
      if (!votes.size) continue;
      const best = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
      if (best !== tile.palette) { tile.palette = best; changed = true; }
    }
    if (!changed) break;
  }
  // Ohne passende Nachbarn: die Palette, die sonst am häufigsten vorkommt
  const firm = palettes.map(() => 0);
  for (const tile of tiles) if (tile.palette >= 0) firm[tile.palette]++;
  for (const tile of tiles) {
    if (tile.multi && tile.palette < 0) tile.palette = tile.candidates.slice().sort((a, b) => firm[b] - firm[a] || a - b)[0];
  }
  const uses = palettes.map(() => 0);
  for (const tile of tiles) if (tile.gbs >= 0 && tile.colors.length <= GB_COLORS) uses[tile.gbs]++;
  // Welche Paletten bekommen in GB Studio falsche Farben? Die, die der Text-/UI-Palette weichen muss,
  // und alle ab Nummer 9 (die landen auf dem Platz einer anderen Palette). Palette 8 selbst rückt nur auf.
  const slots = gbsSlots(palettes);
  // Was wird aus den Farben der ersetzten Palette? GB Studio nimmt je Farbe die ähnlichste der Palette 8.
  // Sind alle fast gleich (z. B. eigene Palette 8 mit denselben Grautönen), sieht man in GB Studio keinen Unterschied.
  let uiMap = [], uiClose = false;
  if (slots.replaced >= 0) {
    const ui = gbUiRaw(), disp = gbUiDisplay();
    uiMap = palettes[slots.replaced].map((u) => {
      const h = gbcHex(u);
      let k = 0, bd = Infinity;
      ui.forEach((c2, i) => { const d = hexDist(h, c2); if (d < bd) { bd = d; k = i; } });
      const to = parseHex('#' + disp[k]);
      const [r1, g1, b1] = unpack(u), [r2, g2, b2] = unpack(to);
      return { from: u, to, same: Math.max(Math.abs(r1 - r2), Math.abs(g1 - g2), Math.abs(b1 - b2)) <= 40 };
    });
    uiClose = palettes.length === 8 && uiMap.every((m) => m.same);
  }
  const over = new Set(palettes.map((_, i) => i).filter((i) => (i === slots.replaced && !uiClose) || i >= 8));
  // Kacheln, die GB Studio einer solchen Palette gibt, zeigen genau diese (rot) – nicht die Nachbar-Palette
  for (const tile of tiles) if (over.has(tile.gbs) && tile.colors.length <= GB_COLORS) tile.palette = tile.gbs;
  // Verschiedene Kacheln genau wie GB Studio zählen
  const tileCount = gbsTileCount(tiles, slots, cols, rows, w, h);
  // Rote Kacheln: welche Farben sind zu viel? Behalten wird die Palette (oder die 4 häufigsten Farben der Kachel),
  // die die meisten Pixel abdeckt – alles andere ist „zu viel“ und wird einzeln markiert.
  const extraColors = new Map(), extraPixels = [];
  for (const tile of bad) {
    const count = new Map();
    for (const u of tile.pixels) if (u) count.set(u, (count.get(u) || 0) + 1);
    const covered = (set) => { let n = 0; for (const [u, c] of count) if (set.includes(u)) n += c; return n; };
    let keep = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, GB_COLORS).map(([u]) => u);
    let best = covered(keep);
    for (const p of palettes) { const n = covered(p); if (n > best) { best = n; keep = p; } }
    tile.keep = keep;
    tile.extra = [];
    tile.pixels.forEach((u, k) => {
      if (!u || keep.includes(u)) return;
      const x = tile.tx * GB_TILE + (k % GB_TILE), y = tile.ty * GB_TILE + Math.floor(k / GB_TILE);
      if (x >= w || y >= h) return;
      extraPixels.push(y * w + x);
      extraColors.set(u, (extraColors.get(u) || 0) + 1);
      if (!tile.extra.includes(u)) tile.extra.push(u);
    });
  }
  // Mehr als 7 Paletten: die mit den wenigsten Kacheln gelten als „zu viel“ – die lassen sich am leichtesten einsparen
  // GB Studio hat nur 7 Plätze – Paletten ab Platz 8 bringt es nicht mehr unter (es legt sie auf andere Paletten,
  // die Kacheln bekommen dann falsche Farben, z. B. grau statt blau)
  // Fast gleiche Farben: Zusammenlegen spart oft eine Palette
  const near = [];
  // Tausch-Tipps nur, wenn es knapp ist: Ein einzelner Farbtausch spart selten mehr als ein paar Paletten. Bei sehr vielen
  // Paletten (z. B. großes Übersichtsbild) wäre das Durchrechnen jedes Tipps sehr langsam und brächte nichts
  if (palettes.length > GB_MAX_PALETTES && palettes.length <= GB_MAX_PALETTES * 2) {
    const all = [...new Set(palettes.flat())];
    for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
      const A = unpack(all[a]), B = unpack(all[b]);
      const d = Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]);
      if (d <= 36) near.push([all[a], all[b], d]);
    }
    near.sort((x, y) => x[2] - y[2]);
    // Nur Vorschläge zeigen, die wirklich helfen: jeden Tausch (a → b oder b → a) wie GB Studio durchrechnen
    const verified = [];
    for (const [a, b] of near.slice(0, 12)) {
      if (gbsPaletteCount(tiles, a, b) <= GB_MAX_PALETTES) verified.push([a, b]);
      else if (gbsPaletteCount(tiles, b, a) <= GB_MAX_PALETTES) verified.push([b, a]);
    }
    near.length = 0; near.push(...verified);
  }
  Object.assign(res, { palettes, uses, bad, over, near, uiReplaced: slots.replaced, uiMap, uiClose, uniqueTiles: tileCount.flip, uniqueTilesNoFlip: tileCount.plain, extraPixels, extra: [...extraColors.entries()].sort((a, b) => b[1] - a[1]) });
  res.ok = !bad.length && (palettes.length <= GB_MAX_PALETTES || uiClose) && res.uniqueTiles <= res.tileLimit;
  return res;
}

function scheduleGbCheck() {
  if (!gbView.on) return;
  clearTimeout(gbView.timer);
  // große Bilder: etwas länger warten, damit die Prüfung nicht nach jedem Pixel neu rechnet
  const delay = doc.w * doc.h > 300000 ? 700 : 120;
  gbView.timer = setTimeout(() => { gbView.result = gbAnalyze(); updateGbHud(); requestRender(); }, delay);
}

function setGbView(on) {
  gbView.on = on;
  gbView.result = on ? gbAnalyze() : null;
  updateGbHud();
  requestRender();
}

function updateGbHud() {
  const hud = $('#gb-hud');
  if (!gbView.on || !gbView.result) { hud.hidden = true; $('#gb-legend').hidden = true; return; }
  const r = gbView.result;
  hud.hidden = false;
  renderGbLegend(r);
  hud.classList.toggle('warn', !r.ok);
  const tilesTxt = t('Kacheln {n}/{max}', { n: r.uniqueTiles, max: r.tileLimit });
  if (r.mode === 'classic') {
    $('#gb-hud-text').textContent = 'Game Boy · ' + (r.foreignPixels.length
      ? pl(r.foreign.length, '1 Farbe mit Problem', '{n} Farben mit Problemen')
      : r.mapped.length ? t('passt') : t('nur die 4 Farben')) + ' · ' + tilesTxt;
  } else {
    $('#gb-hud-text').textContent = t('GBC-Paletten {n}/{max}', { n: r.palettes.length, max: GB_MAX_PALETTES })
      + ' · ' + tilesTxt
      + (r.bad.length ? ' · ' + pl(r.bad.length, '1 Kachel mit mehr als 4 Farben', '{n} Kacheln mit mehr als 4 Farben') : '');
  }
}

/** Kleine Paletten-Übersicht unter der Anzeige oben links – Klick auf eine Farbe = Primär, Rechtsklick = Sekundär. */
function renderGbLegend(r) {
  const box = $('#gb-legend');
  const sw = (u) => `<button class="gb-lsw" data-c="${u}" style="background:${cssColor(u)}" title="${toHex(u).toUpperCase()}"></button>`;
  const empty = '<span class="gb-lsw empty"></span>';
  let rows = [];
  if (r.mode === 'classic') {
    const allowed = GB_CLASSIC_COLORS.concat(settings.gbSprite ? [GB_SPRITE_TRANSPARENT] : []);
    rows.push(`<div class="gb-lrow"><span class="gb-ltag ok">✓</span>${allowed.map(sw).join('')}</div>`);
    if (r.foreign.length) rows.push(`<div class="gb-lrow"><span class="gb-ltag warn">!</span>${r.foreign.slice(0, 8).map(([u]) => sw(u)).join('')}${r.foreign.length > 8 ? `<span class="gb-lmore">+${r.foreign.length - 8}</span>` : ''}</div>`);
  } else {
    if (gbView.filter >= r.palettes.length) gbView.filter = -1;
    // Sehr viele Paletten (große Übersichtsbilder): nur die ersten 12 Zeilen, Rest als „+N“
    rows = r.palettes.slice(0, 12).map((p, i) => `<div class="gb-lrow${r.over.has(i) ? ' gb-over' : ''}${gbView.filter >= 0 && gbView.filter !== i ? ' dim' : ''}" ${r.over.has(i) ? `title="${t('Palette zu viel – {n} Kacheln bekommen in GB Studio andere Farben', { n: r.uses[i] })}"` : ''}><button class="gb-ltag gb-lpick${gbView.filter === i ? ' active' : ''}" data-pal="${i}" title="${t('Klick: nur Palette {n} im Bild zeigen', { n: i + 1 })}" style="background:${r.over.has(i) ? '#ff3250' : GB_HUES[i % GB_HUES.length]}">${i + 1}</button>${p.map(sw).join('')}${empty.repeat(GB_COLORS - p.length)}</div>`);
    if (r.palettes.length > 12) rows.push(`<div class="gb-lrow gb-lmore-row"><span class="gb-lmore">${t('+{n} weitere Paletten', { n: r.palettes.length - 12 })}</span></div>`);
    if (r.extra.length) rows.push(`<div class="gb-lrow"><span class="gb-ltag warn">!</span>${r.extra.slice(0, 8).map(([u]) => sw(u)).join('')}${r.extra.length > 8 ? `<span class="gb-lmore">+${r.extra.length - 8}</span>` : ''}</div>`);
  }
  if (r.mode === 'classic' || (r.palettes && r.palettes.length)) { // leeres Bild: keine Knöpfe, nur die Anzeige oben
    const on = settings.gbLabels !== false, lines = settings.gbLines !== false;
    // Ohne Linien keine Zahlen (sie gehörten zu keiner sichtbaren Kachel) – Knopf ausgegraut, Einstellung bleibt gemerkt
    const nums = r.mode !== 'classic' ? `<button class="gb-lall gb-lnums${on && lines ? '' : ' off'}"${lines ? '' : ' disabled'} title="${lines ? t('Palettennummern auf den Kacheln ein- oder ausblenden') : t('Erst „Linien an“ – Zahlen gehören zu den Kachelrändern')}">${on ? t('Zahlen aus') : t('Zahlen an')}</button>` : '';
    // Linien aus: bunte Kachelränder weg (ruhiger zum Malen) – Probleme bleiben rot markiert, die Liste bleibt
    const lineBtn = `<button class="gb-lall gb-llines${lines ? '' : ' off'}" title="${t('Kachelränder im Bild ein- oder ausblenden – Probleme bleiben rot markiert')}">${lines ? t('Linien aus') : t('Linien an')}</button>`;
    rows.push(`<div class="gb-lbtns">${gbView.filter >= 0 && r.mode !== 'classic' ? `<button class="gb-lall">${t('Alle Paletten zeigen')}</button>` : ''}${nums}${lineBtn}</div>`);
  }
  box.innerHTML = rows.join('');
  box.hidden = !rows.length;
}

function drawGbOverlay(z) {
  const r = gbView.result;
  if (!r) return;
  const s = GB_TILE * z;
  if (s < 8) return; // unter 100 %: Kachelränder wären nur noch Flimmern – Anzeige oben links und Prüf-Fenster bleiben
  ctx.save();
  ctx.lineWidth = 1;
  const font = Math.max(9, Math.min(14, Math.floor(s * 0.32)));
  ctx.font = `700 ${font}px system-ui, sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const tileBox = (tile) => {
    const x = view.ox + tile.tx * s, y = view.oy + tile.ty * s;
    return [x, y, Math.min(s, (doc.w - tile.tx * GB_TILE) * z), Math.min(s, (doc.h - tile.ty * GB_TILE) * z)];
  };
  if (r.mode === 'classic') {
    // Kachelraster dezent, Kacheln mit fremden Farben rot umrandet, jeder fremde Pixel rot markiert
    for (const tile of r.tiles) {
      const [x, y, tw, th] = tileBox(tile);
      if (!tile.foreign && settings.gbLines === false) continue; // Linien aus: nur Problem-Kacheln umranden
      ctx.strokeStyle = tile.foreign ? '#ff3250' : 'rgba(124, 92, 255, .55)';
      ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
    }
    ctx.fillStyle = 'rgba(255, 50, 80, .55)';
    ctx.strokeStyle = '#ff3250';
    for (const i of r.foreignPixels) {
      const x = view.ox + (i % doc.w) * z, y = view.oy + Math.floor(i / doc.w) * z;
      ctx.fillRect(x, y, z, z);
      if (z >= 6) ctx.strokeRect(x + 0.5, y + 0.5, z - 1, z - 1);
    }
    ctx.restore();
    return;
  }
  // Nur eine Palette zeigen: genau die Kacheln, denen GB Studio diese Palette gibt – der Rest wird abgedunkelt
  const filter = gbView.filter;
  if (filter >= 0 && filter < r.palettes.length) {
    const col = r.over.has(filter) ? '#ff3250' : GB_HUES[filter % GB_HUES.length];
    ctx.lineWidth = 2;
    for (const tile of r.tiles) {
      const [x, y, tw, th] = tileBox(tile);
      if (tile.gbs !== filter || tile.colors.length > GB_COLORS) { ctx.fillStyle = 'rgba(8, 10, 16, .68)'; ctx.fillRect(x, y, tw, th); continue; }
      if (settings.gbLines !== false) { ctx.strokeStyle = col; ctx.strokeRect(x + 1, y + 1, tw - 2, th - 2); }
      if (s >= 24 && settings.gbLabels !== false && settings.gbLines !== false) {
        const label = String(filter + 1);
        ctx.fillStyle = col; ctx.fillRect(x + 2, y + 2, ctx.measureText(label).width + 6, font + 4);
        ctx.fillStyle = '#fff'; ctx.fillText(label, x + 5, y + 4);
      }
    }
    ctx.restore();
    return;
  }
  for (const tile of r.tiles) {
    const [x, y, tw, th] = tileBox(tile);
    if (tile.colors.length > GB_COLORS) {
      ctx.fillStyle = 'rgba(255, 50, 80, .12)'; ctx.fillRect(x, y, tw, th);
      ctx.strokeStyle = '#ff3250'; ctx.strokeRect(x + 1.5, y + 1.5, tw - 3, th - 3);
      if (s >= 24 && settings.gbLabels !== false && settings.gbLines !== false) { ctx.fillStyle = '#ff3250'; ctx.fillRect(x + 2, y + 2, font * 1.6, font + 4); ctx.fillStyle = '#fff'; ctx.fillText(tile.colors.length, x + 4, y + 4); }
      continue;
    }
    if (tile.palette < 0) continue;
    const isOver = r.over && r.over.has(tile.palette);
    const col = isOver ? '#ff3250' : GB_HUES[tile.palette % GB_HUES.length];
    if (isOver) {
      ctx.fillStyle = 'rgba(255, 50, 80, .18)'; ctx.fillRect(x, y, tw, th);
      ctx.strokeStyle = col; ctx.strokeRect(x + 1.5, y + 1.5, tw - 3, th - 3);
    } else if (settings.gbLines !== false) {
      ctx.strokeStyle = col; ctx.globalAlpha = 0.75;
      ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
      ctx.globalAlpha = 1;
    }
    if (s >= 24 && settings.gbLabels !== false && settings.gbLines !== false) {
      const label = String(tile.palette + 1) + (tile.multi ? '+' : '');
      ctx.fillStyle = col; ctx.fillRect(x + 2, y + 2, ctx.measureText(label).width + 6, font + 4);
      ctx.fillStyle = '#fff'; ctx.fillText(label, x + 5, y + 4);
    }
  }
  // überzählige Farben: jeden betroffenen Pixel rot markieren (wie beim klassischen Game Boy)
  if (r.extraPixels && r.extraPixels.length) {
    ctx.fillStyle = 'rgba(255, 50, 80, .6)';
    ctx.strokeStyle = '#ff3250';
    for (const i of r.extraPixels) {
      const px = view.ox + (i % doc.w) * z, py = view.oy + Math.floor(i / doc.w) * z;
      ctx.fillRect(px, py, z, z);
      if (z >= 6) ctx.strokeRect(px + 0.5, py + 0.5, z - 1, z - 1);
    }
  }
  ctx.restore();
}

async function gbPaletteDialog() {
  commitFloat();
  const mode = gbMode();
  const r = gbAnalyze();
  if (gbView.on) { gbView.result = r; updateGbHud(); requestRender(); }
  const swatch = (u) => `<span class="gb-sw" style="background:${cssColor(u)}" title="${toHex(u).toUpperCase()}"></span>`;
  const tilesOk = r.uniqueTiles <= r.tileLimit;
  const empty = !r.tiles.some((tile) => tile.colors.length);
  const toggle = `<div class="gb-mode" role="group">
      <button type="button" class="gb-mode-btn ${mode === 'color' ? 'active' : ''}" data-mode="color">Game Boy Color</button>
      <button type="button" class="gb-mode-btn ${mode === 'classic' ? 'active' : ''}" data-mode="classic">Game Boy (klassisch)</button>
    </div>`;
  // Kachel mit Wert, Balken und Hinweis
  const stat = (label, value, max, ok, note = '') => `<div class="gbx-stat ${ok ? 'ok' : 'warn'}">
      <div class="gbx-stat-label">${label}</div>
      <div class="gbx-stat-value">${value}${max != null ? `<span> / ${max}</span>` : ''}</div>
      ${max != null ? `<div class="gbx-bar"><i style="width:${Math.min(100, Math.round((parseFloat(value) / max) * 100))}%"></i></div>` : ''}
      ${note ? `<div class="gbx-stat-note">${note}</div>` : ''}</div>`;
  const issues = [], tips = [];
  let title, head, sub, stats, main = '', extraBlock = '';

  if (mode === 'classic') {
    title = 'Game Boy (klassisch) – Farben prüfen';
    const colorsOk = !r.foreignPixels.length;
    const allowed = GB_CLASSIC_COLORS.concat(settings.gbSprite ? [GB_SPRITE_TRANSPARENT] : []);
    head = r.ok ? t('Passt für den Game Boy') : t('Passt noch nicht für den Game Boy');
    sub = !colorsOk ? pl(r.foreign.length, '1 Farbe macht Probleme', '{n} Farben machen Probleme')
      : r.mapped.length ? pl(r.mapped.length, '1 Farbe weicht leicht ab – GB Studio macht daraus die richtige', '{n} Farben weichen leicht ab – GB Studio macht daraus die richtigen')
      : t('Nur die erlaubten Farben');
    stats = stat(t('Problemfarben'), String(r.foreign.length), null, colorsOk, colorsOk ? (r.mapped.length ? pl(r.mapped.length, '1 leicht abweichend – passt', '{n} leicht abweichend – passt') : t('alles erlaubt')) : t('mit Problemen'))
      + stat(t('Kacheln'), String(r.uniqueTiles), r.tileLimit, tilesOk);
    const chip = (u, label) => `<span class="gbx-chip">${swatch(u)}<span>${label}</span></span>`;
    const mapChip = (e, extra = '') => `<span class="gbx-chip">${swatch(e.u)}<b class="gbx-arrow">→</b>${swatch(e.target)}<span>${pl(e.n, '1 Pixel', '{n} Pixel')}${extra}</span></span>`;
    main = `<div class="gbx-section"><div class="gbx-title">${t('Erlaubt')}</div>
        <div class="gbx-chips">${allowed.map((u) => chip(u, toHex(u).toUpperCase())).join('')}</div></div>
      ${r.foreignInfo.length ? `<div class="gbx-section"><div class="gbx-title warn">${t('Problem – wird in GB Studio zu')}</div>
        <div class="gbx-chips">${r.foreignInfo.slice(0, 12).map((e) => mapChip(e, ' · ' + (e.merge ? t('wird gleich wie {c}', { c: toHex(e.merge).toUpperCase() }) : t('Grenzfall')))).join('')}${r.foreignInfo.length > 12 ? `<span class="hint">+${r.foreignInfo.length - 12}</span>` : ''}</div></div>` : ''}
      ${r.mapped.length ? `<div class="gbx-section"><div class="gbx-title">${t('Leicht abweichend – wird in GB Studio zu')}</div>
        <div class="gbx-chips">${r.mapped.slice(0, 12).map((e) => mapChip(e)).join('')}${r.mapped.length > 12 ? `<span class="hint">+${r.mapped.length - 12}</span>` : ''}</div></div>` : ''}
      <label class="toggle gb-sprite"><input type="checkbox" id="gb-sprite" ${settings.gbSprite ? 'checked' : ''}><span>${t('Sprite – #65FF00 als Transparenz erlauben')}</span></label>`;
    if (!colorsOk) issues.push({ text: t('Rot markierte Farben liegen an einer Helligkeitsgrenze oder werden im Spiel gleich wie eine andere Farbe. Prüfe, ob das so gewollt ist.'), apply: 'classic-foreign', label: t('Wie GB Studio übernehmen') });
    if (colorsOk && r.mapped.length) tips.push({ text: t('Leicht abweichende Farben sind kein Problem – GB Studio ordnet sie nach Helligkeit der richtigen der 4 Farben zu. Mit „Angleichen“ setzt Pixel Bro sie auf die genauen Werte.'), apply: 'classic-mapped', label: t('Angleichen') });
    if (!tilesOk) issues.push(pl(r.uniqueTiles - r.tileLimit, '1 Kachel zu viel – gleiche Bereiche wiederverwenden.', '{n} Kacheln zu viel – gleiche Bereiche wiederverwenden.'));
    extraBlock = t('Game Boy (klassisch): GB Studio kennt nur 4 Helligkeitsstufen und ordnet jede Farbe nach ihrem Grünanteil zu (ab 205 hellste, ab 130 hell, ab 65 dunkel, darunter dunkelste). Genaue HEX-Codes sind daher egal. Höchstens 192 verschiedene 8×8-Kacheln. Geprüft wird der aktuelle Frame.');
  } else {
    title = 'Game Boy Color – Paletten prüfen';
    const over = r.palettes.length > GB_MAX_PALETTES && !r.uiClose;
    const palOk = r.palettes.length <= GB_MAX_PALETTES || r.uiClose;
    head = r.ok ? t('Passt in GB Studio') : t('Passt noch nicht in GB Studio');
    sub = t('{n} von {max} Paletten', { n: r.palettes.length, max: GB_MAX_PALETTES }) + ' · ' + t('{n} von {max} Kacheln', { n: r.uniqueTiles, max: r.tileLimit });
    stats = stat(t('Paletten'), String(r.palettes.length), GB_MAX_PALETTES, palOk, r.uiClose ? t('8. passt zu deiner Palette 8') : over ? t('GB Studio ersetzt eine still') : t('frei für Hintergründe'))
      + stat(t('Kacheln'), String(r.uniqueTiles), r.tileLimit, tilesOk, r.uniqueTilesNoFlip !== r.uniqueTiles ? t('ohne Spiegeln: {n}', { n: r.uniqueTilesNoFlip }) : '');
    const maxUse = Math.max(1, ...r.uses);
    const GB_LIST_MAX = 40; // sehr viele Paletten: Liste kürzen, sonst wird das Fenster riesig und langsam
    const rows = r.palettes.slice(0, GB_LIST_MAX).map((p, i) => {
      const bad = r.over.has(i);
      const mapRow = i === r.uiReplaced ? `<div class="gbx-map ${r.uiClose ? 'ok' : ''}"><span>${t('In GB Studio:')}</span>${r.uiMap.map((m) => `<span class="gb-map${m.same ? '' : ' diff'}">${swatch(m.from)}<b>→</b>${swatch(m.to)}</span>`).join('')}</div>` : '';
      return `<div class="gbx-pal${bad ? ' bad' : ''}${i === r.uiReplaced && r.uiClose ? ' close' : ''}">
          <span class="gb-num" style="background:${bad ? '#ff3250' : GB_HUES[i % GB_HUES.length]}">${i + 1}</span>
          <span class="gb-sws">${p.map(swatch).join('')}${'<span class="gb-sw empty"></span>'.repeat(GB_COLORS - p.length)}</span>
          <span class="gbx-use"><span class="gbx-bar"><i style="width:${Math.max(3, Math.round((r.uses[i] / maxUse) * 100))}%"></i></span><span class="gbx-n">${pl(r.uses[i], '1 Kachel', '{n} Kacheln')}</span></span>
          ${mapRow}</div>`;
    }).join('');
    main = `<div class="gbx-section"><div class="gbx-title">${t('Paletten')}</div><div class="gbx-pals">${rows}${r.palettes.length > GB_LIST_MAX ? `<p class="hint">${t('… und {n} weitere Paletten – das Bild ist viel zu bunt bzw. zu groß für einen GB-Studio-Hintergrund', { n: r.palettes.length - GB_LIST_MAX })}</p>` : ''}</div></div>
      ${r.extra.length ? `<div class="gbx-section"><div class="gbx-title warn">${t('Zu viel')}</div><div class="gbx-chips">${r.extra.slice(0, 12).map(([u, n]) => `<span class="gbx-chip">${swatch(u)}<span>${pl(n, '1 Pixel', '{n} Pixel')}</span></span>`).join('')}</div></div>` : ''}`;
    if (r.uiClose) tips.push(t('Palette {p} nutzt in GB Studio deine Palette 8 (Text/UI) – die Farben sind fast gleich, das passt.', { p: r.uiReplaced + 1 }));
    if (r.bad.length) issues.push({ apply: 'extra', label: t('Wie GB Studio übernehmen'), text: pl(r.bad.length, '1 Kachel hat mehr als 4 Farben – die überzähligen Pixel sind im Bild rot markiert. Färbe sie in eine der anderen Farben der Kachel um.', '{n} Kacheln haben mehr als 4 Farben – die überzähligen Pixel sind im Bild rot markiert. Färbe sie in eine der anderen Farben der Kachel um.') });
    if (over) issues.push(pl(r.palettes.length - GB_MAX_PALETTES, '1 Palette zu viel – GB Studio braucht Platz 8 für Text und gibt dafür still Palette {p} die Farben deiner Palette 8 (siehe unten). Farben angleichen oder ähnliche Kacheln zusammenfassen.', '{n} Paletten zu viel – Kacheln mit Palette {p} bekommen in GB Studio falsche Farben. Farben angleichen oder ähnliche Kacheln zusammenfassen.', { p: [...r.over].slice(0, 10).map((i) => i + 1).join(', ') + (r.over.size > 10 ? ' …' : '') }));
    if (over) r.near.slice(0, 3).forEach(([a, b], k) => tips.push({ text: t('Geprüfter Tipp – damit reichen 7 Paletten:') + ` <span class="gb-pair">${swatch(a)}${toHex(a).toUpperCase()} → ${swatch(b)}${toHex(b).toUpperCase()}</span>`, apply: 'tip:' + k, label: t('Übernehmen') }));
    if (!tilesOk) issues.push(pl(r.uniqueTiles - r.tileLimit, '1 Kachel zu viel – gleiche Bereiche wiederverwenden.', '{n} Kacheln zu viel – gleiche Bereiche wiederverwenden.'));
    main += `<div class="gbx-section gbx-ui"><div class="gbx-title">${t('Palette 8 · Text/UI deiner Szene')}<span class="hint">${t('HEX wie in GB Studio')}</span></div>
      <div class="gbx-uifields">${gbUiDisplay().map((h, k) => `<label class="gb-uihex">${swatch(parseHex('#' + h))}<input type="text" maxlength="7" spellcheck="false" value="#${h.toUpperCase()}" data-k="${k}" data-nofocus></label>`).join('')}
        <button type="button" class="btn gb-uireset" title="${t('GB-Studio-Vorgabe')}" ${settings.gbUi ? '' : 'hidden'}>↺</button></div></div>`;
    extraBlock = t('GB Studio (Farbmodus): Jede 8×8-Kachel nutzt eine Palette mit 4 Farben. 7 Paletten sind für Hintergründe frei, die 8. ist für Text und UI reserviert. Höchstens 384 verschiedene Kacheln. Geprüft wird der aktuelle Frame.') + ' ' + t('Die Paletten werden genau so aufgeteilt wie in GB Studio („Automatisch“).') + ' ' + t('Kacheln werden wie in GB Studio gezählt: gleiches Muster mit anderer Palette und gespiegelte Kacheln zählen nur einmal.') + ' ' + t('„6+“ im Bild: Die Kachel passt auch in andere Paletten und bekommt die Palette ihrer Nachbarn.');
  }
  if (r.partial) issues.push(t('Breite und Höhe sind kein Vielfaches von 8 – GB Studio erwartet ganze 8×8-Kacheln.'));
  if (empty) { head = t('Das Bild enthält noch keine Farben'); sub = ''; }
  const note = (cls, icon, x) => { const o = typeof x === 'string' ? { text: x } : x; return `<div class="gbx-note ${cls}"><span>${icon}</span><p>${o.text}</p>${o.apply ? `<button type="button" class="btn gbx-apply" data-apply="${o.apply}">${o.label}</button>` : ''}</div>`; };
  const ok = r.ok && !empty;
  const body = el(`<div class="gbx">${toggle}
    <div class="gbx-status ${empty ? '' : ok ? 'ok' : 'warn'}">
      <div class="gbx-icon">${empty ? '·' : ok ? '✓' : '!'}</div>
      <div><div class="gbx-head">${head}</div>${sub ? `<div class="gbx-sub">${sub}</div>` : ''}</div>
    </div>
    ${empty ? '' : `<div class="gbx-stats">${stats}</div>`}
    ${issues.map((x) => note('issue', '!', x)).join('')}
    ${tips.map((x) => note('tip', '✓', x)).join('')}
    ${main}
    <details class="gbx-info"><summary>${t('So prüft Pixel Bro')}</summary><p>${extraBlock}</p></details>
  </div>`);

  // Umschalter und Sprite-Option: Auswahl speichern und Dialog mit dem neuen Modus neu aufbauen
  const reopen = () => $('#gb-reopen').click();
  body.querySelectorAll('.gb-mode-btn').forEach((b) => b.onclick = () => {
    if (settings.gbMode === b.dataset.mode) return;
    settings.gbMode = b.dataset.mode; saveSettings(); reopen();
  });
  body.querySelectorAll('.gb-uihex input').forEach((inp) => inp.onchange = () => {
    const u = parseHex(inp.value);
    if (!u) { inp.value = '#' + gbUiDisplay()[+inp.dataset.k].toUpperCase(); return; }
    const cur2 = gbUiDisplay().slice();
    cur2[+inp.dataset.k] = toHex(u).slice(1);
    settings.gbUi = cur2.join() === GB_UI_DEFAULT.join() ? null : cur2;
    saveSettings(); reopen();
  });
  body.querySelectorAll('[data-apply]').forEach((btn) => btn.onclick = () => {
    const what = btn.dataset.apply;
    let n = 0;
    if (what === 'classic-mapped' || what === 'classic-foreign') {
      n = gbRecolor(new Map((what === 'classic-mapped' ? r.mapped : r.foreignInfo).map((e) => [e.u, e.target])));
    } else if (what.startsWith('tip:')) {
      const [a, b] = r.near[+what.slice(4)];
      const map = new Map();
      for (const L of doc.layers) for (const f of L.frames) for (const u of f) {
        if (!(u >>> 24)) continue;
        const s2 = (u | 0xff000000) >>> 0;
        if (!map.has(s2) && r.solid(s2) === a) map.set(s2, b);
      }
      n = gbRecolor(map);
    } else if (what === 'extra') n = gbFixExtraPixels(r);

    toast(t('{n} Pixel umgefärbt', { n }) + ' · ' + t('Strg+Z macht es rückgängig'));
    reopen();
  });
  const uiReset = body.querySelector('.gb-uireset');
  if (uiReset) uiReset.onclick = () => { settings.gbUi = null; saveSettings(); reopen(); };
  const sp = body.querySelector('#gb-sprite');
  if (sp) sp.onchange = () => { settings.gbSprite = sp.checked; saveSettings(); reopen(); };

  const actions = [{ label: 'Schließen', value: false }, { label: '', value: 'reopen', id: 'gb-reopen', hidden: true }];
  if (mode === 'color' && r.palettes.length) actions.push({ label: 'Paletten speichern', value: 'save' });
  actions.push({ label: gbView.on ? 'Im Bild ausblenden' : 'Im Bild zeigen', value: 'toggle', primary: true });
  const res = await modal({ title, body, actions, wide: true });
  if (res === 'reopen') {
    if (gbView.on) { gbView.result = gbAnalyze(); updateGbHud(); requestRender(); }
    return gbPaletteDialog();
  }
  if (res === 'toggle') setGbView(!gbView.on);
  if (res === 'save') {
    const free = MAX_CUSTOM_PALETTES - customPalettes.length;
    if (free <= 0) return toast(t('Maximal {max} eigene Paletten – lösch eine, um Platz zu machen', { max: MAX_CUSTOM_PALETTES }));
    const base = fileInfo.name && fileInfo.name !== 'unbenannt' ? baseName() : 'GB';
    const list = r.palettes.slice(0, free);
    let last = null;
    list.forEach((p, i) => {
      const pal = { id: newPaletteId(), name: `${base} – GB ${i + 1}`, colors: p.slice() };
      customPalettes.push(pal); last = pal;
    });
    saveCustomPalettes();
    if (last) selectPalette(CUSTOM_PREFIX + last.id);
    toast(t('{n} Paletten gespeichert', { n: list.length }) + (list.length < r.palettes.length ? ' · ' + t('Limit von {max} eigenen Paletten erreicht', { max: MAX_CUSTOM_PALETTES }) : ''));
  }
}

/* ---------- Werkzeugauswahl ---------- */
const TOOL_OPTIONS = {
  // 'mirror' = Spiegel ↔ / ↕ nur bei Werkzeugen, die damit zeichnen (seit 1.9.11 – nicht bei Radierer, Füllen, Pipette, Hand …)
  pen: ['size', 'pp', 'mirror'], eraser: ['size'], bucket: ['contig', 'fillprev'], picker: [],
  line: ['size', 'mirror'], rect: ['size', 'fill', 'mirror'], ellipse: ['size', 'fill', 'mirror'],
  select: [], wand: ['contig'], move: [], dither: ['size', 'mirror'], shade: ['size', 'shade', 'mirror'], hand: [], replace: ['size', 'mirror'],
  gradient: ['grad', 'contig'], spray: ['size', 'spray', 'mirror'], text: [],
};
const TOOL_NAMES = {
  pen: 'Stift', eraser: 'Radierer', bucket: 'Füllen', picker: 'Pipette', line: 'Linie', rect: 'Rechteck',
  ellipse: 'Ellipse', select: 'Auswahl', wand: 'Zauberstab', move: 'Verschieben', dither: 'Dithering', shade: 'Aufhellen/Abdunkeln', hand: 'Hand', replace: 'Farbe ersetzen',
  gradient: 'Verlauf', spray: 'Sprühdose', text: 'Text',
};
function setTool(t) {
  if (t !== 'move' && float) commitFloat();
  settings.tool = t;
  $$('.tool[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
  const opts = TOOL_OPTIONS[t] || [];
  $('#opt-size').hidden = !opts.includes('size');
  $('#opt-fill').hidden = !opts.includes('fill');
  $('#opt-pp').hidden = !opts.includes('pp');
  $('#opt-contig').hidden = !opts.includes('contig');
  $('#opt-fillprev').hidden = !opts.includes('fillprev');
  $('#opt-shade').hidden = !opts.includes('shade');
  $('#opt-grad').hidden = !opts.includes('grad');
  $('#opt-spray').hidden = !opts.includes('spray');
  $('#opt-mirror').hidden = !opts.includes('mirror');
  updateCursor();
  status(TOOL_NAMES[t]);
  requestRender();
}
/* Mauszeiger auf der Zeichenfläche: lila mit weißem und dunklem Rand – auf hellen und dunklen Bildern gut sichtbar */
function svgCursor(body, x, y, fallback) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, ${fallback}`;
}
const outlined = (d, w = 2) => `<path d="${d}" stroke="#14101f" stroke-width="${w + 4}"/><path d="${d}" stroke="#fff" stroke-width="${w + 2}"/><path d="${d}" stroke="#7c5cff" stroke-width="${w}"/>`;
const HAND_PATH = 'M22 15V10a2 2 0 0 0-4 0v4M18 13V8a2 2 0 0 0-4 0v5M14 13.5V9a2 2 0 0 0-4 0v8M22 12a2 2 0 1 1 4 0v5a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L11 18';
const CURSORS = {
  crosshair: svgCursor(outlined('M16 4v8M16 20v8M4 16h8M20 16h8') + '<circle cx="16" cy="16" r="1.6" fill="#7c5cff" stroke="#fff" stroke-width="1"/>', 16, 16, 'crosshair'),
  text: svgCursor(outlined('M12 5h8M16 5v22M12 27h8'), 16, 16, 'text'),
  grab: svgCursor(outlined(HAND_PATH), 16, 16, 'grab'),
  // Pipette: Spitze unten links ist der Klickpunkt
  picker: svgCursor(`<g transform="translate(3 3)">${outlined('m2 22 1-1h3l9-9M3 21v-3l9-9m6-3 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z')}</g>`, 5, 27, 'copy'),
  move: svgCursor(`<g transform="translate(4 4)">${outlined('M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20')}</g>`, 16, 16, 'move'),
  grabbing: svgCursor(outlined('M22 15v-3a2 2 0 0 0-4 0v2M18 14v-3a2 2 0 0 0-4 0v3M14 14v-2a2 2 0 0 0-4 0v5M22 13a2 2 0 1 1 4 0v4a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L11 18'), 16, 16, 'grabbing'),
};
// Eigene lila Hand auch in der Vorschau (die Windows-Hand ist auf hellen Bildern kaum zu sehen)
document.documentElement.style.setProperty('--cur-grab', CURSORS.grab);
document.documentElement.style.setProperty('--cur-grabbing', CURSORS.grabbing);
function updateCursor() {
  const t = activeTool();
  canvas.style.cursor = t === 'hand' ? CURSORS.grab : t === 'move' ? CURSORS.move : t === 'picker' ? CURSORS.picker : t === 'text' ? CURSORS.text : CURSORS.crosshair;
}
function setBrushSize(s) {
  settings.size = clamp(s, 1, 16);
  $('#brush-size').value = settings.size;
  $('#brush-size-val').textContent = settings.size + ' px';
  requestRender();
}

/* ---------- Dialoge ---------- */
function modal({ title, body, actions, wide = false }) {
  return new Promise((resolve) => {
    $('#modal').classList.toggle('wide', !!wide);
    $('#modal').classList.toggle('xl', wide === 'xl');
    $('#modal-title').textContent = title;
    const b = $('#modal-body');
    b.innerHTML = '';
    if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
    const a = $('#modal-actions');
    a.innerHTML = '';
    const close = (v) => { $('#modal-backdrop').hidden = true; document.removeEventListener('keydown', onKey, true); resolve(v); };
    (actions || [{ label: 'OK', value: true, primary: true }]).forEach((act) => {
      const btn = document.createElement('button');
      btn.className = 'btn' + (act.primary ? ' primary' : '') + (act.danger ? ' danger' : '');
      btn.textContent = act.label;
      if (act.id) btn.id = act.id;
      if (act.hidden) btn.style.display = 'none';
      btn.onclick = () => close(act.value);
      a.appendChild(btn);
    });
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(null); }
      if (e.key === 'Enter' && e.target.tagName === 'TEXTAREA' && !e.ctrlKey) { e.stopPropagation(); return; }
      if (e.key === 'Enter' && e.target.dataset && 'nofocus' in e.target.dataset) { e.stopPropagation(); e.preventDefault(); e.target.blur(); return; }
      if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); const p = (actions || []).find((x) => x.primary); close(p ? p.value : true); }
      e.stopPropagation();
    };
    document.addEventListener('keydown', onKey, true);
    $('#modal-backdrop').hidden = false;
    const first = b.querySelector('input:not([data-nofocus]), textarea');
    if (first) setTimeout(() => { first.focus(); first.select && first.select(); }, 30);
  });
}
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d; };

// Eigene Aufklappliste statt der Windows-Liste (seit 1.10.2, Wunsch izec313): die normale <select>-Liste lässt sich
// nicht in der Höhe begrenzen und reichte bis zur Taskleiste. Diese hier ist höchstens 300 px hoch und scrollt.
// Das echte <select> bleibt versteckt im Hintergrund (value + change-Ereignis wie gehabt).
function fancySelect(sel, maxH = 300) {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'fsel';
  sel.hidden = true; sel.after(btn);
  const refresh = () => { const o = sel.options[sel.selectedIndex]; btn.innerHTML = `<span>${o ? o.textContent : ''}</span>`; };
  sel._fsRefresh = refresh; refresh();
  let list = null, items = [], hi = -1;
  const close = () => {
    if (!list) return;
    list.remove(); list = null;
    window.removeEventListener('keydown', onKey, true); window.removeEventListener('mousedown', onDown, true); window.removeEventListener('resize', close);
    btn.classList.remove('open');
  };
  const pick = (o) => { sel.value = o.value; refresh(); sel.dispatchEvent(new Event('change')); close(); btn.focus(); };
  const mark = (i) => {
    items.forEach((it, k) => it.classList.toggle('hi', k === i)); hi = i;
    if (items[i]) items[i].scrollIntoView({ block: 'nearest' });
  };
  const onKey = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); btn.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(items.length - 1, hi + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, hi - 1)); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (items[hi]) pick(items[hi]._opt); }
  };
  const onDown = (e) => { if (list && !list.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); };
  const open = () => {
    list = document.createElement('div'); list.className = 'fsel-list'; items = [];
    for (const g of sel.children) {
      const opts = g.tagName === 'OPTGROUP' ? [...g.children] : [g];
      if (g.tagName === 'OPTGROUP') { const h = document.createElement('div'); h.className = 'fsel-group'; h.textContent = g.label; list.appendChild(h); }
      for (const o of opts) {
        const it = document.createElement('div');
        it.className = 'fsel-opt' + (o.selected ? ' on' : ''); it.textContent = o.textContent; it._opt = o;
        it.onmousemove = () => { if (hi !== items.indexOf(it)) mark(items.indexOf(it)); };
        it.onclick = () => pick(o);
        list.appendChild(it); items.push(it);
      }
    }
    document.body.appendChild(list);
    const r = btn.getBoundingClientRect(), gap = 16;
    const below = innerHeight - r.bottom - gap, above = r.top - gap;
    const up = below < 180 && above > below;
    const h = Math.min(maxH, up ? above : below);
    Object.assign(list.style, { left: r.left + 'px', width: r.width + 'px', maxHeight: h + 'px' });
    if (up) list.style.bottom = (innerHeight - r.top + 4) + 'px'; else list.style.top = (r.bottom + 4) + 'px';
    btn.classList.add('open');
    mark(Math.max(0, items.findIndex((it) => it._opt.selected)));
    window.addEventListener('keydown', onKey, true); window.addEventListener('mousedown', onDown, true); window.addEventListener('resize', close);
  };
  btn.onclick = () => (list ? close() : open());
  btn.onkeydown = (e) => { if (!list && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); open(); } };
  // Liste schließen, wenn der Dialog zugeht
  const mo = new MutationObserver(() => { if (!btn.isConnected) { close(); mo.disconnect(); } }); mo.observe(document.body, { childList: true, subtree: true });
}
async function dialogNew() {
  // Vorlagen als Aufklappmenü mit Gruppen (seit 1.9.11, Wunsch izec313 – vorher viele Knöpfe): Sprites, Game Boy,
  // 16:9-Auflösungen für Godot & andere Engines. Eigene Werte in Breite/Höhe → Menü springt auf „Eigene Größe“
  const groups = [
    ['Sprites & Icons', [[16, 16], [24, 24], [32, 32], [48, 48], [64, 64], [128, 128], [256, 256]]],
    ['Game Boy', [[160, 144, 'Bildschirm'], [8, 8, 'Kachel'], [256, 256, 'Hintergrund max.']]],
    ['Godot & andere Engines', [[320, 180, '16:9'], [384, 216, '16:9'], [480, 270, '16:9'], [640, 360, '16:9'], [960, 540, '16:9']]],
  ];
  const w0 = doc ? doc.w : 32, h0 = doc ? doc.h : 32;
  let found = false;
  const opts = groups.map(([name, list], g) => `<optgroup label="${t(name)}">${list.map(([w, h, note], k) => {
    const hit = !found && w === w0 && h === h0; if (hit) found = true;
    return `<option value="${g}:${k}" ${hit ? 'selected' : ''}>${w} × ${h}${note ? ' · ' + t(note) : ''}</option>`;
  }).join('')}</optgroup>`).join('');
  const body = el(`
    <div class="field"><label>Vorlage</label><select id="ntpl">${opts}
      <optgroup label="${t('Eigene')}"><option value="custom" ${found ? '' : 'selected'}>${t('Eigene Größe …')}</option></optgroup></select></div>
    <div class="field-row">
      <div class="field"><label>Breite (px)</label><input type="number" id="nw" min="1" max="1024" value="${w0}"></div>
      <div class="field"><label>Höhe (px)</label><input type="number" id="nh" min="1" max="1024" value="${h0}"></div>
    </div>
    <p class="hint">Öffnet sich in einem neuen Tab – dein aktuelles Bild bleibt offen.</p>`);
  const sel_ = body.querySelector('#ntpl'), nw = body.querySelector('#nw'), nh = body.querySelector('#nh');
  sel_.onchange = () => {
    if (sel_.value === 'custom') { nw.focus(); nw.select(); return; }
    const [g, k] = sel_.value.split(':').map(Number);
    const [w, h] = groups[g][1][k];
    nw.value = w; nh.value = h;
  };
  const toCustom = () => {
    const w = +nw.value, h = +nh.value;
    let v = 'custom';
    groups.forEach(([, list], g) => list.forEach(([a, b], k) => { if (v === 'custom' && a === w && b === h) v = g + ':' + k; }));
    sel_.value = v; sel_._fsRefresh();
  };
  nw.addEventListener('input', toCustom); nh.addEventListener('input', toCustom);
  fancySelect(sel_);
  const ok = await modal({ title: 'Neues Bild', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Erstellen', value: true, primary: true }] });
  if (!ok) return;
  const w = clamp(parseInt(nw.value) || 32, 1, 1024);
  const h = clamp(parseInt(nh.value) || 32, 1, 1024);
  prepareNewTab();
  newDocument(w, h);
}
function newDocument(w, h) {
  float = null; sel = null;
  doc = createDoc(w, h);
  cur = { layer: 0, frame: 0 };
  fileInfo = { path: null, name: 'unbenannt' };
  dirty = false;
  updateTitle();
  syncDocUI();
  zoomFit();
  afterStructureChange();
}
function syncDocUI() {
  $('#fps').value = doc.fps;
  $('#fps-val').textContent = doc.fps;
}

async function dialogResize() {
  const anchors = [['Oben links', 0, 0], ['Oben', .5, 0], ['Oben rechts', 1, 0], ['Links', 0, .5], ['Mitte', .5, .5], ['Rechts', 1, .5], ['Unten links', 0, 1], ['Unten', .5, 1], ['Unten rechts', 1, 1]];
  const body = el(`
    <div class="field-row">
      <div class="field"><label>Breite (px)</label><input type="number" id="rw" min="1" max="1024" value="${doc.w}"></div>
      <div class="field"><label>Höhe (px)</label><input type="number" id="rh" min="1" max="1024" value="${doc.h}"></div>
    </div>
    <div class="field"><label>Modus</label><select id="rm"><option value="canvas">Arbeitsfläche ändern (Pixel bleiben)</option><option value="scale">Skalieren (Nearest Neighbor)</option></select></div>
    <div class="field"><label>Ausrichtung</label><select id="ra">${anchors.map((a, i) => `<option value="${i}" ${i === 4 ? 'selected' : ''}>${a[0]}</option>`).join('')}</select></div>`);
  const ok = await modal({ title: 'Größe ändern', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Anwenden', value: true, primary: true }] });
  if (!ok) return;
  const nw = clamp(parseInt(body.querySelector('#rw').value) || doc.w, 1, 1024);
  const nh = clamp(parseInt(body.querySelector('#rh').value) || doc.h, 1, 1024);
  const a = anchors[parseInt(body.querySelector('#ra').value)];
  resizeDoc(nw, nh, body.querySelector('#rm').value, [a[1], a[2]]);
}

async function dialogTileGrid() {
  const body = el(`<div class="field"><label>Kachelgröße (0 = aus)</label>
    <div class="chips">${[0, 8, 16, 24, 32].map((s) => `<button class="chip" data-s="${s}">${s ? s + ' px' : 'Aus'}</button>`).join('')}</div>
    <input type="number" id="tg" min="0" max="512" value="${settings.tileGrid}"></div>
    <p class="hint">Hilft beim Zeichnen von Tilesets: zeigt ein Raster in der gewählten Kachelgröße.</p>`);
  body.querySelectorAll('.chip').forEach((c) => c.onclick = () => { body.querySelector('#tg').value = c.dataset.s; });
  const ok = await modal({ title: 'Kachelraster', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Übernehmen', value: true, primary: true }] });
  if (!ok) return;
  settings.tileGrid = clamp(parseInt(body.querySelector('#tg').value) || 0, 0, 512);
  if (settings.tileGrid > 1) settings.tileGridSize = settings.tileGrid; // merken für den Knopf oben
  saveSettings();
  syncMenuChecks(); // Haken bei „Kachelraster …“ sofort anpassen (blieb vorher bis zum Neustart stehen)
  requestRender();
}

function scaleOptions(def = 4, w = doc.w, h = doc.h) {
  return [1, 2, 4, 8, 10, 16, 20, 32].map((s) => `<option value="${s}" ${s === def ? 'selected' : ''}>${s}× (${w * s} × ${h * s} px)</option>`).join('');
}

/* ---------- Exportieren: ein Fenster mit Umschalter PNG · Spritesheet · GIF ----------
   Der Knopf „Exportieren“ öffnet das zuletzt benutzte Format (settings.exportFormat).
   Ein Klick auf den Umschalter merkt sich das Format und baut das Fenster neu auf. */
const EXPORT_FORMATS = [['png', 'PNG'], ['sheet', 'Spritesheet'], ['gif', 'GIF'], ['code', 'Code']];
function exportToggle(active) {
  return `<div class="gb-mode exp-mode" role="group">${EXPORT_FORMATS.map(([k, label]) =>
    `<button type="button" class="gb-mode-btn ${k === active ? 'active' : ''}" data-format="${k}">${label}</button>`).join('')}</div>`;
}
/** Zeigt ein Export-Fenster mit Umschalter. Gibt true (exportieren), false (abbrechen) oder ein anderes Format zurück. */
async function exportModal(format, title, body, { primary = 'Exportieren', wide = false } = {}) {
  settings.exportFormat = format; saveSettings();
  let switchTo = null;
  body.querySelectorAll('.exp-mode .gb-mode-btn').forEach((b) => b.onclick = () => {
    if (b.dataset.format === format) return;
    switchTo = b.dataset.format;
    $('#exp-switch').click();
  });
  const res = await modal({ title, body, wide, actions: [{ label: 'Abbrechen', value: false }, { label: '', value: 'switch', id: 'exp-switch', hidden: true }, { label: primary, value: true, primary: true }] });
  return res === 'switch' ? switchTo : res;
}
const EXPORT_DIALOGS = { png: () => dialogExportPNG(), sheet: () => dialogExportSheet(), gif: () => dialogExportGIF(), code: () => dialogExportCode() };
function dialogExport() {
  const f = EXPORT_DIALOGS[settings.exportFormat] ? settings.exportFormat : 'png';
  return EXPORT_DIALOGS[f]();
}

async function dialogExportPNG() {
  commitFloat();
  const body = el(`${exportToggle('png')}<div class="field"><label>Skalierung</label><select id="sc">${scaleOptions(1)}</select></div>
    <div class="field"><label>Inhalt</label><select id="what"><option value="frame">${t('Aktueller Frame ({n})', { n: cur.frame + 1 })}</option><option value="layer">Nur aktuelle Ebene</option></select></div>`);
  const ok = await exportModal('png', 'Als PNG exportieren', body);
  if (typeof ok === 'string') return EXPORT_DIALOGS[ok]();
  if (!ok) return;
  const s = parseInt(body.querySelector('#sc').value);
  const what = body.querySelector('#what').value;
  const src = document.createElement('canvas'); src.width = doc.w; src.height = doc.h;
  const sc = src.getContext('2d');
  if (what === 'layer') sc.putImageData(bufToImageData(curBuf(), doc.w, doc.h), 0, 0);
  else drawComposite(sc, cur.frame);
  await saveCanvas(scaleCanvas(src, s), baseName() + '.png');
}
/** Auswahl „Alle Frames“ / einzelne Animation für Spritesheet- und GIF-Export (nur wenn Animationen angelegt sind) */
function exportRangeField() {
  const tags = docTags();
  if (!tags.length) return '';
  return `<div class="field"><label>Frames</label><select id="xr" data-i18n-skip>
    <option value="-1">${t('Alle Frames ({n})', { n: frameCount() })}</option>
    ${tags.map((g, i) => `<option value="${i}" ${doc.tag === i ? 'selected' : ''}>${g.name.replace(/</g, '&lt;')} (${t('Frames {a}–{b}', { a: g.from + 1, b: g.to + 1 })})</option>`).join('')}
  </select></div>`;
}
function exportRange(body) {
  const sel = body.querySelector('#xr');
  const g = sel && docTags()[+sel.value];
  if (!g) return { range: [0, frameCount() - 1], suffix: '' };
  return { range: [clamp(g.from, 0, frameCount() - 1), clamp(g.to, 0, frameCount() - 1)], suffix: '_' + g.name.replace(/[^\wäöüÄÖÜß-]+/g, '_').toLowerCase() };
}
async function dialogExportSheet() {
  commitFloat();
  let n = frameCount();
  const body = el(`${exportToggle('sheet')}${exportRangeField()}
    <div class="field"><label>Anordnung</label><select id="lay"><option value="h">Horizontal (1 Zeile)</option><option value="v">Vertikal (1 Spalte)</option><option value="g">Raster</option></select></div>
    <div class="field" id="cols-field" hidden><label>Spalten (bei Raster)</label><input type="number" id="cols" min="1" max="${n}" value="${n}"></div>
    <div class="field"><label>Skalierung</label><select id="sc">${scaleOptions(1)}</select></div>
    <p class="hint" id="sheet-info"></p>`);
  // Spalten nur bei „Raster“ zeigen; Skalierung und Hinweis zeigen die Größe des ganzen Spritesheets (alle Frames nebeneinander)
  const laySel = body.querySelector('#lay'), scSel = body.querySelector('#sc');
  const updateSheetInfo = () => {
    body.querySelector('#cols-field').hidden = laySel.value !== 'g';
    const { range } = exportRange(body);
    const cnt = range[1] - range[0] + 1;
    const c = laySel.value === 'h' ? cnt : laySel.value === 'v' ? 1 : clamp(parseInt(body.querySelector('#cols').value) || 1, 1, cnt);
    const sw = doc.w * c, sh = doc.h * Math.ceil(cnt / c);
    const keep = parseInt(scSel.value) || 1;
    scSel.innerHTML = scaleOptions(keep, sw, sh);
    body.querySelector('#sheet-info').textContent = t('{n} Frame(s) · {sw} × {sh} px gesamt · {w} × {h} px pro Frame', { n: cnt, sw, sh, w: doc.w, h: doc.h });
  };
  laySel.onchange = updateSheetInfo;
  body.querySelector('#cols').oninput = updateSheetInfo;
  const xr = body.querySelector('#xr');
  if (xr) xr.addEventListener('change', updateSheetInfo);
  updateSheetInfo();
  const ok = await exportModal('sheet', 'Spritesheet exportieren', body);
  if (typeof ok === 'string') return EXPORT_DIALOGS[ok]();
  if (!ok) return;
  const s = parseInt(body.querySelector('#sc').value);
  const lay = body.querySelector('#lay').value;
  const { range, suffix } = exportRange(body);
  n = range[1] - range[0] + 1;
  const cols = lay === 'h' ? n : lay === 'v' ? 1 : clamp(parseInt(body.querySelector('#cols').value) || 1, 1, n);
  const rows = Math.ceil(n / cols);
  const sheet = document.createElement('canvas');
  sheet.width = doc.w * cols; sheet.height = doc.h * rows;
  const shc = sheet.getContext('2d');
  for (let f = 0; f < n; f++) shc.drawImage(compositeCanvas(range[0] + f), (f % cols) * doc.w, Math.floor(f / cols) * doc.h);
  await saveCanvas(scaleCanvas(sheet, s), baseName() + suffix + '_sheet.png');
}
async function dialogExportGIF() {
  commitFloat();
  const body = el(`${exportToggle('gif')}${exportRangeField()}<div class="field"><label>Skalierung</label><select id="sc">${scaleOptions(4)}</select></div>
    <div class="field-row">
      <div class="field"><label>FPS</label><input type="number" id="gfps" min="1" max="50" value="${doc.fps}"></div>
      <div class="field"><label>Wiederholen</label><select id="loop"><option value="1">Endlos</option><option value="0">Einmal</option></select></div>
    </div>
    <p class="hint">Halbtransparente Pixel werden voll deckend gespeichert, vollständig transparente bleiben transparent.</p>`);
  const ok = await exportModal('gif', 'Animiertes GIF exportieren', body);
  if (typeof ok === 'string') return EXPORT_DIALOGS[ok]();
  if (!ok) return;
  const s = parseInt(body.querySelector('#sc').value);
  const fps = clamp(parseInt(body.querySelector('#gfps').value) || doc.fps, 1, 50);
  const loop = body.querySelector('#loop').value === '1';
  const { range, suffix } = exportRange(body);
  const bytes = buildGIF(s, fps, loop, range);
  await saveBytes(bytes, baseName() + suffix + '.gif', [{ name: t('GIF-Animation'), extensions: ['gif'] }], 'image/gif');
}

/* ---------- Als Code exportieren (ESP32 / Arduino, seit 1.12.0) ----------
   Bild oder Animation als C-Array für ein Arduino-Programm, z. B. ESP32 mit Display (M5StickC Plus2,
   M5GFX / LovyanGFX / Adafruit GFX / TFT_eSPI). Zwei Formate:
   - '1bit'   Schwarz-Weiß: Zeile für Zeile von oben, 8 Pixel = 1 Byte, linkes Pixel = höchstes Bit (MSB first),
              jede Zeile auf volle Bytes mit 0-Bits aufgefüllt → passt zu drawBitmap(x, y, daten, w, h, farbe).
              Hell (Helligkeit ≥ Schwellwert) = 1. „Invertieren“ dreht das um. Durchsichtige Pixel sind immer 0,
              damit drawBitmap dort nichts zeichnet.
   - 'rgb565' Farbe: jedes Pixel als uint16_t (rrrrrggg gggbbbbb) → passt zu pushImage(x, y, w, h, daten).
              Durchsichtige Pixel bekommen auf Wunsch eine Transparenzfarbe (Standard 0xF81F = Magenta).
   Alle Frames (oder eine Animation) landen in einem zweidimensionalen Array [Frames][Daten]. */

/** Text in einen gültigen C-Namen verwandeln (Umlaute → ae/oe/ue/ss, Rest → _) */
function codeIdent(s) {
  let r = String(s || '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  if (!r) r = 'bild';
  if (/^[0-9]/.test(r)) r = '_' + r;
  return r;
}
const rgb565 = (r, g, b) => ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3);
const cHex2 = (v) => '0x' + v.toString(16).toUpperCase().padStart(2, '0');
const cHex4 = (v) => '0x' + v.toString(16).toUpperCase().padStart(4, '0');

/** Ein Frame (Uint32Array, RGBA wie im Dokument) in Daten umwandeln: 1 Bit → Uint8Array, RGB565 → Uint16Array */
function codeFrameData(buf, w, h, o) {
  if (o.format === '1bit') {
    const bpr = Math.ceil(w / 8);
    const out = new Uint8Array(bpr * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = buf[y * w + x];
      if ((u >>> 24) < 128) continue; // durchsichtig = aus
      const r = u & 255, g = (u >>> 8) & 255, b = (u >>> 16) & 255;
      let on = (0.299 * r + 0.587 * g + 0.114 * b) >= o.threshold;
      if (o.invert) on = !on;
      if (on) out[y * bpr + (x >> 3)] |= 0x80 >> (x & 7);
    }
    return out;
  }
  const out = new Uint16Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const u = buf[i];
    if ((u >>> 24) < 128) { out[i] = o.transparent ? o.transpColor : 0; continue; }
    out[i] = rgb565(u & 255, (u >>> 8) & 255, (u >>> 16) & 255);
  }
  return out;
}

/** Fertigen C-Code bauen. frames = [Uint32Array], o = { name, format, threshold, invert, transparent, transpColor, frameMs, header } */
function buildCodeExport(frames, w, h, o) {
  const name = codeIdent(o.name), N = name.toUpperCase();
  const n = frames.length;
  const data = frames.map((f) => codeFrameData(f, w, h, o));
  const one = o.format === '1bit';
  const bpr = Math.ceil(w / 8);
  const per = one ? bpr * h : w * h;
  const L = [];
  L.push(`// ${name}, ${w} x ${h} Pixel, ${one ? '1 Bit' : 'RGB565'}, ${n} Frame${n === 1 ? '' : 's'}, ${o.frameMs} ms`);
  L.push(`// erstellt mit Pixel Bro ${APP_VERSION} – https://bro-kartell.com/pixel-bro.html`);
  if (one) {
    L.push(`// Format: Zeile für Zeile, 8 Pixel = 1 Byte, linkes Pixel = höchstes Bit${w % 8 ? `, jede Zeile auf ${bpr} Bytes aufgefüllt` : ''}${o.invert ? ', invertiert' : ''}`);
    L.push(`// Zeichnen: display.drawBitmap(x, y, ${name}[frame], ${N}_W, ${N}_H, farbe);`);
  } else {
    L.push('// Format: RGB565, ein uint16_t pro Pixel (rrrrrggg gggbbbbb)');
    L.push(o.transparent
      ? `// Zeichnen: display.pushImage(x, y, ${N}_W, ${N}_H, ${name}[frame], ${N}_TRANSPARENT);`
      : `// Zeichnen: display.pushImage(x, y, ${N}_W, ${N}_H, ${name}[frame]);`);
    L.push('// TFT_eSPI: vorher einmal tft.setSwapBytes(true) aufrufen, sonst sind die Farben vertauscht');
  }
  if (o.header) { L.push(''); L.push('#pragma once'); L.push('#include <Arduino.h>'); }
  L.push('');
  L.push(`const int ${N}_W = ${w};`);
  L.push(`const int ${N}_H = ${h};`);
  L.push(`const int ${N}_FRAMES = ${n};`);
  L.push(`const int ${N}_FRAME_MS = ${o.frameMs};`);
  if (!one && o.transparent) L.push(`const uint16_t ${N}_TRANSPARENT = ${cHex4(o.transpColor)};`);
  L.push(one ? `const uint8_t ${name}[${n}][${per}] PROGMEM = {` : `const uint16_t ${name}[${n}][${w} * ${h}] PROGMEM = {`);
  data.forEach((d, f) => {
    L.push(`  { // Frame ${f + 1}`);
    const vals = Array.from(d, one ? cHex2 : cHex4);
    const step = one ? bpr : Math.min(w, 16); // 1 Bit: eine Bildzeile pro Codezeile
    for (let i = 0; i < vals.length; i += step) {
      const last = i + step >= vals.length;
      L.push('    ' + vals.slice(i, i + step).join(', ') + (last ? '' : ','));
    }
    L.push('  }' + (f < n - 1 ? ',' : ''));
  });
  L.push('};');
  return { code: L.join('\n') + '\n', bytesPerFrame: one ? per : per * 2, frames: data };
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* Rückfall unten */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

async function dialogExportCode() {
  commitFloat();
  const c = settings.codeExport || (settings.codeExport = {});
  const def = { format: '1bit', threshold: 128, invert: false, transparent: true, transpColor: 0xF81F };
  for (const k in def) if (c[k] === undefined) c[k] = def[k];
  const body = el(`${exportToggle('code')}${exportRangeField()}
    <div class="field-row">
      <div class="field"><label>Variablenname</label><input type="text" id="cname" spellcheck="false" value="${codeIdent(baseName())}"></div>
      <div class="field"><label>Frame-Dauer (ms)</label><input type="number" id="cms" min="1" max="10000" value="${Math.round(1000 / (doc.fps || 8))}"></div>
    </div>
    <div class="field"><label>Format</label><select id="cfmt">
      <option value="1bit">Schwarz-Weiß (1 Bit) – drawBitmap</option>
      <option value="rgb565">Farbe (RGB565) – pushImage</option></select></div>
    <div class="field-row" id="c1-opts">
      <div class="field"><label>Schwellwert <span id="cthr-val" class="mono"></span></label><input type="range" id="cthr" min="1" max="255" data-nofocus></div>
      <label class="toggle"><input type="checkbox" id="cinv" data-nofocus><span>Invertieren</span></label>
    </div>
    <div class="field-row" id="c565-opts">
      <label class="toggle"><input type="checkbox" id="ctr" data-nofocus><span>Transparenzfarbe für durchsichtige Pixel</span></label>
      <div class="field"><label>Farbe (RGB565)</label><input type="text" id="ctrc" spellcheck="false" maxlength="6" data-nofocus></div>
    </div>
    <div class="code-prev-row"><canvas id="cprev"></canvas><p class="hint" id="cinfo"></p></div>
    <textarea id="cout" class="code-out" readonly spellcheck="false" data-nofocus></textarea>
    <div class="code-actions"><button type="button" class="btn" id="ccopy">In Zwischenablage kopieren</button></div>`);
  const q = (s) => body.querySelector(s);
  q('#cfmt').value = c.format; q('#cthr').value = c.threshold; q('#cinv').checked = c.invert;
  q('#ctr').checked = c.transparent; q('#ctrc').value = c.transpColor.toString(16).toUpperCase().padStart(4, '0');
  const prev = q('#cprev'), pctx = prev.getContext('2d');
  let result = null, opts = null, anim = 0, animTimer = null;
  const gather = () => {
    const { range } = exportRange(body);
    const frames = [];
    for (let f = range[0]; f <= range[1]; f++) frames.push(new Uint32Array(compositeCanvas(f).getContext('2d').getImageData(0, 0, doc.w, doc.h).data.buffer));
    return frames;
  };
  const drawPrev = () => {
    if (!result) return;
    const d = result.frames[anim % result.frames.length];
    const { w, h } = doc;
    const s = Math.max(1, Math.min(8, Math.floor(160 / Math.max(w, h))));
    if (prev.width !== w * s || prev.height !== h * s) { prev.width = w * s; prev.height = h * s; }
    const img = new ImageData(w, h), px = new Uint32Array(img.data.buffer);
    const bpr = Math.ceil(w / 8);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r, g, b;
      if (opts.format === '1bit') {
        const on = d[y * bpr + (x >> 3)] & (0x80 >> (x & 7));
        r = g = b = on ? 255 : 0; // wie auf einem OLED: an = weiß, aus = schwarz
      } else {
        const v = d[y * w + x];
        r = ((v >> 11) & 31) * 255 / 31; g = ((v >> 5) & 63) * 255 / 63; b = (v & 31) * 255 / 31;
      }
      px[y * w + x] = pack(Math.round(r), Math.round(g), Math.round(b), 255);
    }
    const t2 = document.createElement('canvas'); t2.width = w; t2.height = h; t2.getContext('2d').putImageData(img, 0, 0);
    pctx.imageSmoothingEnabled = false; pctx.drawImage(t2, 0, 0, prev.width, prev.height);
  };
  const update = () => {
    const fmt = q('#cfmt').value;
    q('#c1-opts').hidden = fmt !== '1bit'; q('#c565-opts').hidden = fmt === '1bit';
    q('#ctrc').disabled = !q('#ctr').checked;
    q('#cthr-val').textContent = q('#cthr').value;
    const tc = parseInt(q('#ctrc').value, 16);
    opts = {
      name: q('#cname').value || baseName(), format: fmt, threshold: +q('#cthr').value, invert: q('#cinv').checked,
      transparent: q('#ctr').checked, transpColor: Number.isFinite(tc) ? tc & 0xffff : 0xF81F,
      frameMs: clamp(parseInt(q('#cms').value) || 100, 1, 10000),
    };
    Object.assign(c, { format: opts.format, threshold: opts.threshold, invert: opts.invert, transparent: opts.transparent, transpColor: opts.transpColor });
    saveSettings();
    result = buildCodeExport(gather(), doc.w, doc.h, opts);
    q('#cout').value = result.code;
    const n = result.frames.length;
    q('#cinfo').innerHTML = t('{w} × {h} px · {n} Frame(s) · {b} Bytes pro Frame · {t} Bytes gesamt', { w: doc.w, h: doc.h, n, b: result.bytesPerFrame, t: result.bytesPerFrame * n })
      + '<br>' + (fmt === '1bit' ? t('Vorschau: Weiß = an (1), Schwarz = aus (0). Durchsichtige Pixel sind immer aus.') : t('Vorschau mit 16-Bit-Farben, so wie sie das Display zeigt.'));
    anim = 0; drawPrev();
  };
  body.addEventListener('input', update);
  body.addEventListener('change', update);
  q('#ccopy').onclick = async () => { toast(await copyText(result.code) ? t('Code kopiert') : t('Kopieren nicht möglich – Text markieren und Strg+C drücken')); };
  update();
  animTimer = setInterval(() => {
    if (!body.isConnected) { clearInterval(animTimer); return; }
    if (result && result.frames.length > 1) { anim++; drawPrev(); }
  }, Math.max(40, opts.frameMs));
  const ok = await exportModal('code', 'Als Code exportieren (ESP32 / Arduino)', body, { primary: 'Als .h-Datei speichern', wide: true });
  clearInterval(animTimer);
  if (typeof ok === 'string') return EXPORT_DIALOGS[ok]();
  if (!ok) return;
  update();
  const { suffix } = exportRange(body);
  const file = buildCodeExport(gather(), doc.w, doc.h, { ...opts, header: true }).code;
  await saveBytes(new TextEncoder().encode(file), codeIdent(opts.name) + suffix + '.h', [{ name: t('C-Header'), extensions: ['h'] }], 'text/plain');
}

function buildGIF(scale, fps, loop, range = [0, frameCount() - 1]) {
  const W = doc.w * scale, H = doc.h * scale;
  const frames = [];
  const colors = new Map();
  const list = [[0, 0, 0]]; // Index 0 = transparent
  const raw = [];
  for (let f = range[0]; f <= range[1]; f++) {
    const c = compositeCanvas(f);
    raw.push(new Uint32Array(c.getContext('2d').getImageData(0, 0, doc.w, doc.h).data.buffer));
  }
  // Farben sammeln
  let reduce = 0;
  const key = (u) => { const [r, g, b] = unpack(u); const m = 0xff << reduce & 0xff; return ((r & m) << 16) | ((g & m) << 8) | (b & m); };
  const collect = () => {
    colors.clear(); list.length = 1;
    for (const buf of raw) for (const u of buf) {
      if ((u >>> 24) < 128) continue;
      const k = key(u);
      if (!colors.has(k)) { colors.set(k, list.length); list.push([(k >> 16) & 255, (k >> 8) & 255, k & 255]); }
    }
  };
  collect();
  while (list.length > 256 && reduce < 7) { reduce++; collect(); }
  if (reduce) toast('Zu viele Farben – GIF-Palette wurde reduziert');
  for (const buf of raw) {
    const idx = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = buf[Math.floor(y / scale) * doc.w + Math.floor(x / scale)];
      idx[y * W + x] = (u >>> 24) < 128 ? 0 : colors.get(key(u));
    }
    frames.push({ indices: idx, delay: 100 / fps });
  }
  return encodeGIF(W, H, frames, list, 0, loop);
}

function scaleCanvas(src, s) {
  if (s === 1) return src;
  const c = document.createElement('canvas');
  c.width = src.width * s; c.height = src.height * s;
  const cc = c.getContext('2d');
  cc.imageSmoothingEnabled = false;
  cc.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const baseName = () => fileInfo.name.replace(/\.[^.]+$/, '') || 'sprite';

async function saveCanvas(c, name) {
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  await saveBytes(bytes, name, [{ name: t('PNG-Bild'), extensions: ['png'] }], 'image/png');
}
async function saveBytes(bytes, name, filters, mime, path = null) {
  if (nativeApi) {
    const p = await nativeApi.saveFile({ defaultPath: path || name, filters, data: bytes, path });
    if (p) toast(t('Gespeichert: {name}', { name: p.split(/[\\/]/).pop() }));
    return p;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: mime }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(t('Download gestartet: {name}', { name }));
  return name;
}

/* ---------- Projektdateien ---------- */
function b64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s) {
  const bin = atob(s), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
function serialize(d = doc) {
  return JSON.stringify({
    app: 'PixelBro', version: 1, w: d.w, h: d.h, fps: d.fps,
    palette: settings.palette.map((c) => toHex(c, true)),
    layers: d.layers.map((l) => ({ name: l.name, visible: l.visible, opacity: l.opacity, frames: l.frames.map((f) => b64(new Uint8Array(f.buffer))) })),
    tags: (d.tags || []).map(({ name, from, to, color }) => ({ name, from, to, color })),
  });
}
function deserialize(text) {
  const o = JSON.parse(text);
  if (o.app !== 'PixelBro' || !o.layers) throw new Error('Keine Pixel-Bro-Datei');
  const d = { w: o.w, h: o.h, fps: o.fps || 8, layers: [], tag: -1,
    tags: Array.isArray(o.tags) ? o.tags.filter((g) => g && Number.isInteger(g.from) && Number.isInteger(g.to)).map((g) => ({ name: String(g.name || 'Animation'), from: g.from, to: g.to, color: /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : TAG_COLORS[0] })) : [] };
  for (const l of o.layers) {
    d.layers.push({
      name: l.name, visible: l.visible !== false, opacity: l.opacity ?? 1,
      frames: l.frames.map((s) => { const u = unb64(s); return new Uint32Array(u.buffer, 0, d.w * d.h).slice(); }),
    });
  }
  return { doc: d, palette: o.palette };
}
function loadProject(text, name, path) {
  try {
    const r = deserialize(text);
    // Schon offen? Dann zu diesem Tab wechseln statt doppelt öffnen
    const open = path ? tabs.findIndex((tb, i) => (i === activeTab ? fileInfo.path : tb && tb.fileInfo.path) === path) : -1;
    if (open >= 0) { switchTab(open); return toast(t('Schon geöffnet: {name}', { name: name || path })); }
    prepareNewTab();
    history.undo = []; history.redo = [];
    float = null; sel = null;
    doc = r.doc;
    cur = { layer: doc.layers.length - 1, frame: 0 };
    if (r.palette && r.palette.length) adoptProjectPalette(r.palette.map(parseHex).filter((x) => x !== null), name || 'Projekt');
    fileInfo = { path: path || null, name: name || 'unbenannt.pixelbro' };
    addRecentFile(path);
    dirty = false;
    updateTitle();
    syncDocUI();
    zoomFit();
    afterStructureChange();
    toast(t('Geöffnet: {name}', { name: fileInfo.name }));
  } catch (err) {
    modal({ title: 'Datei konnte nicht geöffnet werden', body: `<p>${err.message}</p>` });
  }
}
async function saveProject(saveAs = false) {
  commitFloat();
  const name = baseName() + '.pixelbro';
  const bytes = new TextEncoder().encode(serialize());
  const p = await saveBytes(bytes, name, [{ name: t('Pixel-Bro-Projekt'), extensions: ['pixelbro'] }], 'application/json', saveAs ? null : fileInfo.path);
  if (p) {
    fileInfo = { path: nativeApi ? p : null, name: p.split(/[\\/]/).pop() };
    if (nativeApi) addRecentFile(p);
    dirty = false;
    updateTitle();
  }
  return p;
}
/* ---------- Zuletzt geöffnet (Windows-App, seit 1.7.0) ---------- */
const RECENT_MAX = 10;
function recentFiles() { try { return JSON.parse(localStorage.getItem('pixelbro-test.recentFiles') || '[]'); } catch (e) { return []; } }
function addRecentFile(path) {
  if (!path || !nativeApi) return;
  const list = recentFiles().filter((p) => p !== path);
  list.unshift(path);
  try { localStorage.setItem('pixelbro-test.recentFiles', JSON.stringify(list.slice(0, RECENT_MAX))); } catch (e) { /* egal */ }
}
function removeRecentFile(path) {
  try { localStorage.setItem('pixelbro-test.recentFiles', JSON.stringify(recentFiles().filter((p) => p !== path))); } catch (e) { /* egal */ }
}
async function openRecentPath(path) {
  const data = nativeApi && nativeApi.readPath ? await nativeApi.readPath(path) : null;
  const name = path.split(/[\\/]/).pop();
  if (!data) { removeRecentFile(path); return toast(t('Datei nicht gefunden: {name}', { name })); }
  if (/\.(pixelbro|json)$/i.test(path)) loadProject(new TextDecoder().decode(data), name, path);
  else { addRecentFile(path); openImageDirect(new Blob([data]), name); }
}
async function recentDialog() {
  const list = recentFiles();
  if (!list.length) return toast(t('Noch keine zuletzt geöffneten Dateien'));
  const body = el(`<div class="recent-list">${list.map((p, i) => {
      const name = p.split(/[\\/]/).pop(), dir = p.slice(0, p.length - name.length);
      return `<button type="button" class="recent-item" data-i="${i}"><b>${name.replace(/</g, '&lt;')}</b><span>${dir.replace(/</g, '&lt;')}</span></button>`;
    }).join('')}</div>`);
  let pick = null;
  body.querySelectorAll('.recent-item').forEach((b) => b.onclick = () => { pick = list[+b.dataset.i]; $('#recent-close').click(); });
  const r = await modal({ title: 'Zuletzt geöffnet', body, actions: [{ label: 'Liste leeren', value: 'clear' }, { label: 'Schließen', value: false, id: 'recent-close', primary: true }] });
  if (r === 'clear') { try { localStorage.removeItem('pixelbro-test.recentFiles'); } catch (e) { /* egal */ } return toast(t('Liste geleert')); }
  if (pick) openRecentPath(pick);
}
/** Bild direkt als neues Sprite in einem neuen Tab öffnen (ohne Import-Fenster) */
async function openImageDirect(blob, name) {
  const img = await createImageBitmap(blob).catch(() => null);
  if (!img) return toast('Bild konnte nicht gelesen werden');
  if (img.width > 1024 || img.height > 1024) return handleImageBlob(blob, name);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const cc = c.getContext('2d', { willReadFrequently: true }); cc.drawImage(img, 0, 0);
  commitFloat(false);
  prepareNewTab();
  newDocument(img.width, img.height);
  doc.layers[0].frames[0] = new Uint32Array(cc.getImageData(0, 0, img.width, img.height).data.buffer);
  fileInfo.name = name.replace(/\.[^.]+$/, '');
  markDirty(); updateTitle(); zoomFit(); afterStructureChange();
}

async function openProject() {
  if (nativeApi) {
    const r = await nativeApi.openFile({ filters: [{ name: t('Pixel-Bro-Projekt'), extensions: ['pixelbro', 'json'] }] });
    if (r) loadProject(new TextDecoder().decode(r.data), r.name, r.path);
  } else $('#file-open').click();
}
async function importImage() {
  if (nativeApi) {
    const r = await nativeApi.openFile({ filters: [{ name: t('Bilder'), extensions: ['png', 'gif', 'jpg', 'jpeg', 'bmp', 'webp'] }] });
    if (r) { addRecentFile(r.path); handleImageBlob(new Blob([r.data]), r.name); }
  } else $('#file-import').click();
}
async function handleImageBlob(blob, name) {
  const img = await createImageBitmap(blob).catch(() => null);
  if (!img) return toast('Bild konnte nicht gelesen werden');
  // Neue Sprites dürfen höchstens 1024 × 1024 px groß sein – größere Bilder gleich im Fenster melden und Verkleinern anbieten
  const MAXD = 1024;
  const big = img.width > MAXD || img.height > MAXD;
  const f = Math.min(1, MAXD / img.width, MAXD / img.height); // nur zu große Bilder verkleinern
  const sw = Math.max(1, Math.round(img.width * f)), sh = Math.max(1, Math.round(img.height * f));
  const body = el(`<p>${name} · ${img.width} × ${img.height} px</p>
    ${big ? `<p class="gb-warn imp-big">${t('Zu groß für ein neues Sprite – höchstens {m} × {m} px.', { m: MAXD })}</p>` : ''}
    <div class="field"><label>Importieren als</label><select id="im">
      <option value="new" selected>Neues Bild</option>
      <option value="layer">Neue Ebene im aktuellen Frame</option>
      <option value="sheet">Spritesheet → Frames aufteilen</option>
    </select></div>
    <div id="imp-size">
      <div class="field-row"><div class="field"><label>Breite (px)</label><input type="number" id="nw" min="1" max="${MAXD}" value="${sw}"></div>
      <div class="field"><label>Höhe (px)</label><input type="number" id="nh" min="1" max="${MAXD}" value="${sh}"></div></div>
      <label class="toggle imp-keep"><input type="checkbox" id="nk" checked><span>Seitenverhältnis beibehalten</span></label>
      <p class="hint">${t('Scharf verkleinert/vergrößert, ohne Glätten. Original: {w} × {h} px', { w: img.width, h: img.height })}</p>
    </div>
    <div id="imp-frame" hidden>
      <div class="field-row"><div class="field"><label>Frame-Breite</label><input type="number" id="fw" value="${Math.min(img.width, img.height)}"></div>
      <div class="field"><label>Frame-Höhe</label><input type="number" id="fh" value="${Math.min(img.width, img.height)}"></div></div>
    </div>`);
  // Größenfelder nur bei „Neues Bild“, Frame-Größe nur bei „Spritesheet“
  const imSel = body.querySelector('#im'), nwIn = body.querySelector('#nw'), nhIn = body.querySelector('#nh'), nkIn = body.querySelector('#nk');
  const syncImp = () => { body.querySelector('#imp-size').hidden = imSel.value !== 'new'; body.querySelector('#imp-frame').hidden = imSel.value !== 'sheet'; };
  imSel.addEventListener('change', syncImp);
  nwIn.addEventListener('input', () => { if (nkIn.checked) nhIn.value = Math.max(1, Math.round((parseInt(nwIn.value) || 0) * img.height / img.width)); });
  nhIn.addEventListener('input', () => { if (nkIn.checked) nwIn.value = Math.max(1, Math.round((parseInt(nhIn.value) || 0) * img.width / img.height)); });
  const ok = await modal({ title: 'Bild importieren', body, actions: [{ label: 'Abbrechen', value: false }, { label: 'Importieren', value: true, primary: true }] });
  if (!ok) return;
  const mode = imSel.value;
  const c = document.createElement('canvas');
  if (mode === 'new') {
    const tw = parseInt(nwIn.value), th = parseInt(nhIn.value);
    if (!(tw >= 1 && th >= 1)) return toast('Bitte Breite und Höhe eingeben');
    if (tw > MAXD || th > MAXD) return toast('Maximal 1024 × 1024 px');
    c.width = tw; c.height = th;
  } else { c.width = img.width; c.height = img.height; }
  const cc = c.getContext('2d', { willReadFrequently: true });
  cc.imageSmoothingEnabled = false; // Pixel bleiben scharf
  cc.drawImage(img, 0, 0, c.width, c.height);
  commitFloat(false);
  if (mode === 'new') {
    prepareNewTab();
    newDocument(c.width, c.height);
    doc.layers[0].frames[0] = new Uint32Array(cc.getImageData(0, 0, c.width, c.height).data.buffer);
    fileInfo.name = name.replace(/\.[^.]+$/, '');
  } else if (mode === 'layer') {
    pushUndo();
    const L = makeLayer(name.replace(/\.[^.]+$/, ''), doc.w, doc.h, frameCount());
    L.frames[cur.frame] = new Uint32Array(cc.getImageData(0, 0, doc.w, doc.h).data.buffer);
    doc.layers.splice(cur.layer + 1, 0, L);
    cur.layer++;
  } else {
    const fw = clamp(parseInt(body.querySelector('#fw').value) || 16, 1, 1024);
    const fh = clamp(parseInt(body.querySelector('#fh').value) || 16, 1, 1024);
    const cols = Math.floor(img.width / fw), rows = Math.floor(img.height / fh);
    if (!cols || !rows) return toast('Frame-Größe passt nicht ins Bild');
    prepareNewTab();
    newDocument(fw, fh);
    const frames = [];
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      frames.push(new Uint32Array(cc.getImageData(q * fw, r * fh, fw, fh).data.buffer));
    }
    doc.layers[0].frames = frames;
    fileInfo.name = name;
    toast(t('{n} Frames importiert', { n: frames.length }));
  }
  markDirty();
  updateTitle();
  zoomFit();
  afterStructureChange();
}

/* ---------- Autosave & Einstellungen ---------- */
let autosaveTimer = null;
// Sichert alle offenen Tabs (Name, Pfad, Pixel, ungespeichert ja/nein) – beim nächsten Start sind alle wieder da
function writeAutosave() {
  if (!tabs.length) return;
  if (emptyState) { try { localStorage.setItem('pixelbro-test.autosave', JSON.stringify({ tabs: [], active: 0, empty: true })); } catch (e) { /* egal */ } return; }
  tabs[activeTab] = captureTab();
  const list = tabs.map((tb) => ({ name: tb.fileInfo.name, path: tb.fileInfo.path, dirty: tb.dirty, data: serialize(tb.doc) }));
  try { localStorage.setItem('pixelbro-test.autosave', JSON.stringify({ tabs: list, active: activeTab })); }
  catch (e) {
    // Speicher voll (sehr viele/große Tabs): wenigstens den aktiven Tab sichern
    try { localStorage.setItem('pixelbro-test.autosave', JSON.stringify({ tabs: [list[activeTab]], active: 0 })); } catch (e2) { /* nichts zu machen */ }
  }
}
function autosaveNow() {
  clearTimeout(autosaveTimer);
  writeAutosave();
}
function scheduleAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(writeAutosave, 1200);
}
function saveSettings() {
  try {
    const { tool, size, filled, pixelPerfect, contiguous, shade, mirrorX, mirrorY, grid, onion, loupe, loupeZoom, tileGrid, tileGridSize, primary, secondary, recent, paletteName, theme, autoUpdate, center, gradSteps, gradDither, sprayDensity, lang, gbMode, gbSprite, gbUi, gbLabels, gbLines, exportFormat, codeExport, fx, seenVersion, fillPreview } = settings;
    localStorage.setItem('pixelbro-test.settings', JSON.stringify({ tool, size, filled, pixelPerfect, contiguous, shade, mirrorX, mirrorY, grid, onion, loupe, loupeZoom, tileGrid, tileGridSize, primary, secondary, recent, paletteName, theme, autoUpdate, center, gradSteps, gradDither, sprayDensity, lang, gbMode, gbSprite, gbUi, gbLabels, gbLines, exportFormat, codeExport, fx, seenVersion, fillPreview }));
  } catch (e) { /* ignorieren */ }
}
/* ---------- „Was ist neu?“ (seit 1.9.1) ----------
   Nach einem Update erscheint beim ersten Start einmal ein Fenster mit den Neuerungen – in der Sprache, die zuletzt
   eingestellt war (settings.lang). Bei einer Neuinstallation nicht. Wurden Versionen übersprungen, kommen alle
   Einträge seitdem (neueste oben). Nur Versionen mit echten Neuerungen bekommen einen Eintrag – reiner Feinschliff
   bleibt still. Neue Version mit Neuerungen: oben in WHATS_NEW einen Eintrag ergänzen (de + en).
   Hilfe → „Was ist neu?“ zeigt die letzten Einträge jederzeit. */
const WHATS_NEW = [
  { v: '1.12.0', de: 'Als Code exportieren (ESP32 / Arduino)', en: 'Export as code (ESP32 / Arduino)',
    itemsDe: ['<b>Datei → Als Code exportieren</b>: Bilder und Animationen als C-Code für ein Arduino-Programm, z. B. ESP32 mit Display (M5StickC, M5GFX, LovyanGFX, Adafruit GFX)',
      '<b>Schwarz-Weiß (1 Bit)</b> für drawBitmap mit Schwellwert und Invertieren, oder <b>Farbe (RGB565)</b> für pushImage mit Transparenzfarbe',
      'Alle Frames in einem Export, mit Konstanten für Breite, Höhe, Frames und Frame-Dauer. Kopieren oder als .h-Datei speichern'],
    itemsEn: ['<b>File → Export as code</b>: images and animations as C code for an Arduino sketch, e.g. ESP32 with a display (M5StickC, M5GFX, LovyanGFX, Adafruit GFX)',
      '<b>Black & white (1 bit)</b> for drawBitmap with threshold and invert, or <b>colour (RGB565)</b> for pushImage with a transparent colour',
      'All frames in one export, with constants for width, height, frames and frame duration. Copy it or save it as a .h file'] },
  { v: '1.10.0', de: 'Optionsleiste mit Symbolen', en: 'Option bar with icons',
    itemsDe: ['Die Schalter oben sind jetzt <b>Symbole</b> – <b>lila = an</b>. Fahr mit der Maus darüber, dann steht der Name dabei',
      'Füllen: <b>Fläche</b> oder <b>alle Pixel dieser Farbe</b> (vorher „Zusammenhängend“), Rechteck/Ellipse: <b>Rahmen</b> oder <b>Gefüllt</b>',
      'Spiegel ↔ / ↕ nur noch bei Zeichenwerkzeugen, neue Vorlagen-Auswahl bei „Neues Bild“'],
    itemsEn: ['The switches at the top are now <b>icons</b> – <b>purple = on</b>. Hover over them to see the name',
      'Fill: <b>area</b> or <b>all pixels of this colour</b> (formerly “Contiguous”), rectangle/ellipse: <b>outline</b> or <b>filled</b>',
      'Mirror ↔ / ↕ only for drawing tools, new template picker in “New image”'] },
  { v: '1.9.9', de: 'Neues Bild & Vorlagen', en: 'New image & templates',
    itemsDe: ['<b>Datei → Neues Bild</b> (vorher „Neues Sprite“) mit Vorlagen nach Gruppen: Sprites & Icons, Game Boy und <b>Godot & andere Engines</b> (16:9, z. B. 320 × 180 oder 640 × 360)'],
    itemsEn: ['<b>File → New image</b> (formerly “New sprite”) with grouped templates: sprites & icons, Game Boy and <b>Godot & other engines</b> (16:9, e.g. 320 × 180 or 640 × 360)'] },
  { v: '1.9.4', de: 'Füll-Vorschau', en: 'Fill preview',
    itemsDe: ['Mit dem <b>Füll-Eimer</b> über dem Bild leuchtet die Fläche <b>lila</b>, die ein Klick füllen würde – so sieht man vorher, ob sie irgendwo mit anderen Bereichen zusammenhängt',
      'Nur ein Kästchen füllen: erst mit der <b>Auswahl (M)</b> markieren – Füllen bleibt in der Auswahl'],
    itemsEn: ['With the <b>fill bucket</b> over the image, the area a click would fill lights up <b>purple</b> – so you can see beforehand whether it connects to other areas somewhere',
      'To fill just a box: select it first with the <b>selection (M)</b> – filling stays inside the selection'] },
  { v: '1.9.3', de: 'Große Bilder', en: 'Large images',
    itemsDe: ['Zoom jetzt auch <b>unter 100 %</b> (75 %, 50 %, 25 %) – „Einpassen“ zeigt große Bilder komplett',
      'Die <b>GB-Studio-Prüfung</b> ist bei großen, bunten Bildern viel schneller – nichts hängt mehr',
      'Farbe überall ersetzen: das karierte Feld <b>„Transparent“</b> löscht eine Farbe im ganzen Bild'],
    itemsEn: ['Zoom now goes <b>below 100 %</b> (75 %, 50 %, 25 %) – “Fit” shows large images completely',
      'The <b>GB Studio check</b> is much faster on large, colourful images – nothing freezes any more',
      'Replace colour everywhere: the chequered <b>“Transparent”</b> box deletes a colour from the whole image'] },
  { v: '1.9.0', de: 'Kontur, Schatten & Farbrampe', en: 'Outline, shadow & colour ramp',
    itemsDe: ['<b>Bild → Kontur …</b>: 1 Pixel um alles Nicht-Transparente – in fester Farbe oder farbig (dunklere Version der Nachbarfarbe)',
      '<b>Bild → Schatten …</b>: Schlagschatten (um X/Y versetzt) oder Bodenschatten als flache Ellipse – nur auf freie Pixel',
      'Kontur und Schatten auf Wunsch für <b>alle Frames</b> einer Animation auf einmal',
      '<b>Farbrampe</b> (Knopf mit den Balken bei „Farbe &amp; Palette“): aus einer Grundfarbe 3–7 Stufen erzeugen und mit einem Klick in die Palette übernehmen'],
    itemsEn: ['<b>Image → Outline …</b>: 1 pixel around everything non-transparent – in a fixed colour or coloured (a darker version of the neighbour colour)',
      '<b>Image → Shadow …</b>: drop shadow (offset by X/Y) or a flat ellipse as ground shadow – only on empty pixels',
      'Outline and shadow can be applied to <b>all frames</b> of an animation at once',
      '<b>Colour ramp</b> (button with the bars at “Colour &amp; palette”): create 3–7 steps from a base colour and add them to the palette with one click'] },
  { v: '1.8.2', de: 'Lupe', en: 'Loupe',
    itemsDe: ['<b>Lupe</b> in der Werkzeugleiste über der Hand (oder Taste <b>Z</b>): zeigt unten links die Stelle unter dem Mauszeiger stark vergrößert – ideal in großen Bildern',
      'Stärke oben mit dem Regler <b>„Lupen-Zoom“</b> einstellen'],
    itemsEn: ['<b>Loupe</b> in the toolbar above the hand (or key <b>Z</b>): shows the spot under the mouse pointer magnified bottom left – ideal for large images',
      'Set the strength with the <b>“Loupe zoom”</b> slider at the top'] },
  { v: '1.8.0', de: 'Animationen benennen', en: 'Name animations',
    itemsDe: ['Frames zu <b>Animationen</b> zusammenfassen – z. B. Idle, Laufen, Springen – mit farbigen Balken über der Zeitleiste (Etikett-Knopf)',
      'Klick auf eine Animation spielt in der Vorschau <b>nur diese</b> in Schleife',
      'Spritesheet und GIF für eine einzelne Animation exportieren',
      'Bild gleich in <b>Wunschgröße</b> importieren, Tabs per <b>Ziehen</b> umsortieren'],
    itemsEn: ['Group frames into <b>animations</b> – e.g. idle, walk, jump – with coloured bars above the timeline (tag button)',
      'Click an animation to loop <b>only that one</b> in the preview',
      'Export a spritesheet or GIF of a single animation',
      'Import an image right away in the <b>size you need</b>, reorder tabs by <b>dragging</b>'] },
];
const verNum = (v) => String(v || '0').split('.').map((x) => parseInt(x, 10) || 0).reduce((a, x) => a * 1000 + x, 0);
let hadStoredSettings = false;
const WN_MAX = 6; // nach langer Pause höchstens so viele Einträge – der Rest steht auf der Pixel-Bro-Seite
function whatsNewDialog(entries, afterUpdate) {
  if (!entries.length) return;
  const en = settings.lang === 'en';
  // Kleine Updates ohne eigenen Eintrag (reiner Feinschliff): oben ein kurzer Standard-Eintrag für die aktuelle Version,
  // damit „Was ist neu?“ nie eine ältere Nummer als die installierte Version ganz oben zeigt
  if (verNum(APP_VERSION) > verNum(WHATS_NEW[0].v)) {
    entries = [{ v: APP_VERSION, de: 'Feinschliff & Fehlerbehebungen', en: 'Polish & bug fixes',
      itemsDe: ['Kleine Verbesserungen und Fehlerbehebungen – Details im Changelog auf der Pixel-Bro-Seite'],
      itemsEn: ['Small improvements and bug fixes – details in the changelog on the Pixel Bro page'] }, ...entries];
  }
  const more = Math.max(0, entries.length - WN_MAX);
  entries = entries.slice(0, WN_MAX);
  const body = el(`<div class="wn" data-i18n-skip>
      ${afterUpdate ? `<p class="wn-lead">${en ? `Pixel Bro has been updated to <b>${APP_VERSION}</b>. Here's what's new:` : `Pixel Bro wurde auf <b>${APP_VERSION}</b> aktualisiert. Das ist neu:`}</p>` : ''}
      <div class="wn-list">${entries.map((e) => `<section class="wn-entry"><h4><span class="wn-v">${e.v}</span>${en ? e.en : e.de}</h4>
        <ul>${(en ? e.itemsEn : e.itemsDe).map((i) => `<li>${i}</li>`).join('')}</ul></section>`).join('')}
        ${more ? `<p class="wn-more">${en ? `… and ${more} more update(s) – see the Pixel Bro page` : `… und ${more} weitere Update(s) – siehe Pixel-Bro-Seite`}</p>` : ''}</div>
      <p class="wn-foot"><a href="https://bro-kartell.com/pixel-bro.html" target="_blank" rel="noopener">${en ? 'All changes on the Pixel Bro page' : 'Alle Änderungen auf der Pixel-Bro-Seite'}</a>
        · ${en ? 'Open again any time: Help → What\'s new?' : 'Jederzeit wieder: Hilfe → Was ist neu?'}</p>
    </div>`);
  return modal({ title: en ? "What's new in Pixel Bro" : 'Was ist neu in Pixel Bro', body, actions: [{ label: en ? 'Got it' : 'Alles klar', value: true, primary: true }] });
}
/** Beim Start: nach einem Update einmal die Neuerungen zeigen */
function checkWhatsNew() {
  const seen = settings.seenVersion;
  if (verNum(seen) >= verNum(APP_VERSION)) return;
  let entries;
  if (!seen) entries = hadStoredSettings ? WHATS_NEW.slice(0, 1) : []; // Update von einer Version ohne diese Funktion → neuesten Eintrag zeigen; Neuinstallation → nichts
  else entries = WHATS_NEW.filter((e) => verNum(e.v) > verNum(seen) && verNum(e.v) <= verNum(APP_VERSION));
  settings.seenVersion = APP_VERSION;
  saveSettings();
  if (!entries.length) return;
  const show = (tries = 0) => {
    // nicht über ein anderes offenes Fenster legen (z. B. Wiederherstellen), sonst kurz warten
    if (!$('#modal-backdrop').hidden && tries < 20) return setTimeout(() => show(tries + 1), 1000);
    $("#toast").classList.remove("show"); // Hinweis „Letzte Sitzung wiederhergestellt“ nicht über das Fenster legen
    whatsNewDialog(entries, true);
  };
  setTimeout(show, 900);
}
function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('pixelbro-test.settings') || 'null');
    hadStoredSettings = !!s;
    if (s) Object.assign(settings, s);
    loadCustomPalettes();
    if (settings.paletteName === 'Eigene Palette' && customPalettes.length) settings.paletteName = CUSTOM_PREFIX + customPalettes[0].id; // alte Einstellung
    if (settings.paletteName === 'GB Studio') settings.paletteName = 'GB Studio – Sprites'; // bis 1.2.1 hieß sie nur „GB Studio“
    const custom = currentCustom();
    if (custom) settings.palette = custom.colors.slice();
    else if (PALETTES[settings.paletteName]) settings.palette = PALETTES[settings.paletteName].map(parseHex);
    else if (settings.paletteName === USED) settings.palette = [];
    else { settings.paletteName = 'Bro 32'; settings.palette = PALETTES['Bro 32'].map(parseHex); }
  } catch (e) { /* ignorieren */ }
}

/* ---------- Kommandos ---------- */
function toggleSetting(key, inputId) {
  settings[key] = !settings[key];
  if (inputId) $(inputId).checked = settings[key];
  saveSettings();
  requestRender();
  syncMenuChecks();
}
function syncMenuChecks() {
  const map = { 'toggle-grid': 'grid', 'toggle-center': 'center', 'toggle-tile': 'tile', 'toggle-onion': 'onion', 'toggle-loupe': 'loupe' };
  for (const [cmd, key] of Object.entries(map)) $$(`[data-cmd="${cmd}"]`).forEach((b) => b.classList.toggle('checked', !!settings[key]));
  $$('[data-cmd="toggle-tilegrid"]').forEach((b) => b.classList.toggle('checked', settings.tileGrid > 1));
  // Knopf „Kachelraster“ oben: an/aus mit der zuletzt gewählten Größe, Rechtsklick öffnet die Größenwahl
  $('#opt-tilegrid').checked = settings.tileGrid > 1;
  $('#opt-tilegrid').closest('label').title = t('Kachelraster {s} px – Rechtsklick: Größe wählen', { s: settings.tileGrid > 1 ? settings.tileGrid : (settings.tileGridSize || 16) });
  $('#tool-loupe').classList.toggle('active', !!settings.loupe); // Lupen-Knopf in der Werkzeugleiste
  $('#opt-loupe').hidden = !settings.loupe; // Regler „Lupen-Zoom“ oben nur bei eingeschalteter Lupe
  $('#loupe-zoom').value = settings.loupeZoom || 14; $('#loupe-zoom-val').textContent = (settings.loupeZoom || 14) + '×';
  $$('[data-cmd="toggle-autoupdate"]').forEach((b) => b.classList.toggle('checked', !!settings.autoUpdate));
  $$('[data-cmd="lang-de"]').forEach((b) => b.classList.toggle('checked', settings.lang !== 'en'));
  $$('[data-cmd="lang-en"]').forEach((b) => b.classList.toggle('checked', settings.lang === 'en'));
}

/** Sprache umschalten – alles wird sofort übersetzt, Projekt und Einstellungen bleiben. */
function setLanguage(lang) {
  settings.lang = lang === 'en' ? 'en' : 'de';
  I18N.set(settings.lang);
  if (nativeApi && nativeApi.setLanguage) nativeApi.setLanguage(settings.lang);
  saveSettings();
  syncMenuChecks();
  renderPalette();
  afterStructureChange();
  status(TOOL_NAMES[settings.tool] || '');
  updateTitle();
}

const commands = {
  new: dialogNew,
  recent: () => recentDialog(),
  reference: () => referenceDialog(),
  'sel-up': () => stepSelectionScale(1),
  'sel-down': () => stepSelectionScale(-1),
  'tab-new': () => dialogNew(), // seit 1.9.10: + und Strg+T fragen nach der Größe statt immer 32 × 32
  'tab-close': () => closeTab(activeTab),
  'tab-next': () => tabs.length > 1 && switchTab((activeTab + 1) % tabs.length),
  'tab-prev': () => tabs.length > 1 && switchTab((activeTab - 1 + tabs.length) % tabs.length),
  open: openProject,
  save: () => saveProject(false),
  'save-as': () => saveProject(true),
  import: importImage,
  'export-png': dialogExportPNG,
  'export-sheet': dialogExportSheet,
  'export-gif': dialogExportGIF,
  'export-code': dialogExportCode,
  export: dialogExport,
  undo, redo,
  cut: cutSel, copy: copySel, paste: pasteClip, delete: deleteSel,
  'select-all': () => { commitFloat(false); setSelection(new Uint8Array(doc.w * doc.h).fill(1)); },
  deselect: () => { commitFloat(false); setSelection(null); },
  resize: dialogResize,
  'flip-h': () => transform('h'),
  'flip-v': () => transform('v'),
  rotate: () => transform('r'),
  'replace-color': replaceColor,
  outline: outlineDialog,
  shadow: shadowDialog,
  ramp: rampDialog,
  'gb-palettes': gbPaletteDialog,
  'clear-layer': () => { commitFloat(false); pushUndo(); curBuf().fill(0); afterPaint(); },
  'toggle-grid': () => toggleSetting('grid', '#opt-grid'),
  'toggle-center': () => toggleSetting('center', '#opt-center'),
  'lang-de': () => setLanguage('de'),
  'lang-en': () => setLanguage('en'),
  'toggle-tile': () => { toggleSetting('tile', '#opt-tile'); toast(settings.tile ? 'Kachel-Modus an – Zeichnen wiederholt sich nahtlos' : 'Kachel-Modus aus'); },
  'toggle-onion': () => toggleSetting('onion', '#opt-onion'),
  'toggle-loupe': () => { toggleSetting('loupe'); toast(settings.loupe ? t('Lupe an – zeigt die Stelle unter dem Mauszeiger vergrößert (Z)') : t('Lupe aus')); },
  'toggle-tilegrid': dialogTileGrid,
  'zoom-in': () => zoomStep(1),
  'zoom-out': () => zoomStep(-1),
  'zoom-fit': zoomFit,
  'toggle-theme': () => {
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = settings.theme;
    checkerPattern = null;
    saveSettings();
    requestRender();
  },
  shortcuts: showShortcuts,
  guide: () => showGuide(),
  'update-check': () => checkForUpdates(true),
  'toggle-autoupdate': () => {
    settings.autoUpdate = !settings.autoUpdate;
    saveSettings();
    syncMenuChecks();
    toast(settings.autoUpdate ? 'Pixel Bro sucht beim Start automatisch nach Updates' : 'Automatische Update-Suche ist aus');
  },
  'whats-new': () => whatsNewDialog(WHATS_NEW.slice(0, 3), false),
  about: () => modal({
    title: 'Über Pixel Bro',
    body: `<div style="display:flex;gap:14px;align-items:center">
        <img src="icon.png" alt="" width="56" height="56" style="image-rendering:pixelated;border-radius:10px">
        <div><b style="font-size:16px;color:var(--text)">Pixel Bro ${APP_VERSION}</b><br>Moderner Pixel-Art- und Animations-Editor auf Deutsch und Englisch</div>
      </div>
      <p>Entwickelt von <b style="color:var(--text)">Jens Niebisch</b><br>
        für <b style="color:var(--text)">Bro Kartell Games</b></p>
      <p><a href="https://bro-kartell.com/pixel-bro.html" target="_blank" rel="noopener">Pixel Bro Homepage</a> ·
        <a href="https://bro-kartell.com/impressum.html" target="_blank" rel="noopener">Impressum</a></p>
      <p>Feedback &amp; Bugs: <a href="mailto:pixelbro@bro-kartell.com?subject=Pixel%20Bro%20Feedback" target="_blank" rel="noopener">pixelbro@bro-kartell.com</a></p>
      <p class="hint">© ${new Date().getFullYear()} <span>Jens Niebisch · Bro Kartell. Alle Rechte vorbehalten.</span><br>
        Projekte werden als <code>.pixelbro</code>-Datei gespeichert, die aktuelle Arbeit wird zusätzlich automatisch gesichert.</p>
      ${nativeApi ? `<p class="hint">${settings.autoUpdate
        ? 'Updates: Pixel Bro fragt beim Start bei GitHub nach einer neuen Version (abschaltbar unter Hilfe → Automatisch nach Updates suchen).'
        : 'Updates: Pixel Bro fragt nur auf Wunsch bei GitHub nach einer neuen Version (abschaltbar unter Hilfe → Automatisch nach Updates suchen).'}</p>` : ''}`,
  }),
  'layer-add': () => layerCmd('layer-add'),
  'layer-dup': () => layerCmd('layer-dup'),
  'layer-del': () => layerCmd('layer-del'),
  'layer-up': () => layerCmd('layer-up'),
  'layer-down': () => layerCmd('layer-down'),
  'layer-merge': () => layerCmd('layer-merge'),
  'frame-add': () => frameCmd('frame-add'),
  'frame-dup': () => frameCmd('frame-dup'),
  'frame-del': () => frameCmd('frame-del'),
  'tag-new': () => { const i = docTags().findIndex((g) => cur.frame >= g.from && cur.frame <= g.to); tagDialog(i); },
  'frame-prev': () => frameCmd('frame-prev'),
  'frame-next': () => frameCmd('frame-next'),
};
function run(cmd) {
  closeMenus();
  if (emptyState && !EMPTY_OK.has(cmd)) return; // ohne offenes Bild nur Öffnen/Neu usw.
  const fn = commands[cmd];
  if (fn) fn();
}

/* ---------- Anleitung (Hilfe → Anleitung) ----------
   Eigenes großes Fenster mit Kapiteln links. Texte stehen hier auf Deutsch und Englisch
   (nicht im Wörterbuch – das Fenster ist data-i18n-skip). */
const GUIDE_TOOLS = {
  pen: ['Stift', 'Pen', 'Zeichnet Pixel. Pinselgröße oben einstellen, „Pixel-Perfect“ glättet Linien. Rechtsklick zeichnet mit der Zweitfarbe.', 'Draws pixels. Set the brush size at the top, “Pixel-Perfect” smooths lines. Right-click draws with the secondary color.'],
  eraser: ['Radierer', 'Eraser', 'Macht Pixel durchsichtig.', 'Makes pixels transparent.'],
  bucket: ['Füllen', 'Fill', 'Füllt die angeklickte Fläche, so weit dieselbe Farbe ohne Unterbrechung weiterläuft – hängt eine Wiese überall zusammen, wird die ganze Wiese gefüllt. „Zusammenhängend“ aus = jedes Pixel dieser Farbe auf der Ebene. Nur ein Kästchen füllen: erst mit der Auswahl (M) markieren, Füllen bleibt in der Auswahl. Beim Drüberfahren zeigt eine lila Vorschau, was gefüllt würde (oben mit „Füll-Vorschau“ abschaltbar).', 'Fills the clicked area as far as the same colour continues without a break – if a meadow is connected everywhere, the whole meadow is filled. Turn off “Contiguous” to fill every pixel of that colour on the layer. To fill just a box: select it first (M), filling stays inside the selection. While hovering, a purple preview shows what would be filled (can be turned off with “Fill preview” at the top).'],
  gradient: ['Verlauf', 'Gradient', 'Ziehen: Verlauf von Primär- zu Zweitfarbe in 2–16 Stufen, wahlweise mit Dithering. Füllt die Auswahl oder die Fläche.', 'Drag: gradient from primary to secondary color in 2–16 steps, optionally dithered. Fills the selection or area.'],
  picker: ['Pipette', 'Picker', 'Nimmt eine Farbe aus dem Bild. Geht auch jederzeit mit gedrückter Alt-Taste.', 'Picks a color from the image. Also works anytime by holding Alt.'],
  line: ['Linie', 'Line', 'Gerade Linie. Umschalt rastet in 45°-Schritten ein.', 'Straight line. Shift snaps to 45° steps.'],
  rect: ['Rechteck', 'Rectangle', 'Rahmen oder gefüllt (Schalter oben). Umschalt = Quadrat.', 'Outline or filled (toggle at the top). Shift = square.'],
  ellipse: ['Ellipse', 'Ellipse', 'Rahmen oder gefüllt. Umschalt = Kreis.', 'Outline or filled. Shift = circle.'],
  text: ['Text', 'Text', 'Pixel-Schrift mit Umlauten, Größe 1×–10×, Zeichenabstand einstellbar. Text lässt sich vor dem Festsetzen verschieben.', 'Pixel font with umlauts, size 1×–10×, adjustable spacing. Move the text before committing.'],
  select: ['Auswahl', 'Select', 'Rechteck auswählen. Umschalt erweitert, Strg zieht ab. Danach kopieren, ausschneiden, löschen oder verschieben.', 'Select a rectangle. Shift adds, Ctrl subtracts. Then copy, cut, delete or move.'],
  wand: ['Zauberstab', 'Magic wand', 'Wählt alle zusammenhängenden Pixel einer Farbe aus.', 'Selects all connected pixels of one color.'],
  move: ['Verschieben', 'Move', 'Verschiebt die Auswahl oder die ganze Ebene. Pfeiltasten = 1 Pixel, Enter bestätigt.', 'Moves the selection or the whole layer. Arrow keys = 1 pixel, Enter confirms.'],
  dither: ['Dithering', 'Dither', 'Malt ein Schachbrett aus Primär- und Zweitfarbe – für Übergänge und Schatten.', 'Paints a checkerboard of primary and secondary color – for blends and shading.'],
  spray: ['Sprühdose', 'Spray', 'Sprüht zufällige Pixel, Dichte oben einstellbar.', 'Sprays random pixels, density adjustable at the top.'],
  replace: ['Farbe ersetzen', 'Replace color', 'Malt wie ein Pinsel, färbt aber nur die Farbe um, auf die du zuerst klickst – alles andere bleibt. Z. B. ein rotes Dach braun machen, ohne die Linien zu übermalen.', 'Paints like a brush but only recolors the color you click first – everything else stays. E.g. make a red roof brown without painting over the outlines.'],
  shade: ['Aufhellen / Abdunkeln', 'Lighten / darken', 'Macht vorhandene Pixel heller, mit Umschalt dunkler.', 'Makes existing pixels lighter, with Shift darker.'],
  loupe: ['Lupe', 'Loupe', 'Schalter, kein Werkzeug: Unten links erscheint ein Fenster, das die Stelle unter dem Mauszeiger stark vergrößert zeigt – auch beim Auswählen und Verschieben. Nochmal klicken blendet es aus.', 'A switch, not a tool: a window bottom left shows the spot under the mouse pointer magnified – also while selecting and moving. Click again to hide it.'],
  hand: ['Hand', 'Hand', 'Verschiebt die Ansicht. Geht auch mit gedrückter Leertaste.', 'Pans the view. Also works by holding Space.'],
};
const GUIDE = [
  { id: 'start', de: 'Erste Schritte', en: 'Getting started',
    deBody: `<p class="gd-lead">Pixel Bro ist ein Editor für Pixel-Art, Animationen und Tilesets – mit einer Prüfung, die genau wie GB Studio rechnet.</p>
      <div class="gd-steps">
        <div><b>1</b><p><b>Neues Bild</b> über Datei → Neues Bild (Strg+N): Breite und Höhe in Pixeln oder eine Vorlage – z. B. 16×16 für Figuren, 160×144 für einen Game-Boy-Bildschirm oder 320×180 / 640×360 für Godot und andere Engines (16:9).</p></div>
        <div><b>2</b><p><b>Zeichnen</b> mit den Werkzeugen links. Farben wählst du rechts unter „Farbe &amp; Palette“.</p></div>
        <div><b>3</b><p><b>Speichern</b> als Projekt (.pixelbro, Strg+S) – mit allen Ebenen und Frames. Fertige Bilder über <b>Exportieren</b> oben rechts.</p></div>
      </div>
      <h4>Tabs – mehrere Bilder gleichzeitig</h4>
      <ul><li>Jedes Bild öffnet sich in einem eigenen <b>Tab</b> über der Zeichenfläche – mit eigener Größe, eigenen Ebenen und eigenem Rückgängig</li>
        <li>Klick auf einen Tab wechselt das Bild (Strg+Tab), <b>+</b> oder Strg+T öffnet „Neues Bild“ – Größe wählen, das Bild kommt in einen neuen Tab. × oder Strg+W schließt ihn</li>
        <li><b>Reihenfolge ändern:</b> Tab gedrückt halten und nach links oder rechts ziehen – z. B. die zwei Bilder, zwischen denen du oft wechselst, nach vorne</li>
        <li><b>Zwischen Bildern kopieren:</b> auswählen, Strg+C, Tab wechseln, Strg+V – z. B. ein Auto aus der Karthalle in den Außenbereich</li>
        <li><b>Vorlage:</b> Ansicht → Vorlage aus anderem Tab – ein anderes Bild scheint halb durchsichtig über deinem, zum Abzeichnen oder Vergleichen</li>
        <li><b>Zuletzt geöffnet:</b> Datei → Zuletzt geöffnet … (Windows-App)</li>
        <li>Sind alle Tabs geschlossen, zeigt Pixel Bro einen Startbildschirm mit Neues Bild, Projekt öffnen, Bild importieren und Zuletzt geöffnet</li></ul>
      <h4>Zeichenfläche</h4>
      <ul><li>Mausrad zoomt, Umschalt + Mausrad scrollt waagerecht, Leertaste halten oder Strg + Pfeiltasten verschiebt</li>
        <li>„Einpassen“ oben rechts (Taste 0) zeigt das ganze Bild</li>
        <li>Raster, Mittellinien, Zwiebelhaut und Kachel-Modus schaltest du in der Leiste oben</li>
        <li><b>Lupe</b> (Lupen-Knopf über der Hand oder Taste <b>Z</b>): kleines Fenster unten links zeigt die Stelle unter dem Mauszeiger stark vergrößert – ideal, um in großen Bildern weit herausgezoomt genau auszuwählen und zu verschieben</li></ul>
      <h4>Sicherheit</h4>
      <ul><li>Pixel Bro sichert automatisch – nach einem Absturz ist die letzte Sitzung wieder da</li>
        <li>Rückgängig / Wiederholen mit Strg+Z / Strg+Y (bis zu 120 Schritte)</li>
        <li>Die Windows-Version aktualisiert sich selbst (Hilfe → Nach Updates suchen)</li></ul>`,
    enBody: `<p class="gd-lead">Pixel Bro is an editor for pixel art, animations and tilesets – with a check that calculates exactly like GB Studio.</p>
      <div class="gd-steps">
        <div><b>1</b><p><b>New sprite</b> via File → New sprite (Ctrl+N): width and height in pixels, e.g. 16×16 for characters or 160×144 for a Game Boy screen.</p></div>
        <div><b>2</b><p><b>Draw</b> with the tools on the left. Pick colors on the right under “Color &amp; palette”.</p></div>
        <div><b>3</b><p><b>Save</b> as a project (.pixelbro, Ctrl+S) – with all layers and frames. Finished images via <b>Export</b> at the top right.</p></div>
      </div>
      <h4>Tabs – several images at once</h4>
      <ul><li>Every image opens in its own <b>tab</b> above the canvas – with its own size, layers and undo</li>
        <li>Click a tab to switch (Ctrl+Tab), <b>+</b> or Ctrl+T opens “New image” – pick a size, the image opens in a new tab. × or Ctrl+W closes it</li>
        <li><b>Reorder:</b> hold a tab and drag it left or right – e.g. move the two images you switch between most to the front</li>
        <li><b>Copy between images:</b> select, Ctrl+C, switch tab, Ctrl+V – e.g. a kart from one map into another</li>
        <li><b>Reference:</b> View → Reference from another tab – another image shows semi-transparent over yours, for tracing or comparing</li>
        <li><b>Recently opened:</b> File → Recently opened … (Windows app)</li>
        <li>When all tabs are closed, Pixel Bro shows a start screen with New sprite, Open project, Import image and Recently opened</li></ul>
      <h4>Canvas</h4>
      <ul><li>Mouse wheel zooms, Shift + wheel scrolls horizontally, hold Space or Ctrl + arrow keys to pan</li>
        <li>“Fit” at the top right (key 0) shows the whole image</li>
        <li>Grid, center lines, onion skin and tile mode are toggled in the bar at the top</li>
        <li><b>Loupe</b> (magnifier button above the hand or key <b>Z</b>): a small window bottom left shows the spot under the mouse pointer magnified – ideal for precise selecting and moving in large images while zoomed out</li></ul>
      <h4>Safety</h4>
      <ul><li>Pixel Bro saves automatically – after a crash your last session is back</li>
        <li>Undo / redo with Ctrl+Z / Ctrl+Y (up to 120 steps)</li>
        <li>The Windows version updates itself (Help → Check for updates)</li></ul>` },
  { id: 'tools', de: 'Werkzeuge', en: 'Tools', tools: true,
    deBody: '<p class="gd-lead">Alle Werkzeuge links in der Leiste. Der Buchstabe ist die Taste dafür.</p>',
    enBody: '<p class="gd-lead">All tools are in the bar on the left. The letter is its shortcut key.</p>' },
  { id: 'colors', de: 'Farben & Paletten', en: 'Colors & palettes',
    deBody: `<ul><li><b>Primär- und Zweitfarbe</b> unten links – Linksklick malt mit der Primär-, Rechtsklick mit der Zweitfarbe. X tauscht beide</li>
        <li><b>HEX und Deckkraft</b> rechts unter „Farbe &amp; Palette“</li>
        <li><b>Paletten-Vorlagen:</b> Bro 32, PICO-8, Endesga 32, Sweetie 16, Game Boy, GB Studio (Sprites / Hintergründe), Graustufen</li>
        <li><b>Eigene Paletten:</b> bis zu 20 mit Namen – neu anlegen, umbenennen, löschen oder „aus dem Bild“ übernehmen</li>
        <li><b>Benutzte Farben:</b> zeigt automatisch alle Farben im Bild. <b>Doppelklick</b> auf eine Farbe ersetzt sie überall – mit HEX-Feld (Strg+V geht) und allen Bildfarben zum Anklicken</li></ul>`,
    enBody: `<ul><li><b>Primary and secondary color</b> at the bottom left – left-click paints with the primary, right-click with the secondary. X swaps them</li>
        <li><b>HEX and opacity</b> on the right under “Color &amp; palette”</li>
        <li><b>Palette presets:</b> Bro 32, PICO-8, Endesga 32, Sweetie 16, Game Boy, GB Studio (sprites / backgrounds), grayscale</li>
        <li><b>Custom palettes:</b> up to 20 with names – create, rename, delete or take them “from the image”</li>
        <li><b>Used colors:</b> shows every color in the image. <b>Double-click</b> a color to replace it everywhere – with a HEX field (Ctrl+V works) and all image colors to pick from</li></ul>` },
  { id: 'anim', de: 'Ebenen & Animation', en: 'Layers & animation',
    deBody: `<h4>Ebenen</h4>
      <ul><li>Hinzufügen, duplizieren, sortieren, zusammenführen, ausblenden, umbenennen (Doppelklick) und Deckkraft</li>
        <li>Ebene 1 liegt unten – z. B. Hintergrund unten, Figur darüber</li></ul>
      <h4>Frames</h4>
      <ul><li>Unten in der Zeitleiste: + neuer Frame (N), duplizieren (Umschalt+N), löschen, per Drag &amp; Drop sortieren</li>
        <li><b>Vorschau</b> rechts oben spielt die Animation ab, FPS einstellbar. Mausrad zoomt bis 32×, Ziehen verschiebt, Doppelklick zeigt wieder alles</li>
        <li><b>Zwiebelhaut</b> zeigt den vorherigen und nächsten Frame durchscheinend</li></ul>
      <h4>Animationen benennen</h4>
      <ul><li>Mit dem <b>Etikett-Knopf</b> in der Zeitleiste (oder Rechtsklick auf einen Frame → „Animation benennen …“) Frames zusammenfassen, z. B. <b>Idle</b> 1–4, <b>Laufen</b> 5–8, <b>Springen</b>, <b>Schlag</b></li>
        <li>Über den Frames erscheint ein farbiger Balken mit dem Namen. <b>Klick</b> darauf spielt in der Vorschau nur diese Animation in Schleife, nochmal Klick (oder Klick auf den Namen in der Vorschau) zeigt wieder alle Frames</li>
        <li><b>Doppelklick</b> auf den Balken: umbenennen, Frames ändern, Farbe wählen oder löschen (die Frames bleiben)</li>
        <li>Neue oder duplizierte Frames am Ende einer Animation gehören automatisch dazu</li>
        <li>Beim Export als <b>Spritesheet</b> oder <b>GIF</b> lässt sich eine einzelne Animation wählen – praktisch, um sie in GB Studio als eigene Animation anzulegen</li></ul>`,
    enBody: `<h4>Layers</h4>
      <ul><li>Add, duplicate, reorder, merge, hide, rename (double-click) and opacity</li>
        <li>Layer 1 is at the bottom – e.g. background below, character above</li></ul>
      <h4>Frames</h4>
      <ul><li>In the timeline: + new frame (N), duplicate (Shift+N), delete, reorder by drag &amp; drop</li>
        <li>The <b>preview</b> at the top right plays the animation, FPS adjustable. Mouse wheel zooms up to 32×, drag pans, double-click shows everything</li>
        <li><b>Onion skin</b> shows the previous and next frame see-through</li></ul>
      <h4>Naming animations</h4>
      <ul><li>Use the <b>tag button</b> in the timeline (or right-click a frame → “Name animation …”) to group frames, e.g. <b>Idle</b> 1–4, <b>Walk</b> 5–8, <b>Jump</b>, <b>Punch</b></li>
        <li>A coloured bar with the name appears above the frames. <b>Click</b> it to loop only this animation in the preview, click again (or click the name in the preview) to show all frames</li>
        <li><b>Double-click</b> the bar to rename, change frames, pick a colour or delete it (the frames stay)</li>
        <li>New or duplicated frames at the end of an animation are added to it automatically</li>
        <li>When exporting a <b>spritesheet</b> or <b>GIF</b> you can pick a single animation – handy for setting it up as its own animation in GB Studio</li></ul>` },
  { id: 'image', de: 'Bild & Ansicht', en: 'Image & view',
    deBody: `<h4>Bild-Menü</h4>
      <ul><li>Größe ändern (Strg+R) – Leinwand vergrößern oder Bild skalieren</li>
        <li>Spiegeln (Umschalt+H / Umschalt+V), 90° drehen (Umschalt+R) – ist etwas ausgewählt oder eingefügt, gilt es nur für die Auswahl (z. B. kopierten Stuhl drehen)</li>
        <li><b>Auswahl stauchen / strecken:</b> an den lila Ecken oder Seiten ziehen – Pixel für Pixel. Pixel Bro nimmt dabei gleichförmige Zeilen und Spalten weg (oder verdoppelt sie), Räder, Ränder und Details bleiben, z. B. ein Kart 2 Pixel kürzer machen</li>
        <li><b>Doppelt so groß / halb so groß:</b> ×2 und ÷2 oben in der Leiste (½ · 2× · 3× · 4×)</li>
        <li>Farbe ersetzen in allen Frames, Ebene leeren</li></ul>
      <h4>Kontur, Schatten, Farbrampe</h4>
      <ul><li><b>Bild → Kontur …</b>: zieht 1 Pixel um alles Nicht-Transparente der aktuellen Ebene (oder nur in der Auswahl) – in einer <b>festen Farbe</b> oder <b>farbig</b> (jeweils eine dunklere, leicht bläuliche Version der Nachbarfarbe)</li>
        <li><b>Bild → Schatten …</b>: <b>Schlagschatten</b> (Form um X/Y versetzt, Standard 1/1) oder <b>Bodenschatten</b> (flache Ellipse unter dem Objekt) – gezeichnet nur auf transparente Pixel</li>
        <li>Beide wahlweise <b>auf alle Frames</b> – praktisch für Animationen</li>
        <li><b>Farbrampe</b> (Knopf mit den Balken bei „Farbe &amp; Palette“ oder Bild → Farbrampe …): aus einer Grundfarbe 3–7 Stufen erzeugen – dunkler wird kühler, heller wärmer. Klick auf eine Stufe = Primärfarbe, „In Palette übernehmen“ fügt alle hinzu</li>
        <li>Alles sind normale Pixel – die <b>GB-Studio-Prüfung</b> erfasst sie wie gewohnt (z. B. neue Farben im klassischen Modus)</li></ul>
      <h4>Hilfen beim Zeichnen</h4>
      <ul><li><b>Spiegel ↔ / ↕</b>: zeichnet gleichzeitig gespiegelt – ideal für symmetrische Figuren</li>
        <li><b>Raster</b> (#) zeigt jeden Pixel, <b>Kachelraster</b> (Ansicht) z. B. alle 8 Pixel für Game-Boy-Kacheln</li>
        <li><b>Kachel-Modus</b> (T) zeigt das Bild 3×3 – zum nahtlosen Zeichnen von Mustern</li>
        <li><b>Mittellinien</b> (Umschalt+M) durch die Bildmitte</li>
        <li>Helles / dunkles Design und Deutsch / English unter Ansicht</li></ul>`,
    enBody: `<h4>Image menu</h4>
      <ul><li>Resize (Ctrl+R) – enlarge the canvas or scale the image</li>
        <li>Flip (Shift+H / Shift+V), rotate 90° (Shift+R) – with a selection or pasted object, only that is flipped or rotated</li>
        <li><b>Squash / stretch a selection:</b> drag the purple corners or sides – pixel by pixel. Pixel Bro removes (or doubles) uniform rows and columns, wheels, edges and details stay, e.g. make a kart 2 pixels shorter</li>
        <li><b>Double / half size:</b> ×2 and ÷2 in the bar at the top (½ · 2× · 3× · 4×)</li>
        <li>Replace color in all frames, clear layer</li></ul>
      <h4>Outline, shadow, colour ramp</h4>
      <ul><li><b>Image → Outline …</b>: adds 1 pixel around everything non-transparent on the current layer (or only in the selection) – in a <b>fixed colour</b> or <b>coloured</b> (a darker, slightly bluish version of each neighbour colour)</li>
        <li><b>Image → Shadow …</b>: <b>drop shadow</b> (shape offset by X/Y, default 1/1) or <b>ground shadow</b> (flat ellipse under the object) – drawn only on transparent pixels</li>
        <li>Both optionally <b>on all frames</b> – handy for animations</li>
        <li><b>Colour ramp</b> (button with the bars at “Colour &amp; palette” or Image → Colour ramp …): create 3–7 steps from a base colour – darker gets cooler, lighter warmer. Click a step = primary colour, “Add to palette” adds them all</li>
        <li>They are normal pixels – the <b>GB Studio check</b> picks them up as usual (e.g. new colours in classic mode)</li></ul>
      <h4>Drawing helpers</h4>
      <ul><li><b>Mirror ↔ / ↕</b>: draws mirrored at the same time – great for symmetric characters</li>
        <li><b>Grid</b> (#) shows every pixel, <b>tile grid</b> (View) e.g. every 8 pixels for Game Boy tiles</li>
        <li><b>Tile mode</b> (T) shows the image 3×3 – for drawing seamless patterns</li>
        <li><b>Center lines</b> (Shift+M) through the middle of the image</li>
        <li>Light / dark theme and Deutsch / English under View</li></ul>` },
  { id: 'io', de: 'Import & Export', en: 'Import & export',
    deBody: `<h4>Importieren</h4>
      <ul><li>Datei → Bild importieren (Strg+I) oder Bild einfach ins Fenster ziehen</li>
        <li>Als <b>neues Sprite</b> (gleich in der gewünschten Größe, z. B. ein 510 × 510-Logo als 50 × 50-Plakat – scharf, ohne Glätten), als <b>neue Ebene</b> oder <b>Spritesheet → Frames</b> (Frame-Größe angeben)</li>
        <li>Projekte (.pixelbro) öffnen mit Strg+O oder per Doppelklick im Explorer</li></ul>
      <h4>Exportieren</h4>
      <ul><li><b>Exportieren</b> oben rechts – Umschalter <b>PNG · Spritesheet · GIF · Code</b>, das letzte Format wird gemerkt</li>
        <li><b>PNG:</b> aktueller Frame, wahlweise vergrößert (Skalierung)</li>
        <li><b>Spritesheet:</b> alle Frames in einem Bild – nebeneinander, untereinander oder als Raster</li>
        <li><b>GIF:</b> animiert mit der FPS aus der Vorschau</li>
        <li><b>Code (ESP32 / Arduino):</b> Bild oder Animation als C-Array – <b>1 Bit</b> für drawBitmap (8 Pixel pro Byte, linkes Pixel = höchstes Bit) oder <b>RGB565</b> für pushImage, mit Konstanten für Größe, Frames und Frame-Dauer. Kopieren oder als .h-Datei speichern</li></ul>`,
    enBody: `<h4>Import</h4>
      <ul><li>File → Import image (Ctrl+I) or simply drag an image into the window</li>
        <li>As a <b>new sprite</b> (right away in the size you need, e.g. a 510 × 510 logo as a 50 × 50 poster – sharp, no smoothing), as a <b>new layer</b> or <b>spritesheet → frames</b> (enter the frame size)</li>
        <li>Open projects (.pixelbro) with Ctrl+O or by double-clicking in Explorer</li></ul>
      <h4>Export</h4>
      <ul><li><b>Export</b> at the top right – switch between <b>PNG · Spritesheet · GIF · Code</b>, the last format is remembered</li>
        <li><b>PNG:</b> current frame, optionally enlarged (scale)</li>
        <li><b>Spritesheet:</b> all frames in one image – in a row, a column or a grid</li>
        <li><b>GIF:</b> animated with the FPS from the preview</li>
        <li><b>Code (ESP32 / Arduino):</b> image or animation as a C array – <b>1 bit</b> for drawBitmap (8 pixels per byte, left pixel = highest bit) or <b>RGB565</b> for pushImage, with constants for size, frames and frame duration. Copy it or save it as a .h file</li></ul>` },
  { id: 'gb', de: 'GB-Studio-Prüfung', en: 'GB Studio check', star: true,
    deBody: `<p class="gd-lead">Das Herzstück für Game-Boy-Projekte: Bild → <b>GB-Studio-Paletten prüfen</b> (Umschalt+G). Pixel Bro rechnet dabei <b>genau wie GB Studio</b> – du siehst vor dem Import, ob alles passt.</p>
      <div class="gd-cards">
        <div><h5>Game Boy Color</h5><p>Jede 8×8-Kachel nutzt eine Palette mit 4 Farben. 7 Paletten sind frei, die 8. ist für Text und Menüs. Höchstens 384 verschiedene Kacheln.</p></div>
        <div><h5>Game Boy (klassisch)</h5><p>Nur 4 Helligkeitsstufen. Leicht abweichende Farben ordnet GB Studio selbst richtig zu – Pixel Bro zeigt „wird zu …“. Höchstens 192 Kacheln.</p></div>
      </div>
      <h4>So liest du das Ergebnis</h4>
      <ul><li><b>Grün „Passt in GB Studio“</b> – fertig. <b>Rot</b> – darunter steht genau, was nicht passt</li>
        <li><b>Paletten und Kacheln</b> werden aufgeteilt und gezählt wie in GB Studio („Automatisch“, gespiegelte Kacheln zählen einmal)</li>
        <li><b>8 Paletten:</b> GB Studio warnt erst ab 9 und ersetzt still eine Palette durch deine Palette 8. Pixel Bro markiert sie rot und zeigt „In GB Studio: Farbe → Farbe“</li>
        <li><b>Palette 8 (Text/UI)</b> deiner Szene unten eintragen – jeder nutzt eine andere. Sind die Farben fast gleich, passt es trotzdem</li>
        <li><b>Mehr als 4 Farben</b> in einer Kachel: Die überzähligen Pixel sind im Bild rot markiert</li></ul>
      <h4>Direkt korrigieren</h4>
      <ul><li><b>Übernehmen</b> bei geprüften Tipps – Pixel Bro rechnet jeden Farbtausch vorher durch und schlägt nur vor, was wirklich auf 7 bringt</li>
        <li><b>Wie GB Studio übernehmen</b> färbt überzählige Pixel so um, wie GB Studio es tun würde. <b>Angleichen</b> setzt im klassischen Modus die genauen 4 Farben</li>
        <li>Alles lässt sich mit Strg+Z rückgängig machen</li></ul>
      <h4>Im Bild</h4>
      <ul><li><b>Im Bild zeigen</b>: jede Kachel mit ihrer Palettennummer, „6+“ = passt auch in andere Paletten</li>
        <li>Oben links die Übersicht: <b>Klick auf eine Nummer</b> zeigt nur die Kacheln dieser Palette, Klick auf eine Farbe nimmt sie als Zeichenfarbe. <b>Zahlen aus</b> und <b>Linien aus</b> machen das Bild ruhiger zum Malen – die Liste bleibt, Probleme bleiben rot markiert</li>
        <li><b>Paletten speichern</b> legt alle Paletten als eigene Paletten an</li></ul>`,
    enBody: `<p class="gd-lead">The heart of Game Boy projects: Image → <b>Check GB Studio palettes</b> (Shift+G). Pixel Bro calculates <b>exactly like GB Studio</b> – you know before importing whether everything fits.</p>
      <div class="gd-cards">
        <div><h5>Game Boy Color</h5><p>Every 8×8 tile uses one palette with 4 colors. 7 palettes are free, the 8th is for text and menus. At most 384 different tiles.</p></div>
        <div><h5>Game Boy (classic)</h5><p>Only 4 brightness levels. GB Studio maps slightly different colors correctly – Pixel Bro shows “becomes …”. At most 192 tiles.</p></div>
      </div>
      <h4>Reading the result</h4>
      <ul><li><b>Green “Ready for GB Studio”</b> – done. <b>Red</b> – below it says exactly what does not fit</li>
        <li><b>Palettes and tiles</b> are split and counted like GB Studio (“Automatic”, flipped tiles count once)</li>
        <li><b>8 palettes:</b> GB Studio only warns from 9 and silently replaces one palette with your palette 8. Pixel Bro marks it red and shows “In GB Studio: color → color”</li>
        <li>Enter your scene's <b>palette 8 (text/UI)</b> at the bottom – everyone uses a different one. If the colors are almost the same, it still fits</li>
        <li><b>More than 4 colors</b> in a tile: the extra pixels are marked red in the image</li></ul>
      <h4>Fix it right away</h4>
      <ul><li><b>Apply</b> on verified tips – Pixel Bro calculates every color swap first and only suggests what really gets you to 7</li>
        <li><b>Apply like GB Studio</b> recolors extra pixels the way GB Studio would. <b>Match</b> sets the exact 4 colors in classic mode</li>
        <li>Everything can be undone with Ctrl+Z</li></ul>
      <h4>In the image</h4>
      <ul><li><b>Show in image</b>: every tile with its palette number, “6+” = fits other palettes too</li>
        <li>Overview at the top left: <b>click a number</b> to show only that palette's tiles, click a color to draw with it. <b>Numbers off</b> and <b>Lines off</b> make the image calmer for drawing – the list stays, problems stay marked in red</li>
        <li><b>Save palettes</b> adds all palettes as custom palettes</li></ul>` },
];

async function showGuide(startId) {
  const en = settings.lang === 'en';
  const toolGrid = () => `<div class="gd-tools">${Object.entries(GUIDE_TOOLS).map(([id, [nde, nen, dde, den]]) => {
    const btn = document.querySelector(`.tool[data-tool="${id}"]`) || document.getElementById('tool-' + id);
    const svg = btn ? btn.querySelector('svg').outerHTML : '';
    const key = btn ? ((btn.title.match(/\(([^)]+)\)/) || [])[1] || '') : '';
    return `<div class="gd-tool"><span class="gd-ticon">${svg}</span><div><b>${en ? nen : nde}</b>${key ? `<kbd>${key}</kbd>` : ''}<p>${en ? den : dde}</p></div></div>`;
  }).join('')}</div>`;
  const body = el(`<div class="gd" data-i18n-skip>
      <nav class="gd-nav">${GUIDE.map((c) => `<button type="button" data-id="${c.id}">${c.star ? '★ ' : ''}${en ? c.en : c.de}</button>`).join('')}
</nav>
      <div class="gd-page"></div></div>`);
  const page = body.querySelector('.gd-page');
  const show = (id) => {
    const c = GUIDE.find((x) => x.id === id) || GUIDE[0];
    body.querySelectorAll('.gd-nav [data-id]').forEach((b) => b.classList.toggle('active', b.dataset.id === c.id));
    page.innerHTML = `<h3>${c.star ? '<span class="gd-star">★</span>' : ''}${en ? c.en : c.de}</h3>${en ? c.enBody : c.deBody}${c.tools ? toolGrid() : ''}`;
    page.scrollTop = 0;
  };
  body.querySelectorAll('.gd-nav [data-id]').forEach((b) => b.onclick = () => show(b.dataset.id));
  show(startId || 'start');
  await modal({ title: en ? 'Pixel Bro – Guide' : 'Pixel Bro – Anleitung', body, actions: [{ label: 'Schließen', value: false, id: 'gd-close', primary: true }], wide: 'xl' });
}

function showShortcuts() {
  const rows = [
    ['B / E / G / I', 'Stift / Radierer / Füllen / Pipette'],
    ['L / R / O', 'Linie / Rechteck / Ellipse'],
    ['M / W / V', 'Auswahl / Zauberstab / Verschieben'],
    ['D / U / H', 'Dithering / Aufhellen-Abdunkeln / Hand'],
    ['J / K / S', 'Verlauf / Text / Sprühdose'],
    ['Q', 'Farbe ersetzen (Pinsel)'],
    ['Rechtsklick', 'Mit Sekundärfarbe zeichnen'],
    ['Alt (halten)', 'Pipette'],
    ['Leertaste (halten)', 'Ansicht verschieben'],
    ['Umschalt', 'Linien einrasten · Quadrat/Kreis · Auswahl erweitern'],
    ['Strg (Auswahl)', 'Von Auswahl abziehen'],
    ['X', 'Primär- und Sekundärfarbe tauschen'],
    ['[ / ]', 'Pinsel kleiner / größer'],
    ['Mausrad', 'Zoomen'],
    ['Umschalt + Mausrad', 'Waagerecht scrollen (oder die Scrollleisten nutzen)'],
    ['+ / − / 0', 'Zoom rein / raus / einpassen'],
    [', / .', 'Vorheriger / nächster Frame'],
    ['N / Umschalt+N', 'Neuer Frame / Frame duplizieren'],
    ['Strg+N / Strg+O / Strg+I', 'Neues Bild / Projekt öffnen / Bild importieren'],
    ['Strg+T / Strg+W', 'Neues Bild im neuen Tab / Tab schließen'],
    ['Strg+Tab', 'Zum nächsten Tab'],
    ['Pfeiltasten', 'Auswahl um 1 px verschieben'],
    ['Strg + Pfeiltasten', 'Bildausschnitt verschieben (wie die Scrollleisten)'],
    ['Enter / Esc', 'Verschieben bestätigen / Auswahl aufheben'],
    ['T', 'Kachel-Modus'],
    ['Z', 'Lupe ein / aus'],
    ['#', 'Pixelraster'],
    ['Umschalt+M', 'Mittellinien'],
    ['Umschalt+G', 'GB-Studio-Paletten prüfen'],
    ['Strg+Z / Strg+Y', 'Rückgängig / Wiederholen'],
    ['Strg+C / X / V', 'Kopieren / Ausschneiden / Einfügen'],
    ['Strg+S / Strg+Umschalt+S', 'Speichern / Speichern unter'],
  ];
  modal({ title: 'Tastenkürzel', body: `<table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>` });
}

/* ---------- Menüs ---------- */
function closeMenus() { $$('.menu.open').forEach((m) => m.classList.remove('open')); const c = $('#ctx-menu'); if (c) c.remove(); }
$$('.menu').forEach((m) => {
  const btn = $('.menu-btn', m);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    // Wurde das Menü gerade per Überfahren geöffnet, soll der Klick es nicht wieder schließen
    const open = m.classList.contains('open') && !m.dataset.hoverOpened;
    delete m.dataset.hoverOpened;
    closeMenus();
    if (!open) m.classList.add('open');
  });
  btn.addEventListener('mouseenter', () => {
    if ($('.menu.open') && !m.classList.contains('open')) { closeMenus(); m.classList.add('open'); m.dataset.hoverOpened = '1'; }
  });
  btn.addEventListener('mouseleave', () => { delete m.dataset.hoverOpened; });
});
document.addEventListener('click', (e) => { if (!e.target.closest('.menu')) closeMenus(); });
$$('[data-cmd]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); run(b.dataset.cmd); }));
$$('.tool[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));

/* ---------- Tastatur ---------- */
const TOOL_KEYS = { q: 'replace', b: 'pen', p: 'pen', e: 'eraser', g: 'bucket', i: 'picker', l: 'line', r: 'rect', o: 'ellipse', m: 'select', w: 'wand', v: 'move', d: 'dither', u: 'shade', h: 'hand', j: 'gradient', s: 'spray', k: 'text' };
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input[type="text"], input[type="number"], select')) return;
  if (!$('#modal-backdrop').hidden) return;
  const k = e.key.toLowerCase();
  if (shiftDown !== e.shiftKey && settings.tool === 'bucket') requestRender(); // Füll-Vorschau: Umschalt = alle Pixel der Farbe
  shiftDown = e.shiftKey;
  if (e.key === 'Alt') { e.preventDefault(); altDown = true; updateCursor(); return; }
  if (e.key === ' ') { e.preventDefault(); if (!spaceDown) { spaceDown = true; updateCursor(); } return; }
  if (emptyState) { // Startbildschirm: nur Neu, Öffnen, Importieren, neuer Tab, F1
    const em = { n: 'new', o: 'open', i: 'import', t: 'tab-new' };
    if ((e.ctrlKey || e.metaKey) && em[k]) { e.preventDefault(); run(em[k]); }
    else if (e.key === 'F1') { e.preventDefault(); run('shortcuts'); }
    else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'z') run('toggle-loupe'); // Lupe auch ohne Bild an/aus
    return;
  }

  if (e.ctrlKey || e.metaKey) {
    // Strg + Pfeiltasten: Bildausschnitt verschieben wie mit den Scrollleisten (seit 1.11.2), je ein Achtel des Fensters
    const pan = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] }[e.key];
    if (pan) {
      e.preventDefault();
      const m = scrollMetrics(pan[0]);
      setScrollPos(pan[0], m.pos + pan[1] * Math.max(24, Math.round(m.visible / 8)));
      return;
    }
    if (e.key === 'Tab') { e.preventDefault(); return run(e.shiftKey ? 'tab-prev' : 'tab-next'); }
    const map = { t: 'tab-new', w: 'tab-close', z: e.shiftKey ? 'redo' : 'undo', y: 'redo', s: e.shiftKey ? 'save-as' : 'save', o: 'open', n: 'new', i: 'import', e: 'export-png', g: 'export-gif', c: 'copy', x: 'cut', v: 'paste', a: 'select-all', d: 'deselect', r: 'resize' };
    if (map[k]) { e.preventDefault(); run(map[k]); }
    return;
  }
  if (e.shiftKey) {
    const map = { h: 'flip-h', v: 'flip-v', r: 'rotate', n: 'frame-dup', o: 'toggle-onion', m: 'toggle-center', g: 'gb-palettes' };
    if (map[k]) { e.preventDefault(); run(map[k]); return; }
  }
  if (e.key === 'F1') { e.preventDefault(); return run('shortcuts'); }
  if (TOOL_KEYS[k] && !e.shiftKey) return setTool(TOOL_KEYS[k]);
  switch (e.key) {
    case 'x': case 'X': [settings.primary, settings.secondary] = [settings.secondary, settings.primary]; updateColorUI(); break;
    case '[': setBrushSize(settings.size - 1); break;
    case ']': setBrushSize(settings.size + 1); break;
    case '+': case '=': zoomStep(1); break;
    case '-': zoomStep(-1); break;
    case '0': zoomFit(); break;
    case '#': run('toggle-grid'); break;
    case 't': case 'T': run('toggle-tile'); break;
    case 'z': case 'Z': run('toggle-loupe'); break;
    case ',': run('frame-prev'); break;
    case '.': run('frame-next'); break;
    case 'n': run('frame-add'); break;
    case 'Delete': case 'Backspace': run('delete'); break;
    case 'Enter': commitFloat(); break;
    case 'Escape': if (float) commitFloat(false); else setSelection(null); break;
    case 'ArrowLeft': case 'ArrowRight': case 'ArrowUp': case 'ArrowDown': {
      if (!(sel || float)) { if (e.key === 'ArrowLeft') run('frame-prev'); if (e.key === 'ArrowRight') run('frame-next'); break; }
      e.preventDefault();
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      nudge(d[0], d[1]);
      break;
    }
  }
});
document.addEventListener('keyup', (e) => {
  if (shiftDown !== e.shiftKey && settings.tool === 'bucket') requestRender();
  shiftDown = e.shiftKey;
  if (e.key === 'Alt') { altDown = false; updateCursor(); }
  if (e.key === ' ') { spaceDown = false; updateCursor(); }
});
window.addEventListener('blur', () => { altDown = spaceDown = false; updateCursor(); });

/* ---------- Events: Leinwand ---------- */
canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointermove', onPointerMove);
canvas.addEventListener('pointerup', onPointerUp);
canvas.addEventListener('pointercancel', onPointerUp);
canvas.addEventListener('pointerleave', () => { if (!drag) { hover = null; requestRender(); $('#status-pos').textContent = '–'; } });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  if (e.shiftKey && !e.ctrlKey) {
    // Umschalt + Mausrad: waagerecht scrollen
    const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    setScrollPos('x', scrollMetrics('x').pos + d);
  } else if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) zoomStep(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top);
  else { view.ox -= e.deltaX; requestRender(); }
}, { passive: false });
new ResizeObserver(() => requestRender()).observe(stage);

/* ---------- Events: Panels ---------- */
$('#brush-size').addEventListener('input', (e) => setBrushSize(+e.target.value));
/* Wahl aus zwei Symbolen (Rahmen/Gefüllt, Fläche/Alle) – steuert die versteckte Checkbox, damit alles andere gleich bleibt */
function syncIseg() {
  $$('.iseg').forEach((g) => { const on = $('#' + g.dataset.for).checked; g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === on)); });
}
$$('.iseg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  const cb = $('#' + g.dataset.for), v = b.dataset.v === '1';
  if (cb.checked !== v) { cb.checked = v; cb.dispatchEvent(new Event('change')); }
  syncIseg();
})));
$('#opt-filled').addEventListener('change', (e) => { settings.filled = e.target.checked; saveSettings(); });
$('#opt-pixelperfect').addEventListener('change', (e) => { settings.pixelPerfect = e.target.checked; saveSettings(); });
$('#opt-fillpreview').addEventListener('change', (e) => { settings.fillPreview = e.target.checked; saveSettings(); requestRender(); });
$('#opt-contiguous').addEventListener('change', (e) => { settings.contiguous = e.target.checked; saveSettings(); requestRender(); });
$('#shade-strength').addEventListener('input', (e) => { settings.shade = +e.target.value; saveSettings(); });
$('#opt-mirror-x').addEventListener('change', (e) => { settings.mirrorX = e.target.checked; saveSettings(); });
$('#opt-mirror-y').addEventListener('change', (e) => { settings.mirrorY = e.target.checked; saveSettings(); });
$('#opt-grid').addEventListener('change', (e) => { settings.grid = e.target.checked; saveSettings(); syncMenuChecks(); requestRender(); });
$('#opt-tilegrid').addEventListener('change', (e) => {
  settings.tileGrid = e.target.checked ? (settings.tileGridSize > 1 ? settings.tileGridSize : 16) : 0;
  saveSettings(); syncMenuChecks(); requestRender();
});
$('#opt-tilegrid').closest('label').addEventListener('contextmenu', (e) => { e.preventDefault(); dialogTileGrid(); });
$('#opt-center').addEventListener('change', (e) => { settings.center = e.target.checked; saveSettings(); syncMenuChecks(); requestRender(); });
$('#grad-steps').addEventListener('input', (e) => { settings.gradSteps = +e.target.value; $('#grad-steps-val').textContent = settings.gradSteps; saveSettings(); });
$('#opt-grad-dither').addEventListener('change', (e) => { settings.gradDither = e.target.checked; saveSettings(); });
$('#spray-density').addEventListener('input', (e) => { settings.sprayDensity = +e.target.value; $('#spray-density-val').textContent = settings.sprayDensity; saveSettings(); });
$('#opt-onion').addEventListener('change', (e) => { settings.onion = e.target.checked; saveSettings(); syncMenuChecks(); requestRender(); });
$('#loupe-zoom').addEventListener('input', (e) => { settings.loupeZoom = +e.target.value; $('#loupe-zoom-val').textContent = settings.loupeZoom + '×'; saveSettings(); requestRender(); });
$('#opt-tile').addEventListener('change', (e) => { settings.tile = e.target.checked; syncMenuChecks(); requestRender(); });

$('#fps').addEventListener('input', (e) => { doc.fps = +e.target.value; $('#fps-val').textContent = doc.fps; markDirty(); });
$('#preview-tag').addEventListener('click', () => { if (doc.tag >= 0) setPlayTag(doc.tag); });
$('#preview-play').addEventListener('click', () => {
  settings.playing = !settings.playing;
  $('#preview-play').innerHTML = settings.playing
    ? '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8Z" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/></svg>';
});

let opacityUndo = false;
$('#layer-opacity').addEventListener('pointerdown', () => { opacityUndo = false; });
$('#layer-opacity').addEventListener('input', (e) => {
  if (!opacityUndo) { pushUndo(); opacityUndo = true; }
  doc.layers[cur.layer].opacity = +e.target.value / 100;
  $('#layer-opacity-val').textContent = e.target.value + '%';
  requestRender();
});
$('#layer-opacity').addEventListener('change', () => { opacityUndo = false; scheduleUI(true); });

$('#color-primary').addEventListener('click', () => $('#color-input').click());
$('#color-secondary').addEventListener('click', () => { [settings.primary, settings.secondary] = [settings.secondary, settings.primary]; updateColorUI(); });
$('#swap-colors').addEventListener('click', () => { [settings.primary, settings.secondary] = [settings.secondary, settings.primary]; updateColorUI(); });
$('#color-input').addEventListener('input', (e) => {
  const c = parseHex(e.target.value);
  const a = unpack(settings.primary)[3] || 255;
  const [r, g, b] = unpack(c);
  settings.primary = pack(r, g, b, a);
  updateColorUI();
});
$('#color-input').addEventListener('change', saveSettings);
$('#hex-input').addEventListener('change', (e) => {
  const c = parseHex(e.target.value);
  if (c === null) { toast('Ungültiger HEX-Wert'); updateColorUI(); return; }
  settings.primary = c;
  updateColorUI();
  saveSettings();
});
$('#hex-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('#alpha-input').addEventListener('input', (e) => {
  const [r, g, b] = unpack(settings.primary);
  settings.primary = pack(r, g, b, +e.target.value);
  updateColorUI();
});
$('#palette-select').addEventListener('change', (e) => selectPalette(e.target.value));
$('#pal-new').addEventListener('click', newPaletteDialog);
$('#pal-rename').addEventListener('click', renamePaletteDialog);
$('#pal-delete').addEventListener('click', deletePaletteDialog);
$('#pal-add').addEventListener('click', async () => {
  // „Benutzte Farben (live)“: + speichert alle Farben des Bildes als eigene Palette (seit 1.9.11) –
  // so stehen sie auch in anderen Tabs zur Verfügung
  if (isLivePalette()) {
    if (!settings.palette.length) return toast('Das Bild enthält noch keine Farben');
    const colors = settings.palette.slice();
    const defName = fileInfo.name && fileInfo.name !== 'unbenannt' ? baseName() : nextPaletteName();
    const r = await askPaletteName(t('{n} benutzte Farben als eigene Palette speichern', { n: colors.length }), defName,
      [{ label: 'Abbrechen', value: false }, { label: 'Speichern', value: true, primary: true }]);
    if (!r) return;
    const pal = createCustomPalette(r.name, colors);
    if (pal) toast(t('Palette „{name}“ mit {n} Farben gespeichert – auch in anderen Tabs auswählbar', { name: pal.name, n: colors.length }));
    return;
  }
  if (isLivePalette()) settings.palette = settings.palette.slice(); // wird zur eigenen Palette
  if (settings.palette.includes(settings.primary)) return toast('Farbe ist bereits in der Palette');
  settings.palette.push(settings.primary);
  paletteEdited();
});
$('#pal-from-image').addEventListener('click', paletteFromImageDialog);
$('#pal-ramp').addEventListener('click', rampDialog);
$('#gb-hud-open').addEventListener('click', gbPaletteDialog);
$('#gb-hud-close').addEventListener('click', () => setGbView(false));
$('#gb-legend').addEventListener('click', (e) => {
  if (e.target.closest('.gb-lnums')) {
    settings.gbLabels = settings.gbLabels === false; saveSettings();
    updateGbHud(); requestRender();
    return;
  }
  if (e.target.closest('.gb-llines')) {
    settings.gbLines = settings.gbLines === false; saveSettings();
    updateGbHud(); requestRender();
    return;
  }
  const pick = e.target.closest('.gb-lpick');
  if (pick || e.target.closest('.gb-lall')) {
    const i = pick ? +pick.dataset.pal : -1;
    gbView.filter = gbView.filter === i ? -1 : i;
    updateGbHud(); requestRender();
    return;
  }
  const b = e.target.closest('.gb-lsw[data-c]'); if (!b) return;
  settings.primary = +b.dataset.c >>> 0; updateColorUI(); saveSettings();
});
$('#gb-legend').addEventListener('contextmenu', (e) => {
  const b = e.target.closest('.gb-lsw[data-c]'); if (!b) return;
  e.preventDefault();
  settings.secondary = +b.dataset.c >>> 0; updateColorUI(); saveSettings();
});

$('#file-open').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (f) loadProject(await f.text(), f.name, null);
  e.target.value = '';
});
$('#file-import').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (f) handleImageBlob(f, f.name);
  e.target.value = '';
});

// Drag & Drop von Dateien
stage.addEventListener('dragover', (e) => e.preventDefault());
stage.addEventListener('drop', async (e) => {
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (!f) return;
  if (/\.(pixelbro|json)$/i.test(f.name)) loadProject(await f.text(), f.name, f.path || null);
  else if (f.type.startsWith('image/')) { if (f.path) addRecentFile(f.path); handleImageBlob(f, f.name); }
});

window.addEventListener('beforeunload', (e) => {
  autosaveNow(); // letzte Striche sofort sichern, nicht erst nach der Wartezeit
  if (dirty || tabs.some((tb, i) => i !== activeTab && tb && tb.dirty)) { e.preventDefault(); e.returnValue = ''; }
});

/* ---------- Updates (nur Windows-App) ---------- */
const updateBanner = $('#update-banner');
let updateKind = null;
let updateDismissed = false;

function checkForUpdates(manual) {
  if (!nativeApi || !nativeApi.checkForUpdates) {
    if (manual) toast('Die Browser-Version ist immer auf dem neuesten Stand');
    return;
  }
  if (manual) updateDismissed = false;
  nativeApi.checkForUpdates(manual);
}

function showUpdateBanner({ title, text, progress = null, actions = [] }) {
  if (updateDismissed) return;
  $('#ub-title').textContent = title;
  $('#ub-text').textContent = text;
  $('#ub-progress').hidden = progress === null;
  if (progress !== null) $('#ub-bar').style.width = clamp(progress, 0, 100) + '%';
  const box = $('#ub-actions');
  box.innerHTML = '';
  for (const a of actions) {
    const b = document.createElement('button');
    b.className = 'btn' + (a.primary ? ' primary' : '');
    b.textContent = a.label;
    b.onclick = a.onClick;
    box.appendChild(b);
  }
  updateBanner.hidden = false;
}
function hideUpdateBanner(dismiss = false) {
  updateBanner.hidden = true;
  if (dismiss) updateDismissed = true;
}

function onUpdateStatus(st) {
  switch (st.state) {
    case 'checking':
      if (st.manual) toast('Suche nach Updates …');
      break;
    case 'none':
      hideUpdateBanner();
      if (st.manual) toast(t('Pixel Bro ist aktuell (Version {v})', { v: st.version }));
      break;
    case 'error':
      if (st.manual) toast(t('Update-Suche fehlgeschlagen: {msg}', { msg: st.message }));
      break;
    case 'downloading':
      if (st.version) updateBanner.dataset.version = st.version;
      showUpdateBanner({
        title: updateBanner.dataset.version ? t('Update {v} wird geladen …', { v: updateBanner.dataset.version }) : 'Update wird geladen …',
        text: 'Du kannst einfach weiterarbeiten.',
        progress: st.percent || 0,
      });
      break;
    case 'ready':
      updateDismissed = false;
      showUpdateBanner({
        title: t('Version {v} ist bereit', { v: st.version }),
        text: 'Deine Arbeit wird vorher gesichert. „Später“ installiert beim Schließen – danach etwa 20 Sekunden warten, bevor du Pixel Bro wieder öffnest.',
        actions: [
          { label: 'Jetzt neu starten', primary: true, onClick: installUpdateNow },
          { label: 'Später', onClick: () => hideUpdateBanner(true) },
        ],
      });
      break;
    case 'available-manual':
      showUpdateBanner({
        title: t('Version {v} ist da', { v: st.version }),
        text: st.kind === 'portable'
          ? 'Neue portable Version herunterladen und die alte Datei ersetzen.'
          : 'Tipp: Mit dem Installer aktualisiert sich Pixel Bro selbst.',
        actions: [
          { label: 'Herunterladen', primary: true, onClick: () => { nativeApi.openDownloadPage(); hideUpdateBanner(true); } },
          { label: 'Später', onClick: () => hideUpdateBanner(true) },
        ],
      });
      break;
  }
}

async function installUpdateNow() {
  commitFloat();
  autosaveNow();
  saveSettings();
  showUpdateBanner({ title: 'Update wird installiert …', text: 'Pixel Bro schließt sich gleich und startet nach etwa 20 Sekunden von selbst wieder. Bitte in der Zeit nicht selbst öffnen.' });
  await new Promise((r) => setTimeout(r, 3000)); // Hinweis lesbar lassen, bevor das Fenster zugeht
  const ok = await nativeApi.installUpdate();
  if (!ok) { hideUpdateBanner(); toast('Update konnte nicht gestartet werden'); }
}

/* ---------- Toast & Status ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function status(msg) { $('#status-msg').textContent = msg; }

/* ---------- Start ---------- */
function init() {
  $('#brand-version').textContent = 'v' + APP_VERSION;
  $('#brand-version').title = 'Version ' + APP_VERSION;
  loadSettings();
  I18N.set(settings.lang);
  if (nativeApi && nativeApi.setLanguage) nativeApi.setLanguage(settings.lang);
  document.documentElement.dataset.theme = settings.theme;
  $('#opt-filled').checked = settings.filled;
  $('#opt-pixelperfect').checked = settings.pixelPerfect;
  $('#opt-contiguous').checked = settings.contiguous;
  $('#opt-fillpreview').checked = settings.fillPreview !== false;
  $('#shade-strength').value = settings.shade;
  $('#opt-mirror-x').checked = settings.mirrorX;
  $('#opt-mirror-y').checked = settings.mirrorY;
  $('#opt-grid').checked = settings.grid;
  $('#opt-onion').checked = settings.onion;
  $('#opt-tile').checked = settings.tile;
  $('#opt-center').checked = settings.center;
  $('#grad-steps').value = settings.gradSteps; $('#grad-steps-val').textContent = settings.gradSteps;
  $('#opt-grad-dither').checked = settings.gradDither;
  syncIseg();
  $('#spray-density').value = settings.sprayDensity; $('#spray-density-val').textContent = settings.sprayDensity;
  setBrushSize(settings.size);

  let restored = false;
  try {
    const a = JSON.parse(localStorage.getItem('pixelbro-test.autosave') || 'null');
    const list = a ? (a.tabs || (a.data ? [{ name: a.name, path: a.path, data: a.data }] : [])) : [];
    for (const s of list) {
      try {
        const d = deserialize(s.data).doc;
        tabs.push({ id: ++tabSeq, doc: d, cur: { layer: d.layers.length - 1, frame: 0 }, fileInfo: { path: s.path || null, name: s.name || 'unbenannt' },
          dirty: !!s.dirty, undo: [], redo: [], sel: null, view: null });
      } catch (e) { /* kaputten Tab überspringen */ }
    }
    if (tabs.length) {
      activeTab = Math.min(Math.max(0, a.active || 0), tabs.length - 1);
      const tb = tabs[activeTab];
      doc = tb.doc; cur = { ...tb.cur }; fileInfo = { ...tb.fileInfo }; dirty = tb.dirty; curTabId = tb.id;
      restored = true;
    }
  } catch (e) { /* ignorieren */ }
  let startEmpty = false;
  try { startEmpty = !restored && !!(JSON.parse(localStorage.getItem('pixelbro-test.autosave') || 'null') || {}).empty; } catch (e) { /* egal */ }
  if (!restored) { doc = createDoc(32, 32); tabs.push(null); activeTab = 0; curTabId = ++tabSeq; }
  if (startEmpty) requestAnimationFrame(() => setEmptyState(true));

  syncDocUI();
  renderPalette();
  renderRecent();
  setTool(settings.tool in TOOL_NAMES ? settings.tool : 'pen');
  syncMenuChecks();
  updateTitle();
  requestAnimationFrame(() => { zoomFit(); afterStructureChange(); });
  requestAnimationFrame(previewLoop);
  checkWhatsNew();
  if (restored) setTimeout(() => toast(tabs.length > 1 ? t('Letzte Sitzung wiederhergestellt ({n} Tabs)', { n: tabs.length }) : 'Letzte Sitzung wiederhergestellt'), 400);

  if (nativeApi && nativeApi.onOpenPath) {
    nativeApi.onOpenPath((path, data) => loadProject(new TextDecoder().decode(data), path.split(/[\\/]/).pop(), path));
  }

  // Schließen-Dialog → „Speichern …“: erst speichern, dann schließen
  if (nativeApi && nativeApi.onSaveAndClose) {
    nativeApi.onSaveAndClose(async () => {
      // alle Tabs mit ungespeicherten Änderungen nacheinander speichern
      for (let i = 0; i < tabs.length; i++) {
        const isDirty = i === activeTab ? dirty : tabs[i] && tabs[i].dirty;
        if (!isDirty) continue;
        switchTab(i);
        if (!(await saveProject(false))) return;
      }
      window.close();
    });
  }

  // Updates: nur in der Windows-App
  if (nativeApi && nativeApi.onUpdateStatus) {
    document.body.classList.add('is-desktop');
    nativeApi.onUpdateStatus(onUpdateStatus);
    nativeApi.updateInfo().then((info) => { updateKind = info.kind; }).catch(() => {});
    if (settings.autoUpdate) setTimeout(() => checkForUpdates(false), 4000);
  }
}
init();
