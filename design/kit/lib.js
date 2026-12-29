// Shared helpers for building the MacAntPod UI kit with OpenPencil's Figma-compatible API.
const FONT = 'System Font';
const WEIGHTS = ['Regular', 'Medium', 'Semibold', 'Bold', 'Heavy', 'Light'];
for (const style of WEIGHTS) await figma.loadFontAsync({ family: FONT, style });

const C = {}; // color variables by name
const N = {}; // number variables by name
const TS = {}; // text styles by name
let COLOR, LIGHT, DARK;

function rgba(hex, a = 1) {
  const n = parseInt(hex, 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a };
}
function paint(name) {
  if (!C[name]) throw new Error('Unknown color ' + name);
  return figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', C[name]);
}
const fill = (name) => (name ? [paint(name)] : []);
const raw = (hex, a = 1) => [{ type: 'SOLID', color: (({ r, g, b }) => ({ r, g, b }))(rgba(hex)), opacity: a }];

function pads(p) {
  if (p == null) return [0, 0, 0, 0];
  if (typeof p === 'number') return [p, p, p, p];
  if (p.length === 2) return [p[0], p[1], p[0], p[1]];
  return p;
}
const ALIGN = { start: 'MIN', center: 'CENTER', end: 'MAX', between: 'SPACE_BETWEEN', baseline: 'BASELINE' };

// A frame (or component) with optional auto layout. `children` items are nodes or [node, {fillW, fillH, grow}].
function box(o = {}, children = []) {
  const f = o.component ? figma.createComponent() : figma.createFrame();
  f.name = o.name || 'Frame';
  f.fills = o.fill ? fill(o.fill) : o.fills || [];
  f.clipsContent = !!o.clip;
  if (o.w || o.h) f.resize(o.w || 10, o.h || 10);
  if (o.dir) {
    f.layoutMode = o.dir === 'h' ? 'HORIZONTAL' : 'VERTICAL';
    f.itemSpacing = o.gap || 0;
    const [t, r, b, l] = pads(o.pad);
    f.paddingTop = t; f.paddingRight = r; f.paddingBottom = b; f.paddingLeft = l;
    f.primaryAxisAlignItems = ALIGN[o.justify || 'start'];
    f.counterAxisAlignItems = ALIGN[o.align || (o.dir === 'h' ? 'center' : 'start')];
    const [mainFixed, crossFixed] = o.dir === 'h' ? [o.w, o.h] : [o.h, o.w];
    f.primaryAxisSizingMode = mainFixed ? 'FIXED' : 'AUTO';
    f.counterAxisSizingMode = crossFixed ? 'FIXED' : 'AUTO';
    if (o.wrap) { f.layoutWrap = 'WRAP'; f.counterAxisSpacing = o.wrapGap ?? o.gap ?? 0; }
  }
  if (o.radius != null) f.cornerRadius = o.radius;
  if (o.stroke) {
    f.strokes = fill(o.stroke);
    f.strokeWeight = o.strokeWeight || 1;
    f.strokeAlign = o.strokeAlign || 'INSIDE';
  }
  if (o.effects) f.effects = o.effects;
  if (o.opacity != null) f.opacity = o.opacity;
  if (o.mode) f.setExplicitVariableModeForCollection(COLOR, o.mode === 'dark' ? DARK : LIGHT);
  for (const c of children) add(f, c);
  return f;
}
function add(parent, c) {
  if (!c) return;
  const [node, opt] = Array.isArray(c) ? c : [c, {}];
  parent.appendChild(node);
  if (opt.fillW) node.layoutSizingHorizontal = 'FILL';
  if (opt.fillH) node.layoutSizingVertical = 'FILL';
  if (opt.grow) node.layoutGrow = 1;
  if (opt.abs) { node.layoutPositioning = 'ABSOLUTE'; node.x = opt.abs[0]; node.y = opt.abs[1]; }
}
const hbox = (o, ch) => box({ dir: 'h', ...o }, ch);
const vbox = (o, ch) => box({ dir: 'v', ...o }, ch);
const spacer = () => [box({ name: 'Spacer', w: 1, h: 1 }), { grow: 1 }];

function text(str, style = 'Body', color = 'Label/Primary', o = {}) {
  const s = TS[style];
  if (!s) throw new Error('Unknown text style ' + style);
  const t = figma.createText();
  t.fontName = { family: FONT, style: o.weight || s.weight };
  t.fontSize = s.size;
  t.lineHeight = { unit: 'PIXELS', value: s.lh };
  if (s.tracking) t.letterSpacing = { unit: 'PIXELS', value: s.tracking };
  t.characters = str;
  if (s.id && !o.weight) { try { t.textStyleId = s.id; } catch (e) {} }
  t.fills = o.rawFill || fill(color);
  t.name = o.name || str.slice(0, 40);
  if (o.w) { t.resize(o.w, t.height); t.textAutoResize = 'HEIGHT'; }
  if (o.truncate) { t.textAutoResize = 'NONE'; t.resize(o.truncate, s.lh); t.textTruncation = 'ENDING'; t.maxLines = 1; }
  if (o.align) t.textAlignHorizontal = o.align;
  return t;
}

// SF Symbol from the exported outlines, centred in a square box. Symbol outlines are drawn at 16 pt.
function icon(name, pt = 16, color = 'Label/Primary', boxSize) {
  const svg = ICONS[name];
  if (!svg) throw new Error('Unknown icon ' + name);
  const g = figma.createNodeFromSvg(svg);
  g.rescale(pt / 16);
  g.findAll((n) => n.type === 'VECTOR').forEach((v) => (v.fills = fill(color)));
  g.fills = [];
  const size = boxSize || Math.ceil(pt * 1.25);
  const frame = box({ name: 'Icon/' + name, w: size, h: size });
  frame.appendChild(g);
  g.name = name;
  g.x = Math.round((size - g.width) / 2 * 2) / 2;
  g.y = Math.round((size - g.height) / 2 * 2) / 2;
  return frame;
}

function circle(d, color, o = {}) {
  const e = figma.createEllipse();
  e.resize(d, d);
  e.fills = color ? fill(color) : [];
  if (o.stroke) { e.strokes = fill(o.stroke); e.strokeWeight = o.strokeWeight || 1; e.strokeAlign = o.strokeAlign || 'INSIDE'; }
  if (o.arc) e.arcData = o.arc;
  e.name = o.name || 'Circle';
  return e;
}
function rect(w, h, color, o = {}) {
  const r = figma.createRectangle();
  r.resize(w, h);
  r.fills = color ? fill(color) : o.fills || [];
  if (o.radius != null) r.cornerRadius = o.radius;
  r.name = o.name || 'Rect';
  return r;
}

const shadow = (y, blur, a = 0.15, spread = 0) => ({ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a }, offset: { x: 0, y }, radius: blur, spread, visible: true, blendMode: 'NORMAL' });
const blur = (r) => ({ type: 'BACKGROUND_BLUR', radius: r, visible: true });
const focusRing = () => ({ stroke: 'Focus/Ring', strokeWeight: 3, strokeAlign: 'OUTSIDE' });

// Builds variants from a list of {props, build()} and combines them into a component set laid out in a grid.
const SET_FILL = new Map(); // fill token of each component set, by set id
function variants(name, list, o = {}) {
  const comps = list.map(({ props, build }) => {
    const c = build();
    c.name = Object.entries(props).map(([k, v]) => `${k}=${v}`).join(', ');
    return c;
  });
  const set = figma.combineAsVariants(comps, figma.currentPage);
  set.name = name;
  const cols = o.cols || comps.length;
  const gapX = o.gapX ?? 24, gapY = o.gapY ?? 24, padding = o.pad ?? 24;
  const colW = [], rowH = [];
  comps.forEach((c, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    colW[col] = Math.max(colW[col] || 0, c.width);
    rowH[row] = Math.max(rowH[row] || 0, c.height);
  });
  comps.forEach((c, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    c.x = padding + colW.slice(0, col).reduce((a, b) => a + b + gapX, 0);
    c.y = padding + rowH.slice(0, row).reduce((a, b) => a + b + gapY, 0);
  });
  set.resize(
    padding * 2 + colW.reduce((a, b) => a + b, 0) + gapX * (colW.length - 1),
    padding * 2 + rowH.reduce((a, b) => a + b, 0) + gapY * (rowH.length - 1),
  );
  set.fills = o.fill ? fill(o.fill) : [];
  SET_FILL.set(set.id, o.fill);
  set.cornerRadius = 12;
  set.strokes = fill('Doc/Variant outline');
  set.strokeWeight = 1;
  set.dashPattern = [4, 4];
  if (o.description) set.description = o.description;
  return set;
}

// A documentation section in one appearance: title, description, content and guidelines.
function section(title, description, content, notes = [], mode = 'light') {
  if (typeof notes === 'string') { mode = notes; notes = []; }
  if (typeof mode !== 'string') mode = 'light';
  const header = vbox({ name: 'Header', gap: 8 }, [
    text(title, 'Title 1', 'Doc/Text', { weight: 'Bold' }),
    description ? text(description, 'Body', 'Doc/Muted', { w: 760 }) : null,
  ]);
  const noteList = notes.length
    ? vbox({ name: 'Guidelines', gap: 6 }, [
        text('Guidelines', 'Headline', 'Doc/Text'),
        ...notes.map((n) => text('•  ' + n, 'Body', 'Doc/Muted', { w: 760 })),
      ])
    : null;
  return vbox({ name: `${title} · ${mode === 'dark' ? 'Dark' : 'Light'}`, w: COLUMN_W, gap: 24, pad: [48, 56, 56, 56], fill: 'Doc/Surface', radius: 24, mode }, [header, ...[].concat(content), noteList]);
}
const COLUMN_W = 1440, COLUMN_GAP = 160, ROW_GAP = 80;

// Builds a section in both appearances from one function of the mode.
const both = (build) => [build('light'), build('dark')];

// Lays out [light, dark] pairs: light in the left column, dark in the right, each pair on one row.
function placePairs(page, pairs, o = {}) {
  let y = 0;
  if (o.title) {
    for (const [i, mode] of ['light', 'dark'].entries()) {
      const head = vbox({ name: mode === 'light' ? 'Light column' : 'Dark column', w: COLUMN_W, gap: 6, pad: [40, 56], fill: 'Doc/Surface', radius: 24, mode }, [
        text(`${o.title} · ${mode === 'light' ? 'Light' : 'Dark'}`, 'Large Title', 'Doc/Text', { weight: 'Bold' }),
        o.subtitle ? text(o.subtitle, 'Title 3', 'Doc/Muted', { w: 1200 }) : null,
        o.index ? text(o.index, 'Callout', 'Doc/Muted', { w: 1320 }) : null,
      ]);
      page.appendChild(head);
      head.x = i * (COLUMN_W + COLUMN_GAP); head.y = 0;
    }
    y = page.children[page.children.length - 1].height + ROW_GAP;
  }
  for (const [light, dark] of pairs) {
    page.appendChild(light); light.x = 0; light.y = y;
    page.appendChild(dark); dark.x = COLUMN_W + COLUMN_GAP; dark.y = y;
    y += Math.max(light.height, dark.height) + ROW_GAP;
  }
}

function stackOnPage(page, frames, x = 0, gap = 80) {
  let y = 0;
  for (const f of frames) {
    page.appendChild(f);
    f.x = x; f.y = y;
    y += f.height + gap;
  }
}
