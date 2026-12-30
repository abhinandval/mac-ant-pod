// Screen catalogue, by flow. Every screen is drawn in Light (left column) and Dark (right column).
const INBOX_ROWS = [[0, 'Unplayed', 'Selected'], [1, 'Unplayed', 'Default', true], [2, 'Downloading', 'Default', true], [3, 'Unplayed'], [4, 'Downloaded'], [5, 'Failed'], [6, 'Unplayed'], [7, 'Unplayed']];
const inboxContent = (rows = INBOX_ROWS) => (w) => [dateHeader(w, 'Today'), ...episodes(w, rows.slice(0, 4)), dateHeader(w, 'Yesterday'), ...episodes(w, rows.slice(4))];
const QUEUE_ROWS = [[0, 'In progress', 'Now playing'], [1, 'Downloaded'], [2, 'Unplayed'], [3, 'Downloaded'], [4, 'Unplayed'], [5, 'Downloading'], [6, 'Unplayed'], [7, 'Unplayed']];
const queueContent = (rows = QUEUE_ROWS) => (w) => episodes(w, rows);
// Keeps the Add Podcast sheet inside the 500 × 400 window minimum.
const SHEET_LIST_H = 240;
const resultRow = (title, author, state, seed, label) => searchRow({ state, title, author, seed, label, width: 446 });
// The list's lines: from the text to the button, and none beside the selected row.
const resultRows = (rows) => box({ name: 'Results', w: 446, h: rows.length * 48 }, rows.flatMap((r, i) => [
  [resultRow(...r), { abs: [0, i * 48] }],
  i < rows.length - 1 && r[2] !== 'Selected' && rows[i + 1][2] !== 'Selected' ? [rect(380, 1, 'Separator', { name: 'Row line' }), { abs: [56, i * 48 + 47] }] : null,
]).filter(Boolean));

function addPodcastSheet(state) {
  const value = { Empty: null, Searching: 'brain', Results: 'brain', 'No results': 'plnet mony', Unreachable: 'brain' }[state];
  const listH = SHEET_LIST_H;
  let body;
  if (state === 'Empty') body = centered(446, listH, vbox({ gap: 8, align: 'center' }, [icon('magnifyingglass', 28, 'Label/Tertiary', 40), text('Search Apple Podcasts by name,', 'Body', 'Label/Secondary'), text('or paste a feed address.', 'Body', 'Label/Secondary')]));
  if (state === 'Searching') body = centered(446, listH, setTexts(inst(COMPONENT_SETS.loading, { Type: 'Inline' }), { Label: 'Searching…' }));
  if (state === 'Results') body = resultRows([['Hidden Brain', 'Hidden Brain, Shankar Vedantam', 'Subscribed', 2, 'HI'], ['Brain Matters', 'Science Weekly', 'Selected', 1, 'BM'], ['The Brain Show', 'Public Radio', 'Subscribing', 4, 'BS'], ['Big Brains', 'University Press', 'Default', 3, 'BB']]);
  if (state === 'No results') body = centered(446, listH, emptyView({ ...EMPTY_TYPES['No results'], w: 360 }));
  if (state === 'Unreachable') body = centered(446, listH, emptyView({ ...EMPTY_TYPES['Directory unreachable'], w: 360 }));
  return sheet('Add Podcast', [sheetField(value, { focused: state === 'Empty' }), listBox(448, [body], listH)], [text(state === 'Results' ? 'Return subscribes to the selected podcast.' : '⌘V pastes a feed address.', 'Subheadline', 'Label/Secondary'), spacer(), pill('Done')]);
}
function feedAddressSheet(state) {
  return sheet('Add Podcast', [
    sheetField(state === 'Invalid' ? 'https://example.com/blog' : 'https://feeds.example.com/syntax.xml'),
    listBox(448, [centered(446, SHEET_LIST_H, state === 'Checking'
      ? vbox({ gap: 10, align: 'center' }, [spinner(24), text('Checking the feed…', 'Body', 'Label/Secondary'), text('feeds.example.com', 'Subheadline', 'Label/Secondary')])
      : vbox({ gap: 10, align: 'center' }, [icon('exclamationmark.circle', 28, 'Status/Error', 40), text('That address isn’t a podcast feed', 'Headline'), text('It’s a web page. Look for an RSS or “Subscribe” link on it.', 'Body', 'Label/Secondary', { w: 320, align: 'CENTER' })]))], SHEET_LIST_H),
  ], [spacer(), pill('Cancel'), pill('Subscribe', 'prominent', { disabled: true })]);
}
function importSheet() {
  const rows = [['Planet Money', 'Added', 0, 'PM'], ['Hidden Brain', 'Added', 2, 'HI'], ['Radiolab', 'Failed', 5, 'RL'], ['Syntax', 'Adding', 3, 'SY'], ['The Daily', 'Waiting', 1, 'TD'], ['99% Invisible', 'Waiting', 4, '99']];
  return sheet('Importing Subscriptions', [
    vbox({ gap: 6 }, [progressBar(448, 9 / 24), hbox({ w: 448, justify: 'between' }, [text('9 of 24 podcasts', 'Subheadline', 'Label/Secondary'), text('About 20 seconds left', 'Subheadline', 'Label/Secondary')])]),
    listBox(448, rows.map(([t, st, seed, label]) => hbox({ w: 446, pad: [0, 10] }, [importRow({ state: st, title: t, seed, label, width: 426 })]))),
  ], [text('From AntennaPod-export.opml', 'Subheadline', 'Label/Secondary'), spacer(), pill('Stop')], { showTitle: true });
}
// Below 600 points the artwork shrinks and the description is clamped to two lines with More.
function podcastHeader(w, o = {}) {
  const art = w >= 600 ? 112 : 72;
  const textW = Math.min(480, w - 40 - art - 16);
  const desc = text(o.desc || (o.title === 'Planet Money' ? 'The economy, explained, with stories and surprises.' : 'Conversations about building for the web.'), 'Body', 'Label/Primary', { w: textW });
  if (w < 600) { desc.textAutoResize = 'NONE'; desc.resize(textW, 32); desc.textTruncation = 'ENDING'; desc.maxLines = 2; }
  return hbox({ name: 'Podcast header', w, pad: [12, 20, 16, 20], gap: 16 }, [
    o.loading ? rect(art, art, 'Fill/Secondary', { radius: 14 }) : artImage(art, o.seed ?? 3, o.label || 'SY'),
    vbox({ gap: 6 }, [
      text(o.title || 'Syntax', w >= 600 ? 'Title 1' : 'Title 2', 'Label/Primary', { weight: 'Bold', truncate: textW }),
      text(o.meta || (o.title === 'Planet Money' ? 'NPR · 355 episodes · Updated today' : 'Web development · 912 episodes · Updated 2 days ago'), 'Subheadline', 'Label/Secondary'),
      desc,
      w < 600 && o.longDesc ? text('More', 'Body', 'Label/Link') : null,
      hbox({ gap: 8 }, o.buttons || [pill('Mark All Played'), pill('Settings', 'bordered', { sym: 'gearshape' }), pill('', 'bordered', { sym: 'ellipsis' })]),
    ]),
  ]);
}
// Tiles are 150-200 points wide and the column count follows the width, so wider windows get more columns, not bigger tiles.
function subscriptionGrid(w) {
  const shows = PODCASTS.concat([['99% Invisible', '4', 4, '99'], ['Reply All', '', 2, 'RA'], ['Freakonomics', '3', 1, 'FR'], ['Darknet Diaries', '2', 5, 'DD'], ['Night Signals', '', 3, 'NS'], ['Search Engine', '1', 0, 'SE']]);
  const inner = w - 40;
  const cols = Math.max(2, Math.floor((inner + 8) / (150 + 8)));
  const tileW = Math.min(200, Math.floor((inner - (cols - 1) * 8) / cols));
  const tiles = shows.map(([t, c, seed, label], i) => vbox({ name: t, w: tileW, pad: 8, gap: 6, radius: 12, fill: i === 1 ? 'Selection/Unfocused' : null }, [
    artImage(tileW - 16, seed, label),
    vbox({ gap: 1 }, [
      hbox({ gap: 4, w: tileW - 16 }, [[text(t, 'Body Emphasized', 'Label/Primary', { truncate: tileW - 36 }), { grow: 1 }], t === 'Syntax' ? icon('exclamationmark.triangle.fill', 11, 'Status/Warning', 14) : null]),
      text(t === 'Syntax' ? 'Can’t refresh' : c ? `${c} new` : 'Up to date', 'Subheadline', t === 'Syntax' ? 'Label/Primary' : 'Label/Secondary'),
    ]),
  ]));
  return [hbox({ name: 'Grid', w, pad: [8, 20], gap: 8, wrap: true, wrapGap: 8 }, tiles)];
}
const offlineBanner = (w) => bannerNode(w, 'Warning', 'You’re offline', 'Downloaded episodes still play. Refresh and streaming resume when you’re back online.', 'Show Downloads');
// The Inbox without a network: only what still works keeps its full strength.
function offlineWindow(mode, o) {
  const rows = (w, spec) => joinRows(spec.map(([i, status]) => {
    const r = row(i, status, 'Default', w);
    if (status !== 'Downloaded') r.findAll((n) => n.name === 'Image' || n.name === 'Icon/play.circle').forEach((n) => (n.opacity = 0.35));
    return r;
  }));
  const win = appWindow(mode, { player: 'Paused', ...o, content: (w) => [offlineBanner(w),
    dateHeader(w, 'Today'), ...rows(w, [[0, 'Unplayed'], [1, 'Downloaded'], [2, 'Unplayed'], [3, 'Downloaded']]),
    dateHeader(w, 'Yesterday'), ...rows(w, [[4, 'Unplayed'], [5, 'Downloaded'], [6, 'Unplayed'], [7, 'Unplayed']])] });
  win.findAll((n) => n.name === 'Icon/arrow.clockwise').forEach((n) => (n.opacity = 0.35));
  return win;
}
const podcastRows = (w, rows) => joinRows(rows.map(([i, s]) => row(i, s, 'Default', w, false)));

function buildScreensStart(page) {
  const pairs = [
    screen('1.1', 'First launch', 'The window on first open: no podcasts yet. Add Podcast is the default action; importing is the other way in.', (m) => appWindow(m, { title: 'Inbox', subtitle: '', sidebar: { podcasts: [], counts: { Inbox: '', Queue: '', Downloads: '' } }, content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['No podcasts']))] })),
    screen('1.2', 'Dragging an OPML file in', 'An OPML file is dragged over the window. The whole content area becomes the drop target.', (m) => appWindow(m, { title: 'Inbox', subtitle: '', sidebar: { podcasts: [], dropTarget: true, counts: { Inbox: '', Queue: '', Downloads: '' } }, content: (w, h) => [centered(w, h, dropOverlay(false, w - 48, h - 48))] })),
    screen('1.3', 'Importing subscriptions', 'Each feed is fetched in turn. Failures don’t stop the import; Stop keeps what was already added.', (m) => appWindow(m, { title: 'Inbox', subtitle: '', sidebar: { podcasts: PODCASTS.slice(0, 2) }, dim: true, overlay: [[importSheet()]], content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['No podcasts']))] })),
    screen('1.4', 'Import finished with failures', 'A summary only when something went wrong; a clean import just closes the sheet.', (m) => appWindow(m, { title: 'Inbox', subtitle: 'Updating…', toolbar: 'Refreshing', sidebar: { states: { 'The Daily': 'Updating', Radiolab: 'Error' } }, dim: true, overlay: [[alertBox({ title: 'Imported 22 of 24 podcasts', message: 'Radiolab and 99% Invisible couldn’t be reached. They stay in your subscriptions and are tried again at the next refresh.' })]], content: (w) => [skeleton('Episode row', w), skeleton('Episode row', w), skeleton('Episode row', w)] })),
    screen('1.5', 'Add Podcast · ready', '⌘N opens the sheet with its text field focused.', (m) => appWindow(m, { dim: true, overlay: [[addPodcastSheet('Empty')]], content: inboxContent() })),
    screen('1.6', 'Add Podcast · searching', 'Results load as the listener types, after a short pause.', (m) => appWindow(m, { dim: true, overlay: [[addPodcastSheet('Searching')]], content: inboxContent() })),
    screen('1.7', 'Add Podcast · results', 'Each result shows whether it is already subscribed. Subscribing happens in place; the sheet stays open for more.', (m) => appWindow(m, { dim: true, overlay: [[addPodcastSheet('Results')]], content: inboxContent() })),
    screen('1.8', 'Add Podcast · no results', 'Nothing matched. The hint points to the feed address route.', (m) => appWindow(m, { dim: true, overlay: [[addPodcastSheet('No results')]], content: inboxContent() })),
    screen('1.9', 'Add Podcast · directory unreachable', 'The search directory didn’t answer, for example while offline.', (m) => appWindow(m, { dim: true, overlay: [[addPodcastSheet('Unreachable')]], content: inboxContent() })),
    screen('1.10', 'Add Podcast · checking a feed address', 'A pasted address is fetched and checked before subscribing.', (m) => appWindow(m, { dim: true, overlay: [[feedAddressSheet('Checking')]], content: inboxContent() })),
    screen('1.11', 'Add Podcast · not a feed', 'The address answered, but with a web page instead of a feed.', (m) => appWindow(m, { dim: true, overlay: [[feedAddressSheet('Invalid')]], content: inboxContent() })),
    screen('1.12', 'New podcast loading', 'Right after subscribing, the podcast opens while its episodes load. Its back catalogue doesn’t go to the Inbox.', (m) => appWindow(m, { selected: 'Syntax', title: 'Syntax', subtitle: 'Loading episodes…', toolbar: 'Refreshing', sidebar: { states: { Syntax: 'Updating' } }, content: (w) => [podcastHeader(w, { loading: true, meta: 'Web development', desc: 'Loading…' }), skeleton('Episode row', w), skeleton('Episode row', w), skeleton('Episode row', w), skeleton('Episode row', w)] })),
  ];
  placePairs(page, pairs, { title: 'Screens · Start and add', subtitle: 'First launch, importing, and every state of adding a podcast.', index: '1.1 First launch · 1.2 Dragging OPML · 1.3 Importing · 1.4 Import summary · 1.5–1.9 Add Podcast: ready, searching, results, no results, unreachable · 1.10–1.11 Feed address: checking, not a feed · 1.12 New podcast loading' });
}

function buildScreensLibrary(page) {
  const dragged = (at) => { const [title, podcast, seed, label] = EPISODES[QUEUE_ROWS[at][0]]; return dragPreview({ width: WIN_W - 220, rows: [{ title, podcast, seed, label, date: `${24 - QUEUE_ROWS[at][0]} Dec 2026` }] }); };
  const menuAt = (ctx) => inst(COMPONENT_SETS.menu, { Context: ctx });
  const podcastSettings = () => sheet('Planet Money Settings', [
    formGroup('', [
      ['New episodes go to', popup('Inbox')], ['Download new episodes', sw(false)], ['Playback speed', popup('1.2×')],
      ['Skip intro', stepper('30 s')], ['Skip outro', stepper('0 s')], ['Keep updated', sw(true), 'Refresh this podcast on the schedule'],
    ].map(([a, b, c]) => [a, b, c])),
  ], [spacer(), pill('Done', 'prominent')], { w: 592, showTitle: true });
  const pairs = [
    screen('2.1', 'Inbox', 'New episodes arrive here, grouped by day. The listener queues, downloads or removes each one from the keyboard.', (m) => appWindow(m, { player: 'Playing', content: inboxContent() })),
    screen('2.2', 'Context menu on a selection', 'Right-click or Control-click acts on every selected row.', (m) => appWindow(m, { player: 'Playing', content: inboxContent([[0, 'Unplayed', 'Selected'], [1, 'Unplayed', 'Selected'], [2, 'Downloading', 'Selected'], [3, 'Unplayed'], [4, 'Downloaded'], [5, 'Failed'], [6, 'Unplayed'], [7, 'Unplayed']]), overlay: [[menuAt('Several episodes'), 560, 150]] })),
    screen('2.3', 'Refreshing all podcasts', 'Progress in the toolbar subtitle and per podcast in the sidebar. The list stays usable; new rows appear as they arrive.', (m) => appWindow(m, { toolbar: 'Refreshing', subtitle: 'Updating 12 of 40…', player: 'Playing', sidebar: { states: { 'Hidden Brain': 'Updating', 'The Daily': 'Updating', Radiolab: 'Updating' } }, content: inboxContent() })),
    screen('2.4', 'Refresh finished with errors', 'A banner sums up failures; each failed podcast keeps its warning until it refreshes.', (m) => appWindow(m, { player: 'Playing', content: (w) => [bannerNode(w, 'Error', '2 podcasts couldn’t refresh', 'Syntax and Radiolab didn’t respond. Their downloaded episodes still play.', 'Try Again'), ...inboxContent()(w)] })),
    screen('2.5', 'Inbox Zero', 'Every new episode has been triaged.', (m) => appWindow(m, { subtitle: 'No episodes', sidebar: { counts: { Inbox: '' } }, player: 'Paused', content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['Inbox empty']))] })),
    screen('2.6', 'Queue', 'Plays top to bottom. The toolbar adds sort and lock.', (m) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: '8 episodes · 4 h 12 min', toolbar: 'With sort', player: 'Playing', content: queueContent() })),
    screen('2.7', 'Queue · sort menu', 'Sorting reorders once; Manual Order keeps whatever order the listener made.', (m) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: '8 episodes · 4 h 12 min', toolbar: 'With sort', player: 'Playing', content: queueContent(), overlay: [[menuAt('Sort'), 544, 46]] })),
    screen('2.8', 'Queue · dragging to reorder', 'Click and hold a row, then drag it. An insertion line shows where it will land.', (m) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: '8 episodes · 4 h 12 min', toolbar: 'With sort', player: 'Playing', content: queueContent(QUEUE_ROWS.map((r, i) => (i === 4 ? [r[0], r[1], 'Selected unfocused'] : r))), overlay: [[insertionLine(WIN_W - 220), 220, 216], [dragged(4), 246, 238]] })),
    screen('2.9', 'Queue · locked', 'Locked: drags, sorting and new items at the front are refused, so the order can’t change by accident.', (m) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: 'Locked · 8 episodes', toolbar: 'Locked', player: 'Playing', content: queueContent() })),
    screen('2.10', 'Queue · empty', 'Nothing queued yet.', (m) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: 'No episodes', toolbar: 'With sort', sidebar: { counts: { Queue: '' } }, content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['Queue empty']))] })),
    screen('2.11', 'All Episodes with a filter', 'Every episode of every podcast, newest first. The filter bar narrows it to unplayed or in progress.', (m) => appWindow(m, { selected: 'All Episodes', title: 'All Episodes', subtitle: '4,812 episodes', player: 'Playing', content: (w) => [filterBar(w, 'Unplayed'), ...episodes(w, [[0], [1], [2], [3, 'Unplayed', 'Default', false, true, true], [4], [5], [6], [7]])] })),
    screen('2.12', 'Searching a list', '⌘F searches episode titles in the current view. Matches update as the listener types.', (m) => appWindow(m, { toolbar: 'Search', subtitle: '3 matches', player: 'Playing', content: (w) => episodes(w, [[0, 'Unplayed', 'Selected'], [4, 'Downloaded'], [3]]) })),
    screen('2.13', 'Search · no matches', 'Nothing in this view matches.', (m) => appWindow(m, { toolbar: 'Search', subtitle: 'No matches', player: 'Playing', content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['No matches']))] })),
    screen('2.14', 'Favorites', 'Starred episodes, most recently starred first. Cleanup never removes them; clicking a star unmarks the episode.', (m) => appWindow(m, { selected: 'Favorites', title: 'Favorites', subtitle: '6 episodes', player: 'Playing', content: (w) => episodes(w, [[1, 'Played'], [3, 'Unplayed'], [5, 'Played'], [6, 'In progress'], [2, 'Played'], [7, 'Unplayed']].map(([i, s]) => [i, s, 'Default', false, true, true])) })),
    screen('2.15', 'Favorites · empty', 'No favorites yet.', (m) => appWindow(m, { selected: 'Favorites', title: 'Favorites', subtitle: 'No episodes', content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['No favorites']))] })),
    screen('2.16', 'History', 'Everything listened to, including episodes in progress, most recent first and grouped by day. Episodes only marked as played stay out.', (m) => appWindow(m, { selected: 'History', title: 'History', subtitle: '5 episodes', player: 'Paused', content: (w) => [dateHeader(w, 'Today'), ...episodes(w, [[0, 'In progress'], [1, 'Played']]), dateHeader(w, 'Sunday'), ...episodes(w, [[2, 'Played'], [3, 'Played'], [4, 'Played']])] })),
    screen('2.17', 'Subscriptions', 'All podcasts as a grid, with new-episode counts and refresh problems.', (m) => appWindow(m, { selected: 'Subscriptions', title: 'Subscriptions', subtitle: '11 podcasts', player: 'Playing', content: subscriptionGrid })),
    screen('2.18', 'Podcast', 'One podcast’s episodes, without repeated artwork.', (m) => appWindow(m, { selected: 'Planet Money', title: 'Planet Money', subtitle: '355 episodes', player: 'Playing', content: (w) => [podcastHeader(w, { title: 'Planet Money', seed: 0, label: 'PM', meta: 'NPR · 355 episodes · Updated today', desc: 'The economy, explained, with stories and surprises.' }), ...podcastRows(w, [[0, 'In progress'], [4, 'Unplayed'], [0, 'Downloaded'], [4, 'Played'], [0, 'Played']])] })),
    screen('2.19', 'Podcast · feed error', 'The refresh error sits at the top of the podcast, with a way to retry.', (m) => appWindow(m, { selected: 'Syntax', title: 'Syntax', subtitle: '912 episodes', player: 'Playing', content: (w) => [bannerNode(w, 'Error', 'Syntax couldn’t refresh', 'The server didn’t respond on 28 December. Episodes you already have still play.', 'Try Again'), podcastHeader(w, { buttons: [pill('Try Again', 'bordered', { sym: 'arrow.clockwise' }), pill('Settings', 'bordered', { sym: 'gearshape' })] }), ...podcastRows(w, [[2, 'Unplayed'], [6, 'Downloaded'], [2, 'Played']])] })),
    screen('2.20', 'Podcast settings', 'Per-podcast choices, applied as soon as they change.', (m) => appWindow(m, { selected: 'Planet Money', title: 'Planet Money', subtitle: '355 episodes', dim: true, overlay: [[podcastSettings()]], content: (w) => [podcastHeader(w, { title: 'Planet Money', seed: 0, label: 'PM' })] })),
    screen('2.21', 'Unsubscribe', 'The only triage-adjacent action that asks first, because it removes episodes, downloads and progress for good.', (m) => appWindow(m, { selected: 'Planet Money', title: 'Planet Money', subtitle: '355 episodes', dim: true, overlay: [[alertBox({ title: 'Unsubscribe from “Planet Money”?', message: 'Its episodes, 4 downloads and your listening progress will be removed from this Mac.', primary: 'Unsubscribe', cancel: 'Cancel', destructive: true })]], content: (w) => [podcastHeader(w, { title: 'Planet Money', seed: 0, label: 'PM' })] })),
    screen('2.22', 'Notes · nothing selected', 'The inspector open with no selection.', (m) => appWindow(m, { inspector: () => notesInspector({ state: 'Empty' }), content: inboxContent([[0], [1], [2], [3], [4, 'Downloaded'], [5], [6], [7]]) })),
    screen('2.23', 'Offline', 'No network: undownloaded episodes keep readable text but their artwork and play button dim, since triage still works offline. Downloads still play. Refresh dims too. The banner stays out of Downloads, where each row says it is waiting.', (m) => offlineWindow(m, {})),
    screen('2.24', 'Queue · context menu', 'In the Queue the menu adds Move Up and Move Down. The first and last episodes leave out the one that doesn’t apply.', (m) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: '8 episodes · 4 h 12 min', toolbar: 'With sort', player: 'Playing', content: queueContent([[0, 'In progress', 'Now playing'], [1, 'Downloaded'], [2, 'Unplayed', 'Selected'], ...QUEUE_ROWS.slice(3)]), overlay: [[menuAt('Queue episode'), 560, 190]] })),
  ];
  placePairs(page, pairs, { title: 'Screens · Library and triage', subtitle: 'Inbox, Queue, browsing, searching and podcasts, with their loading, empty, menu and error states.', index: '2.1 Inbox · 2.2 Context menu · 2.3 Refreshing · 2.4 Refresh errors · 2.5 Inbox Zero · 2.6–2.10 Queue: list, sort, drag, locked, empty · 2.11 All Episodes · 2.12–2.13 Search · 2.14–2.15 Favorites · 2.16 History · 2.17 Subscriptions · 2.18–2.21 Podcast: view, feed error, settings, unsubscribe · 2.22 Notes empty · 2.23 Offline · 2.24 Queue context menu' });
}

function buildScreensPlayback(page) {
  const q = queueContent();
  const qWin = (m, player, extra = {}) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: '8 episodes · 4 h 12 min', toolbar: 'With sort', player, inspector: extra.inspector, overlay: extra.overlay, content: extra.content || q });
  const pairs = [
    screen('3.1', 'Starting an episode', 'Play pressed: the player bar shows the episode at once and a spinner until audio starts.', (m) => qWin(m, 'Loading')),
    screen('3.2', 'Playing, with chapters and notes', 'The inspector follows the playing episode; the current chapter is highlighted and clickable times seek.', (m) => qWin(m, 'Playing', { inspector: () => notesInspector() })),
    screen('3.3', 'Paused', 'Resuming after a pause rewinds a few seconds so the listener keeps the thread.', (m) => qWin(m, 'Paused')),
    screen('3.4', 'Stream lost · reconnecting', 'The stream dropped. Playback position is kept and the app retries on its own.', (m) => qWin(m, 'Reconnecting')),
    screen('3.5', 'Can’t play', 'The episode failed to load. The message says why; Try Again retries.', (m) => qWin(m, 'Error')),
    screen('3.6', 'Speed', 'Clicking the speed opens a menu of steps; the choice can be saved for this podcast.', (m) => qWin(m, 'Playing', { overlay: [[inst(COMPONENT_SETS.menu, { Context: 'Speed' }), 756, 446]] })),
    screen('3.7', 'Sleep timer · choosing', 'The moon button offers fixed times or the end of the episode.', (m) => qWin(m, 'Playing', { overlay: [[inst(COMPONENT_SETS.menu, { Context: 'Sleep timer' }), 842, 460]] })),
    screen('3.8', 'Sleep timer · running', 'The remaining time replaces the moon button. Playback fades out at zero.', (m) => qWin(m, 'Sleep timer')),
    screen('3.9', 'Queue finished', 'The last queued episode ended. Playback stops; the finished episode is marked played and leaves the queue.', (m) => appWindow(m, { selected: 'Queue', title: 'Queue', subtitle: 'No episodes', toolbar: 'With sort', sidebar: { counts: { Queue: '' } }, player: 'Paused', content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['Queue finished']))] })),
    screen('3.10', 'Menu bar mini player', 'Playback continues with the window closed. The menu bar item opens the mini player.', (m) => desktop(m, { menuExtraOn: true, overlays: [[miniPlayer('Playing'), 690, 32]] })),
    screen('3.11', 'Mini player · nothing playing', 'With nothing loaded, the mini player offers to start the queue.', (m) => desktop(m, { menuExtraOn: true, overlays: [[miniPlayer('Nothing playing'), 690, 32]] })),
    screen('3.12', 'Now Playing in Control Center', 'The system Now Playing module shows the episode; media keys and AirPlay work from here.', (m) => desktop(m, { overlays: [[vbox({ name: 'Control Center', w: 320, pad: 14, gap: 12, radius: 18, fill: 'Background/Menu', effects: [blur(30), shadow(8, 24, 0.25)] }, [
      hbox({ gap: 10 }, [artImage(56, 0, 'PM'), vbox({ gap: 2 }, [text('Why prices feel higher', 'Body Emphasized'), text('Planet Money', 'Subheadline', 'Label/Secondary'), text('MacAntPod', 'Caption 1', 'Label/Tertiary')])]),
      slider(292, 0.32, { size: 'Mini' }),
      hbox({ w: 292, justify: 'center', gap: 28 }, [icon('gobackward.15', 17, 'Label/Primary', 24), icon('pause.fill', 24, 'Label/Primary', 30), icon('goforward.30', 17, 'Label/Primary', 24)]),
    ]), 760, 34]] })),
  ];
  placePairs(page, pairs, { title: 'Screens · Playback', subtitle: 'Every player state, its menus, and playback outside the window.', index: '3.1 Starting · 3.2 Playing with chapters · 3.3 Paused · 3.4 Reconnecting · 3.5 Can’t play · 3.6 Speed · 3.7–3.8 Sleep timer · 3.9 Queue finished · 3.10–3.11 Mini player · 3.12 Control Center' });
}

function buildScreensSystem(page) {
  const dl = (w, rows) => joinRows(rows.map(([title, status, seed, label, detail]) => downloadRow({ title, status, seed, label, detail, width: w })));
  const general = (m) => settingsWindow(m, 'General', [
    formGroup('Refresh', [['Check for new episodes', popup('Every 12 hours')], ['Refresh when the Mac wakes', sw(true)]], 'Refresh only runs while MacAntPod is open. Missed refreshes happen at the next launch.'),
    formGroup('New episodes', [['New episodes go to', popup('Inbox')], ['Notify me about new episodes', sw(false)]]),
    formGroup('Menu bar', [['Show in the menu bar', sw(true)]]),
  ]);
  const playback = (m) => settingsWindow(m, 'Playback', [
    formGroup('Skipping', [['Skip back', popup('15 seconds')], ['Skip forward', popup('30 seconds')], ['Rewind after a pause', sw(true), 'Up to 10 seconds, longer after a long pause']]),
    formGroup('Queue', [['Add new items to', popup('Back of the queue')], ['When an episode ends', popup('Play the next one')]]),
    formGroup('Speed', [['Default speed', popup('1×')]]),
  ]);
  const downloads = (m) => settingsWindow(m, 'Downloads', [
    formGroup('Automatic downloads', [['Download new episodes', sw(true)], ['Keep at most', stepper('50')], ['Only on Wi-Fi or Ethernet', sw(false)]], 'New downloads stop at this many episodes. Favorites and queued episodes are never deleted.'),
    formGroup('Cleanup', [['Delete after playing', sw(false)], ['Delete played episodes after', popup('Never')]]),
  ]);
  const advanced = (m) => settingsWindow(m, 'Advanced', [
    vbox({ gap: 10 }, [hbox({ pad: [0, 10] }, [text('Storage', 'Headline')]), vbox({ w: 560, pad: 10, radius: 12, fill: 'Fill/Quaternary', gap: 10 }, [storageMeter('Normal', false, 540), hbox({ gap: 8 }, [pill('Show in Finder', 'bordered', { sym: 'folder' }), pill('Clean Up Now…')])])]),
    formGroup('Subscriptions', [['Export subscriptions as OPML', pill('Export…')], ['Import subscriptions', pill('Import…')]]),
    formGroup('Reset', [['Delete all downloads', pill('Delete…')]]),
  ]);
  const about = (m) => vbox({ name: 'About window', mode: m, w: 300, pad: [44, 24, 24, 24], gap: 8, align: 'center', radius: 17, fill: 'Background/Window', stroke: 'Separator', effects: [shadow(20, 60, 0.3)] }, [
    [inst(COMPONENT_SETS.windowControls, { State: 'Active' }), { abs: [19, 19] }],
    appIcon(96), text('MacAntPod', 'Title 2', 'Label/Primary', { weight: 'Bold' }), text('Version 0.3 (beta)', 'Subheadline', 'Label/Secondary'),
    text('A podcast app for the Mac, inspired by AntennaPod’s way of working.', 'Callout', 'Label/Primary', { w: 240, align: 'CENTER' }),
    text('Apache License 2.0 · No accounts, ads or tracking', 'Caption 1', 'Label/Secondary', { w: 240, align: 'CENTER' }),
    hbox({ gap: 8, pad: [6, 0, 0, 0] }, [pill('Source Code'), pill('Licenses')]),
  ]);
  const onDesk = (node) => (m) => { const n = node(m); return desktop(m, { overlays: [[n, centerX(n), 90]] }); };
  const pairs = [
    screen('4.1', 'Downloads in progress', 'Active, waiting, paused, failed and finished downloads, each with the actions that fit. The badge counts those downloading or waiting; the subtitle adds what the files take up.', (m) => appWindow(m, { selected: 'Downloads', title: 'Downloads', subtitle: '2 downloading · 1.2 GB', player: 'Playing', content: (w) => [...dl(w, [['Syntax: Episode 900', 'Downloading', 3, 'SY'], ['Why prices feel higher', 'Downloading', 0, 'PM'], ['The science of second chances', 'Waiting', 2, 'HI'], ['A map of everything', 'Paused', 5, 'RL'], ['Server components, two years in', 'Failed', 3, 'SY'], ['How a tiny bank changed lending', 'Downloaded', 0, 'PM']])] })),
    screen('4.2', 'Downloads · empty', 'Nothing downloaded.', (m) => appWindow(m, { selected: 'Downloads', title: 'Downloads', subtitle: 'No downloads', sidebar: { counts: { Downloads: '' } }, content: (w, h) => [centered(w, h, emptyView(EMPTY_TYPES['No downloads']))] })),
    screen('4.3', 'Download failed · details', 'Clicking the reason explains it in full and offers to retry. The popover points at what was clicked, and may extend past the window; the system keeps it on the screen.', (m) => appWindow(m, { selected: 'Downloads', title: 'Downloads', subtitle: '1 failed · 48 MB', sidebar: { counts: { Downloads: '' } }, content: (w) => dl(w, [['Server components, two years in', 'Failed', 3, 'SY', 'The server returned an error.'], ['How a tiny bank changed lending', 'Downloaded', 0, 'PM']]), overlay: [[popoverBelow(popoverFrame('Download Failed', [text('The server returned an error (HTTP 503). It often helps to try again later.', 'Body', 'Label/Primary', { w: 268 }), hbox({ gap: 8 }, [pill('Try Again', 'prominent'), pill('Remove Download')])], false, 300), 150), 232, 98]] })),
    screen('4.4', 'Disk almost full', 'Automatic downloads pause before the disk fills; the banner offers cleanup.', (m) => appWindow(m, { selected: 'Downloads', title: 'Downloads', subtitle: 'Paused · disk almost full', sidebar: { counts: { Downloads: '1' } }, content: (w) => [bannerNode(w, 'Warning', 'Downloads are paused', 'Your disk is almost full. Delete played episodes to make room.', 'Clean Up…'), hbox({ w, pad: [12, 20] }, [storageMeter('Almost full', false, w - 40)]), ...dl(w, [['Syntax: Episode 900', 'Paused', 3, 'SY'], ['The science of second chances', 'Waiting', 2, 'HI'], ['How a tiny bank changed lending', 'Downloaded', 0, 'PM']])] })),
    screen('4.5', 'Clean up · confirm', 'Cleanup says exactly what goes and what stays.', (m) => appWindow(m, { selected: 'Downloads', title: 'Downloads', subtitle: '48 episodes · 9.6 GB', sidebar: { counts: { Downloads: '' } }, dim: true, overlay: [[alertBox({ title: 'Delete 31 played episodes?', message: 'This frees 6.2 GB. Favorites and queued episodes are kept.', primary: 'Delete', cancel: 'Cancel', destructive: true })]], content: (w) => dl(w, [['How a tiny bank changed lending', 'Downloaded', 0, 'PM'], ['CSS that finally works', 'Downloaded', 3, 'SY'], ['Why we love to complain', 'Downloaded', 2, 'HI']]) })),
    screen('4.6', 'Settings · General', 'Refresh schedule, where new episodes go, notifications and the menu bar item.', onDesk(general)),
    screen('4.7', 'Settings · Playback', 'Skip lengths, rewind after pause, queue behavior and default speed.', onDesk(playback)),
    screen('4.8', 'Settings · Downloads', 'Automatic downloads with their limit, and cleanup. Delete after playing starts off.', onDesk(downloads)),
    screen('4.9', 'Settings · Advanced', 'Storage, OPML export and import, and resetting downloads.', onDesk(advanced)),
    screen('4.10', 'Notification', 'New episodes, grouped per refresh, only if the listener turned notifications on.', (m) => desktop(m, { overlays: [[notification('New episodes'), WIN_W - 360, 36]] })),
    screen('4.11', 'About', 'Version, license and the promise: no accounts, ads or tracking.', onDesk(about)),
    screen('4.12', 'Narrow window', 'With the sidebar hidden, the window narrows to 500 points. The toolbar button brings the sidebar back beside the list.', (m) => appWindow(m, { collapsed: true, width: 740, player: 'Playing', content: inboxContent() })),
  ];
  placePairs(page, pairs, { title: 'Screens · Downloads, settings and system', subtitle: 'Downloads and storage, the Settings window, and the system surfaces the app appears in.', index: '4.1 Downloads · 4.2 Empty · 4.3 Failed details · 4.4 Disk almost full · 4.5 Clean up · 4.6–4.9 Settings: General, Playback, Downloads, Advanced · 4.10 Notification · 4.11 About · 4.12 Narrow window' });
}
