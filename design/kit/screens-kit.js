// Builders for screen mockups: the main window, sheets, the Settings window and the desktop.
const WIN_W = 1100, WIN_H = 700, SIDEBAR_W = 220, INSPECTOR_W = 280;
const PODCASTS = [['Hidden Brain', '2', 2, 'HI'], ['Planet Money', '5', 0, 'PM'], ['Radiolab', '1', 5, 'RL'], ['Syntax', '', 3, 'SY'], ['The Daily', '12', 1, 'TD']];

function sidebar({ selected = 'Inbox', h = WIN_H - 16, podcasts = PODCASTS, states = {}, counts = {}, dropTarget = false, inactive = false } = {}) {
  const place = (title, sym, count) => sidebarRow({ type: 'Place', state: selected === title ? 'Selected' : 'Default', title, sym, count: counts[title] ?? count });
  const items = [
    place('Inbox', 'tray', '20'), place('Queue', 'list.number', '8'), place('All Episodes', 'waveform', ''),
    place('Favorites', 'star', ''), place('History', 'clock.arrow.circlepath', ''), place('Downloads', 'arrow.down.circle', '3'), place('Subscriptions', 'square.grid.2x2', ''),
    box({ name: 'Gap', w: 220, h: 8 }),
    podcasts.length || dropTarget ? hbox({ name: 'Header', w: 220, h: 28, pad: [0, 18], justify: 'between' }, [text('Podcasts', 'Subheadline', 'Label/Secondary', { weight: 'Bold' })]) : null,
    ...podcasts.map(([t, c, seed, label]) => sidebarRow({ type: 'Podcast', state: selected === t ? 'Selected' : states[t] || (t === 'Syntax' ? 'Error' : 'Default'), title: t, count: c, seed, label })),
    dropTarget ? hbox({ w: 220, pad: [0, 10] }, [hbox({ name: 'Drop target', w: 200, h: 28, radius: 8, fill: 'Accent subtle', stroke: 'Accent', strokeWeight: 2, justify: 'center' }, [text('Drop OPML to import', 'Subheadline', 'Label/Primary')])]) : null,
  ];
  return vbox({ name: 'Sidebar', w: SIDEBAR_W, h, pad: [48, 0, 0, 0], radius: 18, fill: 'Background/Sidebar', effects: [blur(40), shadow(2, 12, 0.08)] }, [
    [inst(COMPONENT_SETS.windowControls, { State: inactive ? 'Inactive' : 'Active' }), { abs: [18, 18] }],
    ...items,
  ]);
}

// The main window. `content(w, h)` returns the nodes of the content area.
function appWindow(mode, o = {}) {
  const insW = o.inspector ? INSPECTOR_W : 0;
  const cx = o.collapsed ? 0 : SIDEBAR_W + 16;
  const W = o.width || WIN_W;
  const H = o.height || WIN_H;
  const cw = W - cx - insW;
  const ch = H - 52 - (o.player ? 60 : 0);
  const win = box({ name: 'Window', mode, w: W, h: H, radius: 26, clip: true, fill: 'Background/Content', stroke: 'Separator', effects: [shadow(20, 60, 0.3)] });
  const content = vbox({ name: 'Content', w: cw, h: ch, clip: true }, (o.content ? o.content(cw, ch) : []).filter(Boolean));
  add(win, [content, { abs: [cx, 52] }]);
  const tb = o.overflow ? toolbarOverflow({ title: o.title || 'Inbox', subtitle: o.subtitle ?? '20 episodes', width: cw, padLeft: o.collapsed ? 136 : 20 }) : toolbarBar({ title: o.title || 'Inbox', subtitle: o.subtitle ?? '20 episodes', state: o.toolbar || 'Default', width: cw, inspector: !!o.inspector });
  if (o.collapsed && !o.overflow) { tb.paddingLeft = 136; }
  add(win, [tb, { abs: [cx, 0] }]);
  if (o.collapsed) {
    add(win, [inst(COMPONENT_SETS.windowControls, { State: 'Active' }), { abs: [20, 20] }]);
    add(win, [glassGroup([{ sym: 'sidebar.leading' }]), { abs: [84, 8] }]);
  }
  if (o.player) {
    const p = cw >= 760 ? inst(COMPONENT_SETS.playerBar, { State: o.player }) : playerBar({ state: o.player, component: false, width: cw });
    if (cw >= 760) p.resize(cw, 60);
    add(win, [p, { abs: [cx, H - 60] }]);
  }
  if (o.inspector) add(win, [o.inspector(H), { abs: [W - insW, 0] }]);
  if (!o.collapsed || o.sidebarOverlay) {
    const sb = sidebar({ selected: o.selected || 'Inbox', h: H - 16, ...(o.sidebar || {}) });
    if (o.sidebarOverlay) sb.effects = [blur(40), shadow(8, 30, 0.25)];
    add(win, [sb, { abs: [8, 8] }]);
  }
  if (o.under) for (const [node, x, y] of o.under) add(win, [node, { abs: [x, y] }]);
  if (o.dim) add(win, [box({ name: 'Dimming', w: W, h: H, fill: 'Background/Overlay' }), { abs: [0, 0] }]);
  if (o.overlay) for (const [node, x, y] of o.overlay) add(win, [node, { abs: [x ?? Math.round((W - node.width) / 2), y ?? 60] }]);
  return win;
}
const centerX = (node, W = WIN_W) => Math.round((W - node.width) / 2);

function episodes(w, rows) {
  return rows.map(([i, status = 'Unplayed', state = 'Default', queued = false, artwork = true, favorite = false]) => row(i, status, state, w, artwork, queued, favorite));
}
function dateHeader(w, t) {
  return hbox({ name: 'Date header', w, h: 28, pad: [0, 20] }, [text(t, 'Subheadline', 'Label/Secondary', { weight: 'Bold' })]);
}
function centered(w, h, node) {
  return vbox({ name: 'Centered', w, h, align: 'center', justify: 'center' }, [node]);
}
function filterBar(w, selected = 'All') {
  const seg = inst(COMPONENT_SETS.segmented, { Selected: selected, State: 'Default' });
  return hbox({ name: 'Filter bar', w, h: 40, pad: [0, 20], gap: 10 }, [seg, spacer(), text('86 episodes', 'Subheadline', 'Label/Secondary')]);
}
function bannerNode(w, type, title, message, action) {
  const b = setTexts(inst(COMPONENT_SETS.banner, { Type: type }), { Title: title, Message: message, ...(action ? { Action: action } : {}) });
  b.resize(w - 40, b.height);
  return hbox({ name: 'Banner area', w, pad: [8, 20] }, [b]);
}

function notesInspector({ state = 'Chapters', h = WIN_H } = {}) {
  const chapter = (time, title, st) => { const c = setTexts(inst(COMPONENT_SETS.chapterRow, { State: st }), { Time: time, Title: title }); c.resize(248, 32); return c; };
  const pane = (children) => vbox({ name: 'Inspector', w: INSPECTOR_W, h, pad: [60, 16, 16, 16], gap: 14, fill: 'Background/Window' }, [[rect(1, h, 'Separator', { name: 'Divider' }), { abs: [0, 0] }], ...children]);
  if (state === 'Empty') return pane([centered(248, 520, emptyView({ ...EMPTY_TYPES['No selection'], w: 240 }))]);
  if (state === 'Loading') return pane([hbox({ gap: 10 }, [rect(64, 64, 'Fill/Secondary', { radius: 8 }), vbox({ gap: 6 }, [rect(150, 10, 'Fill/Secondary', { radius: 5 }), rect(100, 8, 'Fill/Tertiary', { radius: 4 })])]), skeleton('Notes')]);
  return pane([
    hbox({ gap: 10 }, [artImage(64, 0, 'PM'), vbox({ gap: 3 }, [text('Why prices feel higher', 'Headline', 'Label/Primary', { w: 170 }), text('Planet Money · 24 Dec 2026', 'Subheadline', 'Label/Secondary'), hbox({ gap: 4 }, [inst(COMPONENT_SETS.badge, { Type: 'In queue' }), inst(COMPONENT_SETS.badge, { Type: 'Downloaded' })])])]),
    vbox({ gap: 4 }, [
      text('Chapters', 'Subheadline', 'Label/Secondary', { weight: 'Bold' }),
      chapter('0:00', 'Cold open', 'Played'), chapter('3:15', 'What the index measures', 'Played'), chapter('12:40', 'Why the index lags', 'Current'), chapter('24:05', 'What you can do', 'Default'),
    ]),
    vbox({ gap: 6 }, [
      text('Notes', 'Subheadline', 'Label/Secondary', { weight: 'Bold' }),
      text('Inflation has cooled, so why does everything still feel expensive? We look at what the price index measures and what it leaves out.', 'Body', 'Label/Primary', { w: 248 }),
      hbox({ gap: 4 }, [text('Jump to', 'Body'), text('12:40', 'Body', 'Label/Link'), text('for the chart.', 'Body')]),
      text('planetmoney.example.com/price-feel', 'Body', 'Label/Link', { w: 248 }),
    ]),
  ]);
}

function pill(label, kind = 'bordered', o = {}) {
  const fillName = kind === 'prominent' ? 'Accent' : kind === 'destructive' ? 'System/Red' : kind === 'plain' ? null : 'Control/Background';
  const fg = kind === 'prominent' || kind === 'destructive' ? 'Label/On accent' : 'Label/Primary';
  return hbox({ name: 'Button', h: o.h || 24, pad: [0, 12], gap: 4, radius: (o.h || 24) / 2, fill: fillName, opacity: o.disabled ? 0.4 : 1 }, [o.sym ? icon(o.sym, 11, fg, 14) : null, text(label, 'Body', fg, { weight: kind === 'prominent' || kind === 'destructive' ? 'Medium' : undefined })]);
}
function sheet(title, body, footer = [], o = {}) {
  const w = o.w || 480;
  return vbox({ name: 'Sheet · ' + title, w, h: o.h, pad: 20, gap: 14, radius: 18, fill: 'Background/Window', effects: [shadow(16, 48, 0.35)], stroke: 'Separator' }, [
    text(title, 'Headline'),
    ...body,
    o.h ? spacer() : null,
    footer.length ? hbox({ name: 'Footer', w: w - 40, gap: 8 }, footer) : null,
  ]);
}
function searchFieldNode(state, value, w = 440) {
  const f = inst(COMPONENT_SETS.search, { State: state });
  if (value != null) setTexts(f, { Value: value });
  f.resize(w, 28);
  return f;
}
function listBox(w, children, h) {
  return vbox({ name: 'List', w, h, radius: 10, fill: 'Background/Content', stroke: 'Separator', clip: true }, children);
}

// Settings window with toolbar tabs and grouped forms.
function settingsWindow(mode, tab, groups) {
  return vbox({ name: 'Settings window', mode, w: 640, radius: 22, clip: true, fill: 'Background/Window', stroke: 'Separator', effects: [shadow(20, 60, 0.3)] }, [
    box({ name: 'Title bar', w: 640, h: 92 }, [
      [inst(COMPONENT_SETS.windowControls, { State: 'Active' }), { abs: [18, 18] }],
      [hbox({ w: 640, justify: 'center' }, [text(tab, 'Headline')]), { abs: [0, 12] }],
      [hbox({ w: 640, justify: 'center' }, [settingsTabs(tab)]), { abs: [0, 36] }],
    ]),
    vbox({ name: 'Form', w: 640, pad: [8, 40, 32, 40], gap: 22 }, groups),
  ]);
}
function formGroup(title, rows, footer) {
  const W = 560;
  const r = rows.map(([label, control, sub], i) => vbox({ name: 'Row', w: W }, [
    hbox({ w: W, pad: [9, 12], gap: 12, justify: 'between' }, [vbox({ gap: 1 }, [text(label, 'Body'), sub ? text(sub, 'Subheadline', 'Label/Secondary', { w: 340 }) : null]), control]),
    i < rows.length - 1 ? hbox({ w: W, pad: [0, 12] }, [[rect(W - 24, 1, 'Separator'), { fillW: true }]]) : null,
  ]));
  return vbox({ name: 'Group · ' + title, gap: 6 }, [
    title ? text(title, 'Subheadline', 'Label/Secondary', { weight: 'Bold' }) : null,
    vbox({ name: 'Group', w: W, radius: 10, fill: 'Fill/Quaternary', stroke: 'Separator' }, r),
    footer ? text(footer, 'Subheadline', 'Label/Secondary', { w: W }) : null,
  ]);
}
const sw = (on, size = 'Small') => inst(COMPONENT_SETS.switch, { Size: size, Value: on ? 'On' : 'Off', State: 'Default' });
const popup = (label) => setTexts(inst(COMPONENT_SETS.popup, { Type: 'Pop-up', State: 'Default' }), { Label: label });
const stepper = (v) => setTexts(inst(COMPONENT_SETS.stepper, { State: 'Default' }), { Value: v });

// The desktop with the menu bar and Dock, for system surfaces.
function desktop(mode, { overlays = [], menuExtraOn = false, windowNode = null, dockBadge = '20' } = {}) {
  const dark = mode === 'dark';
  const W = WIN_W, H = WIN_H;
  const d = box({ name: 'Desktop', mode, w: W, h: H, radius: 16, clip: true, fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: rgba(dark ? '1F2A44' : '7FA7E8') }, { position: 1, color: rgba(dark ? '3B2340' : 'C9A0DC') }] }] });
  const menuBar = hbox({ name: 'Menu bar', w: W, h: 26, pad: [0, 14], gap: 18, fill: 'Background/Menu', effects: [blur(30)] }, [
    icon('applelogo', 13, 'Label/Primary', 16), text('MacAntPod', 'Body Emphasized'), ...['File', 'Edit', 'View', 'Episode', 'Playback', 'Window', 'Help'].map((m) => text(m, 'Body')),
    spacer(),
    hbox({ name: 'Menu extra', w: 28, h: 22, radius: 5, justify: 'center', fill: menuExtraOn ? 'Fill/Primary' : null }, [icon('antenna.radiowaves.left.and.right', 13, 'Label/Primary', 16)]),
    icon('wifi', 13, 'Label/Primary', 16), icon('magnifyingglass', 12, 'Label/Primary', 16), text('Tue 29 Dec  10:41', 'Body'),
  ]);
  add(d, [menuBar, { abs: [0, 0] }]);
  if (windowNode) add(d, [windowNode, { abs: [60, 60] }]);
  const tile = (c1, c2, badge, isApp) => box({ name: 'Dock icon', w: 48, h: 48, radius: 11, fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: rgba(c1) }, { position: 1, color: rgba(c2) }] }] }, [
    isApp ? [icon('antenna.radiowaves.left.and.right', 22, 'Label/On accent', 48), { abs: [0, 0] }] : null,
    badge ? [hbox({ h: 20, pad: [0, 6], radius: 10, fill: 'System/Red' }, [text(badge, 'Subheadline', 'Label/On accent', { weight: 'Bold' })]), { abs: [32, -6] }] : null,
  ].filter(Boolean));
  const dock = hbox({ name: 'Dock', h: 64, pad: [0, 8], gap: 8, radius: 20, fill: 'Background/Glass', stroke: 'Separator', effects: [blur(30), shadow(6, 20, 0.2)] }, [
    tile('6E6E73', '3A3A3C'), tile('0A84FF', '5AC8F5'), tile('34C759', '30B0C7'), tile('FF9F0A', 'FF375F'), tile('5E5CE6', 'BF5AF2', dockBadge, true), tile('AC8E68', '8E8E93'),
  ]);
  add(d, [dock, { abs: [Math.round((W - (6 * 48 + 5 * 8 + 16)) / 2), H - 76] }]);
  for (const [node, x, y] of overlays) add(d, [node, { abs: [x, y] }]);
  return d;
}

// One screen in both appearances, as a numbered section.
function screen(num, title, desc, build, notes = []) {
  return both((mode) => section(`${num}  ${title}`, desc, [build(mode)], notes, mode));
}
