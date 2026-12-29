// Cover and Foundations pages.
const PAGE_W = 1440;

function coverFrame(mode) {
  const contents = [
    ['Foundations', 'Color, type, spacing, radius, materials, icons, layout, accessibility'],
    ['Components', 'Every control and app element, with its sizes and states'],
    ['Patterns', 'Empty states, errors, loading, menus, feedback'],
    ['Screens', 'Every window and state of the app, by flow: start, library, playback, downloads and settings, system'],
  ];
  return vbox({ name: `Cover · ${mode === 'dark' ? 'Dark' : 'Light'}`, w: COLUMN_W, gap: 40, pad: [96, 96, 96, 96], fill: 'Doc/Surface', radius: 24, mode }, [
    hbox({ gap: 20 }, [
      box({ name: 'App mark', w: 88, h: 88, radius: 20, fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: rgba('5E5CE6') }, { position: 1, color: rgba('BF5AF2') }] }] }, [
        [icon('antenna.radiowaves.left.and.right', 44, 'Label/On accent', 88), { abs: [0, 0] }],
      ]),
      vbox({ gap: 4 }, [
        text('MacAntPod', 'Large Title', 'Doc/Text', { weight: 'Bold' }),
        text('UI Kit · version 0.2 · 29 December 2026', 'Title 3', 'Doc/Muted'),
        text('Drawn as macOS 27. On macOS 26 the system draws its own controls, which look slightly different.', 'Body', 'Doc/Muted'),
      ]),
    ]),
    text('One source for every screen of MacAntPod. Build designs from these tokens and components, and the Swift code from the matching system controls, so the app keeps one look.', 'Title 2', 'Doc/Text', { w: 900 }),
    hbox({ gap: 20, align: 'start' }, contents.map(([t, d]) =>
      vbox({ name: t, w: 296, gap: 6, pad: 20, fill: 'Doc/Canvas', radius: 16 }, [text(t, 'Headline', 'Doc/Text'), text(d, 'Callout', 'Doc/Muted', { w: 256 })]))),
    vbox({ name: 'How to use', gap: 8 }, [
      text('How to use this kit', 'Title 3', 'Doc/Text', { weight: 'Semibold' }),
      ...[
        'Start from Apple’s system controls. The kit draws them so screens can be designed; the code uses the real control, not a copy.',
        'Every page has two columns: Light on the left, Dark on the right, with each frame beside its twin. Colors are variables with Light and Dark modes; never type a hex value into a design.',
        'Text uses the macOS text styles only. Sizes follow the system, so the app matches every other Mac app.',
        'Components are named Group/Name with variant properties such as Size, Style and State. Detach nothing: change the component instead.',
        'Every interactive component shows Default, Hover, Pressed, Disabled and Focused where macOS has them. Design keyboard focus, not only the pointer.',
        'Spacing is on a 4-point grid. Use the Spacing, Radius and Size variables rather than free numbers.',
        'Symbols are SF Symbols in their regular weight. Pick by meaning from the Iconography table, so the same action always has the same symbol.',
        'Need something new? Add it here first, with its states, then use it in a screen.',
      ].map((s) => text('•  ' + s, 'Body', 'Doc/Muted', { w: 1100 })),
    ]),
    vbox({ name: 'References', gap: 6 }, [
      text('References', 'Title 3', 'Doc/Text', { weight: 'Semibold' }),
      text('Apple Human Interface Guidelines (macOS) · the system controls of macOS 27, measured in the running app · SF Symbols 7 · Apple Podcasts for Mac (layout reference) · docs/PRD.md and CONTRIBUTING.md', 'Body', 'Doc/Muted', { w: 1100 }),
      text('SF Symbols and the system font are Apple’s, licensed for mockups of apps on Apple platforms. Don’t reuse them outside this project’s designs.', 'Callout', 'Doc/Muted', { w: 1100 }),
    ]),
  ]);
}
function buildCover(page) { placePairs(page, [both(coverFrame)]); }

function swatch(name, mode) {
  const desc = COLOR_TOKENS.find((t) => t[0] === name);
  const [h, a] = mode === 'dark' ? [desc[3], desc[4]] : [desc[1], desc[2]];
  const hex = '#' + h + (a < 1 ? ' · ' + Math.round(a * 100) + '%' : '');
  return vbox({ name, w: 200, gap: 8 }, [
    box({ name: 'Tile', w: 200, h: 64, radius: 10, clip: true, fill: 'Background/Content', stroke: 'Doc/Hairline' }, [[box({ name: 'Color', w: 200, h: 64, fill: name }), { abs: [0, 0] }]]),
    vbox({ gap: 2 }, [
      text(name.split('/').pop(), 'Body Emphasized', 'Doc/Text'),
      text(hex, 'Caption 1', 'Doc/Muted'),
      text(desc[5], 'Caption 1', 'Doc/Muted', { w: 200 }),
    ]),
  ]);
}

function colorSection(mode) {
  const groups = {};
  for (const t of COLOR_TOKENS) {
    const g = t[0].includes('/') ? t[0].split('/')[0] : 'Accent';
    if (g === 'Doc') continue;
    (groups[g] = groups[g] || []).push(t[0]);
  }
  const order = ['Label', 'Background', 'Fill', 'Control', 'Accent', 'Selection', 'Focus', 'Status', 'System', 'Window'];
  const merged = { 'Accent & selection': [...groups.Accent, ...groups.Selection, ...groups.Focus] };
  const blocks = order.filter((g) => !['Accent', 'Selection', 'Focus'].includes(g)).map((g) => [g, groups[g]]);
  blocks.splice(4, 0, ['Accent & selection', merged['Accent & selection']]);
  return section(
    'Color',
    'Semantic colors. This column shows each color’s ' + (mode === 'dark' ? 'Dark' : 'Light') + ' value; its twin column shows the other. Translucent colors are shown over the content background. In code, use the AppKit or SwiftUI equivalent named under each swatch.',
    blocks.map(([g, names]) => vbox({ name: g, gap: 12 }, [
      text(g, 'Title 3', 'Doc/Text', { weight: 'Semibold' }),
      hbox({ name: g + ' swatches', w: 1328, gap: 24, wrap: true, wrapGap: 24, align: 'start' }, names.map((n) => swatch(n, mode))),
    ])),
    [
      'Accent follows the listener’s system accent color. Never hard-code blue for selection, links or prominent buttons.',
      'Color never carries meaning alone: an unplayed dot comes with the bold title, an error with a symbol and text.',
      'Status colors are aliases of system colors, so they adapt to Increase Contrast and dark mode.',
    ], mode);
}

function typeSection(mode) {
  const sample = 'The Daily Briefing: what changed this week';
  const rows = TEXT_TOKENS.map(([name, size, lh, weight, swift]) =>
    hbox({ name, w: 1328, gap: 24, pad: [14, 0], stroke: 'Doc/Hairline', strokeAlign: 'INSIDE' }, [
      vbox({ w: 200, gap: 2 }, [text(name, 'Body Emphasized', 'Doc/Text'), text(swift, 'Caption 1', 'Doc/Muted')]),
      [text(sample, name, 'Doc/Text'), { grow: 1 }],
      text(`${size} / ${lh} · ${weight}`, 'Callout', 'Doc/Muted', { w: 160, align: 'RIGHT' }),
    ]));
  return section(
    'Typography',
    'San Francisco (SF Pro) in the standard macOS text styles. Body at 13 points is the default for lists and controls. Sizes and line heights match AppKit.',
    vbox({ name: 'Type scale', gap: 0 }, rows),
    [
      'Use a text style, never a raw size. In SwiftUI write .font(.subheadline), not .font(.system(size: 11)).',
      'Episode titles are Body; the line under them is Subheadline in Label/Secondary. Unplayed or current titles use Body Emphasized.',
      'Times and counters use monospaced digits (.monospacedDigit()) so they don’t jitter while playing.',
      'Truncate a single line at the end; never shrink text to fit.',
    ], mode);
}

function spacingSection(mode) {
  const bars = SPACING.map(([n, v]) => hbox({ name: 'Space ' + n, gap: 16 }, [
    text('Space/' + n, 'Body Emphasized', 'Doc/Text', { w: 100 }),
    rect(v * 4, 20, 'Doc/Spec fill', { radius: 3 }),
    text(v + ' pt', 'Callout', 'Doc/Muted'),
  ]));
  const radii = RADIUS.map(([n, v, d]) => vbox({ name: 'Radius ' + n, w: 170, gap: 8, align: 'start' }, [
    box({ w: 96, h: 64, radius: Math.min(v, 32), fill: 'Doc/Spec fill', stroke: 'Doc/Spec' }),
    text(n + (v === 999 ? ' · capsule' : ' · ' + v + ' pt'), 'Body Emphasized', 'Doc/Text'),
    text(d, 'Caption 1', 'Doc/Muted', { w: 160 }),
  ]));
  const sizes = SIZES.map(([n, v]) => hbox({ name: n, w: 320, gap: 8 }, [text(n, 'Callout', 'Doc/Text', { w: 220 }), text(v + ' pt', 'Callout', 'Doc/Muted')]));
  return section(
    'Spacing, radius and sizes',
    'A 4-point grid. Spacing, Radius and Size are variables, so spacing in a component can be bound to them instead of typed in.',
    [
      vbox({ name: 'Spacing', gap: 10 }, [text('Spacing', 'Title 3', 'Doc/Text', { weight: 'Semibold' }), ...bars]),
      vbox({ name: 'Radius', gap: 12 }, [text('Corner radius', 'Title 3', 'Doc/Text', { weight: 'Semibold' }), hbox({ gap: 16, align: 'start' }, radii)]),
      vbox({ name: 'Sizes', gap: 8 }, [text('Fixed sizes', 'Title 3', 'Doc/Text', { weight: 'Semibold' }), hbox({ w: 1328, wrap: true, gap: 24, wrapGap: 8 }, sizes)]),
    ],
    [
      'Inside a control: 4–8. Between related items: 8–12. Between groups: 16–24. Around a window’s content: 20.',
      'Nest radii: an inner corner is the outer radius minus the padding between them.',
      'Artwork corner radius is one eighth of its size, as the app’s ArtworkView does.',
    ], mode);
}

function materialSection(mode) {
  const mat = (mode) => {
    const card = (name, fillName, effects, r, sub) => vbox({ name, w: 200, h: 120, pad: 16, gap: 4, fill: fillName, radius: r, effects, justify: 'end' }, [
      text(name, 'Body Emphasized'), text(sub, 'Caption 1', 'Label/Secondary', { w: 168 }),
    ]);
    return box({ name: mode, mode, w: 1328, h: 260, radius: 16, clip: true, fill: 'Background/Window' }, [
      [box({ name: 'Backdrop', w: 1328, h: 260, fills: [{ type: 'GRADIENT_LINEAR', gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: rgba('FF9F0A', mode === 'dark' ? 0.5 : 0.8) }, { position: 0.5, color: rgba('BF5AF2', mode === 'dark' ? 0.5 : 0.8) }, { position: 1, color: rgba('0A84FF', mode === 'dark' ? 0.5 : 0.8) }] }] }), { abs: [0, 0] }],
      [hbox({ gap: 24, pad: 32, align: 'center' }, [
        card('Window', 'Background/Window', [shadow(12, 40, 0.3)], 17, 'Window shadow, radius 17'),
        card('Sidebar', 'Background/Sidebar', [blur(40)], 0, 'Sidebar and notes, edge to edge'),
        card('Bar', 'Background/Bar', [blur(30)], 12, 'Player bar and toolbars'),
        card('Menu / popover', 'Background/Menu', [blur(30), shadow(8, 24, 0.2)], 12, 'Menus, popovers, the mini player'),
        card('Glass control', 'Background/Glass', [blur(20), shadow(2, 8, 0.12)], 60, 'Toolbar item groups'),
      ]), { abs: [0, 0] }],
    ]);
  };
  return section(
    'Materials and elevation',
    'macOS 27 uses Liquid Glass for toolbar items, the sidebar material for the sidebar and notes, and the classic materials for bars and menus. Elevation is shown with a material and a shadow, never with a solid color alone.',
    mat(mode),
    [
      'Use the system materials in code (.background(.bar), .glassEffect(), menus and popovers) rather than drawing translucency.',
      'Only these levels exist: window, glass and bars, menus and popovers, sheets and alerts. Don’t add custom shadows to rows or cards.',
      'Reduce Transparency turns glass solid; designs must still read with an opaque material.',
    ], mode);
}

const ICON_USE = {
  'tray': 'Inbox', 'tray.fill': 'Inbox (selected tab)', 'list.number': 'Queue', 'waveform': 'All episodes', 'square.grid.2x2': 'Subscriptions',
  'star': 'Favorite (off)', 'star.fill': 'Favorite (on)', 'clock': 'Duration, published', 'arrow.down.circle': 'Download', 'arrow.down.circle.fill': 'Downloaded',
  'play.fill': 'Play', 'pause.fill': 'Pause', 'play.circle': 'Play episode', 'pause.circle.fill': 'Pause episode', 'gobackward.15': 'Back 15 s',
  'goforward.30': 'Forward 30 s', 'checkmark': 'Played', 'checkmark.circle.fill': 'Done', 'exclamationmark.triangle.fill': 'Feed error',
  'exclamationmark.circle': 'Failed', 'arrow.clockwise': 'Refresh, retry', 'plus': 'Add podcast', 'magnifyingglass': 'Search',
  'sidebar.leading': 'Toggle sidebar', 'sidebar.trailing': 'Show notes', 'doc.text': 'Notes', 'link.badge.plus': 'Add by address',
  'arrow.up.arrow.down': 'Sort', 'antenna.radiowaves.left.and.right': 'Podcast, app', 'ellipsis': 'More', 'ellipsis.circle': 'More (toolbar)',
  'chevron.right': 'Disclose, submenu', 'chevron.down': 'Expanded, pull-down', 'chevron.up.chevron.down': 'Pop-up button', 'xmark': 'Close',
  'xmark.circle.fill': 'Clear field', 'trash': 'Delete download', 'speaker.wave.2.fill': 'Volume', 'airplayaudio': 'AirPlay',
  'moon.zzz': 'Sleep timer', 'list.bullet': 'Chapters', 'lock.fill': 'Queue locked', 'lock.open': 'Queue unlocked', 'gearshape': 'Settings',
  'bell': 'Notifications', 'globe': 'Offline, network', 'exclamationmark.icloud': 'Can’t reach server', 'arrow.up.doc': 'Export OPML', 'arrow.down.doc': 'Import OPML',
  'arrow.uturn.backward': 'Undo', 'line.3.horizontal': 'Drag handle', 'stop.fill': 'Stop download', 'info.circle': 'Info',
  'text.line.first.and.arrowtriangle.forward': 'Play next', 'text.append': 'Play last', 'arrow.down': 'Downloading', 'link': 'Link, feed address',
  'minus': 'Mixed, remove', 'checkmark.circle': 'Mark played', 'circle': 'Unplayed (outline)',
  'applelogo': 'Menu bar (mockups)', 'arrow.down.circle.dotted': 'Download queued', 'arrow.triangle.2.circlepath': 'Reconnecting',
  'arrow.up.arrow.down.circle': 'Sort (menu)', 'backward.end.fill': 'Previous chapter', 'forward.end.fill': 'Next chapter',
  'character.cursor.ibeam': 'Rename', 'checklist': 'Select', 'clock.arrow.circlepath': 'History', 'externaldrive': 'Storage',
  'folder': 'Show in Finder', 'keyboard': 'Shortcuts', 'line.3.horizontal.decrease.circle': 'Filter', 'music.note': 'Audio file',
  'play.rectangle': 'Video episode', 'questionmark.circle': 'Help', 'speaker.wave.3.fill': 'Volume (loud)', 'speedometer': 'Playback speed',
  'square.and.pencil': 'Edit', 'timer': 'Sleep timer running', 'wifi': 'Network',
};
function iconSection(mode) {
  const cells = Object.keys(ICONS).sort().map((name) => vbox({ name, w: 152, h: 108, gap: 6, pad: 12, align: 'center', justify: 'center', fill: 'Doc/Canvas', radius: 12 }, [
    icon(name, 20, 'Doc/Text', 28),
    text(ICON_USE[name] || '', 'Callout', 'Doc/Text', { w: 128, align: 'CENTER' }),
    text(name, 'Caption 1', 'Doc/Muted', { w: 128, align: 'CENTER' }),
  ]));
  const scale = hbox({ name: 'Sizes in use', gap: 32, align: 'end' }, [
    ['Subheadline 11', 11], ['List 13', 13], ['Sidebar 16', 16], ['Toolbar 16', 16], ['Player 20', 20], ['Play 28', 28], ['Empty state 48', 48],
  ].map(([l, s]) => vbox({ gap: 6, align: 'center' }, [icon('waveform', s, 'Doc/Text'), text(l, 'Caption 1', 'Doc/Muted')])));
  return section(
    'Iconography',
    'SF Symbols only, regular weight, matched to the text they sit beside. One meaning, one symbol: the table is the dictionary.',
    [scale, hbox({ name: 'Symbols', w: 1328, gap: 12, wrap: true, wrapGap: 12 }, cells)],
    [
      'Sidebar symbols take the accent color; toolbar and list symbols take the label colors.',
      'Use .fill variants only for a selected or on state (star.fill = favorite) or for small glyphs that need weight.',
      'Every symbol-only button has a text label for VoiceOver and a help tag (tooltip).',
      'A new symbol is added to this table before it appears in a screen.',
    ], mode);
}

function layoutSection(mode) {
  const W = 1100, H = 640;
  const spec = (label, w, h, x, y, f) => [vbox({ name: label, w, h, fill: f, align: 'center', justify: 'center', gap: 2, stroke: 'Doc/Spec', strokeWeight: 1 }, [text(label, 'Body Emphasized'), text(`${w} × ${h}`, 'Caption 1', 'Label/Secondary')]), { abs: [x, y] }];
  const win = box({ name: 'Window anatomy', mode, w: W, h: H, radius: 17, clip: true, fill: 'Background/Content', effects: [shadow(12, 40, 0.25)] }, [
    spec('Sidebar · 220 (min 180)', 220, H, 0, 0, 'Background/Sidebar'),
    spec('Toolbar · 52', W - 220, 52, 220, 0, 'Background/Toolbar'),
    spec('Content list', W - 220 - 280, H - 52 - 60, 220, 52, 'Background/Content'),
    spec('Player bar · 60', W - 220, 60, 220, H - 60, 'Background/Bar'),
    spec('Inspector · 280 (260–400)', 280, H - 52 - 60, W - 280, 52, 'Background/Sidebar'),
  ]);
  return section(
    'Layout',
    'One main window: a sidebar for places and podcasts, a content list, an optional inspector for notes and chapters, and the player bar along the bottom, under both the list and the inspector. Minimum size 500 × 400; default 1100 × 720.',
    win,
    [
      'The sidebar holds places (Inbox, Queue, Episodes, Downloads) then Subscriptions. The listener hides it to narrow the window below 760 points.',
      'Content rows are 56 points with 40-point artwork, or 28 points in podcast lists without artwork.',
      'The inspector opens from the toolbar (sidebar.trailing) and remembers whether it was open.',
      'The player bar appears only while an episode is loaded; playback continues when the window closes.',
    ], mode);
}

function a11ySection(mode) {
  const pair = (fg, bg, label, ratio) => hbox({ name: label, gap: 12, pad: 12, w: 420, radius: 10, stroke: 'Doc/Hairline' }, [
    box({ name: 'Sample', mode, w: 72, h: 40, radius: 8, fill: bg, dir: 'h', justify: 'center', align: 'center' }, [text('Aa', 'Headline', fg)]),
    vbox({ gap: 2 }, [text(label, 'Body Emphasized', 'Doc/Text'), text(ratio, 'Caption 1', 'Doc/Muted')]),
  ]);
  return section(
    'Accessibility',
    'Every action works from the keyboard and has a VoiceOver label (CONTRIBUTING.md). These rules apply to every component and screen in this kit.',
    hbox({ gap: 40, align: 'start' }, [
      vbox({ name: 'Focus', gap: 12 }, [
        text('Keyboard focus', 'Title 3', 'Doc/Text', { weight: 'Semibold' }),
        hbox({ gap: 16, pad: 24, fill: 'Background/Window', radius: 12, mode }, [
          hbox({ h: 24, pad: [0, 12], radius: 6, fill: 'Control/Background', ...focusRing() }, [text('Focused button', 'Body')]),
          hbox({ w: 160, h: 24, pad: [0, 8], radius: 6, fill: 'Background/Content', ...focusRing() }, [text('Focused field', 'Body', 'Label/Placeholder')]),
        ]),
        text('A 3-point ring in Focus/Ring outside the control. Lists show focus as the accent selection instead.', 'Callout', 'Doc/Muted', { w: 420 }),
      ]),
      vbox({ name: 'Contrast', gap: 12 }, [
        text('Contrast', 'Title 3', 'Doc/Text', { weight: 'Semibold' }),
        pair('Label/Primary', 'Background/Content', 'Primary label on content', '15.1:1 light · 12.3:1 dark · any text'),
        pair('Label/Secondary', 'Background/Content', 'Secondary label on content', '3.9:1 light · 5.9:1 dark · supporting text only'),
        pair('Label/On accent', 'Accent', 'White on accent', '4.0:1 light · 3.7:1 dark · 13 pt and larger'),
        pair('System/Red', 'Background/Content', 'Red on content', '3.6:1 light · always with a symbol'),
        text('These are macOS’s own semantic colors. A few fall below WCAG AA (4.5:1) for small text: Label/Secondary (3.9:1 in light mode), placeholder text, accent text and links, the red of destructive buttons and menu items, and sidebar section titles (2.5:1). The app keeps them because they are the system’s, and Increase Contrast raises them. So never carry essential information in them alone: pair it with Label/Primary text or a symbol.', 'Callout', 'Doc/Muted', { w: 420 }),
      ]),
      vbox({ name: 'Targets', gap: 12 }, [
        text('Targets and labels', 'Title 3', 'Doc/Text', { weight: 'Semibold' }),
        ...[
          'Pointer targets are at least 20 × 20 points; toolbar and player buttons 28 × 28.',
          'Symbol-only buttons need .accessibilityLabel and .help.',
          'State is spoken, not only drawn: “Unplayed”, “In the queue”, “Downloaded”, “Failed: reason”.',
          'Respect Reduce Motion, Reduce Transparency and Increase Contrast.',
          'Tab and arrow keys reach every control; Return activates the default button, Escape cancels.',
          'Status color goes on the symbol, never on the words: error and warning text stays Label/Primary next to a red or orange symbol.',
          'Readable text uses Label/Primary or Label/Secondary. Label/Tertiary is for symbols, placeholders and shortcuts only.',
          'Never lower the opacity of text that can still be acted on. Dim artwork or a single control instead; 40% opacity means Disabled.',
          'Gradients are stand-ins for podcast artwork and the desktop only. Shadows and blur belong to system surfaces: windows, menus, popovers, sheets and glass.',
        ].map((s) => text('•  ' + s, 'Body', 'Doc/Muted', { w: 420 })),
      ]),
    ]), [], mode);
}

function buildFoundations(page) {
  placePairs(page, [colorSection, typeSection, spacingSection, materialSection, iconSection, layoutSection, a11ySection].map(both),
    { title: 'Foundations', subtitle: 'Color, type, spacing, materials, icons, layout and accessibility.' });
}
