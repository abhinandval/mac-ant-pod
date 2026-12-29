// Components page: every control and app element, with sizes and states.
const STATES = ['Default', 'Hover', 'Pressed', 'Disabled', 'Focused'];
const variantOf = (set, props) => {
  const name = Object.entries(props).map(([k, v]) => `${k}=${v}`).join(', ');
  const c = set.children.find((n) => n.name === name);
  if (!c) throw new Error(`No variant ${name} in ${set.name}`);
  return c;
};
const inst = (set, props) => variantOf(set, props).createInstance();

// A component in both appearances: the set itself in the light column, instances of every variant in the dark one.
function componentSection(title, desc, set, notes = [], o = {}) {
  const defs = set.componentPropertyDefinitions || {};
  const legend = Object.entries(defs).filter(([, d]) => d.type === 'VARIANT').map(([k, d]) => `${k}: ${d.variantOptions.join(' · ')}`).join('     ');
  const label = (t) => text(t, 'Subheadline', 'Doc/Muted', { weight: 'Semibold' });
  const holder = (mode) => {
    const h = box({ name: mode === 'dark' ? 'Instances' : 'Component set', mode, fill: o.bg || 'Background/Window', radius: 12, w: set.width, h: set.height });
    if (set.fills.length) h.fills = set.fills.map((f) => ({ ...f }));
    if (mode === 'light') { h.appendChild(set); set.x = 0; set.y = 0; }
    else set.children.forEach((c) => { const i = c.createInstance(); h.appendChild(i); i.x = c.x; i.y = c.y; });
    return h;
  };
  const build = (mode) => section(title, desc, [
    label(mode === 'light' ? `Component set “${set.name}”` : `Instances of “${set.name}”, dark appearance`),
    holder(mode),
    legend ? text(legend, 'Caption 1', 'Doc/Muted', { w: 1320 }) : null,
  ], notes, mode);
  return [build('light'), build('dark')];
}

const ART = [['5E5CE6', 'BF5AF2'], ['FF9F0A', 'FF375F'], ['30B0C7', '34C759'], ['0A84FF', '5E5CE6'], ['AC8E68', 'FF9F0A'], ['FF375F', 'AF52DE']];
function artImage(size, seed = 0, label = 'PM') {
  const [a, b] = ART[seed % ART.length];
  const f = box({ name: 'Image', w: size, h: size, radius: Math.round(size / 8), clip: true, fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0.7, 0.7, 0], [-0.7, 0.7, 0.5]], gradientStops: [{ position: 0, color: rgba(a) }, { position: 1, color: rgba(b) }] }] });
  if (size >= 32) {
    const t = figma.createText();
    t.fontName = { family: FONT, style: 'Heavy' };
    t.fontSize = Math.round(size * 0.3);
    t.characters = label;
    t.fills = raw('FFFFFF', 0.92);
    f.appendChild(t);
    t.x = Math.round(size * 0.1); t.y = Math.round(size - t.height - size * 0.08);
  }
  return f;
}

// ——— Buttons ———
function buttonSet() {
  const H = { Small: 20, Regular: 24, Large: 28 };
  const PX = { Small: 8, Regular: 12, Large: 16 };
  const bg = {
    Bordered: { Default: 'Control/Background', Hover: 'Control/Background hover', Pressed: 'Control/Background pressed' },
    Prominent: { Default: 'Accent', Hover: 'Accent', Pressed: 'Accent pressed' },
    Borderless: { Default: null, Hover: 'Fill/Tertiary', Pressed: 'Fill/Secondary' },
    Destructive: { Default: 'System/Red', Hover: 'System/Red', Pressed: 'System/Red' },
  };
  const fg = { Bordered: 'Label/Primary', Prominent: 'Label/On accent', Borderless: 'Accent', Destructive: 'Label/On accent' };
  const list = [];
  for (const style of Object.keys(bg)) for (const size of Object.keys(H)) for (const state of STATES) {
    list.push({ props: { Style: style, Size: size, State: state }, build: () => {
      const fillName = bg[style][state] !== undefined ? bg[style][state] : bg[style].Default;
      return hbox({ component: true, h: H[size], pad: [0, PX[size]], gap: 4, radius: H[size] / 2, fill: fillName, opacity: state === 'Disabled' ? 0.4 : 1, ...(state === 'Focused' ? focusRing() : {}) }, [
        text(style === 'Destructive' ? 'Unsubscribe' : 'Subscribe', size === 'Small' ? 'Subheadline' : 'Body', fg[style], { weight: style === 'Prominent' || style === 'Destructive' ? 'Medium' : undefined, name: 'Label' }),
      ]);
    } });
  }
  return variants('Button', list, { cols: 15, gapX: 16, gapY: 20 });
}

function iconButtonSet() {
  const list = [];
  for (const style of ['Glass', 'Plain']) for (const state of ['Default', 'Hover', 'Pressed', 'Disabled', 'On', 'Focused']) {
    list.push({ props: { Style: style, State: state }, build: () => {
      const glass = style === 'Glass';
      const size = glass ? 36 : 28;
      const f = { Default: glass ? 'Background/Glass' : null, Hover: glass ? 'Background/Glass' : 'Fill/Tertiary', Pressed: glass ? 'Control/Background pressed' : 'Fill/Secondary', Disabled: glass ? 'Background/Glass' : null, On: 'Accent subtle', Focused: glass ? 'Background/Glass' : null }[state];
      return hbox({ component: true, w: size, h: size, radius: glass ? size / 2 : 6, justify: 'center', fill: f, opacity: state === 'Disabled' ? 0.4 : 1, effects: glass ? [blur(20), shadow(1, 6, 0.12)] : undefined, ...(state === 'Focused' ? focusRing() : {}) }, [
        icon('sidebar.trailing', 16, state === 'On' ? 'Accent' : glass ? 'Label/Primary' : 'Label/Secondary', 20),
      ]);
    } });
  }
  return variants('Icon button', list, { cols: 6 });
}

function toolbarGroupSet() {
  const list = ['Default', 'Item disabled'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, h: 36, pad: [0, 6], gap: 2, radius: 18, fill: 'Background/Glass', effects: [blur(20), shadow(1, 6, 0.12)] }, [
      hbox({ w: 32, h: 32, justify: 'center', opacity: state === 'Item disabled' ? 0.35 : 1 }, [icon('arrow.clockwise', 15, 'Label/Primary', 20)]),
      hbox({ w: 32, h: 32, justify: 'center' }, [icon('plus', 15, 'Label/Primary', 20)]),
      hbox({ w: 32, h: 32, justify: 'center' }, [icon('sidebar.trailing', 15, 'Label/Primary', 20)]),
    ]) }));
  return variants('Toolbar group', list);
}

function segmentedSet() {
  const labels = ['All', 'Unplayed', 'In progress'];
  const list = [];
  for (const state of ['Default', 'Disabled']) for (const sel of [0, 1, 2]) {
    list.push({ props: { Selected: labels[sel], State: state }, build: () =>
      hbox({ component: true, h: 24, pad: 2, gap: 2, radius: 12, fill: 'Control/Background', opacity: state === 'Disabled' ? 0.4 : 1 },
        labels.map((l, i) => hbox({ name: l, h: 20, pad: [0, 12], radius: 10, fill: i === sel ? 'Control/Selected segment' : null, effects: i === sel ? [shadow(1, 2, 0.15)] : undefined }, [
          text(l, 'Body', 'Label/Primary', { weight: i === sel ? 'Medium' : undefined }),
        ]))) });
  }
  return variants('Segmented control', list, { cols: 3 });
}

function popupSet() {
  const list = [];
  for (const type of ['Pop-up', 'Pull-down']) for (const state of STATES) {
    list.push({ props: { Type: type, State: state }, build: () => {
      const f = { Default: 'Control/Background', Hover: 'Control/Background hover', Pressed: 'Control/Background pressed', Disabled: 'Control/Background', Focused: 'Control/Background' }[state];
      return hbox({ component: true, h: 24, pad: [0, 6, 0, 12], gap: 6, radius: 12, fill: f, opacity: state === 'Disabled' ? 0.4 : 1, ...(state === 'Focused' ? focusRing() : {}) }, [
        text(type === 'Pop-up' ? 'Back of the queue' : 'Sort', 'Body', 'Label/Primary', { name: 'Label' }),
        icon(type === 'Pop-up' ? 'chevron.up.chevron.down' : 'chevron.down', 9, 'Label/Secondary', 14),
      ]);
    } });
  }
  return variants('Pop-up button', list, { cols: 5 });
}

function checkboxSet() {
  const list = [];
  for (const value of ['Off', 'On', 'Mixed']) for (const state of ['Default', 'Pressed', 'Disabled', 'Focused']) {
    list.push({ props: { Value: value, State: state }, build: () => {
      const on = value !== 'Off';
      const mark = box({ name: 'Box', w: 14, h: 14, radius: 4, fill: on ? (state === 'Pressed' ? 'Accent pressed' : 'Accent') : state === 'Pressed' ? 'Control/Background pressed' : 'Background/Content', stroke: on ? null : 'Control/Border', dir: 'h', justify: 'center', align: 'center', ...(state === 'Focused' ? focusRing() : {}) },
        on ? [icon(value === 'On' ? 'checkmark' : 'minus', 9, 'Label/On accent', 12)] : []);
      return hbox({ component: true, gap: 6, opacity: state === 'Disabled' ? 0.4 : 1 }, [mark, text('Delete after playing', 'Body', 'Label/Primary', { name: 'Label' })]);
    } });
  }
  return variants('Checkbox', list, { cols: 4 });
}

function radioSet() {
  const list = [];
  for (const value of ['Off', 'On']) for (const state of ['Default', 'Pressed', 'Disabled', 'Focused']) {
    list.push({ props: { Value: value, State: state }, build: () => {
      const on = value === 'On';
      const dot = box({ name: 'Radio', w: 14, h: 14, radius: 7, fill: on ? (state === 'Pressed' ? 'Accent pressed' : 'Accent') : 'Background/Content', stroke: on ? null : 'Control/Border', dir: 'h', justify: 'center', align: 'center', ...(state === 'Focused' ? focusRing() : {}) }, on ? [circle(6, 'Label/On accent')] : []);
      return hbox({ component: true, gap: 6, opacity: state === 'Disabled' ? 0.4 : 1 }, [dot, text('Back of the queue', 'Body', 'Label/Primary', { name: 'Label' })]);
    } });
  }
  return variants('Radio button', list, { cols: 4 });
}

function switchSet() {
  const S = { Regular: [38, 22], Small: [30, 17], Mini: [24, 14] };
  const list = [];
  for (const size of Object.keys(S)) for (const value of ['Off', 'On']) for (const state of ['Default', 'Disabled', 'Focused']) {
    list.push({ props: { Size: size, Value: value, State: state }, build: () => {
      const [w, h] = S[size];
      const knob = h - 4;
      return box({ component: true, w, h, radius: h / 2, fill: value === 'On' ? 'Accent' : 'Control/Track', opacity: state === 'Disabled' ? 0.4 : 1, ...(state === 'Focused' ? focusRing() : {}) }, [
        [box({ name: 'Knob', w: knob, h: knob, radius: knob / 2, fill: 'Control/Knob', effects: [shadow(1, 2, 0.25)] }), { abs: [value === 'On' ? w - knob - 2 : 2, 2] }],
      ]);
    } });
  }
  return variants('Switch', list, { cols: 6 });
}

function stepperSet() {
  const list = ['Default', 'Disabled', 'Focused'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, gap: 6, opacity: state === 'Disabled' ? 0.4 : 1 }, [
      hbox({ name: 'Field', w: 48, h: 22, pad: [0, 6], radius: 6, fill: 'Background/Content', stroke: 'Control/Border', justify: 'end', ...(state === 'Focused' ? focusRing() : {}) }, [text('50', 'Body', 'Label/Primary', { name: 'Value' })]),
      vbox({ name: 'Stepper', w: 15, h: 22, radius: 5, fill: 'Control/Background', align: 'center', justify: 'center', gap: 0 }, [icon('chevron.up.chevron.down', 8, 'Label/Primary', 12)]),
    ]) }));
  return variants('Stepper', list);
}

function textFieldSet() {
  const list = ['Empty', 'Filled', 'Focused', 'Disabled', 'Error'].map((state) => ({ props: { State: state }, build: () => {
    const field = hbox({ name: 'Field', w: 260, h: 24, pad: [0, 8], radius: 6, fill: 'Background/Content', stroke: state === 'Error' ? 'Status/Error' : 'Control/Border', ...(state === 'Focused' ? focusRing() : {}) }, [
      text(state === 'Empty' || state === 'Disabled' ? 'Feed address' : 'https://feeds.example.com/podcast.xml', 'Body', state === 'Empty' || state === 'Disabled' ? 'Label/Placeholder' : 'Label/Primary', { name: 'Value' }),
    ]);
    return vbox({ component: true, gap: 4, opacity: state === 'Disabled' ? 0.4 : 1 }, [
      text('Feed address', 'Subheadline', 'Label/Secondary', { name: 'Title' }),
      field,
      state === 'Error' ? hbox({ gap: 4 }, [icon('exclamationmark.circle', 10, 'Status/Error', 12), text('That address isn’t a podcast feed.', 'Subheadline', 'Label/Primary')]) : null,
    ]);
  } }));
  return variants('Text field', list);
}

function searchFieldSet() {
  const list = ['Empty', 'Focused', 'Filled', 'Searching'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, w: 280, h: 28, pad: [0, 8], gap: 6, radius: 14, fill: 'Control/Background', ...(state === 'Focused' ? focusRing() : {}) }, [
      icon('magnifyingglass', 12, 'Label/Secondary', 16),
      [text(state === 'Empty' || state === 'Focused' ? 'Podcast name or feed address' : 'planet money', 'Body', state === 'Empty' || state === 'Focused' ? 'Label/Placeholder' : 'Label/Primary', { name: 'Value' }), { grow: 1 }],
      state === 'Filled' ? icon('xmark.circle.fill', 12, 'Label/Tertiary', 16) : state === 'Searching' ? spinner(14) : null,
    ]) }));
  return variants('Search field', list);
}

function spinner(d = 16, color = 'Label/Secondary') {
  const f = box({ name: 'Spinner', w: d, h: d });
  const r = d / 2 - d * 0.12, dot = Math.max(2, d * 0.16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const c = circle(dot, color);
    c.opacity = 0.25 + (i / 8) * 0.75;
    f.appendChild(c);
    c.x = d / 2 + r * Math.cos(a) - dot / 2; c.y = d / 2 + r * Math.sin(a) - dot / 2;
  }
  return f;
}

function sliderSet() {
  const list = [];
  for (const type of ['Continuous', 'Ticks']) for (const state of ['Default', 'Dragging', 'Disabled', 'Focused']) {
    list.push({ props: { Type: type, State: state }, build: () => {
      const W = 220, v = 0.4;
      const f = box({ component: true, w: W, h: type === 'Ticks' ? 30 : 20, opacity: state === 'Disabled' ? 0.4 : 1 });
      add(f, [rect(W, 4, 'Control/Track', { radius: 2, name: 'Track' }), { abs: [0, 8] }]);
      add(f, [rect(W * v, 4, 'Accent', { radius: 2, name: 'Value' }), { abs: [0, 8] }]);
      if (type === 'Ticks') for (let i = 0; i <= 6; i++) add(f, [rect(1, 5, 'Label/Tertiary', { name: 'Tick' }), { abs: [Math.round(9 + (W - 18) * i / 6), 24] }]);
      const knob = box({ name: 'Knob', w: 20, h: 20, radius: 10, fill: state === 'Dragging' ? 'Control/Knob' : 'Control/Knob', effects: [shadow(state === 'Dragging' ? 2 : 1, state === 'Dragging' ? 6 : 3, 0.3)], stroke: 'Control/Border', ...(state === 'Focused' ? focusRing() : {}) });
      add(f, [knob, { abs: [W * v - 10, 0] }]);
      return f;
    } });
  }
  return variants('Slider', list, { cols: 4 });
}

function progressSet() {
  const list = [];
  for (const value of ['0%', '30%', '70%', '100%', 'Indeterminate']) list.push({ props: { Type: 'Bar', Value: value }, build: () => {
    const W = 200;
    const f = box({ component: true, w: W, h: 6, radius: 3, fill: 'Control/Track', clip: true });
    const p = value === 'Indeterminate' ? null : parseInt(value) / 100;
    if (p) add(f, [rect(W * p, 6, 'Accent', { radius: 3 }), { abs: [0, 0] }]);
    if (value === 'Indeterminate') add(f, [rect(60, 6, 'Accent', { radius: 3, name: 'Moving segment' }), { abs: [70, 0] }]);
    return f;
  } });
  for (const size of ['Mini', 'Small', 'Regular']) list.push({ props: { Type: 'Spinner', Value: size }, build: () => {
    const d = { Mini: 12, Small: 16, Regular: 32 }[size];
    const f = box({ component: true, w: d, h: d });
    add(f, spinner(d));
    return f;
  } });
  return variants('Progress', list, { cols: 5 });
}

function ring(d, p, color = 'Accent') {
  const f = box({ name: 'Ring', w: d, h: d });
  add(f, [circle(d, 'Control/Track', { arc: { startingAngle: 0, endingAngle: Math.PI * 2, innerRadius: 0.78 }, name: 'Track' }), { abs: [0, 0] }]);
  if (p > 0) add(f, [circle(d, color, { arc: { startingAngle: -Math.PI / 2, endingAngle: -Math.PI / 2 + Math.PI * 2 * p, innerRadius: 0.78 }, name: 'Progress' }), { abs: [0, 0] }]);
  return f;
}
function downloadSet() {
  const states = ['Not downloaded', 'Queued', 'Downloading 30%', 'Downloading 70%', 'Paused', 'Downloaded', 'Failed'];
  const list = states.map((state) => ({ props: { State: state }, build: () => {
    const f = box({ component: true, w: 20, h: 20 });
    if (state === 'Not downloaded') add(f, icon('arrow.down.circle', 15, 'Label/Secondary', 20));
    if (state === 'Queued') { const r = ring(18, 0); r.findOne((n) => n.name === 'Track').opacity = 1; add(f, [r, { abs: [1, 1] }]); add(f, [icon('arrow.down', 8, 'Label/Tertiary', 10), { abs: [5, 5] }]); }
    if (state.startsWith('Downloading')) { add(f, [ring(18, parseInt(state.split(' ')[1]) / 100), { abs: [1, 1] }]); add(f, [rect(6, 6, 'Accent', { radius: 1.5, name: 'Stop' }), { abs: [7, 7] }]); }
    if (state === 'Paused') { add(f, [ring(18, 0.45, 'Label/Tertiary'), { abs: [1, 1] }]); add(f, [icon('arrow.down', 8, 'Label/Secondary', 10), { abs: [5, 5] }]); }
    if (state === 'Downloaded') add(f, icon('arrow.down.circle.fill', 15, 'Label/Secondary', 20));
    if (state === 'Failed') add(f, icon('exclamationmark.circle', 15, 'Status/Error', 20));
    return f;
  } }));
  return variants('Download button', list, { gapX: 32 });
}

function badgeSet() {
  const types = {
    'Count': ['12', 'Fill/Primary', 'Label/Secondary', null],
    'Count on selection': ['12', 'Fill/On accent', 'Label/On accent', null],
    'New': ['New', 'Accent', 'Label/On accent', null],
    'Played': ['Played', 'Fill/Secondary', 'Label/Secondary', 'checkmark'],
    'Downloaded': ['Downloaded', 'Fill/Secondary', 'Label/Secondary', 'arrow.down.circle.fill'],
    'In queue': ['In Queue', 'Fill/Secondary', 'Label/Secondary', 'list.number'],
    'Error': ['Can’t refresh', 'Status/Error subtle', 'Label/Primary', 'exclamationmark.triangle.fill'],
  };
  const list = Object.entries(types).map(([type, [label, bg, fg, sym]]) => ({ props: { Type: type }, build: () =>
    hbox({ component: true, h: 16, pad: [0, 6], gap: 3, radius: 8, fill: bg }, [sym ? icon(sym, 9, type === 'Error' ? 'Status/Error' : fg, 11) : null, text(label, 'Caption 2', fg, { name: 'Label' })]) }));
  return variants('Badge', list, { gapX: 16 });
}

// ——— Lists ———
function sidebarRow({ type, state, title, count = '', sym = 'tray', seed = 0, label = 'PM', component = false }) {
  const sel = state === 'Selected';
  const fg = sel ? 'Label/On accent' : 'Label/Primary';
  const rowFill = { Selected: 'Selection/Focused', 'Selected unfocused': 'Selection/Unfocused', 'Drop target': 'Accent subtle' }[state] || null;
  const lead = type === 'Place' ? icon(sym, 15, sel ? 'Label/On accent' : 'Accent', 20) : artImage(20, seed, label);
  const countBadge = () => count ? hbox({ name: 'Badge', h: 16, pad: [0, 6], radius: 8, fill: sel && type === 'Place' ? 'Fill/On accent' : null }, [text(count, 'Subheadline', sel ? 'Label/On accent' : 'Label/Secondary', { name: 'Count' })]) : null;
  const trail = state === 'Error' ? icon('exclamationmark.triangle.fill', 11, sel ? 'Label/On accent' : 'Status/Warning', 14) : state === 'Updating' ? spinner(12) : countBadge();
  const row = hbox({ name: 'Row', w: 200, h: 28, pad: [0, 8], gap: 7, radius: 8, fill: rowFill, ...(state === 'Drop target' ? { stroke: 'Accent', strokeWeight: 2 } : {}) }, [
    lead, [text(title, 'Body', fg, { name: 'Title', truncate: 120 }), { grow: 1 }], trail,
  ]);
  return hbox({ component, name: 'Sidebar item', w: 220, h: 28, pad: [0, 10] }, [row]);
}
function sidebarItemSet() {
  const list = [];
  const states = { Place: ['Default', 'Selected', 'Selected unfocused', 'Drop target'], Podcast: ['Default', 'Selected', 'Selected unfocused', 'Error', 'Updating'] };
  for (const type of Object.keys(states)) for (const state of states[type]) {
    list.push({ props: { Type: type, State: state }, build: () => sidebarRow({ type, state, title: type === 'Place' ? 'Inbox' : 'Planet Money', count: type === 'Place' ? '12' : '3', component: true }) });
  }
  return variants('Sidebar item', list, { cols: 5, fill: 'Background/Sidebar' });
}

function sidebarHeaderSet() {
  const list = ['Default', 'Hover'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, w: 220, h: 28, pad: [0, 18], justify: 'between' }, [
      text('Subscriptions', 'Subheadline', 'Label/Secondary', { weight: 'Bold', name: 'Title' }),
      state === 'Hover' ? icon('chevron.down', 9, 'Label/Secondary', 14) : null,
    ]) }));
  return variants('Sidebar header', list, { fill: 'Background/Sidebar' });
}

function artworkSet() {
  const sizes = { XS: 20, S: 40, M: 44, L: 64, XL: 160 };
  const list = [];
  for (const state of ['Image', 'Placeholder', 'Loading']) for (const [s, d] of Object.entries(sizes)) {
    list.push({ props: { Size: `${s} ${d}`, State: state }, build: () => {
      const c = box({ component: true, w: d, h: d, radius: Math.round(d / 8), clip: true, fill: state === 'Image' ? null : state === 'Placeholder' ? 'Fill/Secondary' : 'Fill/Tertiary', dir: 'h', justify: 'center', align: 'center' });
      if (state === 'Image') add(c, artImage(d, 1, 'PM'));
      if (state === 'Placeholder') add(c, icon('antenna.radiowaves.left.and.right', Math.max(9, Math.round(d * 0.36)), 'Label/Tertiary', Math.round(d * 0.6)));
      return c;
    } });
  }
  return variants('Artwork', list, { cols: 5, gapX: 24, gapY: 24 });
}

// Row width decides what fits: Regular (600+), Compact (420-599) and Narrow (below 420). The title and play button always stay.
const rowDensity = (width) => (width >= 600 ? 'Regular' : width >= 420 ? 'Compact' : 'Narrow');
function episodeRow({ state, status, artwork = true, queued = true, favorite = false, label = 'PM', seed = 0, title = 'Why prices feel higher than the numbers say', podcast = 'Planet Money', date = '24 Dec 2026', component = true, width = 760 }) {
  const density = rowDensity(width);
  const sel = state === 'Selected';
  const playing = state === 'Now playing';
  const muted = status === 'Played';
  const fg = (c) => (sel ? 'Label/On accent' : c);
  const unplayed = status === 'Unplayed' || status === 'Downloading' || status === 'Downloaded' || status === 'Failed';
  const duration = status === 'In progress' ? '12 min left' : '32 min';
  const lead = box({ name: 'Indicator', w: 10, h: 10, dir: 'h', justify: 'center', align: 'center' }, [
    playing ? icon('waveform', 9, fg('Accent'), 10) : unplayed ? circle(8, fg('Status/Unplayed')) : null,
  ]);
  const meta = [];
  if (status === 'Downloading') meta.push(hbox({ gap: 6 }, [box({ w: density === 'Regular' ? 60 : 40, h: 4, radius: 2, fill: 'Control/Track', clip: true }, [[rect(density === 'Regular' ? 26 : 17, 4, fg('Accent'), { radius: 2 }), { abs: [0, 0] }]]), density === 'Regular' ? text('43%', 'Subheadline', fg('Label/Secondary')) : null]));
  if (status === 'Downloaded') meta.push(icon('arrow.down.circle.fill', 11, fg('Label/Secondary'), 14));
  if (status === 'Failed') meta.push(hbox({ gap: 4 }, [icon('exclamationmark.circle', 11, fg('Status/Error'), 14), text(density === 'Regular' ? 'Download failed' : 'Failed', 'Subheadline', fg('Label/Primary'))]));
  // The star shows only on favorites; clicking it unmarks one. Marking is in the menus and ⇧⌘F.
  if (favorite) meta.push(icon('star.fill', 11, fg('Status/Favorite'), 14));
  if (queued && density === 'Regular') meta.push(icon('list.number', 11, fg('Label/Secondary'), 14));
  if (status === 'Played') meta.push(icon('checkmark', 11, fg('Label/Secondary'), 14));
  else if (density !== 'Narrow') meta.push(text(duration, 'Subheadline', fg('Label/Secondary'), { name: 'Duration' }));
  const statusBox = hbox({ name: 'Status', gap: 8 }, meta);
  const textW = Math.max(80, width - 20 - 16 - 10 - (artwork ? 48 : 0) - 24 - 24 - (meta.length ? statusBox.width + 8 : 0));
  const shortDate = date.replace(/ \d{4}$/, '');
  const subText = density === 'Narrow' ? `${podcast} · ${shortDate}${status === 'Played' ? '' : ' · ' + duration}` : `${podcast} · ${date}`;
  const progress = status === 'In progress' ? box({ name: 'Progress', w: 40, h: 3, radius: 1.5, fill: sel ? 'Fill/On accent' : 'Control/Track', clip: true }, [[rect(16, 3, fg('Accent'), { radius: 1.5 }), { abs: [0, 0] }]]) : null;
  const subW = textW - (progress ? 48 : 0);
  const subNode = text(subText, 'Subheadline', fg('Label/Secondary'), { name: 'Subtitle' });
  if (subNode.width > subW) { subNode.textAutoResize = 'NONE'; subNode.resize(subW, subNode.height); subNode.textTruncation = 'ENDING'; subNode.maxLines = 1; }
  const sub = hbox({ gap: 8 }, [subNode, progress]);
  const row = hbox({ name: 'Row', h: 52, pad: [0, 10, 0, 6], gap: 8, radius: 8, fill: { Selected: 'Selection/Focused', 'Selected unfocused': 'Selection/Unfocused' }[state] || null }, [
    lead,
    artwork ? artImage(40, seed, label) : null,
    [vbox({ name: 'Text', gap: 2 }, [
      text(title, unplayed || playing ? 'Body Emphasized' : 'Body', fg(muted ? 'Label/Secondary' : 'Label/Primary'), { name: 'Title', truncate: textW }),
      sub,
    ]), { grow: 1 }],
    meta.length ? statusBox : null,
    icon(playing ? 'pause.circle.fill' : 'play.circle', 19, fg(playing ? 'Accent' : 'Label/Secondary'), 24),
  ]);
  return hbox({ component, name: 'Episode row', w: width, h: 56, pad: [0, 10] }, [[row, { fillW: true }]]);
}
function episodeRowSet() {
  const list = [];
  const statuses = ['Unplayed', 'In progress', 'Played', 'Downloading', 'Downloaded', 'Failed'];
  for (const pair of [['Default', 'Now playing'], ['Selected', 'Selected unfocused']]) for (const status of statuses) for (const state of pair) {
    list.push({ props: { Status: status, State: state, Favorite: 'No' }, build: () => episodeRow({ state, status }) });
  }
  for (const status of ['Unplayed', 'Played']) for (const state of ['Default', 'Selected']) {
    list.push({ props: { Status: status, State: state, Favorite: 'Yes' }, build: () => episodeRow({ state, status, favorite: true }) });
  }
  return variants('Episode row', list, { cols: 2, gapX: 16, gapY: 8, fill: 'Background/Content' });
}

function listHeaderSet() {
  const list = ['Default', 'Sticky'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, w: 760, h: 28, pad: [0, 20], fill: state === 'Sticky' ? 'Background/Bar' : null, effects: state === 'Sticky' ? [blur(20)] : undefined }, [
      text('Today', 'Subheadline', 'Label/Secondary', { weight: 'Bold', name: 'Title' }),
    ]) }));
  return variants('List section header', list, { fill: 'Background/Content' });
}

function podcastTileSet() {
  const list = ['Default', 'Selected', 'Error', 'Updating'].map((state, i) => ({ props: { State: state }, build: () =>
    vbox({ component: true, w: 176, pad: 8, gap: 6, radius: 12, fill: state === 'Selected' ? 'Selection/Unfocused' : null }, [
      artImage(160, i + 2, ['PM', 'HI', 'SY', 'RL'][i]),
      vbox({ gap: 1 }, [
        hbox({ gap: 4, w: 160 }, [[text(['Planet Money', 'Hidden Brain', 'Syntax', 'Radiolab'][i], 'Body Emphasized', 'Label/Primary', { truncate: 130, name: 'Title' }), { grow: 1 }],
          state === 'Error' ? icon('exclamationmark.triangle.fill', 11, 'Status/Warning', 14) : state === 'Updating' ? spinner(12) : null]),
        text(state === 'Error' ? 'Can’t refresh' : '3 new', 'Subheadline', state === 'Error' ? 'Label/Primary' : 'Label/Secondary', { name: 'Subtitle' }),
      ]),
    ]) }));
  return variants('Podcast tile', list, { fill: 'Background/Content' });
}

function searchRow({ state, title = 'Hidden Brain', author = 'Hidden Brain, Shankar Vedantam', seed = 3, label = 'HB', component = false, width = 460 }) {
  const sel = state === 'Selected';
  return hbox({ component, name: 'Search result', w: width, h: 60, pad: [0, 10], gap: 10, radius: 8, fill: sel ? 'Selection/Focused' : null }, [
    artImage(44, seed, label),
    [vbox({ gap: 2 }, [text(title, 'Body Emphasized', sel ? 'Label/On accent' : 'Label/Primary', { name: 'Title' }), text(author, 'Subheadline', sel ? 'Label/On accent' : 'Label/Secondary', { name: 'Author' })]), { grow: 1 }],
    state === 'Subscribing' ? hbox({ gap: 6 }, [spinner(12), text('Subscribing…', 'Subheadline', 'Label/Secondary')])
      : state === 'Subscribed' ? hbox({ gap: 4 }, [icon('checkmark', 10, 'Label/Secondary', 12), text('Subscribed', 'Subheadline', 'Label/Secondary')])
      : hbox({ h: 20, pad: [0, 8], radius: 10, fill: sel ? 'Fill/On accent' : 'Control/Background' }, [text('Subscribe', 'Subheadline', sel ? 'Label/On accent' : 'Label/Primary')]),
  ]);
}
function searchResultSet() {
  const list = ['Default', 'Subscribing', 'Subscribed', 'Selected'].map((state) => ({ props: { State: state }, build: () => searchRow({ state, component: true }) }));
  return variants('Search result row', list, { cols: 2, fill: 'Background/Content' });
}

const DOWNLOAD_STATES = {
  Queued: ['Waiting…', 0, 'xmark'], Downloading: ['12.4 of 48 MB · 1 min left', 0.26, 'pause.fill'], Paused: ['Paused · 12.4 of 48 MB', 0.26, 'play.fill'],
  Failed: ['The server didn’t respond.', 0, 'arrow.clockwise'], Completed: ['48 MB · Downloaded today', 1, 'trash'],
};
function downloadRowNode(state, title = 'Syntax: Episode 900', seed = 4, label = 'SY', width = 760, component = false) {
  const [detail, p, action] = DOWNLOAD_STATES[state];
  return hbox({ component, name: 'Download row', w: width, h: 56, pad: [0, 20], gap: 10 }, [
    artImage(40, seed, label),
    [vbox({ gap: 3 }, [
      text(title, 'Body', 'Label/Primary', { name: 'Title' }),
      hbox({ gap: 8 }, [
        state === 'Downloading' || state === 'Paused' ? box({ w: 160, h: 4, radius: 2, fill: 'Control/Track', clip: true }, [[rect(160 * p, 4, state === 'Paused' ? 'Label/Tertiary' : 'Accent', { radius: 2 }), { abs: [0, 0] }]]) : null,
        state === 'Failed' ? icon('exclamationmark.circle', 10, 'Status/Error', 12) : null,
        text(detail, 'Subheadline', state === 'Failed' ? 'Label/Primary' : 'Label/Secondary', { name: 'Detail' }),
      ]),
    ]), { grow: 1 }],
    hbox({ w: 28, h: 28, justify: 'center', radius: 6 }, [icon(action, 13, 'Label/Secondary', 18)]),
  ]);
}
function downloadRowSet() {
  const list = Object.keys(DOWNLOAD_STATES).map((state) => ({ props: { State: state }, build: () => downloadRowNode(state, undefined, undefined, undefined, 760, true) }));
  return variants('Download row', list, { cols: 1, gapY: 4, fill: 'Background/Content' });
}

function chapterRowSet() {
  const list = ['Default', 'Hover', 'Current', 'Played'].map((state) => ({ props: { State: state }, build: () => {
    const cur = state === 'Current';
    return hbox({ component: true, w: 300, h: 32, pad: [0, 10], gap: 10, radius: 6, fill: cur ? 'Accent subtle' : state === 'Hover' ? 'Fill/Tertiary' : null }, [
      text('12:40', 'Callout', 'Label/Secondary', { name: 'Time', w: 40 }),
      [text('Why the index lags', 'Body', state === 'Played' ? 'Label/Secondary' : 'Label/Primary', { weight: cur ? 'Semibold' : undefined, name: 'Title' }), { grow: 1 }],
      cur ? icon('speaker.wave.2.fill', 11, 'Accent', 14) : null,
    ]);
  } }));
  return variants('Chapter row', list, { fill: 'Background/Window' });
}

// Bar width decides what fits: Regular (760+) shows everything; Compact (600-759) moves the sleep timer into a More menu; Narrow (below 600) also hides the artwork and moves speed there.
const playerDensity = (width) => (width >= 760 ? 'Regular' : width >= 600 ? 'Compact' : 'Narrow');
function playerBar({ state, component = true, width = 900 }) {
  const density = playerDensity(width);
  // Below 420 points the skip buttons go too (they stay on the keyboard and media keys), and the scrubber takes what is left.
  const skips = width >= 420;
  const trackW = density === 'Narrow' ? Math.max(60, Math.min(140, width - 28 - (skips ? 100 : 32) - 56 - 42 - 82)) : { Regular: 260, Compact: 120 }[density];
  const err = state === 'Error';
  const buffering = state === 'Buffering' || state === 'Loading';
  const reconnecting = state === 'Reconnecting';
  const playingLike = ['Playing', 'Buffering', 'Scrubbing', 'Reconnecting', 'Sleep timer'].includes(state);
  const ctl = (name, pt, color = 'Label/Primary', w = 28) => hbox({ w, h: 28, justify: 'center' }, [icon(name, pt, color, w)]);
  const scrub = () => hbox({ name: 'Scrubber', gap: 8 }, [
    text('12:04', 'Caption 1', 'Label/Secondary', { name: 'Elapsed' }),
    box({ name: 'Track', w: trackW, h: 10 }, [
      [rect(trackW, 3, 'Control/Track', { radius: 1.5 }), { abs: [0, 3.5] }],
      [rect(Math.round(trackW * 0.32), 3, err ? 'Label/Tertiary' : 'Label/Secondary', { radius: 1.5 }), { abs: [0, 3.5] }],
      state === 'Scrubbing' ? [box({ w: 10, h: 10, radius: 5, fill: 'Control/Knob', effects: [shadow(1, 3, 0.3)], stroke: 'Control/Border' }), { abs: [Math.round(trackW * 0.32) - 5, 0] }] : null,
    ].filter(Boolean)),
    buffering || reconnecting ? spinner(12) : text('-25:31', 'Caption 1', 'Label/Secondary', { name: 'Remaining' }),
  ]);
  return hbox({ component, name: 'Player bar', w: width, h: 60, pad: [0, 14], gap: 14, fill: 'Background/Bar', effects: [blur(30)] }, [
    [rect(width, 1, 'Separator', { name: 'Top separator' }), { abs: [0, 0] }],
    density === 'Narrow' ? null : artImage(44, 0),
    hbox({ name: 'Controls', gap: 6 }, [skips ? ctl('gobackward.15', 15) : null, (state === 'Loading' ? hbox({ w: 32, h: 28, justify: 'center' }, [spinner(18, 'Label/Primary')]) : ctl(playingLike ? 'pause.fill' : 'play.fill', 20, err ? 'Label/Tertiary' : 'Label/Primary', 32)), skips ? ctl('goforward.30', 15) : null]),
    [vbox({ name: 'Now playing', gap: 1 }, [
      text('Why prices feel higher than the numbers say', 'Body', 'Label/Primary', { truncate: trackW + 80, name: 'Title' }),
      err ? hbox({ gap: 4 }, [icon('exclamationmark.circle', 10, 'Status/Error', 12), text('Can’t play this episode. The server didn’t respond.', 'Subheadline', 'Label/Primary')])
        : reconnecting ? hbox({ gap: 4 }, [icon('arrow.triangle.2.circlepath', 10, 'Status/Warning', 12), text('Connection lost. Reconnecting… your place is kept.', 'Subheadline', 'Label/Primary')])
        : text(state === 'Loading' ? 'Planet Money · Loading…' : 'Planet Money', 'Subheadline', 'Label/Secondary', { name: 'Podcast' }),
      err ? null : scrub(),
    ]), { grow: 1 }],
    err ? hbox({ h: 24, pad: [0, 12], radius: 12, fill: 'Control/Background' }, [text('Try Again', 'Body')]) : null,
    density === 'Narrow' ? null : hbox({ name: 'Speed', h: 24, pad: [0, 6, 0, 10], gap: 4, radius: 12, fill: 'Control/Background' }, [text('1.2×', 'Body'), icon('chevron.down', 8, 'Label/Secondary', 12)]),
    density !== 'Regular' ? ctl('ellipsis.circle', 15, 'Label/Secondary') : state === 'Sleep timer' ? hbox({ name: 'Sleep timer', h: 24, pad: [0, 8], gap: 4, radius: 12, fill: 'Accent subtle' }, [icon('timer', 11, 'Accent', 14), text('14:59', 'Callout', 'Label/Primary', { weight: 'Medium' })]) : ctl('moon.zzz', 14, 'Label/Secondary'),
    ctl('airplayaudio', 15, 'Label/Secondary'),
  ]);
}
function playerBarSet() {
  const list = ['Loading', 'Playing', 'Paused', 'Buffering', 'Scrubbing', 'Reconnecting', 'Sleep timer', 'Error'].map((state) => ({ props: { State: state }, build: () => playerBar({ state }) }));
  return variants('Player bar', list, { cols: 1, gapY: 16, fill: 'Background/Content' });
}

function menuItemSet() {
  const list = [];
  for (const type of ['Plain', 'Checked', 'Submenu', 'Destructive']) for (const state of ['Default', 'Highlighted', 'Disabled']) {
    list.push({ props: { Type: type, State: state }, build: () => {
      const hi = state === 'Highlighted';
      const fg = hi ? 'Label/On accent' : type === 'Destructive' ? 'System/Red' : 'Label/Primary';
      const labels = { Plain: ['Mark as Played', '⇧⌘U'], Checked: ['Back of the Queue', ''], Submenu: ['Speed', ''], Destructive: ['Unsubscribe…', ''] }[type];
      return hbox({ component: true, w: 240, h: 24, pad: [0, 10, 0, 6], gap: 4, radius: 6, fill: hi ? 'Accent' : null, opacity: state === 'Disabled' ? 0.35 : 1 }, [
        box({ name: 'Check', w: 14, h: 14, dir: 'h', justify: 'center', align: 'center' }, type === 'Checked' ? [icon('checkmark', 9, fg, 12)] : []),
        [text(labels[0], 'Body', fg, { name: 'Label' }), { grow: 1 }],
        type === 'Submenu' ? icon('chevron.right', 9, hi ? 'Label/On accent' : 'Label/Secondary', 12) : text(labels[1], 'Body', hi ? 'Label/On accent' : 'Label/Secondary', { name: 'Shortcut' }),
      ]);
    } });
  }
  return variants('Menu item', list, { cols: 3, fill: 'Background/Menu' });
}

function menuSet(itemSet) {
  const sep = () => hbox({ name: 'Separator', w: 240, h: 9, pad: [0, 10] }, [[rect(220, 1, 'Separator'), { fillW: true }]]);
  const item = (label, shortcut, state = 'Default', type = 'Plain') => {
    const i = inst(itemSet, { Type: type, State: state });
    const t = i.findOne((n) => n.name === 'Label'); if (t) t.characters = label;
    const s = i.findOne((n) => n.name === 'Shortcut'); if (s) s.characters = shortcut;
    return i;
  };
  const menu = (items) => vbox({ component: true, pad: 5, radius: 12, fill: 'Background/Menu', stroke: 'Separator', effects: [blur(30), shadow(8, 24, 0.2)] }, items);
  const list = [
    { props: { Context: 'Episode' }, build: () => menu([
      item('Play', 'Space'), item('Play Next', '⇧⌘↩', 'Highlighted'), item('Add to Queue', '⌘↩'), sep(),
      item('Mark as Played', '⇧⌘U'), item('Remove from Inbox', '⌘⌫'), item('Favorite', '⇧⌘F'), sep(),
      item('Download', '⌘D'), item('Delete Download', '', 'Disabled'), sep(),
      item('Show Notes', '⌃⌘I'), item('Copy Link', ''),
    ]) },
    { props: { Context: 'Speed' }, build: () => menu(['0.8×', '1×', '1.2×', '1.5×', '1.75×', '2×'].map((v) => item(v, '', v === '1.5×' ? 'Highlighted' : 'Default', v === '1.2×' ? 'Checked' : 'Plain')).concat([sep(), item('Use for This Podcast', '')])) },
    { props: { Context: 'Sleep timer' }, build: () => menu([item('Off', '', 'Default', 'Checked'), sep(), ...['In 5 Minutes', 'In 15 Minutes', 'In 30 Minutes', 'In 45 Minutes', 'In 1 Hour'].map((v) => item(v, '', v === 'In 15 Minutes' ? 'Highlighted' : 'Default')), item('At End of Episode', '')]) },
    { props: { Context: 'Sort' }, build: () => menu([item('Manual Order', '', 'Default', 'Checked'), sep(), item('Newest First', '', 'Highlighted'), item('Oldest First', ''), item('Shortest First', ''), item('Podcast Name', ''), sep(), item('Lock Queue', '')]) },
    { props: { Context: 'Podcast' }, build: () => menu([item('Refresh', '⌘R'), item('Mark All as Played', ''), sep(), item('Podcast Settings…', ''), item('Copy Feed Address', ''), sep(), item('Unsubscribe…', '', 'Default', 'Destructive')]) },
  ];
  return variants('Menu', list, { gapX: 32 });
}

function tooltipSet() {
  return variants('Tooltip', [{ props: { Type: 'Default' }, build: () =>
    hbox({ component: true, pad: [3, 7], radius: 5, fill: 'Background/Tooltip', stroke: 'Separator', effects: [shadow(2, 6, 0.15)] }, [text('Check all podcasts for new episodes', 'Callout', 'Label/Primary', { name: 'Label' })]) }]);
}

function appIcon(size, sym = 'antenna.radiowaves.left.and.right') {
  return box({ name: 'App icon', w: size, h: size, radius: Math.round(size * 0.23), fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: rgba('5E5CE6') }, { position: 1, color: rgba('BF5AF2') }] }] }, [[icon(sym, Math.round(size * 0.46), 'Label/On accent', size), { abs: [0, 0] }]]);
}
function alertBox({ title, message, primary = 'OK', cancel = null, destructive = false, error = false, component = false }) {
  const btn = (label, kind) => [hbox({ h: 28, radius: 14, justify: 'center', fill: kind === 'default' ? 'Accent' : kind === 'destructive' ? 'System/Red' : 'Control/Background' }, [text(label, 'Body', kind === 'default' || kind === 'destructive' ? 'Label/On accent' : kind === 'destructive' ? 'System/Red' : 'Label/Primary', { weight: kind === 'cancel' ? undefined : 'Medium' })]), { grow: 1 }];
  return vbox({ component, name: 'Alert', w: 280, pad: 20, gap: 12, radius: 16, align: 'center', fill: 'Background/Menu', effects: [blur(40), shadow(12, 40, 0.3)] }, [
    appIcon(56, error ? 'exclamationmark.triangle.fill' : 'antenna.radiowaves.left.and.right'),
    text(title, 'Headline', 'Label/Primary', { w: 240, align: 'CENTER', name: 'Title' }),
    text(message, 'Callout', 'Label/Primary', { w: 240, align: 'CENTER', name: 'Message' }),
    hbox({ name: 'Buttons', w: 240, gap: 8 }, [cancel ? btn(cancel, 'cancel') : null, btn(primary, destructive ? 'destructive' : 'default')]),
  ]);
}
function alertSet() {
  const types = {
    Destructive: { title: 'Unsubscribe from “Planet Money”?', message: 'Its downloaded episodes are deleted. Your listening history stays.', primary: 'Unsubscribe', cancel: 'Cancel', destructive: true },
    Informational: { title: 'Imported 24 podcasts', message: '2 feeds couldn’t be reached. They’ll be tried again at the next refresh.' },
    Error: { title: 'Couldn’t import the file', message: 'The file isn’t an OPML subscription list.', error: true },
  };
  return variants('Alert', Object.entries(types).map(([type, o]) => ({ props: { Type: type }, build: () => alertBox({ ...o, component: true }) })));
}

function emptyView({ sym, title, desc, actions = [], component = false, primary = null, w = 320 }) {
  return vbox({ component, name: 'Empty state', w, gap: 8, align: 'center', pad: [24, 0] }, [
    icon(sym, 40, 'Label/Tertiary', 56),
    text(title, 'Title 2', 'Label/Primary', { weight: 'Bold', w, align: 'CENTER', name: 'Title' }),
    text(desc, 'Body', 'Label/Secondary', { w: w - 20, align: 'CENTER', name: 'Description' }),
    actions.length ? hbox({ gap: 8, pad: [6, 0, 0, 0] }, actions.map((a) => hbox({ h: 24, pad: [0, 12], radius: 12, fill: a === primary ? 'Accent' : 'Control/Background' }, [text(a, 'Body', a === primary ? 'Label/On accent' : 'Label/Primary', { weight: a === primary ? 'Medium' : undefined })]))) : null,
  ]);
}
const EMPTY_TYPES = {
  'No podcasts': { sym: 'antenna.radiowaves.left.and.right', title: 'No Podcasts Yet', desc: 'Add a podcast, or import your subscriptions from AntennaPod or another app as an OPML file.', actions: ['Add Podcast…', 'Import Subscriptions…'], primary: 'Add Podcast…' },
  'Inbox empty': { sym: 'tray', title: 'Inbox Zero', desc: 'New episodes from your podcasts arrive here.' },
  'Queue empty': { sym: 'list.number', title: 'Nothing Queued', desc: 'Add episodes from the Inbox with ⌘↩, or play one to start the queue.' },
  'Queue finished': { sym: 'checkmark.circle', title: 'You’ve Reached the End', desc: 'Every queued episode has played. New ones will arrive in the Inbox.', actions: ['Go to Inbox'] },
  'No results': { sym: 'magnifyingglass', title: 'No Results for “plnet mony”', desc: 'Check the spelling, or paste the podcast’s feed address.' },
  'No matches': { sym: 'magnifyingglass', title: 'No Matches', desc: 'No episode title in the Inbox contains “tariffs”.' },
  'No unplayed': { sym: 'waveform', title: 'No Unplayed Episodes', desc: 'You’ve heard every episode. Choose All to see them again.' },
  'Nothing in progress': { sym: 'waveform', title: 'Nothing in Progress', desc: 'Episodes you’ve started but not finished appear here.' },
  'Offline': { sym: 'globe', title: 'You’re Offline', desc: 'Downloaded episodes still play. Refresh when you’re back online.', actions: ['Show Downloads'] },
  'Directory unreachable': { sym: 'exclamationmark.icloud', title: 'Can’t Reach Apple Podcasts', desc: 'Check your connection, or paste a feed address instead.', actions: ['Try Again'] },
  'No selection': { sym: 'doc.text', title: 'No Episode Selected', desc: 'Select an episode to see its notes and chapters.' },
  'No downloads': { sym: 'arrow.down.circle', title: 'No Downloads', desc: 'Download episodes with ⌘D to play them offline.' },
  'No favorites': { sym: 'star', title: 'No Favorites', desc: 'Star episodes you want to keep. Favorites are never cleaned up.' },
  'No history': { sym: 'clock.arrow.circlepath', title: 'No History', desc: 'Episodes you play appear here, newest first.' },
};
function emptyStateSet() {
  return variants('Empty state', Object.entries(EMPTY_TYPES).map(([type, o]) => ({ props: { Type: type }, build: () => emptyView({ ...o, component: true }) })), { cols: 4, gapX: 32, fill: 'Background/Content' });
}

function bannerSet() {
  const types = {
    Error: ['exclamationmark.triangle.fill', 'Status/Error', 'Status/Error subtle', '2 podcasts couldn’t refresh', 'Planet Money and Syntax didn’t respond.', 'Try Again'],
    Warning: ['exclamationmark.triangle.fill', 'Status/Warning', 'Status/Warning subtle', 'Downloads are paused', 'Your disk is almost full. Delete played episodes to make room.', 'Clean Up…'],
    Info: ['info.circle', 'Accent', 'Status/Info subtle', '20 new episodes', 'Your podcasts were refreshed while the Mac was asleep.', 'Show'],
  };
  const list = Object.entries(types).map(([type, [sym, fg, bg, title, msg, action]]) => ({ props: { Type: type }, build: () =>
    hbox({ component: true, w: 720, pad: [10, 12], gap: 10, radius: 10, fill: bg }, [
      icon(sym, 14, fg, 18),
      [vbox({ gap: 1 }, [text(title, 'Body Emphasized', 'Label/Primary', { name: 'Title' }), text(msg, 'Callout', 'Label/Secondary', { name: 'Message' })]), { grow: 1 }],
      hbox({ name: 'Action button', h: 22, pad: [0, 10], radius: 11, fill: 'Control/Background' }, [text(action, 'Callout', 'Label/Primary', { name: 'Action' })]),
      icon('xmark', 10, 'Label/Secondary', 18),
    ]) }));
  return variants('Banner', list, { cols: 1, gapY: 12, fill: 'Background/Content' });
}

function windowControlsSet() {
  const list = ['Active', 'Inactive', 'Hover'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, gap: 8 }, ['Close', 'Minimize', 'Zoom'].map((b) => {
      const c = box({ name: b, w: 12, h: 12, radius: 6, fill: state === 'Inactive' ? 'Window/Inactive' : 'Window/' + b, dir: 'h', justify: 'center', align: 'center' });
      if (state === 'Hover') add(c, icon({ Close: 'xmark', Minimize: 'minus', Zoom: 'plus' }[b], 6, 'Label/Secondary', 8));
      return c;
    })) }));
  return variants('Window controls', list);
}

function glassGroup(items) {
  return hbox({ name: 'Glass group', h: 36, pad: [0, 4], gap: 2, radius: 18, fill: 'Background/Glass', effects: [blur(20), shadow(1, 6, 0.12)] },
    items.map((it) => hbox({ w: 32, h: 32, justify: 'center', radius: 16, fill: it.on ? 'Accent subtle' : null, opacity: it.disabled ? 0.35 : 1 }, [it.spinner ? spinner(14, 'Label/Primary') : icon(it.sym, 15, it.on ? 'Accent' : 'Label/Primary', 20)])));
}
function toolbarBar({ title = 'Inbox', subtitle = '20 episodes', state = 'Default', width = 660, component = false, inspector = false }) {
  const refreshing = state === 'Refreshing';
  const search = state === 'Search';
  return hbox({ component, name: 'Toolbar', w: width, h: 52, pad: [0, 12, 0, 20], gap: 10 }, [
    [vbox({ gap: 0 }, [
      text(title, 'Headline', 'Label/Primary', { name: 'Title' }),
      refreshing ? hbox({ gap: 4 }, [text('Updating 12 of 40…', 'Subheadline', 'Label/Secondary', { name: 'Subtitle' })]) : text(subtitle, 'Subheadline', 'Label/Secondary', { name: 'Subtitle' }),
    ]), { grow: 1 }],
    state === 'With sort' || state === 'Locked' ? glassGroup([{ sym: 'arrow.up.arrow.down', disabled: state === 'Locked' }, { sym: state === 'Locked' ? 'lock.fill' : 'lock.open', on: state === 'Locked' }]) : null,
    search ? hbox({ name: 'Search', w: 220, h: 32, pad: [0, 10], gap: 6, radius: 16, fill: 'Background/Glass', effects: [blur(20), shadow(1, 6, 0.12)], ...focusRing() }, [icon('magnifyingglass', 12, 'Label/Secondary', 16), text('price', 'Body', 'Label/Primary'), spacer(), icon('xmark.circle.fill', 12, 'Label/Tertiary', 16)])
      : glassGroup([{ sym: 'magnifyingglass' }]),
    glassGroup([{ sym: 'arrow.clockwise', spinner: refreshing }, { sym: 'plus' }, { sym: 'sidebar.trailing', on: inspector }]),
  ]);
}
// When the toolbar runs out of room, low-priority items move into the » overflow menu, as NSToolbar does. Search and Add stay.
function toolbarOverflow({ title = 'Queue', subtitle = '8 episodes · 4 h 12 min', width = 380, padLeft = 20 } = {}) {
  return hbox({ name: 'Toolbar', w: width, h: 52, pad: [0, 12, 0, padLeft], gap: 10 }, [
    [vbox({ gap: 0 }, [text(title, 'Headline', 'Label/Primary', { name: 'Title', truncate: Math.max(60, width - padLeft - 12 - 126) }), text(subtitle, 'Subheadline', 'Label/Secondary', { name: 'Subtitle', truncate: Math.max(60, width - padLeft - 12 - 126) })]), { grow: 1 }],
    glassGroup([{ sym: 'magnifyingglass' }]),
    glassGroup([{ sym: 'plus' }, { sym: 'chevron.right.2' }]),
  ]);
}
function toolbarSet() {
  const list = ['Default', 'With sort', 'Locked', 'Refreshing', 'Search'].map((state) => ({ props: { State: state }, build: () =>
    toolbarBar({ state, component: true, title: state === 'With sort' || state === 'Locked' ? 'Queue' : 'Inbox', subtitle: state === 'With sort' || state === 'Locked' ? '8 episodes · 4 h 12 min' : '20 episodes' }) }));
  return variants('Toolbar', list, { cols: 1, fill: 'Background/Content' });
}

function formSet(switchS, popupS, stepperS) {
  const row = (label, control, last) => vbox({ name: 'Row', w: 520 }, [
    hbox({ w: 520, h: 40, pad: [0, 12], justify: 'between' }, [text(label, 'Body', 'Label/Primary', { name: 'Label' }), control]),
    last ? null : hbox({ w: 520, pad: [0, 12] }, [[rect(496, 1, 'Separator'), { fillW: true }]]),
  ]);
  const list = [{ props: { Type: 'Group' }, build: () =>
    vbox({ component: true, gap: 6 }, [
      text('Downloads', 'Subheadline', 'Label/Secondary', { weight: 'Bold', name: 'Section title' }),
      vbox({ name: 'Group', w: 520, radius: 10, fill: 'Fill/Quaternary', stroke: 'Separator' }, [
        row('Download new episodes', inst(switchS, { Size: 'Small', Value: 'On', State: 'Default' })),
        row('Delete after playing', inst(switchS, { Size: 'Small', Value: 'Off', State: 'Default' })),
        row('Keep at most', inst(stepperS, { State: 'Default' })),
        row('New episodes go to', inst(popupS, { Type: 'Pop-up', State: 'Default' }), true),
      ]),
      text('Favorites and queued episodes are never deleted.', 'Subheadline', 'Label/Secondary', { name: 'Footer' }),
    ]) }];
  return variants('Form group', list, { fill: 'Background/Window' });
}

function keycapSet() {
  const list = ['⌘', '⇧', '⌥', '↩', 'Space'].map((k) => ({ props: { Key: k }, build: () =>
    hbox({ component: true, h: 20, pad: [0, 6], radius: 5, fill: 'Background/Content', stroke: 'Control/Border', effects: [shadow(1, 0, 0.12)], justify: 'center' }, [text(k, 'Callout', 'Label/Secondary', { name: 'Key' })]) }));
  return variants('Key cap', list, { gapX: 12 });
}

const COMPONENT_SETS = {};
function buildComponents(page) {
  const S = COMPONENT_SETS;
  S.button = buttonSet(); S.iconButton = iconButtonSet(); S.toolbarGroup = toolbarGroupSet(); S.segmented = segmentedSet(); S.popup = popupSet();
  S.checkbox = checkboxSet(); S.radio = radioSet(); S.switch = switchSet(); S.stepper = stepperSet(); S.textField = textFieldSet(); S.search = searchFieldSet();
  S.slider = sliderSet(); S.progress = progressSet(); S.download = downloadSet(); S.badge = badgeSet();
  S.sidebarItem = sidebarItemSet(); S.sidebarHeader = sidebarHeaderSet(); S.artwork = artworkSet(); S.episodeRow = episodeRowSet(); S.listHeader = listHeaderSet();
  S.podcastTile = podcastTileSet(); S.searchResult = searchResultSet(); S.downloadRow = downloadRowSet(); S.chapterRow = chapterRowSet(); S.playerBar = playerBarSet();
  S.menuItem = menuItemSet(); S.menu = menuSet(S.menuItem); S.tooltip = tooltipSet(); S.alert = alertSet(); S.empty = emptyStateSet(); S.banner = bannerSet();
  S.windowControls = windowControlsSet(); S.toolbar = toolbarSet(); S.form = formSet(S.switch, S.popup, S.stepper); S.keycap = keycapSet();
  S.skeleton = skeletonSet(); S.loading = loadingViewSet(); S.importRow = importRowSet(); S.settingsTabs = settingsTabsSet(); S.miniPlayer = miniPlayerSet();
  S.notification = notificationSet(); S.dropOverlay = dropOverlaySet(); S.dragPreview = dragPreviewSet(); S.storage = storageMeterSet(); S.popover = popoverSet();

  const sections = [
    componentSection('Button', 'Push buttons in four styles and three sizes. Bordered is the default; Prominent marks the one default action in a view; Borderless sits in lists and bars; Destructive confirms something that deletes. In code: Button with .buttonStyle(.bordered / .borderedProminent / .borderless) and role: .destructive.', S.button,
      ['One Prominent button per view at most: the action Return triggers.', 'Labels are verbs in title case: Subscribe, Add Podcast…, Try Again. An ellipsis means more input follows.', 'Disabled is 40% opacity; prefer explaining why over disabling silently.', 'Focused shows the 3-point focus ring; Pressed darkens the fill.']),
    componentSection('Icon button', 'Symbol-only buttons. Glass is for the toolbar (macOS 26 groups toolbar items into Liquid Glass capsules). Plain is for the player bar and rows. On marks a toggle that is active, like the notes inspector.', S.iconButton,
      ['Always give a text label (VoiceOver) and a help tag.', 'Group related toolbar actions in one capsule; keep at most 3 per group.', 'Hit area stays 28 × 28 or larger even when the glyph is smaller.']),
    componentSection('Toolbar group', 'Related toolbar actions in one glass capsule.', S.toolbarGroup, []),
    componentSection('Segmented control', 'Switches between two to five views or filters of the same content. In code: Picker with .pickerStyle(.segmented).', S.segmented, ['Use nouns or short adjectives; keep segments equal in importance.', 'Not for actions: use buttons for those.']),
    componentSection('Pop-up and pull-down button', 'Pop-up chooses one value from a list and shows it. Pull-down opens a menu of actions or sort orders. In code: Picker (.menu) or Menu.', S.popup, ['Pop-up labels show the current value, not the setting name.']),
    componentSection('Checkbox', 'Turns an option on or off in forms and settings, or shows Mixed for a group. In code: Toggle with .toggleStyle(.checkbox).', S.checkbox, ['Prefer a Switch for a setting that takes effect immediately and stands alone.']),
    componentSection('Radio button', 'Chooses one of two to five options that are all visible. In code: Picker with .pickerStyle(.radioGroup).', S.radio, []),
    componentSection('Switch', 'Turns a setting on or off immediately. Regular in Settings rows, Small inside grouped forms, Mini in dense inspectors.', S.switch, ['The label says what is on, not what the switch does: “Download new episodes”.']),
    componentSection('Stepper', 'Adjusts a number in small steps, paired with an editable field.', S.stepper, []),
    componentSection('Text field', 'Single-line input with a title above. Error shows a red edge and a message that says how to fix it.', S.textField, ['Validate on submit, not on every keystroke.', 'Error text says what to do next, not only what went wrong.']),
    componentSection('Search field', 'Finds podcasts by name or feed address, or filters a list. In code: .searchable or NSSearchField.', S.search, ['Searching shows a small spinner in place of the clear button.', 'Escape clears the field, then leaves it.']),
    componentSection('Slider', 'Chooses a value from a continuous range, such as volume, or from steps, such as playback speed.', S.slider, ['Show the value next to a stepped slider (1.2×).', 'Playback only seeks when the knob is released.']),
    componentSection('Progress', 'Determinate bars for work with a known end, spinners for short waits without one.', S.progress, ['Use a spinner only for waits under a few seconds; show a bar or text for longer work.', 'Indeterminate bars move a segment from side to side.']),
    componentSection('Download button', 'Shows and controls one episode’s download. The ring fills as it downloads; clicking it stops the download.', S.download, ['Failed opens the reason and offers Try Again.', 'Downloaded episodes play offline; the symbol stays secondary, not accent.']),
    componentSection('Badge', 'Small counts and statuses. Counts sit in the sidebar; status badges sit in rows and notes.', S.badge, ['Never use a badge for something that needs action; use a banner instead.']),
    componentSection('Sidebar item and header', 'Places (Inbox, Queue, Episodes, Downloads) and podcasts. Selected is the accent when the sidebar has focus, gray when it doesn’t. Drop target shows where a dragged OPML file or episode will land.', S.sidebarItem,
      ['Place symbols are accent-colored; podcast rows show 20-point artwork.', 'Counts are unplayed (Inbox) or queued (Queue) episodes; hide zero.', 'A podcast whose refresh failed shows the warning symbol; its error is in the podcast view.']),
    componentSection('Sidebar header', 'Section title in the sidebar. Hover reveals the collapse chevron.', S.sidebarHeader, []),
    componentSection('Artwork', 'Podcast and episode artwork in five sizes. The radius is one eighth of the size. Placeholder shows while there is no image; Loading while it downloads.', S.artwork, ['Never stretch artwork; fill the square and clip.', 'Artwork is decorative for VoiceOver; the title carries the meaning.']),
    componentSection('Episode row', 'The core list row, used in the Inbox, Queue, All Episodes, Favorites, History and podcast views. A blue dot and bold title mark unplayed episodes; the current episode shows a waveform and an accent pause button, while its title keeps the label color.', S.episodeRow,
      ['Artwork hides in a single podcast’s list, where it would repeat.', 'The status area shows, in order: download state, favorite, queued, then time left or played.', 'A yellow star marks a favorite; clicking it unmarks the episode. Mark one from the menus or with ⇧⌘F.', 'Every state is spoken: “Unplayed, 32 minutes, favorite, in the queue, downloaded.”', 'Selection follows the list focus: accent when focused, gray when not.'], { stack: true }),
    componentSection('List section header', 'Groups rows by date in long lists. Sticky headers use the bar material while content scrolls under them.', S.listHeader, []),
    componentSection('Podcast tile', 'Grid item in the Subscriptions view.', S.podcastTile, ['The subtitle shows new episodes, or the refresh error.']),
    componentSection('Search result row', 'A podcast found in the directory, with its subscribe action.', S.searchResult, []),
    componentSection('Download row', 'One item in the Downloads view, with its progress and the one action that fits its state.', S.downloadRow, []),
    componentSection('Chapter row', 'One chapter in the inspector. Clicking it plays from that time.', S.chapterRow, []),
    componentSection('Player bar', 'Along the bottom of the content area while an episode is loaded. Scrubbing shows the knob; Buffering replaces the remaining time with a spinner; Error says what failed and offers to try again.', S.playerBar,
      ['Times use monospaced digits.', 'Play/Pause is the largest control and answers to Space anywhere in the window.', 'Speed shows its value; AirPlay uses the system route picker.'], { stack: true }),
    componentSection('Menu item', 'Rows of menus and context menus. Shortcuts align right in Label/Secondary.', S.menuItem, []),
    componentSection('Menu', 'An episode’s context menu, built from Menu item instances. The same commands appear in the menu bar with the same shortcuts.', S.menu, ['Group commands by kind: play, state, download, info.', 'Every context-menu command also exists in the main menu.']),
    componentSection('Tooltip', 'A help tag on hover. Describes what a control does, in a sentence fragment.', S.tooltip, []),
    componentSection('Alert', 'Interrupts only for a decision that can’t be undone, or a failure the listener must know about. In code: .alert or .confirmationDialog.', S.alert, ['Title as a question for decisions; the destructive button names the action.', 'Prefer undo over a confirmation where undo is possible (triage actions use ⌘Z).']),
    componentSection('Empty state', 'What a view shows when it has nothing to list. In code: ContentUnavailableView.', S.empty, ['Say what belongs here and how to get it, in one sentence.', 'Offer an action only when there is one obvious next step.']),
    componentSection('Banner', 'Non-blocking news at the top of a list: refresh failures, paused downloads, catch-up after sleep.', S.banner, ['One banner at a time; the newest replaces the older one.', 'Errors stay until dismissed or fixed; information disappears after the next action.']),
    componentSection('Window controls', 'Close, minimize and zoom. Gray in a background window; symbols appear on hover.', S.windowControls, []),
    componentSection('Toolbar', 'The window’s title area: the current place and a summary, then glass groups of actions. In code: .navigationTitle, .navigationSubtitle and .toolbar.', S.toolbar, []),
    componentSection('Form group', 'Settings in a grouped form, built from Switch, Stepper and Pop-up instances. In code: Form with .formStyle(.grouped).', S.form, ['Section title above, explanation below the group.', 'Settings apply immediately; no Save button.']),
    componentSection('Key cap', 'Keyboard shortcuts in help, onboarding and empty states.', S.keycap, []),
    componentSection('Skeleton', 'Placeholder shapes while content loads for the first time: a new podcast’s episodes, the Subscriptions grid, notes.', S.skeleton,
      ['Only on first load. A list that already has content never turns back into skeletons.', 'Skeletons match the size of what replaces them, so nothing jumps.']),
    componentSection('Loading', 'Waits without a known end. Inline next to the thing loading; Centered when a whole view is waiting; Load more at the end of a long list; Progress panel for work with steps, such as an import.', S.loading,
      ['Show a spinner only after half a second, so quick loads don’t flicker.', 'Say what is loading: “Loading Planet Money…”, not “Loading…”.', 'Long work always has a way to stop.']),
    componentSection('Import row', 'One podcast in the import progress list.', S.importRow, []),
    componentSection('Popover', 'Small panels anchored to a control, such as the speed control in the player bar. Closes on click outside or Escape.', S.popover, []),
    componentSection('Settings tabs', 'The Settings window toolbar. Selected tab uses the accent.', S.settingsTabs, ['Settings windows aren’t resizable and remember the last tab.']),
    componentSection('Mini player', 'The panel under the menu bar item. Playback keeps going when the main window is closed.', S.miniPlayer, ['Opens from the menu bar icon; Escape or a click outside closes it.']),
    componentSection('Notification', 'System notifications, sent only when the listener turns them on in Settings.', S.notification, ['Group new episodes into one notification per refresh.']),
    componentSection('Drop overlay', 'Shown over the window while an OPML file is dragged over it.', S.dropOverlay, []),
    componentSection('Drag preview', 'What follows the pointer when episodes are dragged, with a count for more than one.', S.dragPreview, []),
    componentSection('Storage meter', 'How much disk the downloads use, in Settings › Advanced and the Downloads view.', S.storage, []),
  ];
  placePairs(page, sections, { title: 'Components', subtitle: 'Every control and app element with its sizes and states. The light column holds the component sets; the dark column shows instances of the same variants.' });
}
