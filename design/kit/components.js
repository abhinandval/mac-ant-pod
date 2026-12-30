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
    const h = box({ name: mode === 'dark' ? 'Instances' : 'Component set', mode, fill: SET_FILL.get(set.id) || o.bg || 'Background/Window', radius: 12, w: set.width, h: set.height });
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
// Only large buttons are capsules; smaller ones are rounded rectangles.
const buttonRadius = (h) => (h >= 28 ? h / 2 : h >= 24 ? 6 : 5);
function buttonSet() {
  const H = { Small: 20, Regular: 24, Large: 28 };
  const PX = { Small: 10, Regular: 12, Large: 14 };
  const bg = {
    Bordered: { Default: 'Control/Background', Hover: 'Control/Background hover', Pressed: 'Control/Background pressed' },
    Prominent: { Default: 'Accent', Hover: 'Accent', Pressed: 'Accent pressed' },
    Borderless: { Default: null, Hover: 'Fill/Tertiary', Pressed: 'Fill/Secondary' },
    Destructive: { Default: 'Control/Destructive', Hover: 'Control/Destructive', Pressed: 'Control/Destructive' },
  };
  const fg = { Bordered: 'Label/Primary', Prominent: 'Label/On accent', Borderless: 'Label/Secondary', Destructive: 'System/Red' };
  const list = [];
  for (const style of Object.keys(bg)) for (const size of Object.keys(H)) for (const state of STATES) {
    list.push({ props: { Style: style, Size: size, State: state }, build: () => {
      const fillName = bg[style][state] !== undefined ? bg[style][state] : bg[style].Default;
      return hbox({ component: true, h: H[size], pad: [0, PX[size]], gap: 4, radius: buttonRadius(H[size]), fill: fillName, opacity: state === 'Disabled' ? 0.4 : 1, ...(state === 'Focused' ? focusRing() : {}) }, [
        text(style === 'Destructive' ? 'Unsubscribe' : 'Subscribe', size === 'Small' ? 'Subheadline' : 'Body', fg[style], { name: 'Label' }),
      ]);
    } });
  }
  return variants('Button', list, { cols: 5, gapX: 24, gapY: 12 });
}

function iconButtonSet() {
  const list = [];
  for (const style of ['Glass', 'Plain']) for (const state of ['Default', 'Hover', 'Pressed', 'Disabled', 'On', 'Focused']) {
    list.push({ props: { Style: style, State: state }, build: () => {
      const glass = style === 'Glass';
      const size = glass ? 36 : 28;
      const f = { Default: glass ? 'Background/Glass' : null, Hover: glass ? 'Background/Glass' : 'Fill/Tertiary', Pressed: glass ? 'Control/Background pressed' : 'Fill/Secondary', Disabled: glass ? 'Background/Glass' : null, On: glass ? 'Accent' : 'Accent subtle', Focused: glass ? 'Background/Glass' : null }[state];
      return hbox({ component: true, w: size, h: size, radius: glass ? size / 2 : 6, justify: 'center', fill: f, opacity: state === 'Disabled' ? 0.4 : 1, effects: glass ? [blur(20), shadow(1, 6, 0.12)] : undefined, ...(state === 'Focused' ? focusRing() : {}) }, [
        icon('sidebar.trailing', 16, state === 'On' ? (glass ? 'Label/On accent' : 'Accent') : glass ? 'Label/Primary' : 'Label/Secondary', 20),
      ]);
    } });
  }
  return variants('Icon button', list, { cols: 6 });
}

function toolbarGroupSet() {
  const list = ['Default', 'Item disabled'].map((state) => ({ props: { State: state }, build: () =>
    glassGroup([{ sym: 'arrow.clockwise', disabled: state === 'Item disabled' }, { sym: 'plus' }, { sym: 'sidebar.trailing' }], true) }));
  return variants('Toolbar group', list);
}

function segmentedSet() {
  const labels = ['All', 'Unplayed', 'In progress'];
  const list = [];
  for (const state of ['Default', 'Disabled']) for (const sel of [0, 1, 2]) {
    list.push({ props: { Selected: labels[sel], State: state }, build: () =>
      box({ component: true, w: 276, h: 24, radius: 6, fill: 'Control/Background', opacity: state === 'Disabled' ? 0.4 : 1 },
        labels.map((l, i) => [hbox({ name: l, w: 92, h: 24, radius: 6, justify: 'center', fill: i === sel ? 'Accent' : null }, [
          text(l, 'Body', i === sel ? 'Label/On accent' : 'Label/Primary'),
        ]), { abs: [i * 92, 0] }]).concat([1, 2].filter((i) => i !== sel && i - 1 !== sel).map((i) => [rect(1, 14, 'Label/Tertiary', { name: 'Divider' }), { abs: [i * 92, 5] }]))) });
  }
  return variants('Segmented control', list, { cols: 3 });
}

function popupSet() {
  const list = [];
  for (const type of ['Pop-up', 'Pull-down', 'Form']) for (const state of STATES) {
    list.push({ props: { Type: type, State: state }, build: () => {
      const f = { Default: 'Control/Background', Hover: 'Control/Background hover', Pressed: 'Control/Background pressed', Disabled: 'Control/Background', Focused: 'Control/Background' }[state];
      const label = text(type === 'Pull-down' ? 'Sort' : 'Back of the queue', 'Body', 'Label/Primary', { name: 'Label' });
      const ringed = state === 'Focused' ? focusRing() : {};
      // In a grouped form the value is plain text beside a round button.
      if (type === 'Form') return hbox({ component: true, h: 24, gap: 12, pad: [0, 3, 0, 0], opacity: state === 'Disabled' ? 0.4 : 1 }, [
        label, hbox({ name: 'Button', w: 20, h: 20, radius: 10, justify: 'center', fill: f, ...ringed }, [icon('chevron.up.chevron.down', 10, 'Label/Primary', 14)]),
      ]);
      return hbox({ component: true, h: 24, pad: [0, 8, 0, 12], gap: 16, radius: 6, fill: f, opacity: state === 'Disabled' ? 0.4 : 1, ...ringed }, [
        label, icon(type === 'Pop-up' ? 'chevron.up.chevron.down' : 'chevron.down', type === 'Pop-up' ? 11 : 9, 'Label/Primary', 12),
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
      const mark = box({ name: 'Box', w: 16, h: 16, radius: 5.5, fill: on ? (state === 'Pressed' ? 'Accent pressed' : 'Accent') : state === 'Pressed' ? 'Control/Background pressed' : 'Control/Track', dir: 'h', justify: 'center', align: 'center', ...(state === 'Focused' ? focusRing() : {}) },
        on ? [icon(value === 'On' ? 'checkmark' : 'minus', 10, 'Label/On accent', 14)] : []);
      return hbox({ component: true, gap: 5, opacity: state === 'Disabled' ? 0.4 : 1 }, [mark, text('Delete after playing', 'Body', 'Label/Primary', { name: 'Label' })]);
    } });
  }
  return variants('Checkbox', list, { cols: 4 });
}

function radioSet() {
  const list = [];
  for (const value of ['Off', 'On']) for (const state of ['Default', 'Pressed', 'Disabled', 'Focused']) {
    list.push({ props: { Value: value, State: state }, build: () => {
      const on = value === 'On';
      const dot = box({ name: 'Radio', w: 16, h: 16, radius: 8, fill: on ? (state === 'Pressed' ? 'Accent pressed' : 'Accent') : state === 'Pressed' ? 'Control/Background pressed' : 'Control/Track', dir: 'h', justify: 'center', align: 'center', ...(state === 'Focused' ? focusRing() : {}) }, on ? [circle(6, 'Label/On accent')] : []);
      return hbox({ component: true, gap: 5, opacity: state === 'Disabled' ? 0.4 : 1 }, [dot, text('Back of the queue', 'Body', 'Label/Primary', { name: 'Label' })]);
    } });
  }
  return variants('Radio button', list, { cols: 4 });
}

function switchSet() {
  // Track width and height, then the width of the capsule knob, which sits 2 points inside.
  const S = { Regular: [54, 24, 32], Small: [44, 20, 26], Mini: [36, 16, 21] };
  const list = [];
  for (const size of Object.keys(S)) for (const value of ['Off', 'On']) for (const state of ['Default', 'Disabled', 'Focused']) {
    list.push({ props: { Size: size, Value: value, State: state }, build: () => {
      const [w, h, knob] = S[size];
      return box({ component: true, w, h, radius: h / 2, fill: value === 'On' ? 'Accent' : 'Control/Track', opacity: state === 'Disabled' ? 0.4 : 1, ...(state === 'Focused' ? focusRing() : {}) }, [
        [box({ name: 'Knob', w: knob, h: h - 4, radius: (h - 4) / 2, fill: 'Control/Knob', effects: [shadow(1, 3, 0.12)] }), { abs: [value === 'On' ? w - knob - 2 : 2, 2] }],
      ]);
    } });
  }
  return variants('Switch', list, { cols: 6 });
}

function stepperSet() {
  const list = ['Default', 'Disabled', 'Focused'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, gap: 6, opacity: state === 'Disabled' ? 0.4 : 1 }, [
      hbox({ name: 'Field', w: 48, h: 24, pad: [0, 7], radius: 6, fill: 'Background/Field', stroke: 'Control/Border', strokeAlign: 'OUTSIDE', ...(state === 'Focused' ? focusRing() : {}) }, [text('50', 'Body', 'Label/Primary', { name: 'Value' })]),
      vbox({ name: 'Stepper', w: 20, h: 24, radius: 6, fill: 'Control/Track', align: 'center', justify: 'center', gap: 0 }, [icon('chevron.up', 9, 'Label/Primary', 11), rect(14, 1, 'Label/Tertiary', { name: 'Divider' }), icon('chevron.down', 9, 'Label/Primary', 11)]),
    ]) }));
  return variants('Stepper', list);
}

function textFieldSet() {
  const list = ['Empty', 'Filled', 'Focused', 'Disabled', 'Error'].map((state) => ({ props: { State: state }, build: () => {
    const field = hbox({ name: 'Field', w: 260, h: 24, pad: [0, 7], radius: 6, fill: 'Background/Field', stroke: state === 'Error' ? 'Status/Error' : 'Control/Border', strokeAlign: 'OUTSIDE', ...(state === 'Focused' ? focusRing() : {}) }, [
      text(state === 'Empty' || state === 'Disabled' ? 'Feed address' : 'https://feeds.example.com/podcast.xml', 'Body', state === 'Empty' || state === 'Disabled' ? 'Label/Placeholder' : 'Label/Primary', { name: 'Value' }),
    ]);
    return vbox({ component: true, gap: 4, opacity: state === 'Disabled' ? 0.4 : 1 }, [
      text('Feed address', 'Subheadline', 'Label/Secondary', { name: 'Title' }),
      field,
      state === 'Error' ? hbox({ gap: 4 }, [icon('exclamationmark.circle', 10, 'Status/Error', 12), text('That address isn’t a podcast feed.', 'Subheadline', 'Label/Primary')]) : null,
    ]);
  } }));
  return variants('Text field', list, { cols: 3 });
}

function searchField(state, { value = 'planet money', prompt = 'Search Titles', width = 280, component = false } = {}) {
  const empty = state === 'Empty' || state === 'Focused';
  return hbox({ component, name: 'Search', w: width, h: 36, pad: [0, 11], gap: 7, radius: 18, fill: 'Background/Glass', stroke: 'Separator', effects: [blur(20), shadow(1, 6, 0.08)], ...(state === 'Focused' ? focusRing() : {}) }, [
    icon('magnifyingglass', 14, empty ? 'Label/Placeholder' : 'Label/Primary', 15),
    [text(empty ? prompt : value, 'Body', empty ? 'Label/Placeholder' : 'Label/Primary', { name: 'Value' }), { grow: 1 }],
    state === 'Filled' ? icon('xmark.circle.fill', 13, 'Label/Secondary', 16) : state === 'Searching' ? spinner(16) : null,
  ]);
}
function searchFieldSet() {
  return variants('Search field', ['Empty', 'Focused', 'Filled', 'Searching'].map((state) => ({ props: { State: state }, build: () => searchField(state, { component: true }) })));
}

function spinner(d = 16, color = 'Label/Secondary') {
  const f = box({ name: 'Spinner', w: d, h: d });
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const at = (r) => `${(d / 2 + r * Math.cos(a)).toFixed(2)} ${(d / 2 + r * Math.sin(a)).toFixed(2)}`;
    return `<path d="M${at(d * 0.24)} L${at(d * 0.43)}" stroke="#000" stroke-width="${(d * 0.11).toFixed(2)}" stroke-linecap="round" fill="none"/>`;
  });
  const g = figma.createNodeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="${d}" viewBox="0 0 ${d} ${d}">${spokes.join('')}</svg>`);
  g.fills = [];
  g.findAll((n) => n.type === 'VECTOR').forEach((v, i) => { v.strokes = fill(color); v.opacity = 0.25 + (i / 8) * 0.75; });
  f.appendChild(g);
  g.x = 0; g.y = 0;
  return f;
}

// Regular is the default; Mini is the player bar's scrubber.
const SLIDER = { Regular: { track: 6, knob: [20, 16] }, Mini: { track: 4, knob: [16, 12] } };
function slider(width, value, { size = 'Regular', disabled = false, dragging = false, focused = false, component = false, h } = {}) {
  const { track, knob: [kw, kh] } = SLIDER[size];
  const x = Math.round((width - kw) * value);
  const f = box({ component, name: 'Slider', w: width, h: h || kh, opacity: disabled ? 0.4 : 1 });
  add(f, [rect(width, track, 'Control/Track', { radius: track / 2, name: 'Track' }), { abs: [0, (kh - track) / 2] }]);
  add(f, [rect(x + kw / 2, track, 'Accent', { radius: track / 2, name: 'Value' }), { abs: [0, (kh - track) / 2] }]);
  add(f, [box({ name: 'Knob', w: kw, h: kh, radius: kh / 2, fill: 'Control/Knob', effects: [shadow(1, dragging ? 8 : 5, dragging ? 0.3 : 0.18)], ...(focused ? focusRing() : {}) }), { abs: [x, 0] }]);
  return f;
}
function sliderSet() {
  const list = [];
  for (const type of ['Continuous', 'Ticks', 'Mini']) for (const state of ['Default', 'Dragging', 'Disabled', 'Focused']) {
    list.push({ props: { Type: type, State: state }, build: () => {
      const W = 220;
      const f = slider(W, 0.4, { size: type === 'Mini' ? 'Mini' : 'Regular', disabled: state === 'Disabled', dragging: state === 'Dragging', focused: state === 'Focused', component: true, h: type === 'Ticks' ? 18 : undefined });
      if (type === 'Ticks') for (let i = 0; i <= 5; i++) if (i !== 2) add(f, [circle(2, 'Label/Tertiary', { name: 'Tick' }), { abs: [9 + 40 * i, 14] }]);
      return f;
    } });
  }
  return variants('Slider', list, { cols: 4 });
}

// Regular bars are 8 points tall; the small ones inside rows are 6.
function progressBar(width, value, { h = 8, color = 'Accent', track = 'Control/Track', component = false } = {}) {
  return box({ component, name: 'Progress', w: width, h, radius: h / 2, fill: track, clip: true }, value > 0 ? [[rect(Math.max(h, Math.round(width * value)), h, color, { radius: h / 2, name: 'Value' }), { abs: [0, 0] }]] : []);
}
function progressSet() {
  const list = [];
  for (const value of ['0%', '30%', '70%', '100%', 'Indeterminate']) list.push({ props: { Type: 'Bar', Value: value }, build: () => {
    const f = progressBar(200, value === 'Indeterminate' ? 0 : parseInt(value) / 100, { component: true });
    if (value === 'Indeterminate') add(f, [rect(60, 8, 'Accent', { radius: 4, name: 'Moving segment' }), { abs: [70, 0] }]);
    return f;
  } });
  for (const value of ['0%', '30%', '70%', '100%']) list.push({ props: { Type: 'Small bar', Value: value }, build: () => progressBar(60, parseInt(value) / 100, { h: 6, component: true }) });
  for (const size of ['Mini', 'Small', 'Regular']) list.push({ props: { Type: 'Spinner', Value: size }, build: () => {
    const d = { Mini: 10, Small: 16, Regular: 32 }[size];
    const f = box({ component: true, w: d, h: d });
    add(f, spinner(d));
    return f;
  } });
  return variants('Progress', list, { cols: 5 });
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
  const place = type === 'Place';
  const fg = sel ? 'Label/On accent' : 'Label/Primary';
  const rowFill = { Selected: 'Selection/Sidebar', 'Selected unfocused': 'Selection/Sidebar unfocused', 'Drop target': 'Accent subtle' }[state] || null;
  const lead = place ? icon(sym, 17, sel ? 'Label/On accent' : 'Accent', 20) : artImage(20, seed, label);
  const trail = state === 'Error' ? icon('exclamationmark.triangle.fill', 12, sel ? 'Label/On accent' : 'Status/Warning', 14) : state === 'Updating' ? spinner(10)
    : count ? text(count, 'Subheadline', sel ? 'Label/On accent' : 'Label/Secondary', { name: 'Count', weight: sel ? 'Semibold' : undefined }) : null;
  const row = hbox({ name: 'Row', w: 200, h: 32, pad: [0, 10, 0, place ? 9 : 6], gap: place ? 7 : 8, radius: 8, fill: rowFill, ...(state === 'Drop target' ? { stroke: 'Accent', strokeWeight: 2 } : {}) }, [
    lead, [text(title, 'Body', fg, { name: 'Title', truncate: 120, weight: state.startsWith('Selected') ? 'Semibold' : undefined }), { grow: 1 }], trail,
  ]);
  return hbox({ component, name: 'Sidebar item', w: 220, h: 32, pad: [0, 10] }, [row]);
}
function sidebarItemSet() {
  const list = [];
  const states = { Place: ['Default', 'Selected', 'Selected unfocused', 'Drop target'], Podcast: ['Default', 'Selected', 'Selected unfocused', 'Error', 'Updating'] };
  for (const type of Object.keys(states)) for (const state of states[type]) {
    list.push({ props: { Type: type, State: state }, build: () => sidebarRow({ type, state, title: type === 'Place' ? 'Inbox' : 'Planet Money', count: type === 'Place' ? '12' : '3', component: true }) });
  }
  return variants('Sidebar item', list, { cols: 5, fill: 'Background/Sidebar' });
}

function sidebarHeader(title, { hover = false, component = false } = {}) {
  return hbox({ component, name: 'Sidebar header', w: 220, h: 32, pad: [0, 18, 3, 14], justify: 'between', align: 'end' }, [
    text(title, 'Subheadline', 'Label/Sidebar header', { weight: 'Semibold', name: 'Title' }),
    hover ? icon('chevron.down', 9, 'Label/Secondary', 14) : null,
  ]);
}
function sidebarHeaderSet() {
  return variants('Sidebar header', ['Default', 'Hover'].map((state) => ({ props: { State: state }, build: () => sidebarHeader('Podcasts', { hover: state === 'Hover', component: true }) })), { fill: 'Background/Sidebar' });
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
// A status is how far the listener got, the download, or both, such as 'Played, Downloaded'.
const DOWNLOAD_STATUSES = ['Waiting', 'Downloading', 'Paused', 'Downloaded', 'Failed'];
function episodeRow({ state, status, artwork = true, queued = true, favorite = false, label = 'PM', seed = 0, title = 'Why prices feel higher than the numbers say', podcast = 'Planet Money', date = '24 Dec 2026', component = true, width = 760, height = 56, line = true }) {
  const density = rowDensity(width);
  const sel = state === 'Selected';
  const playing = state === 'Now playing';
  const download = DOWNLOAD_STATUSES.find((s) => status.endsWith(s));
  const heard = ['In progress', 'Played'].find((s) => status.startsWith(s)) || 'Unplayed';
  const muted = heard === 'Played';
  const fg = (c) => (sel ? 'Label/On accent' : c);
  const unplayed = heard === 'Unplayed';
  const duration = heard === 'In progress' ? '12 min left' : '32 min';
  const lead = box({ name: 'Indicator', w: 10, h: 10, dir: 'h', justify: 'center', align: 'center' }, [
    playing ? icon('waveform', 9, fg('Accent'), 10) : unplayed ? circle(8, fg('Status/Unplayed')) : null,
  ]);
  const meta = [];
  if (download === 'Waiting') meta.push(icon('arrow.down.circle.dotted', 11, fg('Label/Secondary'), 14));
  if (download === 'Paused') meta.push(hbox({ gap: 6 }, [density === 'Regular' ? progressBar(60, 0.43, { h: 6, color: fg('Label/Tertiary'), track: sel ? 'Fill/On accent' : 'Control/Track' }) : null, text('Paused', 'Subheadline', fg('Label/Secondary'))]));
  if (download === 'Downloading') meta.push(hbox({ gap: 6 }, [progressBar(density === 'Regular' ? 60 : 40, 0.43, { h: 6, color: fg('Accent'), track: sel ? 'Fill/On accent' : 'Control/Track' }), density === 'Regular' ? text('43%', 'Subheadline', fg('Label/Secondary')) : null]));
  if (download === 'Downloaded') meta.push(icon('arrow.down.circle.fill', 11, fg('Label/Secondary'), 14));
  if (download === 'Failed') meta.push(hbox({ gap: 4 }, [icon('exclamationmark.circle', 11, fg('Status/Error'), 14), text(density === 'Regular' ? 'Download failed' : 'Failed', 'Subheadline', fg('Label/Primary'))]));
  // The star shows only on favorites; clicking it unmarks one. Marking is in the menus and ⇧⌘F.
  if (favorite) meta.push(icon('star.fill', 11, fg('Status/Favorite'), 14));
  if (queued && density === 'Regular') meta.push(icon('list.number', 11, fg('Label/Secondary'), 14));
  if (muted) meta.push(icon('checkmark', 11, fg('Label/Secondary'), 14));
  else if (density !== 'Narrow') meta.push(text(duration, 'Subheadline', fg('Label/Secondary'), { name: 'Duration' }));
  const statusBox = hbox({ name: 'Status', gap: 8 }, meta);
  const textW = Math.max(80, width - 20 - 16 - 10 - (artwork ? 48 : 0) - 24 - 24 - (meta.length ? statusBox.width + 8 : 0));
  const shortDate = date.replace(/ \d{4}$/, '');
  const subText = density === 'Narrow' ? `${podcast} · ${shortDate}${muted ? '' : ' · ' + duration}` : `${podcast} · ${date}`;
  const progress = heard === 'In progress' ? progressBar(40, 0.4, { h: 6, color: fg('Accent'), track: sel ? 'Fill/On accent' : 'Control/Track' }) : null;
  const subW = textW - (progress ? 48 : 0);
  const subNode = text(subText, 'Subheadline', fg('Label/Secondary'), { name: 'Subtitle' });
  if (subNode.width > subW) { subNode.textAutoResize = 'NONE'; subNode.resize(subW, subNode.height); subNode.textTruncation = 'ENDING'; subNode.maxLines = 1; }
  const sub = hbox({ gap: 8 }, [subNode, progress]);
  const row = hbox({ name: 'Row', h: height, pad: [0, 10, 0, 6], gap: 8, radius: 8, fill: { Selected: 'Selection/Focused', 'Selected unfocused': 'Selection/Unfocused' }[state] || null }, [
    lead,
    artwork ? artImage(40, seed, label) : null,
    [vbox({ name: 'Text', gap: 2 }, [
      text(title, unplayed || playing ? 'Body Emphasized' : 'Body', fg(muted ? 'Label/Secondary' : 'Label/Primary'), { name: 'Title', truncate: textW }),
      sub,
    ]), { grow: 1 }],
    meta.length ? statusBox : null,
    icon(playing ? 'pause.circle.fill' : 'play.circle', 19, fg(playing ? 'Accent' : 'Label/Secondary'), 24),
  ]);
  const lineX = artwork ? 82 : 34;
  return hbox({ component, name: 'Episode row', w: width, h: height, pad: [0, 10] }, [
    [row, { fillW: true }],
    line && !state.startsWith('Selected') ? [rect(width - lineX - 16, 1, 'Separator', { name: 'Row line' }), { abs: [lineX, height - 1] }] : null,
  ]);
}
// As the system list does: no line under the last row or above a selection, and neighboring selected rows join.
function joinRows(rows) {
  const selected = (r) => !r.findOne((n) => n.name === 'Row line');
  rows.forEach((r, i) => {
    const line = r.findOne((n) => n.name === 'Row line'), next = rows[i + 1];
    if (line && (!next || selected(next))) line.visible = false;
    if (!line && next && selected(next)) {
      const a = r.findOne((n) => n.name === 'Row'), b = next.findOne((n) => n.name === 'Row');
      a.bottomLeftRadius = 0; a.bottomRightRadius = 0; b.topLeftRadius = 0; b.topRightRadius = 0;
    }
  });
  return rows;
}
function episodeRowSet() {
  const list = [];
  const statuses = ['Unplayed', 'In progress', 'Played', 'Waiting', 'Downloading', 'Paused', 'Downloaded', 'Failed', 'In progress, Downloaded', 'Played, Downloaded'];
  for (const pair of [['Default', 'Now playing'], ['Selected', 'Selected unfocused']]) for (const status of statuses) for (const state of pair) {
    list.push({ props: { Status: status, State: state, Favorite: 'No' }, build: () => episodeRow({ state, status }) });
  }
  for (const status of ['Unplayed', 'Played']) for (const state of ['Default', 'Selected']) {
    list.push({ props: { Status: status, State: state, Favorite: 'Yes' }, build: () => episodeRow({ state, status, favorite: true }) });
  }
  return variants('Episode row', list, { cols: 1, gapX: 16, gapY: 8, fill: 'Background/Content' });
}

function listHeaderSet() {
  const list = ['Default', 'Sticky'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, w: 760, h: 28, pad: [0, 20], fill: state === 'Sticky' ? 'Background/Bar' : null, effects: state === 'Sticky' ? [blur(20)] : undefined }, [
      text('Today', 'Subheadline', 'Label/Secondary', { weight: 'Bold', name: 'Title' }),
    ]) }));
  return variants('List section header', list, { cols: 1, fill: 'Background/Content' });
}

function podcastTileSet() {
  const list = ['Default', 'Selected', 'Error', 'Updating'].map((state, i) => ({ props: { State: state }, build: () =>
    vbox({ component: true, w: 176, pad: 8, gap: 6, radius: 12, fill: state === 'Selected' ? 'Selection/Unfocused' : null }, [
      artImage(160, i + 2, ['PM', 'HI', 'SY', 'RL'][i]),
      vbox({ gap: 1 }, [
        hbox({ gap: 4, w: 160 }, [[text(['Planet Money', 'Hidden Brain', 'Syntax', 'Radiolab'][i], 'Body Emphasized', 'Label/Primary', { truncate: 130, name: 'Title' }), { grow: 1 }],
          state === 'Error' ? icon('exclamationmark.triangle.fill', 11, 'Status/Warning', 14) : state === 'Updating' ? spinner(10) : null]),
        text(state === 'Error' ? 'Can’t refresh' : '3 new', 'Subheadline', state === 'Error' ? 'Label/Primary' : 'Label/Secondary', { name: 'Subtitle' }),
      ]),
    ]) }));
  return variants('Podcast tile', list, { fill: 'Background/Content' });
}

function searchRow({ state, title = 'Hidden Brain', author = 'Hidden Brain, Shankar Vedantam', seed = 3, label = 'HB', component = false, width = 460 }) {
  const sel = state === 'Selected';
  return hbox({ component, name: 'Search result', w: width, h: 48, pad: [0, 10, 0, 6], gap: 10, fill: sel ? 'Selection/Focused' : null }, [
    artImage(40, seed, label),
    [vbox({ gap: 2 }, [text(title, 'Body Emphasized', sel ? 'Label/On accent' : 'Label/Primary', { name: 'Title' }), text(author, 'Subheadline', sel ? 'Label/On accent' : 'Label/Secondary', { name: 'Author' })]), { grow: 1 }],
    state === 'Subscribing' ? hbox({ gap: 6 }, [spinner(10), text('Subscribing…', 'Subheadline', 'Label/Secondary')])
      : state === 'Subscribed' ? hbox({ gap: 8 }, [icon('checkmark', 10, 'Label/Secondary', 12), text('Subscribed', 'Subheadline', 'Label/Secondary')])
      : hbox({ h: 20, pad: [0, 10], radius: 5, fill: sel ? 'Fill/On accent' : 'Control/Background' }, [text('Subscribe', 'Subheadline', 'Label/Primary')]),
  ]);
}
function searchResultSet() {
  const list = ['Default', 'Subscribing', 'Subscribed', 'Selected'].map((state) => ({ props: { State: state }, build: () => searchRow({ state, component: true }) }));
  return variants('Search result row', list, { cols: 2, fill: 'Background/Content' });
}

// What each state says and the actions it offers. Regular width adds the time left.
const DOWNLOAD_STATES = {
  Downloading: ['12.4 of 48 MB', 0.26, ['pause.fill']], Waiting: ['Waiting…', 0, ['xmark']], 'No connection': ['Waiting for a connection…', 0, ['xmark']],
  Paused: ['Paused · 12.4 of 48 MB', 0.26, ['arrow.down.circle']], Failed: ['The server didn’t respond.', 0, ['arrow.clockwise']], Downloaded: ['48 MB · Downloaded today', 1, ['trash', 'play.circle']],
};
// Shares its frame with the episode row, so artwork, titles and lines sit in the same place in every list.
function downloadRow({ state = 'Default', status, title = 'Syntax: Episode 900', seed = 4, label = 'SY', width = 760, detail = DOWNLOAD_STATES[status][0], component = false }) {
  const density = rowDensity(width);
  const sel = state === 'Selected';
  const playing = state === 'Now playing';
  const fg = (c) => (sel ? 'Label/On accent' : c);
  const [, value, actions] = DOWNLOAD_STATES[status];
  const actionsW = actions.length * 32;
  const textW = width - 20 - 16 - 18 - 48 - actionsW;
  const bar = value > 0 && value < 1 ? progressBar({ Regular: 160, Compact: 80, Narrow: 40 }[density], value, { h: 6, color: fg(status === 'Paused' ? 'Label/Tertiary' : 'Accent'), track: sel ? 'Fill/On accent' : 'Control/Track' }) : null;
  const words = detail + (status === 'Downloading' && density !== 'Narrow' ? ' · 1 min left' : '');
  const row = hbox({ name: 'Row', h: 56, pad: [0, 10, 0, 6], gap: 8, radius: 8, fill: { Selected: 'Selection/Focused', 'Selected unfocused': 'Selection/Unfocused' }[state] || null }, [
    box({ name: 'Indicator', w: 10, h: 10, dir: 'h', justify: 'center', align: 'center' }, [playing ? icon('waveform', 9, 'Accent', 10) : circle(8, fg('Status/Unplayed'))]),
    artImage(40, seed, label),
    [vbox({ name: 'Text', gap: 2 }, [
      text(title, 'Body Emphasized', fg('Label/Primary'), { name: 'Title', truncate: textW }),
      hbox({ gap: 8 }, [
        bar,
        status === 'Failed' ? icon('exclamationmark.circle', 11, fg('Status/Error'), 14) : null,
        text(words, 'Subheadline', fg(status === 'Failed' ? 'Label/Primary' : 'Label/Secondary'), { name: 'Detail' }),
      ]),
    ]), { grow: 1 }],
    ...actions.map((a) => (a === 'play.circle' ? icon(playing ? 'pause.circle.fill' : a, 19, fg(playing ? 'Accent' : 'Label/Secondary'), 24) : icon(a, 13, fg('Label/Secondary'), 24))),
  ]);
  return hbox({ component, name: 'Download row', w: width, h: 56, pad: [0, 10] }, [
    [row, { fillW: true }],
    state.startsWith('Selected') ? null : [rect(width - 98, 1, 'Separator', { name: 'Row line' }), { abs: [82, 55] }],
  ]);
}
function downloadRowSet() {
  const list = [];
  for (const state of ['Default', 'Selected', 'Selected unfocused']) for (const status of Object.keys(DOWNLOAD_STATES)) {
    list.push({ props: { Status: status, State: state }, build: () => downloadRow({ status, state, component: true }) });
  }
  list.push({ props: { Status: 'Downloaded', State: 'Now playing' }, build: () => downloadRow({ status: 'Downloaded', state: 'Now playing', component: true }) });
  return variants('Download row', list, { cols: 1, gapY: 8, fill: 'Background/Content' });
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
  const ctl = (name, pt, color = 'Label/Secondary', w = 28) => hbox({ w, h: 28, justify: 'center' }, [icon(name, pt, color, w)]);
  const scrub = () => hbox({ name: 'Scrubber', gap: 8 }, [
    text('12:04', 'Caption 1', 'Label/Secondary', { name: 'Elapsed' }),
    slider(trackW, 0.32, { size: 'Mini', disabled: state === 'Loading', dragging: state === 'Scrubbing' }),
    buffering || reconnecting ? spinner(10) : text('-25:31', 'Caption 1', 'Label/Secondary', { name: 'Remaining' }),
  ]);
  return hbox({ component, name: 'Player bar', w: width, h: 60, pad: [0, 14], gap: 14, fill: 'Background/Bar', effects: [blur(30)] }, [
    [rect(width, 1, 'Separator', { name: 'Top separator' }), { abs: [0, 0] }],
    density === 'Narrow' ? null : artImage(44, 0),
    hbox({ name: 'Controls', gap: 6 }, [skips ? ctl('gobackward.15', 15) : null, (state === 'Loading' ? hbox({ w: 32, h: 28, justify: 'center' }, [spinner(16)]) : ctl(playingLike ? 'pause.fill' : 'play.fill', 20, err ? 'Label/Tertiary' : 'Label/Secondary', 32)), skips ? ctl('goforward.30', 15) : null]),
    [vbox({ name: 'Now playing', gap: 1 }, [
      text('Why prices feel higher than the numbers say', 'Body', 'Label/Primary', { truncate: trackW + 80, name: 'Title' }),
      err ? hbox({ gap: 4 }, [icon('exclamationmark.circle', 10, 'Status/Error', 12), text('Can’t play this episode. The server didn’t respond.', 'Subheadline', 'Label/Primary')])
        : reconnecting ? hbox({ gap: 4 }, [icon('arrow.triangle.2.circlepath', 10, 'Status/Warning', 12), text('Connection lost. Reconnecting… your place is kept.', 'Subheadline', 'Label/Primary')])
        : text(state === 'Loading' ? 'Planet Money · Loading…' : 'Planet Money', 'Subheadline', 'Label/Secondary', { name: 'Podcast' }),
      err ? null : scrub(),
    ]), { grow: 1 }],
    err ? pill('Try Again') : null,
    density === 'Narrow' ? null : hbox({ name: 'Speed', h: 24, pad: [0, 8, 0, 12], gap: 16, radius: 6, fill: 'Control/Background' }, [text('1.2×', 'Body'), icon('chevron.down', 9, 'Label/Primary', 12)]),
    density !== 'Regular' ? ctl('ellipsis.circle', 15, 'Label/Secondary') : state === 'Sleep timer' ? hbox({ name: 'Sleep timer', h: 24, pad: [0, 8], gap: 4, radius: 6, fill: 'Accent subtle' }, [icon('timer', 11, 'Accent', 14), text('14:59', 'Callout', 'Label/Primary', { weight: 'Medium' })]) : ctl('moon.zzz', 14, 'Label/Secondary'),
    ctl('airplayaudio', 15, 'Label/Secondary'),
  ]);
}
function playerBarSet() {
  const list = ['Loading', 'Playing', 'Paused', 'Buffering', 'Scrubbing', 'Reconnecting', 'Sleep timer', 'Error'].map((state) => ({ props: { State: state }, build: () => playerBar({ state }) }));
  return variants('Player bar', list, { cols: 1, gapY: 16, fill: 'Background/Content' });
}

function menuItemSet() {
  const list = [];
  // Room for a checkmark is there only in menus where an item can have one.
  for (const room of ['Yes', 'No']) for (const type of ['Plain', 'Checked', 'Submenu', 'Destructive']) for (const state of ['Default', 'Highlighted', 'Disabled']) {
    if (type === 'Checked' && room === 'No') continue;
    list.push({ props: { Type: type, State: state, 'Checkmark room': room }, build: () => {
      const hi = state === 'Highlighted';
      const fg = hi ? 'Label/On accent' : type === 'Destructive' ? 'System/Red' : 'Label/Primary';
      const labels = { Plain: ['Mark as Played', '⇧⌘U'], Checked: ['Back of the Queue', ''], Submenu: ['Speed', ''], Destructive: ['Unsubscribe…', ''] }[type];
      return hbox({ component: true, w: 240, h: 24, pad: [0, 10, 0, room === 'Yes' ? 6 : 11], gap: 4, radius: 6, fill: hi ? 'Accent' : null, opacity: state === 'Disabled' ? 0.35 : 1 }, [
        room === 'No' ? null : box({ name: 'Check', w: 14, h: 14, dir: 'h', justify: 'center', align: 'center' }, type === 'Checked' ? [icon('checkmark', 9, fg, 12)] : []),
        [text(labels[0], 'Body', fg, { name: 'Label' }), { grow: 1 }],
        type === 'Submenu' ? icon('chevron.right', 9, hi ? 'Label/On accent' : 'Label/Secondary', 12) : text(labels[1], 'Body', hi ? 'Label/On accent' : 'Label/Secondary', { name: 'Shortcut' }),
      ].filter(Boolean));
    } });
  }
  return variants('Menu item', list, { cols: 3, fill: 'Background/Menu' });
}

function menuSet(itemSet) {
  const sep = () => hbox({ name: 'Separator', w: 240, h: 11, pad: [0, 11] }, [[rect(218, 1, 'Separator'), { fillW: true }]]);
  const item = (label, state = 'Default', type = 'Plain') => ({ label, state, type });
  // As the system does: as wide as the longest label, and room for checkmarks only when an item has one.
  const menu = (items) => {
    const rows = items.filter((i) => i.label);
    const checks = rows.some((r) => r.type === 'Checked');
    const labelWidth = (label) => { const t = text(label, 'Body'); const w = t.width; t.remove(); return w; };
    const w = Math.ceil(Math.max(...rows.map((r) => labelWidth(r.label)))) + (checks ? 36 : 23);
    return vbox({ component: true, pad: 5, radius: 12, fill: 'Background/Menu', stroke: 'Separator', effects: [blur(30), shadow(8, 24, 0.2)] }, items.map((i) => {
      const node = i.label ? inst(itemSet, { Type: i.type, State: i.state, 'Checkmark room': checks ? 'Yes' : 'No' }) : i;
      if (i.label) {
        node.findOne((n) => n.name === 'Label').characters = i.label;
        const s = node.findOne((n) => n.name === 'Shortcut'); if (s) s.visible = false;
      }
      node.resize(w, node.height);
      return node;
    }));
  };
  const list = [
    { props: { Context: 'Episode' }, build: () => menu([
      item('Play'), item('Play Next', 'Highlighted'), item('Add to Queue'), sep(),
      item('Mark as Played'), item('Remove from Inbox'), item('Favorite'), sep(),
      item('Download'), sep(),
      item('Show Notes'), item('Copy Link'),
    ]) },
    { props: { Context: 'Several episodes' }, build: () => menu([
      item('Play Next', 'Highlighted'), item('Add to Queue'), sep(),
      item('Mark as Played'), item('Remove from Inbox'), item('Favorite'), sep(),
      item('Download'),
    ]) },
    { props: { Context: 'Queue episode' }, build: () => menu([
      item('Play'), item('Play Next'), sep(),
      item('Move Up', 'Highlighted'), item('Move Down'), sep(),
      item('Mark as Played'), item('Remove from Queue'), item('Favorite'), sep(),
      item('Download'), sep(),
      item('Show Notes'), item('Copy Link'),
    ]) },
    // The download commands follow its state; the rest of the menu stays as in Episode.
    ...[['Downloading', ['Pause Download', 'Cancel Download']], ['Paused', ['Resume Download', 'Cancel Download']], ['Failed', ['Try Download Again', 'Remove Download']], ['Downloaded', ['Remove Download']]].map(([status, commands]) => ({ props: { Context: `${status} episode` }, build: () => menu([
      item('Play', 'Highlighted'), item('Play Next'), item('Add to Queue'), sep(),
      item('Mark as Played'), item('Favorite'), sep(),
      ...commands.map((c) => item(c)), sep(),
      item('Show Notes'), item('Copy Link'),
    ]) })),
    { props: { Context: 'Speed' }, build: () => menu(['0.8×', '1×', '1.2×', '1.5×', '1.75×', '2×'].map((v) => item(v, v === '1.5×' ? 'Highlighted' : 'Default', v === '1.2×' ? 'Checked' : 'Plain')).concat([sep(), item('Use for This Podcast')])) },
    { props: { Context: 'Sleep timer' }, build: () => menu([item('Off', 'Default', 'Checked'), sep(), ...['In 5 Minutes', 'In 15 Minutes', 'In 30 Minutes', 'In 45 Minutes', 'In 1 Hour'].map((v) => item(v, v === 'In 15 Minutes' ? 'Highlighted' : 'Default')), item('At End of Episode')]) },
    { props: { Context: 'Sort' }, build: () => menu([item('Manual Order', 'Default', 'Checked'), sep(), item('Newest First', 'Highlighted'), item('Oldest First'), item('Shortest First'), item('Podcast Name'), sep(), item('Lock Queue')]) },
    { props: { Context: 'Podcast' }, build: () => menu([item('Refresh'), item('Mark All as Played'), sep(), item('Podcast Settings…'), item('Copy Feed Address'), sep(), item('Unsubscribe…', 'Default', 'Destructive')]) },
  ];
  return variants('Menu', list, { cols: 3, gapX: 32 });
}

function tooltipSet() {
  return variants('Tooltip', [{ props: { Type: 'Default' }, build: () =>
    hbox({ component: true, pad: [3, 7], radius: 5, fill: 'Background/Tooltip', stroke: 'Separator', effects: [shadow(2, 6, 0.15)] }, [text('Check all podcasts for new episodes', 'Callout', 'Label/Primary', { name: 'Label' })]) }]);
}

function appIcon(size, sym = 'antenna.radiowaves.left.and.right') {
  return box({ name: 'App icon', w: size, h: size, radius: Math.round(size * 0.23), fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: rgba('5E5CE6') }, { position: 1, color: rgba('BF5AF2') }] }] }, [[icon(sym, Math.round(size * 0.46), 'Label/On accent', size), { abs: [0, 0] }]]);
}
// As macOS 27 lays alerts out: no icon, and text that wraps aligns to the leading edge.
function alertBox({ title, message, primary = 'OK', cancel = null, destructive = false, component = false }) {
  const btn = (label, kind) => [hbox({ h: 28, radius: 14, justify: 'center', fill: { default: 'Accent', destructive: 'Control/Destructive', cancel: 'Control/Background' }[kind] }, [text(label, 'Body', { default: 'Label/On accent', destructive: 'System/Red', cancel: 'Label/Primary' }[kind])]), { grow: 1 }];
  const titleText = text(title, 'Headline', 'Label/Primary', { name: 'Title' });
  const messageText = text(message, 'Body', 'Label/Primary', { name: 'Message' });
  const align = titleText.width > 220 || messageText.width > 220 ? 'LEFT' : 'CENTER';
  for (const t of [titleText, messageText]) { t.resize(220, t.height); t.textAutoResize = 'HEIGHT'; t.textAlignHorizontal = align; }
  return vbox({ component, name: 'Alert', w: 260, pad: [20, 16, 16, 16], gap: 16, radius: 26, fill: 'Background/Menu', stroke: 'Separator', effects: [blur(40), shadow(12, 40, 0.3)] }, [
    vbox({ name: 'Text', gap: 10, pad: [0, 4] }, [titleText, messageText]),
    hbox({ name: 'Buttons', w: 228, gap: 8 }, [cancel ? btn(cancel, 'cancel') : null, btn(primary, destructive ? 'destructive' : 'default')]),
  ]);
}
function alertSet() {
  const types = {
    Destructive: { title: 'Unsubscribe from “Planet Money”?', message: 'Its episodes, 4 downloads and your listening progress will be removed from this Mac.', primary: 'Unsubscribe', cancel: 'Cancel', destructive: true },
    Informational: { title: 'Imported 24 podcasts', message: '2 feeds couldn’t be reached. They’ll be tried again at the next refresh.' },
    Error: { title: 'Couldn’t import the file', message: 'The file isn’t an OPML subscription list.' },
  };
  return variants('Alert', Object.entries(types).map(([type, o]) => ({ props: { Type: type }, build: () => alertBox({ ...o, component: true }) })));
}

function emptyView({ sym, title, desc, actions = [], component = false, primary = null, w = 320 }) {
  return vbox({ component, name: 'Empty state', w, gap: 8, align: 'center', pad: [24, 0] }, [
    icon(sym, 40, 'Label/Tertiary', 56),
    text(title, 'Title 2', 'Label/Primary', { weight: 'Bold', w, align: 'CENTER', name: 'Title' }),
    text(desc, 'Body', 'Label/Secondary', { w: w - 20, align: 'CENTER', name: 'Description' }),
    actions.length ? hbox({ gap: 8, pad: [6, 0, 0, 0] }, actions.map((a) => pill(a, a === primary ? 'prominent' : 'bordered'))) : null,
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
  return variants('Empty state', Object.entries(EMPTY_TYPES).map(([type, o]) => ({ props: { Type: type }, build: () => emptyView({ ...o, component: true }) })), { cols: 3, gapX: 32, fill: 'Background/Content' });
}

const BANNER_TYPES = {
  Error: ['exclamationmark.triangle.fill', 'Status/Error', 'Status/Error subtle', '2 podcasts couldn’t refresh', 'Planet Money and Syntax didn’t respond.', 'Try Again'],
  Warning: ['exclamationmark.triangle.fill', 'Status/Warning', 'Status/Warning subtle', 'Downloads are paused', 'Your disk is almost full. Delete played episodes to make room.', 'Clean Up…'],
  Info: ['info.circle', 'Accent', 'Status/Info subtle', '20 new episodes', 'Your podcasts were refreshed while the Mac was asleep.', 'Show'],
};
// Below this width the message wraps and the button moves under it.
const BANNER_STACKS_BELOW = 600;
function bannerBox({ type, title, message, action, width, component = false }) {
  const [sym, fg, bg] = BANNER_TYPES[type];
  const stacked = width < BANNER_STACKS_BELOW;
  const button = action ? hbox({ name: 'Action button', h: 20, pad: [0, 10], radius: 5, fill: 'Control/Background' }, [text(action, 'Subheadline', 'Label/Primary', { name: 'Action' })]) : null;
  return hbox({ component, name: 'Banner', w: width, pad: [10, 12], gap: 10, radius: 10, fill: bg, align: stacked ? 'start' : 'center' }, [
    icon(sym, 14, fg, 18),
    [vbox({ gap: stacked ? 6 : 0 }, [
      vbox({ gap: 1 }, [text(title, 'Body Emphasized', 'Label/Primary', { name: 'Title' }), text(message, 'Callout', 'Label/Secondary', { name: 'Message', ...(stacked ? { w: width - 80 } : {}) })]),
      stacked ? button : null,
    ]), { grow: 1 }],
    stacked ? null : button,
    icon('xmark', 10, 'Label/Secondary', 18),
  ]);
}
function bannerSet() {
  const list = Object.entries(BANNER_TYPES).flatMap(([type, [, , , title, message, action]]) => [720, 460].map((width) => ({ props: { Type: type, Layout: width < BANNER_STACKS_BELOW ? 'Stacked' : 'Inline' }, build: () => bannerBox({ type, title, message, action, width, component: true }) })));
  return variants('Banner', list, { cols: 1, gapY: 12, fill: 'Background/Content' });
}

function windowControlsSet() {
  const list = ['Active', 'Inactive', 'Hover'].map((state) => ({ props: { State: state }, build: () =>
    hbox({ component: true, gap: 9 }, ['Close', 'Minimize', 'Zoom'].map((b) => {
      const c = box({ name: b, w: 14, h: 14, radius: 7, fill: state === 'Inactive' ? 'Window/Inactive' : 'Window/' + b, dir: 'h', justify: 'center', align: 'center' });
      if (state === 'Hover') add(c, icon({ Close: 'xmark', Minimize: 'minus', Zoom: 'plus' }[b], 6, 'Label/Secondary', 8));
      return c;
    })) }));
  return variants('Window controls', list);
}

// Toolbar items in one glass capsule. An item that is on fills with the accent; a menu shows its chevron.
function glassGroup(items, component = false) {
  const single = items.length === 1;
  return hbox({ component, name: 'Glass group', h: 36, w: single && !items[0].menu ? 36 : undefined, justify: 'center', pad: [0, single ? 0 : 4], gap: 1, radius: 18, fill: 'Background/Glass', stroke: 'Separator', effects: [blur(20), shadow(1, 6, 0.08)] },
    items.map((it) => hbox({ w: it.menu ? 49 : 35, h: 36, justify: 'center', gap: 2, opacity: it.disabled ? 0.35 : 1 }, [
      hbox({ w: it.menu ? 24 : 30, h: 28, justify: 'center', radius: 14, fill: it.on ? 'Accent' : null }, [it.spinner ? spinner(16) : icon(it.sym, 17, it.on ? 'Label/On accent' : 'Label/Primary', 22)]),
      it.menu ? icon('chevron.down', 8, 'Label/Primary', 10) : null,
    ])));
}
const TOOLBAR_GAP = 8, TITLE_ROOM = 90, SEARCH_MIN = 172, SEARCH_MAX = 326;
// The window's toolbar at any width, as measured on macOS 27: search shrinks, then becomes a button. When even that
// doesn't fit, items move into the » menu one at a time from the right: Notes, Add, Refresh, Lock.
function toolbarBar({ title = 'Inbox', subtitle = '20 episodes', state = 'Default', width = 660, component = false, inspector = false, padLeft = 20 }) {
  const refreshing = state === 'Refreshing', locked = state === 'Locked';
  const lines = [text(title, subtitle ? 'Headline' : 'Title 3', 'Label/Primary', { name: 'Title', weight: subtitle ? undefined : 'Semibold' }),
    subtitle ? text(refreshing ? 'Updating 12 of 40…' : subtitle, 'Subheadline', 'Label/Secondary', { name: 'Subtitle' }) : null].filter(Boolean);
  const lead = state === 'With sort' || locked ? [glassGroup([{ sym: 'arrow.up.arrow.down', menu: true, disabled: locked }]), glassGroup([{ sym: locked ? 'lock.fill' : 'lock.open', on: locked }])] : [];
  const actionItems = [{ sym: 'arrow.clockwise', spinner: refreshing }, { sym: 'plus' }, { sym: 'sidebar.trailing' }];
  let actions = glassGroup(actionItems);
  const titleW = Math.max(...lines.map((l) => l.width));
  const room = (nodes) => width - padLeft - TOOLBAR_GAP - titleW - nodes.reduce((sum, n) => sum + n.width + TOOLBAR_GAP, 0);
  const free = room([...lead, actions]);
  const search = free >= SEARCH_MIN + 100 + 16 * lead.length
    ? searchField(state === 'Search' ? 'Filled' : 'Empty', { value: 'price', width: Math.round(Math.min(SEARCH_MAX, Math.max(SEARCH_MIN, free - 100))) })
    : glassGroup([{ sym: 'magnifyingglass' }]);
  const button = 36 + TOOLBAR_GAP;
  const overflow = free < button + TITLE_ROOM;
  while (overflow && (actions || lead.length > 1) && room([...lead, actions].filter(Boolean)) < 2 * button + TITLE_ROOM) {
    if (!actions) { lead.pop().remove(); continue; }
    actions.remove(); actionItems.pop();
    actions = actionItems.length ? glassGroup(actionItems) : null;
  }
  return hbox({ component, name: 'Toolbar', w: width, h: 52, pad: [0, TOOLBAR_GAP, 0, padLeft], gap: TOOLBAR_GAP, fill: inspector ? 'Background/Toolbar' : null }, [
    [vbox({ name: 'Titles', gap: 0 }, lines), { grow: 1 }], ...lead, actions, overflow ? hbox({ name: 'Overflow', pad: [0, 0, 0, 19] }, [glassGroup([{ sym: 'chevron.right.2' }])]) : null, search,
  ]);
}
function toolbarSet() {
  const list = ['Default', 'With sort', 'Locked', 'Refreshing', 'Search'].map((state) => ({ props: { State: state }, build: () =>
    toolbarBar({ state, component: true, title: state === 'With sort' || state === 'Locked' ? 'Queue' : 'Inbox', subtitle: state === 'With sort' || state === 'Locked' ? '8 episodes · 4 h 12 min' : '20 episodes' }) }));
  return variants('Toolbar', list, { cols: 1, fill: 'Background/Content' });
}

function formGroupNode(title, rows, { width = 520, footer, component = false } = {}) {
  const inner = width - 20;
  return vbox({ component, name: 'Group · ' + title, gap: 10 }, [
    title ? hbox({ pad: [0, 10] }, [text(title, 'Headline', 'Label/Primary', { name: 'Section title' })]) : null,
    vbox({ name: 'Group', w: width, radius: 12, fill: 'Fill/Quaternary' }, rows.map(([label, control, sub], i) => vbox({ name: 'Row', w: width, pad: [0, 10] }, [
      hbox({ w: inner, pad: [7, 0], gap: 12, justify: 'between' }, [
        vbox({ gap: 1, pad: [4, 0] }, [text(label, 'Body', 'Label/Primary', { name: 'Label' }), sub ? text(sub, 'Subheadline', 'Label/Secondary', { w: 340 }) : null]), control,
      ]),
      i < rows.length - 1 ? rect(inner, 1, 'Separator', { name: 'Divider' }) : null,
    ]))),
    footer ? hbox({ pad: [0, 10] }, [text(footer, 'Subheadline', 'Label/Secondary', { name: 'Footer', w: inner })]) : null,
  ]);
}
function formSet(switchS, popupS, stepperS) {
  const list = [{ props: { Type: 'Group' }, build: () => formGroupNode('Downloads', [
    ['Download new episodes', inst(switchS, { Size: 'Mini', Value: 'On', State: 'Default' })],
    ['Delete after playing', inst(switchS, { Size: 'Mini', Value: 'Off', State: 'Default' })],
    ['Keep at most', inst(stepperS, { State: 'Default' })],
    ['New episodes go to', inst(popupS, { Type: 'Form', State: 'Default' })],
  ], { footer: 'Favorites and queued episodes are never deleted.', component: true }) }];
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
  S.slider = sliderSet(); S.progress = progressSet(); S.badge = badgeSet();
  S.sidebarItem = sidebarItemSet(); S.sidebarHeader = sidebarHeaderSet(); S.artwork = artworkSet(); S.episodeRow = episodeRowSet(); S.listHeader = listHeaderSet();
  S.podcastTile = podcastTileSet(); S.searchResult = searchResultSet(); S.downloadRow = downloadRowSet(); S.chapterRow = chapterRowSet(); S.playerBar = playerBarSet();
  S.menuItem = menuItemSet(); S.menu = menuSet(S.menuItem); S.tooltip = tooltipSet(); S.alert = alertSet(); S.empty = emptyStateSet(); S.banner = bannerSet();
  S.windowControls = windowControlsSet(); S.toolbar = toolbarSet(); S.form = formSet(S.switch, S.popup, S.stepper); S.keycap = keycapSet();
  S.skeleton = skeletonSet(); S.loading = loadingViewSet(); S.importRow = importRowSet(); S.settingsTabs = settingsTabsSet(); S.miniPlayer = miniPlayerSet();
  S.notification = notificationSet(); S.dropOverlay = dropOverlaySet(); S.dragPreview = dragPreviewSet(); S.storage = storageMeterSet(); S.popover = popoverSet();

  const sections = [
    componentSection('Button', 'Push buttons in four styles and three sizes. Bordered is the default; Prominent marks the one default action in a view; Borderless sits in lists and bars; Destructive is the red button of an alert that deletes something (elsewhere the system draws it as Bordered). In code: Button with .buttonStyle(.bordered / .borderedProminent / .borderless) and role: .destructive.', S.button,
      ['One Prominent button per view at most: the action Return triggers.', 'Labels are verbs in title case: Subscribe, Add Podcast…, Try Again. An ellipsis means more input follows.', 'Disabled is 40% opacity; prefer explaining why over disabling silently.', 'Only Large buttons are capsules; Small and Regular are rounded rectangles.', 'Focused shows the 3-point focus ring; Pressed darkens the fill.']),
    componentSection('Icon button', 'Symbol-only buttons. Glass is for the toolbar (the system groups toolbar items into Liquid Glass capsules). Plain is for the player bar and rows. On marks a toggle that is active, like the notes inspector.', S.iconButton,
      ['Always give a text label (VoiceOver) and a help tag.', 'Group related toolbar actions in one capsule; keep at most 3 per group.', 'Hit area stays 28 × 28 or larger even when the glyph is smaller.']),
    componentSection('Toolbar group', 'Related toolbar actions in one glass capsule.', S.toolbarGroup, []),
    componentSection('Segmented control', 'Switches between two to five views or filters of the same content. In code: Picker with .pickerStyle(.segmented).', S.segmented, ['Use nouns or short adjectives; keep segments equal in importance.', 'Not for actions: use buttons for those.']),
    componentSection('Pop-up and pull-down button', 'Pop-up chooses one value from a list and shows it. Pull-down opens a menu of actions or sort orders. Form is how a pop-up looks inside a grouped form. In code: Picker (.menu) or Menu.', S.popup, ['Pop-up labels show the current value, not the setting name.']),
    componentSection('Checkbox', 'Turns an option on or off in forms and settings, or shows Mixed for a group. In code: Toggle with .toggleStyle(.checkbox).', S.checkbox, ['Prefer a Switch for a setting that takes effect immediately and stands alone.']),
    componentSection('Radio button', 'Chooses one of two to five options that are all visible. In code: Picker with .pickerStyle(.radioGroup).', S.radio, []),
    componentSection('Switch', 'Turns a setting on or off immediately. Grouped forms use Mini, as the system does; Regular and Small stand alone.', S.switch, ['The label says what is on, not what the switch does: “Download new episodes”.']),
    componentSection('Stepper', 'Adjusts a number in small steps, paired with an editable field.', S.stepper, []),
    componentSection('Text field', 'Single-line input with a title above. Error shows a red edge and a message that says how to fix it.', S.textField, ['Validate on submit, not on every keystroke.', 'Error text says what to do next, not only what went wrong.']),
    componentSection('Search field', 'The toolbar’s search, which filters the current list. It shrinks with the window and becomes a button when there is no room. In code: .searchable.', S.search, ['Searching shows a small spinner in place of the clear button.', 'Escape clears the field, then leaves it.']),
    componentSection('Slider', 'Chooses a value from a continuous range, such as volume, or from steps, such as playback speed. Mini is the player bar’s scrubber.', S.slider, ['Show the value next to a stepped slider (1.2×).', 'Playback only seeks when the knob is released.']),
    componentSection('Progress', 'Determinate bars for work with a known end, spinners for short waits without one.', S.progress, ['Use a spinner only for waits under a few seconds; show a bar or text for longer work.', 'Indeterminate bars move a segment from side to side.']),
    componentSection('Badge', 'Small counts and statuses. Counts sit in the sidebar; status badges sit in rows and notes.', S.badge, ['Never use a badge for something that needs action; use a banner instead.']),
    componentSection('Sidebar item and header', 'Places (Inbox, Queue, Episodes, Downloads) and podcasts. Selected is the accent when the sidebar has focus, gray when it doesn’t. Drop target shows where a dragged OPML file or episode will land.', S.sidebarItem,
      ['Place symbols are accent-colored; podcast rows show 20-point artwork.', 'Counts are unplayed (Inbox) or queued (Queue) episodes; hide zero.', 'A podcast whose refresh failed shows the warning symbol; its error is in the podcast view.']),
    componentSection('Sidebar header', 'Section title in the sidebar. Hover reveals the collapse chevron.', S.sidebarHeader, []),
    componentSection('Artwork', 'Podcast and episode artwork in five sizes. The radius is one eighth of the size. Placeholder shows while there is no image; Loading while it downloads.', S.artwork, ['Never stretch artwork; fill the square and clip.', 'Artwork is decorative for VoiceOver; the title carries the meaning.']),
    componentSection('Episode row', 'The core list row, used in the Inbox, Queue, All Episodes, Favorites, History and podcast views. A blue dot and bold title mark unplayed episodes; the current episode shows a waveform and an accent pause button, while its title keeps the label color.', S.episodeRow,
      ['Artwork hides in a single podcast’s list, where it would repeat.', 'The download state is separate from how far the listener got, so a played episode can be downloaded too.', 'The status area shows, in order: download state, favorite, queued, then time left or played.', 'A yellow star marks a favorite; clicking it unmarks the episode. Mark one from the menus or with ⇧⌘F.', 'Every state is spoken: “Unplayed, 32 minutes, favorite, in the queue, downloaded.”', 'Selection follows the list focus: accent when focused, gray when not.'], { stack: true }),
    componentSection('List section header', 'Groups rows by date in long lists. Sticky headers use the bar material while content scrolls under them.', S.listHeader, []),
    componentSection('Podcast tile', 'Grid item in the Subscriptions view.', S.podcastTile, ['The subtitle shows new episodes, or the refresh error.']),
    componentSection('Search result row', 'A podcast found in the directory, with its subscribe action.', S.searchResult, []),
    componentSection('Download row', 'One item in the Downloads view, with its progress and the actions that fit its state. It lines up with the episode row.', S.downloadRow, ['Finished downloads play from here; the trash removes the file and leaves the episode in the Queue.', 'Clicking the reason of a failed download shows it in full.', 'Cancel is in the context menu and on the Delete key; a waiting download also has a button for it.', 'Rows select and open a context menu like every other list.'], { stack: true }),
    componentSection('Chapter row', 'One chapter in the inspector. Clicking it plays from that time.', S.chapterRow, []),
    componentSection('Player bar', 'Along the bottom of the window, right of the sidebar, while an episode is loaded; it runs under the notes. Buffering replaces the remaining time with a spinner; Error says what failed and offers to try again.', S.playerBar,
      ['Times use monospaced digits.', 'Play/Pause is the largest control and answers to Space anywhere in the window.', 'Speed shows its value; AirPlay uses the system route picker.'], { stack: true }),
    componentSection('Menu item', 'Rows of menus and context menus. Shortcuts align right in Label/Secondary.', S.menuItem, []),
    componentSection('Menu', 'Context menus and pull-down menus, built from Menu item instances. The menu bar has the same commands and shows their shortcuts.', S.menu, ['Group commands by kind: play, state, download, info.', 'Every context-menu command also exists in the main menu.', 'The download command follows the state: Download, Pause Download, Resume Download or Try Download Again, all on ⌘D. Cancel Download or Remove Download sits beside it.', 'A waiting download offers only Cancel Download.', 'A menu may extend past the window; the system keeps it on the screen.', 'Context menus show no shortcuts and leave out what doesn’t apply, instead of dimming it.', 'Move Up and Move Down appear only in the Queue, and not while it is locked.']),
    componentSection('Tooltip', 'A help tag on hover. Describes what a control does, in a sentence fragment.', S.tooltip, []),
    componentSection('Alert', 'Interrupts only for a decision that can’t be undone, or a failure the listener must know about. In code: .alert or .confirmationDialog.', S.alert, ['Title as a question for decisions; the destructive button names the action.', 'Prefer undo over a confirmation where undo is possible (triage actions use ⌘Z).']),
    componentSection('Empty state', 'What a view shows when it has nothing to list. In code: ContentUnavailableView.', S.empty, ['Say what belongs here and how to get it, in one sentence.', 'Offer an action only when there is one obvious next step.']),
    componentSection('Banner', 'Non-blocking news at the top of a list: refresh failures, paused downloads, catch-up after sleep.', S.banner, ['One banner at a time; the newest replaces the older one.', 'Errors stay until dismissed or fixed; information disappears after the next action.']),
    componentSection('Window controls', 'Close, minimize and zoom. Gray in a background window; symbols appear on hover.', S.windowControls, []),
    componentSection('Toolbar', 'The window’s title area: the current place and a summary, then glass groups of actions and search. A menu and a toggle each get their own capsule. In code: .navigationTitle, .navigationSubtitle and .toolbar.', S.toolbar, []),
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
    componentSection('Drag preview', 'What follows the pointer when episodes are dragged: the rows themselves, slightly see-through, with a count when there are several. The system draws it.', S.dragPreview, []),
    componentSection('Storage meter', 'How much disk the downloads use, in Settings › Advanced and the Downloads view.', S.storage, []),
  ];
  placePairs(page, sections, { title: 'Components', subtitle: 'Every control and app element with its sizes and states. The light column holds the component sets; the dark column shows instances of the same variants.' });
}
