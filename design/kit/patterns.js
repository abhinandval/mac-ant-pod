// Patterns page: how components combine for recurring situations.
function setTexts(node, map) {
  for (const [name, value] of Object.entries(map)) {
    const t = node.findOne((n) => n.type === 'TEXT' && n.name === name);
    if (t) t.characters = value;
  }
  return node;
}
const EPISODES = [
  ['Why prices feel higher than the numbers say', 'Planet Money', 0, 'PM'],
  ['The science of second chances', 'Hidden Brain', 2, 'HI'],
  ['Server components, two years in', 'Syntax', 3, 'SY'],
  ['The ocean’s quietest sound', 'Radiolab', 5, 'RL'],
  ['How a tiny bank changed lending', 'Planet Money', 0, 'PM'],
  ['Why we love to complain', 'Hidden Brain', 2, 'HI'],
  ['CSS that finally works', 'Syntax', 3, 'SY'],
  ['A map of everything', 'Radiolab', 5, 'RL'],
];
// Rows in patterns and screens use the same builder as the Episode row component, with real content.
function row(i, status = 'Unplayed', state = 'Default', width = 760, artwork = true, queued = false, favorite = false) {
  const [title, podcast, seed, label] = EPISODES[i % EPISODES.length];
  return episodeRow({ state, status, title, podcast, seed, label, queued, favorite, date: `${24 - i} Dec 2026`, component: false, width, artwork });
}

function patternFrame(title, mode, content, w = 760) {
  joinRows(content.filter((n) => n.name === 'Episode row'));
  return vbox({ name: title, mode, w, gap: 0, fill: 'Background/Content', radius: 12, clip: true, stroke: 'Separator' }, content);
}

function buildPatterns(page) {
  const skeleton = () => hbox({ name: 'Skeleton row', w: 760, h: 56, pad: [0, 26], gap: 10 }, [
    rect(40, 40, 'Fill/Secondary', { radius: 5 }),
    vbox({ gap: 6 }, [rect(320, 10, 'Fill/Secondary', { radius: 5 }), rect(180, 8, 'Fill/Tertiary', { radius: 4 })]),
  ]);
  const loading = (mode) => section('Loading', 'Lists appear at once from the local library. Skeleton rows show only on first launch while feeds load; a refresh never blanks a list, it shows progress in the toolbar and the sidebar.',
    hbox({ gap: 24, align: 'start' }, [
      patternFrame('First launch', mode, [skeleton(), skeleton(), skeleton(), skeleton()], 760),
      vbox({ gap: 8, w: 420 }, [
        text('Refreshing', 'Headline', 'Doc/Text'),
        hbox({ mode, gap: 8, pad: 12, fill: 'Background/Window', radius: 12 }, [inst(COMPONENT_SETS.sidebarItem, { Type: 'Podcast', State: 'Updating' })]),
        text('Each podcast shows its own spinner while it refreshes; one slow feed never blocks the others.', 'Callout', 'Doc/Muted', { w: 420 }),
      ]),
    ]),
    ['No spinner in the middle of a list that already has content.', 'Refresh errors go to the podcast and a banner, never to a modal alert.'], mode);

  const multi = (mode) => section('Selection and keyboard triage', 'Lists support single and multiple selection. Every triage action works on the whole selection and can be undone with ⌘Z; selection then moves to the next row so the listener can keep going.',
    hbox({ gap: 24, align: 'start' }, [
      patternFrame('Multiple selection', mode, [row(0, 'Unplayed', 'Selected'), row(1, 'Unplayed', 'Selected'), row(2, 'Unplayed'), row(3, 'In progress')]),
      vbox({ name: 'Shortcuts', gap: 8, w: 440 }, [
        text('Triage keys', 'Headline', 'Doc/Text'),
        ...[['⌘↩', 'Add to the queue'], ['⇧⌘↩', 'Play next'], ['Delete', 'Remove from the Inbox or Queue'], ['⇧⌘U', 'Mark as played'], ['⇧⌘F', 'Favorite or unfavorite'], ['⌘D', 'Download (planned)'], ['Space', 'Play or pause'], ['⌘Z', 'Undo the last action']].map(([k, d]) =>
          hbox({ gap: 12 }, [hbox({ mode, w: 64 }, [setTexts(inst(COMPONENT_SETS.keycap, { Key: '⌘' }), { Key: k })]), text(d, 'Body', 'Doc/Text')])),
      ]),
    ]),
    ['Selection survives a refresh.', 'After removing rows, the next row is selected; at the end, the previous one.', 'Undo restores the rows and their selection.'], mode);

  const dropLine = () => hbox({ name: 'Insertion line', w: 760, h: 4, pad: [0, 20], gap: 0 }, [circle(6, 'Accent', { stroke: 'Accent', strokeWeight: 1 }), [rect(700, 2, 'Accent', { radius: 1 }), { grow: 1 }]]);
  const dragged = () => { const d = row(4, 'Unplayed', 'Selected unfocused'); d.opacity = 0.5; return d; };
  const reorder = (mode) => section('Reordering the queue', 'Drag rows to reorder the queue. An accent insertion line shows where the rows will land. A locked queue (lock.fill in the toolbar) ignores drags and sorting.',
    patternFrame('Drag to reorder', mode, [row(0, 'In progress', 'Now playing'), row(1), dropLine(), row(2), dragged(), row(3, 'Downloaded')]),
    ['Reordering with the keyboard: ⌥⌘↑ and ⌥⌘↓ move the selection.', 'Dropping files (OPML) on the sidebar highlights the Subscriptions header as a drop target.'], mode);

  const errors = (mode) => section('Errors', 'Errors stay close to what failed. A feed error lives on its podcast; a download error on its row; a playback error in the player bar. Only failures that stop the listener from going on use an alert.',
    vbox({ gap: 16 }, [
      hbox({ mode, pad: 16, fill: 'Background/Content', radius: 12 }, [setTexts(inst(COMPONENT_SETS.banner, { Type: 'Error' }), {})]),
      hbox({ gap: 24, align: 'start' }, [
        patternFrame('Row error', mode, [row(5, 'Failed'), row(6, 'Downloaded')]),
        vbox({ gap: 8, w: 440 }, [text('Writing error messages', 'Headline', 'Doc/Text'), ...[
          'Say what happened in plain words, then what to do: “The server didn’t respond. Try again later.”',
          'Never show raw error codes in the title; put technical detail behind Show Details.',
          'Offer the fix as a button when there is one: Try Again, Clean Up…, Choose Another File….',
        ].map((s) => text('•  ' + s, 'Body', 'Doc/Muted', { w: 440 }))]),
      ]),
    ]), [], mode);

  buildPatternsExtra(page, [loading, multi, reorder, errors]);
}

function buildPatternsExtra(page, frames) {
  const menus = (mode) => section('Menus and commands', 'Every action has one home in the menu bar, with its shortcut. Context menus and toolbar buttons repeat the most common ones; they never hold a command the menu bar lacks.',
    hbox({ gap: 32, align: 'start' }, [
      hbox({ mode, pad: 24, fill: 'Background/Window', radius: 12 }, [inst(COMPONENT_SETS.menu, { Context: 'Episode' })]),
      vbox({ gap: 8, w: 560 }, [text('Menu bar', 'Headline', 'Doc/Text'), ...[
        ['File', 'Add Podcast… ⌘N · Refresh All ⌘R · Refresh Podcast · Unsubscribe… · Import Subscriptions… · Export Subscriptions…'],
        ['Edit', 'Undo ⌘Z · Select All ⌘A · Find ⌘F'],
        ['View', 'Inbox ⌘1 · Queue ⌘2 · All Episodes ⌘3 · Favorites ⌘4 · History ⌘5 · Downloads ⌘6 (planned) · Show Inspector ⌃⌘I'],
        ['Episode', 'Play · Play Next ⇧⌘↩ · Add to Queue ⌘↩ · Remove ⌘⌫ · Mark as Played ⇧⌘U · Favorite ⇧⌘F · Download ⌘D (planned)'],
        ['Playback', 'Play/Pause Space · Skip Forward ⇧⌘→ · Skip Back ⇧⌘← · Speed · Sleep Timer (planned)'],
        ['Window, Help', 'Standard items'],
      ].map(([m, d]) => hbox({ gap: 12, align: 'start' }, [text(m, 'Body Emphasized', 'Doc/Text', { w: 100 }), text(d, 'Body', 'Doc/Muted', { w: 440 })]))]),
    ]), mode);
  placePairs(page, [...frames, menus].map(both), { title: 'Patterns', subtitle: 'How components combine for loading, selection, reordering, errors and commands.' });
}
