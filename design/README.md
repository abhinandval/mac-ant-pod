# MacAntPod UI kit

`MacAntPod.fig` holds every screen design and the UI kit they are built from. Open it in [OpenPencil](https://openpencil.dev), which also reads and writes Figma's format.

## Pages

Every page has two columns: **Light on the left, Dark on the right**. Each frame on the left has a twin in the same row on the right, named `… · Light` and `… · Dark`.

| Page | What it holds |
| --- | --- |
| Cover | How to use the kit, and its references |
| Foundations | Color, typography, spacing and radius, materials, icons, layout and accessibility |
| Components | 45 component sets with every size and state, including loaders and skeletons, toolbars, menus, popovers, alerts, empty views, banners, the mini player, notifications, drop targets and the storage meter |
| Patterns | Loading, selection and keyboard triage, queue reordering, errors, menus and shortcuts |
| Screens · Start and add | 1.1–1.12: first launch, OPML drag and import, every Add Podcast state, a new podcast loading |
| Screens · Library | 2.1–2.23: Inbox, Queue, All Episodes, search, Favorites, History, Subscriptions, a podcast and its settings, offline, and their empty, refreshing, error and menu states |
| Screens · Playback | 3.1–3.12: every player state, speed and sleep timer menus, queue finished, the menu bar mini player, Now Playing |
| Screens · Downloads and system | 4.1–4.12: downloads and their failures, low disk and cleanup, the Settings tabs, a notification, About, the narrow window |
| Screens · Adaptive | 5.0–5.15: the size rules, display density and tiling, the window at Wide, Regular, Compact and minimum sizes, and how rows, the player bar, the toolbar, the grid and long titles adapt |

Screens are numbered so issues and pull requests can point to one, for example "screen 2.6".

## Rules

- **Tokens, not values.** Colors are variables with Light and Dark modes, named after the AppKit color they stand for (`Label/Secondary` is `secondaryLabelColor`). Spacing, radius and fixed sizes are variables too. Text uses the macOS text styles only.
- **Components, not copies.** Each set is named after the thing it is, with variant properties such as `Style`, `Size` and `State`. To change how something looks, change the component and every screen follows.
- **Every state.** Interactive components show Default, Hover, Pressed, Disabled and Focused where macOS has them. List rows also show Selected, Selected unfocused and their content states.
- **System first.** The kit draws Apple's controls so screens can be designed. The app uses the real SwiftUI or AppKit control, never a copy of the drawing.
- **One symbol per meaning.** The Iconography table maps each meaning to one SF Symbol. Add a symbol there before using it in a screen.
- **Readable color.** Status color goes on the symbol or the fill, never on the words: error, warning and accent-tinted text stays `Label/Primary`. Readable text uses `Label/Primary` or `Label/Secondary`. `Label/Tertiary` is for symbols, placeholders and shortcuts. Never lower the opacity of text the listener can still act on; 40% opacity means Disabled.
- **Decoration has a job.** Gradients only stand in for podcast artwork and the desktop. Shadows and blur belong to system surfaces: windows, menus, popovers, sheets and glass.
- **New things start here.** Add a new component, with its states, before using it in a screen.
- **The kit leads the app.** Every interface change lands here first, is reviewed as renders, and only then reaches the app. [CONTRIBUTING.md](../CONTRIBUTING.md#changing-the-interface-design-first) has the steps.
- **Pixel for pixel.** A screen in the kit and the same screen in the app look the same, as closely as pixels allow. A visible difference is a bug. Where the kit draws a system control, the real control is right: measure it in the running app and correct the drawing.

## Rebuilding the file

`MacAntPod.fig` is generated, so change the scripts in `kit/` rather than editing the file by hand, and commit both. Edits made in OpenPencil are lost at the next rebuild.

| Command | What it does |
| --- | --- |
| `mise run design` | Rebuild `MacAntPod.fig` (about 3 minutes) and render page previews into `kit/out/preview` |
| `mise run design-preview -- "2.6  Queue · Light"` | Render frames of the last build by their exact names |
| `mise run design-symbols -- star.circle` | Add SF Symbols to `kit/icons.js` |

The scripts run against OpenPencil's Figma-style plugin API and are concatenated in the order listed in `kit/build.sh`:

- `lib.js`: layout and text helpers, and `placePairs`, which puts each light frame beside its dark twin.
- `tokens.js`: color, text, spacing and radius variables.
- `foundations.js`, `components.js`, `components-more.js`, `patterns.js`: the kit pages.
- `screens-kit.js`: window, sidebar, sheet and desktop builders for screens.
- `screens-pages.js`, `screens-adaptive.js`: the numbered screens.
- `main.js`: builds the pages in order.

To add a screen, add a `screen(...)` entry to a page builder; it is drawn in light and dark automatically. Add a component as a builder plus a `variants(...)` set in `components.js`, then use it in screens. After adding a symbol, check it in a build: layered symbols such as `square.and.arrow.up` can't be drawn as one outline.

## Known limits

- The kit renders SF Pro through OpenPencil's "System Font". It shows SF Symbols as vector outlines exported from macOS. A few layered symbols can't be drawn as a single outline, so the kit uses clean alternatives such as `arrow.down.doc` for import and `square.grid.2x2` for Subscriptions.
- OpenPencil's contrast lint still flags some text. Most of it uses macOS's own colors, which the app keeps: `Label/Secondary` (3.9:1 in light mode), sidebar section titles (2.5:1), placeholder text, accent links and destructive buttons and menu items. The rest are false alarms, such as a white count drawn for a selected row but checked against a plain background. The Accessibility section in Foundations lists them.
- Liquid Glass is approximated with translucent fills and a background blur.
- Apple's macOS UI kit (Figma and Sketch, from [Apple Design Resources](https://developer.apple.com/design/resources/)) is a reference only. Measure controls in it, or better in the running app, and draw them here with our own scripts. Never paste its components into this file: its license forbids extracting, copying or redistributing them, and this file is published under Apache 2.0.
- SF Symbols and the system font are Apple's. They are licensed for mockups of apps on Apple platforms, so don't reuse them outside this project's designs.
