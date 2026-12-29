// Components for in-between moments: loading, progress, drag and drop, system surfaces.

function skeleton(type, width = 760) {
  const bar = (w, h = 10, c = 'Fill/Secondary') => rect(w, h, c, { radius: h / 2 });
  if (type === 'Episode row') return hbox({ name: 'Skeleton row', w: width, h: 56, pad: [0, 26], gap: 10 }, [
    rect(40, 40, 'Fill/Secondary', { radius: 5 }), vbox({ gap: 6 }, [bar(300), bar(170, 8, 'Fill/Tertiary')]), spacer(), bar(44, 8, 'Fill/Tertiary'),
  ]);
  if (type === 'Podcast tile') return vbox({ name: 'Skeleton tile', w: 176, pad: 8, gap: 8 }, [rect(160, 160, 'Fill/Secondary', { radius: 20 }), bar(120), bar(60, 8, 'Fill/Tertiary')]);
  if (type === 'Sidebar item') return hbox({ name: 'Skeleton item', w: 220, h: 28, pad: [0, 18], gap: 8 }, [rect(20, 20, 'Fill/Secondary', { radius: 3 }), bar(100, 8)]);
  return vbox({ name: 'Skeleton notes', w: 268, gap: 8 }, [bar(268, 8), bar(240, 8), bar(250, 8), bar(140, 8)]);
}
function skeletonSet() {
  const list = ['Episode row', 'Podcast tile', 'Sidebar item', 'Notes'].map((type) => ({ props: { Type: type }, build: () => {
    const c = skeleton(type);
    const comp = box({ component: true, dir: 'h' }, [c]);
    return comp;
  } }));
  return variants('Skeleton', list, { cols: 2, gapX: 40, fill: 'Background/Content' });
}

function loadingViewSet() {
  const types = {
    'Inline': () => hbox({ component: true, gap: 8, pad: [10, 0] }, [spinner(16), text('Loading episodes…', 'Body', 'Label/Secondary', { name: 'Label' })]),
    'Centered': () => vbox({ component: true, w: 320, gap: 10, align: 'center', pad: [24, 0] }, [spinner(32), text('Loading Planet Money…', 'Body', 'Label/Secondary', { name: 'Label' })]),
    'Load more': () => hbox({ component: true, w: 760, h: 44, justify: 'center', gap: 8 }, [spinner(12), text('Loading older episodes…', 'Subheadline', 'Label/Secondary', { name: 'Label' })]),
    'Progress panel': () => vbox({ component: true, w: 420, pad: 20, gap: 10, radius: 16, fill: 'Background/Window', effects: [shadow(12, 40, 0.3)] }, [
      text('Importing Subscriptions', 'Headline', 'Label/Primary', { name: 'Title' }),
      box({ name: 'Bar', w: 380, h: 6, radius: 3, fill: 'Control/Track', clip: true }, [[rect(190, 6, 'Accent', { radius: 3 }), { abs: [0, 0] }]]),
      hbox({ w: 380, justify: 'between' }, [text('12 of 24 podcasts', 'Subheadline', 'Label/Secondary', { name: 'Detail' }), text('Planet Money', 'Subheadline', 'Label/Secondary')]),
      hbox({ w: 380, justify: 'end' }, [hbox({ h: 24, pad: [0, 12], radius: 12, fill: 'Control/Background' }, [text('Stop', 'Body')])]),
    ]),
  };
  const list = Object.entries(types).map(([type, build]) => ({ props: { Type: type }, build }));
  return variants('Loading', list, { cols: 2, gapX: 40, fill: 'Background/Content' });
}

function importRow({ state, title = 'Planet Money', seed = 0, label = 'PM', component = false, width = 380 }) {
  const trail = {
    Waiting: () => text('Waiting', 'Subheadline', 'Label/Secondary'),
    Adding: () => spinner(12),
    Added: () => hbox({ gap: 4 }, [icon('checkmark', 10, 'Status/Success', 12), text('Added', 'Subheadline', 'Label/Secondary')]),
    Failed: () => hbox({ gap: 4 }, [icon('exclamationmark.circle', 10, 'Status/Error', 12), text('Can’t reach feed', 'Subheadline', 'Label/Primary')]),
  }[state]();
  return hbox({ component, name: 'Import row', w: width, h: 32, pad: [0, 4], gap: 8 }, [artImage(20, seed, label), [text(title, 'Body', 'Label/Primary', { name: 'Title' }), { grow: 1 }], trail]);
}
function importRowSet() {
  const list = ['Waiting', 'Adding', 'Added', 'Failed'].map((state) => ({ props: { State: state }, build: () => importRow({ state, component: true }) }));
  return variants('Import row', list, { cols: 1, gapY: 4, fill: 'Background/Content' });
}

const SETTINGS_TABS = [['General', 'gearshape'], ['Playback', 'play.circle'], ['Downloads', 'arrow.down.circle'], ['Advanced', 'externaldrive']];
function settingsTabs(selected, component = false) {
  return hbox({ component, name: 'Settings tabs', gap: 4, pad: [0, 8] }, SETTINGS_TABS.map(([t, sym]) => vbox({ name: t, w: 72, h: 48, gap: 2, align: 'center', justify: 'center', radius: 8, fill: t === selected ? 'Fill/Primary' : null }, [
    icon(sym, 17, t === selected ? 'Accent' : 'Label/Secondary', 22), text(t, 'Subheadline', t === selected ? 'Label/Primary' : 'Label/Secondary'),
  ])));
}
function settingsTabsSet() {
  return variants('Settings tabs', SETTINGS_TABS.map(([t]) => ({ props: { Selected: t }, build: () => settingsTabs(t, true) })), { cols: 2, fill: 'Background/Window' });
}

function miniPlayer(state, component = false) {
  const empty = state === 'Nothing playing';
  return vbox({ component, name: 'Mini player', w: 300, pad: 14, gap: 12, radius: 14, fill: 'Background/Menu', stroke: 'Separator', effects: [blur(30), shadow(10, 30, 0.25)] }, empty ? [
    hbox({ gap: 10 }, [box({ w: 48, h: 48, radius: 6, fill: 'Fill/Secondary', dir: 'h', justify: 'center', align: 'center' }, [icon('antenna.radiowaves.left.and.right', 18, 'Label/Tertiary', 24)]), vbox({ gap: 2 }, [text('Nothing Playing', 'Body Emphasized'), text('8 episodes in the queue', 'Subheadline', 'Label/Secondary')])]),
    hbox({ w: 272, gap: 8 }, [[hbox({ h: 24, radius: 12, justify: 'center', fill: 'Accent' }, [text('Play Queue', 'Body', 'Label/On accent', { weight: 'Medium' })]), { grow: 1 }], [hbox({ h: 24, radius: 12, justify: 'center', fill: 'Control/Background' }, [text('Open MacAntPod', 'Body')]), { grow: 1 }]]),
  ] : [
    hbox({ gap: 10 }, [artImage(48, 0, 'PM'), vbox({ gap: 2 }, [text('Why prices feel higher', 'Body Emphasized', 'Label/Primary', { truncate: 200 }), text('Planet Money', 'Subheadline', 'Label/Secondary')])]),
    vbox({ gap: 4 }, [
      box({ w: 272, h: 4, radius: 2, fill: 'Control/Track', clip: true }, [[rect(88, 4, 'Label/Secondary', { radius: 2 }), { abs: [0, 0] }]]),
      hbox({ w: 272, justify: 'between' }, [text('12:04', 'Caption 1', 'Label/Secondary'), text('-25:31', 'Caption 1', 'Label/Secondary')]),
    ]),
    hbox({ w: 272, justify: 'center', gap: 24 }, [icon('gobackward.15', 16, 'Label/Primary', 24), icon(state === 'Playing' ? 'pause.fill' : 'play.fill', 24, 'Label/Primary', 32), icon('goforward.30', 16, 'Label/Primary', 24)]),
    hbox({ w: 272, justify: 'between' }, [text('Up next: The science of second chances', 'Subheadline', 'Label/Secondary', { truncate: 220 }), icon('airplayaudio', 13, 'Label/Secondary', 16)]),
  ]);
}
function miniPlayerSet() {
  return variants('Mini player', ['Playing', 'Paused', 'Nothing playing'].map((state) => ({ props: { State: state }, build: () => miniPlayer(state, true) })));
}

function notification(type, component = false) {
  const t = {
    'New episodes': ['MacAntPod', '3 new episodes', 'Planet Money, Hidden Brain and Syntax have new episodes.'],
    'Download finished': ['MacAntPod', 'Downloaded', '“Why prices feel higher” is ready to play offline.'],
    'Download failed': ['MacAntPod', 'Download failed', '“Server components, two years in” couldn’t be downloaded.'],
  }[type];
  return hbox({ component, name: 'Notification', w: 344, pad: 12, gap: 10, radius: 18, fill: 'Background/Menu', effects: [blur(30), shadow(8, 24, 0.2)], align: 'start' }, [
    box({ name: 'App icon', w: 32, h: 32, radius: 8, fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: rgba('5E5CE6') }, { position: 1, color: rgba('BF5AF2') }] }] }, [[icon('antenna.radiowaves.left.and.right', 16, 'Label/On accent', 32), { abs: [0, 0] }]]),
    [vbox({ gap: 1 }, [hbox({ w: 278, justify: 'between' }, [text(t[1], 'Body Emphasized'), text('now', 'Subheadline', 'Label/Secondary')]), text(t[2], 'Callout', 'Label/Primary', { w: 278 })]), { grow: 1 }],
  ]);
}
function notificationSet() {
  return variants('Notification', ['New episodes', 'Download finished', 'Download failed'].map((type) => ({ props: { Type: type }, build: () => notification(type, true) })), { cols: 1, gapY: 12, fill: 'Background/Window' });
}

function dropOverlay(component = false, w = 480, h = 240) {
  return vbox({ component, name: 'Drop overlay', w, h, gap: 8, align: 'center', justify: 'center', radius: 14, fill: 'Accent subtle', stroke: 'Accent', strokeWeight: 2 }, [
    icon('arrow.down.doc', 36, 'Accent', 48), text('Drop to Import Subscriptions', 'Title 3', 'Label/Primary', { weight: 'Semibold' }), text('OPML files from AntennaPod and other podcast apps', 'Callout', 'Label/Secondary'),
  ]);
}
function dropOverlaySet() {
  return variants('Drop overlay', [{ props: { Type: 'Import OPML' }, build: () => dropOverlay(true) }], { fill: 'Background/Content' });
}

function dragPreview(component = false) {
  const card = (dx, dy, op) => [box({ name: 'Card', w: 300, h: 44, radius: 8, fill: 'Background/Content', stroke: 'Separator', effects: [shadow(4, 12, 0.18)], opacity: op, dir: 'h', gap: 8, pad: [0, 8] }, [artImage(28, 0, 'PM'), text('Why prices feel higher…', 'Body')]), { abs: [dx, dy] }];
  return box({ component, name: 'Drag preview', w: 320, h: 64 }, [card(12, 12, 0.6), card(6, 6, 0.8), card(0, 0, 1),
    [hbox({ h: 20, pad: [0, 7], radius: 10, fill: 'System/Red' }, [text('3', 'Subheadline', 'Label/On accent', { weight: 'Bold' })]), { abs: [288, -6] }]]);
}
function dragPreviewSet() {
  return variants('Drag preview', [{ props: { Items: '3' }, build: () => dragPreview(true) }], { fill: 'Background/Content', pad: 32 });
}

function storageMeter(state, component = false, w = 480) {
  const full = state === 'Almost full';
  const seg = (fw, c) => rect(fw, 10, c, { radius: 0 });
  return vbox({ component, name: 'Storage meter', w, gap: 6 }, [
    hbox({ w, justify: 'between' }, [text('Downloads', 'Body Emphasized'), hbox({ gap: 4 }, [full ? icon('exclamationmark.triangle.fill', 10, 'Status/Warning', 12) : null, text(full ? '9.6 GB free · disk almost full' : '2.4 GB of 180 GB free', 'Subheadline', full ? 'Label/Primary' : 'Label/Secondary')])]),
    hbox({ name: 'Bar', w, h: 10, radius: 5, clip: true, fill: 'Control/Track' }, [seg(w * (full ? 0.55 : 0.12), 'Accent'), seg(w * (full ? 0.38 : 0.08), 'System/Purple')]),
    hbox({ gap: 14 }, [hbox({ gap: 4 }, [circle(8, 'Accent'), text('Downloaded episodes', 'Subheadline', 'Label/Secondary')]), hbox({ gap: 4 }, [circle(8, 'System/Purple'), text('Other apps', 'Subheadline', 'Label/Secondary')])]),
  ]);
}
function storageMeterSet() {
  return variants('Storage meter', ['Normal', 'Almost full'].map((state) => ({ props: { State: state }, build: () => storageMeter(state, true) })), { cols: 1, gapY: 20, fill: 'Background/Window' });
}

function popoverFrame(title, content, component = false, w = 280) {
  return vbox({ component, name: 'Popover', w, pad: 16, gap: 12, radius: 14, fill: 'Background/Menu', stroke: 'Separator', effects: [blur(30), shadow(10, 30, 0.25)] }, [text(title, 'Headline'), ...content]);
}
function speedPopover(component = false) {
  return popoverFrame('Playback Speed', [
    hbox({ w: 248, justify: 'between' }, [text('1.2×', 'Title 2', 'Label/Primary', { weight: 'Semibold' }), text('Saves 6 min', 'Subheadline', 'Label/Secondary')]),
    box({ w: 248, h: 28 }, [[rect(248, 4, 'Control/Track', { radius: 2 }), { abs: [0, 8] }], [rect(70, 4, 'Accent', { radius: 2 }), { abs: [0, 8] }], [box({ w: 20, h: 20, radius: 10, fill: 'Control/Knob', stroke: 'Control/Border', effects: [shadow(1, 3, 0.3)] }), { abs: [60, 0] }],
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => [rect(1, 5, 'Label/Tertiary'), { abs: [Math.round(9 + 230 * i / 6), 23] }])]),
    hbox({ gap: 6 }, [inst(COMPONENT_SETS.checkbox, { Value: 'Off', State: 'Default' })]),
  ], component);
}
function popoverSet() {
  return variants('Popover', [{ props: { Type: 'Speed' }, build: () => {
    const p = speedPopover(true);
    const cb = p.findOne((n) => n.type === 'TEXT' && n.name === 'Label');
    if (cb) cb.characters = 'Use for this podcast';
    return p;
  } }], { fill: 'Background/Window' });
}
