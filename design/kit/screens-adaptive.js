// How the window and its parts adapt to size. Display density changes the screen's size in points, so it is handled by the same rules.
const DENSITIES = [['Larger Text', 1024, 665], ['Default', 1470, 956], ['More Space', 1710, 1112]];
const MENU_BAR_H = 37, DOCK_H = 70;

function windowSketch(w, h, scale, label) {
  return box({ name: 'Window sketch', w: Math.round(w * scale), h: Math.round(h * scale), radius: 6, fill: 'Background/Content', stroke: 'Separator', effects: [shadow(2, 8, 0.15)], clip: true }, [
    [rect(Math.round(220 * scale), Math.round(h * scale), 'Background/Sidebar'), { abs: [0, 0] }],
    [vbox({ w: Math.round(w * scale), h: Math.round(h * scale), align: 'center', justify: 'center' }, [text(label, 'Caption 1', 'Label/Secondary', { align: 'CENTER' })]), { abs: [0, 0] }],
  ]);
}
function screenSketch(name, sw, sh, scale, windows) {
  const s = box({ name: 'Screen · ' + name, w: Math.round(sw * scale), h: Math.round(sh * scale), radius: 8, fill: 'Doc/Wallpaper top', stroke: 'Doc/Hairline', clip: true }, [
    [rect(Math.round(sw * scale), Math.round(MENU_BAR_H * scale), 'Background/Bar'), { abs: [0, 0] }],
    [rect(Math.round(sw * scale * 0.5), Math.round(DOCK_H * scale * 0.7), 'Background/Bar', { radius: 6 }), { abs: [Math.round(sw * scale * 0.25), Math.round((sh - DOCK_H * 0.85) * scale)] }],
  ]);
  for (const [node, x, y] of windows) add(s, [node, { abs: [x, y] }]);
  return s;
}

function densityDiagram() {
  const scale = 0.3;
  const cards = DENSITIES.map(([name, sw, sh]) => {
    const visH = sh - MENU_BAR_H - DOCK_H;
    const ww = Math.min(1100, sw - 24), wh = Math.min(720, visH - 16);
    const cls = ww >= 1200 ? 'Wide' : ww >= 760 ? 'Regular' : 'Compact';
    const win = windowSketch(ww, wh, scale, `${ww} × ${wh}`);
    const sk = screenSketch(name, sw, sh, scale, [[win, Math.round((sw - ww) / 2 * scale), Math.round((MENU_BAR_H + 8) * scale)]]);
    return vbox({ name, gap: 8 }, [sk, text(name, 'Headline', 'Doc/Text'), text(`Screen ${sw} × ${sh} pt · window opens at ${ww} × ${wh} (${cls})`, 'Callout', 'Doc/Muted', { w: Math.round(sw * scale) })]);
  });
  return hbox({ name: 'Densities', gap: 24, align: 'end' }, cards);
}
function tilingDiagram() {
  const [, sw, sh] = DENSITIES[0];
  const scale = 0.62;
  const half = sw / 2, visH = sh - MENU_BAR_H - DOCK_H;
  const left = windowSketch(half - 6, visH - 8, scale, `MacAntPod · ${half - 6} pt · Compact`);
  const right = box({ name: 'Other app', w: Math.round((half - 6) * scale), h: Math.round((visH - 8) * scale), radius: 6, fill: 'Fill/Secondary', stroke: 'Separator', dir: 'h', justify: 'center', align: 'center' }, [text('Another app', 'Callout', 'Label/Secondary')]);
  return vbox({ gap: 8 }, [
    screenSketch('Larger Text tiled', sw, sh, scale, [[left, Math.round(4 * scale), Math.round((MENU_BAR_H + 4) * scale)], [right, Math.round((half + 2) * scale), Math.round((MENU_BAR_H + 4) * scale)]]),
    text('A 13-inch MacBook Air at Larger Text, tiled half and half. Each half is about 506 points wide, so the window minimum must stay at or below 500.', 'Callout', 'Doc/Muted', { w: 640 }),
  ]);
}

function rulesTable() {
  const rowsSpec = [
    ['Window', 'Minimum 500 × 400 pt, so half-screen tiling works on the smallest density. The minimum grows with the columns that are open, so nothing is squeezed; hiding the sidebar or notes lets the window go narrower. Opens at 1100 × 720, shrunk to fit the visible screen; afterwards the size is restored.'],
    ['Wide · 1200 pt and up', 'Sidebar, list and notes side by side.'],
    ['Regular · 760–1199 pt', 'Sidebar and list. Opening notes narrows the list, never below 320 pt; if it would, the window grows.'],
    ['Compact · below 760 pt', 'The sidebar stays until the listener hides it with the sidebar button or ⌃⌘S; it never hides or overlaps the list on its own. With it hidden, the window can narrow to 500 pt.'],
    ['Columns', 'Sidebar 180–300 pt (ideal 220). List at least 320 pt. Notes 260–400 pt (ideal 280). The user’s divider positions are restored.'],
    ['Episode rows', 'Regular 600+: everything. Compact 420–599: drop the queue symbol, the download percentage and the bar of a paused download; “Download failed” becomes “Failed”. Narrow below 420: the duration joins the subtitle. Title and play button always stay.'],
    ['Download rows', 'The progress bar is 160, 80 or 40 pt wide as Regular, Compact or Narrow. Narrow drops the time left. The action buttons always stay.'],
    ['Banners', 'Below 600 pt the message wraps and the button moves under it.'],
    ['Text', 'One line per field with the ending truncated, and the full text in a tooltip and in Notes. Web addresses truncate in the middle. Text never shrinks to fit.'],
    ['Player bar', 'Regular 760+: everything. Compact 600–759: the sleep timer moves into More (…). Narrow below 600: the artwork hides and speed moves into More too. Below 420 the skip buttons go (keyboard and media keys still skip). The scrubber shrinks but never goes.'],
    ['Toolbar', 'Search shrinks first, then becomes a button. If that isn’t enough, the system moves items into the » menu one at a time from the right: Notes, Add, Refresh, then Lock. Sort and search stay.'],
    ['Grids', 'Podcast tiles are 150–200 pt. Wider windows add columns instead of growing tiles.'],
    ['Fixed sizes', 'Sheets and alerts fit inside the 500 × 400 minimum. Settings has a fixed width and its height follows the tab.'],
  ];
  return vbox({ name: 'Rules', w: 1100, radius: 12, fill: 'Doc/Surface', stroke: 'Doc/Hairline', clip: true }, rowsSpec.map(([k, v], i) => hbox({ name: k, w: 1100, pad: [12, 20], gap: 24, fill: i % 2 ? null : 'Doc/Canvas' }, [
    text(k, 'Body Emphasized', 'Doc/Text', { w: 220 }), text(v, 'Body', 'Doc/Muted', { w: 816 }),
  ])));
}

function densityRows(widths) {
  const statuses = [['Unplayed', true], ['In progress', false], ['Downloading', true], ['Failed', false], ['Played', false]];
  return vbox({ gap: 24 }, widths.map((w) => vbox({ gap: 8 }, [
    text(`${rowDensity(w)} · ${w} pt`, 'Headline', 'Doc/Text'),
    vbox({ name: 'List', w, radius: 10, fill: 'Background/Content', stroke: 'Separator', pad: [4, 0], clip: true }, joinRows(statuses.map(([st, q], i) => {
      const [title, podcast, seed, label] = EPISODES[i];
      return episodeRow({ state: 'Default', status: st, queued: q, title, podcast, seed, label, component: false, width: w });
    }))),
  ])));
}
function densityPlayers(widths) {
  return vbox({ gap: 16 }, widths.map(([w, state]) => vbox({ gap: 6 }, [
    text(`${playerDensity(w)} · ${w} pt${state !== 'Playing' ? ' · ' + state : ''}`, 'Headline', 'Doc/Text'),
    box({ name: 'Frame', w, h: 60, radius: 10, clip: true, stroke: 'Separator', fill: 'Background/Content' }, [[playerBar({ state, component: false, width: w }), { abs: [0, 0] }]]),
  ])));
}
function overflowMenu() {
  const item = (label, shortcut) => setTexts(inst(COMPONENT_SETS.menuItem, { Type: 'Plain', State: 'Default', 'Checkmark room': 'No' }), { Label: label, Shortcut: shortcut });
  return vbox({ name: 'Overflow menu', pad: 5, radius: 12, fill: 'Background/Menu', stroke: 'Separator', effects: [blur(30), shadow(8, 24, 0.2)] }, [item('Lock Queue', ''), item('Refresh All', '⌘R'), item('Add Podcast…', '⌘N'), item('Show Notes', '⌃⌘I')]);
}
function toolbarDemo() {
  const demo = (width, note, menu) => vbox({ gap: 6 }, [text(`${width} pt · ${note}`, 'Headline', 'Doc/Text'),
    box({ name: 'Toolbar', w: width, h: menu ? 176 : 52, radius: 10, fill: 'Background/Content', stroke: 'Separator', clip: true }, [
      [toolbarBar({ title: 'Queue', subtitle: '', state: 'With sort', width }), { abs: [0, 0] }],
      menu ? [overflowMenu(), { abs: [width - 296, 46] }] : null,
    ].filter(Boolean))]);
  return vbox({ gap: 16 }, [demo(880, 'everything fits'), demo(640, 'search shrinks'), demo(460, 'search becomes a button'), demo(420, 'Add and Notes move into the » menu'), demo(320, 'Refresh and Lock follow; Sort stays', true)]);
}

function buildScreensAdaptive(page) {
  const LONG = 'The surprisingly long and winding history of how the humble shipping container quietly changed the entire world economy';
  const inbox = inboxContent();
  const longRow = (w) => [dateHeader(w, 'Today'), ...joinRows([row(1, 'Unplayed', 'Default', w), episodeRow({ state: 'Selected', status: 'Unplayed', title: LONG, podcast: 'Planet Money', seed: 0, label: 'PM', component: false, width: w, queued: false }), ...[[2], [3], [4, 'Downloaded'], [5]].map(([i, st = 'Unplayed']) => row(i, st, 'Default', w))])];
  const downloads = (w) => joinRows([['Syntax: Episode 900', 'Downloading', 3, 'SY'], ['The science of second chances', 'No connection', 2, 'HI'], ['A map of everything', 'Paused', 5, 'RL'], ['Server components, two years in', 'Failed', 3, 'SY'], ['How a tiny bank changed lending', 'Downloaded', 0, 'PM']].map(([title, status, seed, label]) => downloadRow({ title, status, seed, label, width: w })));
  const tip = () => hbox({ name: 'Tooltip', pad: [3, 7], radius: 5, fill: 'Background/Tooltip', stroke: 'Separator', effects: [shadow(2, 6, 0.15)] }, [text(LONG, 'Callout', 'Label/Primary', { w: 320 })]);
  const pairs = [
    both((m) => section('5.0  Rules', 'Every size rule in one place. Sizes are in points, so the same rules cover window resizing, tiling and display density.', [rulesTable()], [], m)),
    screen('5.1', 'Display density', 'Larger Text and More Space change how many points the screen has, not our text size. The window is clamped to fit, then the size rules apply.', () => densityDiagram(),
      ['There is no in-app text size setting; Apple’s Podcasts and Music don’t have one either.', 'Everything is vector (SF Symbols, system text), so scaled modes stay sharp.']),
    screen('5.2', 'Half-screen tiling at Larger Text', 'The smallest real case: a tiled window on the smallest density.', () => tilingDiagram()),
    screen('5.3', 'Wide · 1280 × 800, notes open', 'Sidebar, list and notes side by side.', (m) => appWindow(m, { width: 1280, height: 800, player: 'Playing', inspector: (h) => notesInspector({ h }), content: inbox })),
    screen('5.4', 'Regular · 1000 × 680', 'Sidebar and list, notes closed.', (m) => appWindow(m, { width: 1000, height: 680, player: 'Playing', content: inbox })),
    screen('5.5', 'Regular · 1000 × 680, notes open', 'Notes take room from the list, which drops to Compact rows. The player runs under both, so it stays Regular.', (m) => appWindow(m, { width: 1000, height: 680, player: 'Playing', inspector: (h) => notesInspector({ h }), content: inbox })),
    screen('5.6', 'Compact · 720 × 600', 'The listener hid the sidebar to make room. The rows stay Regular; the sleep timer moves into More.', (m) => appWindow(m, { width: 720, height: 600, collapsed: true, player: 'Sleep timer', content: inbox })),
    screen('5.7', 'Compact · sidebar shown again', 'The sidebar button or ⌃⌘S puts the sidebar back beside the list, never over it. If the columns need more room, the window widens.', (m) => appWindow(m, { width: 720, height: 600, player: 'Playing', content: inbox })),
    screen('5.8', 'Minimum · 500 × 400', 'The smallest window: Compact rows, a Narrow player, and search as a button.', (m) => appWindow(m, { width: 500, height: 400, collapsed: true, title: 'Inbox', player: 'Playing', content: inbox })),
    screen('5.9', 'Minimum with notes open · 600 × 480', 'The list keeps 320 points or more beside 280-point notes, so opening notes widens a minimum window to 600. Rows go Narrow: the duration joins the subtitle.', (m) => appWindow(m, { width: 600, height: 480, collapsed: true, title: 'Inbox', player: 'Playing', inspector: (h) => notesInspector({ h }), content: inbox })),
    screen('5.10', 'Episode rows at three widths', 'The same five episodes as Regular, Compact and Narrow rows.', () => densityRows([640, 480, 340]),
      ['Status symbols keep their VoiceOver labels when the words around them go.', 'Rows keep one height at every width, so the list doesn’t jump while resizing.']),
    screen('5.11', 'Player bar at four widths', 'What moves into More (…) as the bar narrows.', () => densityPlayers([[900, 'Playing'], [680, 'Sleep timer'], [480, 'Playing'], [360, 'Playing']]),
      ['More (…) holds the sleep timer, and speed when Narrow. A running sleep timer still shows in the menu bar mini player.', 'Play/pause, the title and the scrubber are never removed.']),
    screen('5.12', 'Toolbar overflow', 'What the toolbar gives up as it narrows.', () => toolbarDemo()),
    screen('5.13', 'Subscriptions at minimum and wide', 'Tiles stay 150–200 points; the number of columns follows the width.', (m) => vbox({ gap: 24 }, [
      appWindow(m, { width: 500, height: 520, collapsed: true, selected: 'Subscriptions', title: 'Subscriptions', subtitle: '11 podcasts', content: subscriptionGrid }),
      appWindow(m, { width: 1280, height: 640, selected: 'Subscriptions', title: 'Subscriptions', subtitle: '11 podcasts', player: 'Playing', content: subscriptionGrid }),
    ])),
    screen('5.14', 'Podcast at minimum', 'Below 600 points the artwork shrinks and the description is clamped to two lines with More.', (m) => appWindow(m, { width: 520, height: 560, collapsed: true, selected: 'Planet Money', title: 'Planet Money', subtitle: '355 episodes', player: 'Playing', content: (w) => [podcastHeader(w, { title: 'Planet Money', seed: 0, label: 'PM', longDesc: true, desc: 'The economy, explained, with stories and surprises. Every episode takes one idea and follows it all the way down, from the people it affects to the numbers behind it.' }), ...podcastRows(w, [[0, 'In progress'], [4, 'Unplayed'], [0, 'Downloaded'], [4, 'Played']])] })),
    screen('5.15', 'Long titles', 'A title that doesn’t fit ends with “…”; hovering shows it in full, and Notes shows it wrapped.', (m) => appWindow(m, { width: 1000, height: 560, player: 'Playing', content: longRow, overlay: [[tip(), 344, 210]] })),
    screen('5.16', 'Download rows at three widths', 'The same five downloads as Regular, Compact and Narrow rows.', () => vbox({ gap: 24 }, [640, 480, 340].map((w) => vbox({ gap: 8 }, [text(`${rowDensity(w)} · ${w} pt`, 'Headline', 'Doc/Text'), vbox({ name: 'List', w, radius: 10, fill: 'Background/Content', stroke: 'Separator', pad: [4, 0], clip: true }, downloads(w))])))),
    screen('5.17', 'Offline at minimum', 'The banner wraps its message and keeps its button.', (m) => offlineWindow(m, { width: 500, height: 400, collapsed: true })),
  ];
  placePairs(page, pairs, { title: 'Screens · Adaptive', subtitle: 'How the window behaves when it is resized, tiled, or shown at another display density.', index: '5.0 Rules · 5.1 Display density · 5.2 Tiling · 5.3 Wide · 5.4–5.5 Regular · 5.6–5.7 Compact · 5.8–5.9 Minimum · 5.10 Rows · 5.11 Player bar · 5.12 Toolbar · 5.13 Grid · 5.14 Podcast · 5.15 Long titles · 5.16 Download rows · 5.17 Offline' });
}
