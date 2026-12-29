// Design tokens. Colors mirror AppKit's semantic colors, so code uses the system color and the kit stays in step.
// [name, light hex, light alpha, dark hex, dark alpha, AppKit / SwiftUI equivalent]
const COLOR_TOKENS = [
  ['Label/Primary', '000000', 0.85, 'FFFFFF', 0.85, 'labelColor · .primary'],
  ['Label/Secondary', '000000', 0.5, 'FFFFFF', 0.55, 'secondaryLabelColor · .secondary'],
  ['Label/Tertiary', '000000', 0.26, 'FFFFFF', 0.25, 'tertiaryLabelColor · .tertiary'],
  ['Label/Quaternary', '000000', 0.1, 'FFFFFF', 0.1, 'quaternaryLabelColor · .quaternary'],
  ['Label/On accent', 'FFFFFF', 1, 'FFFFFF', 1, 'alternateSelectedControlTextColor · .white on .tint'],
  ['Label/Link', '0068DA', 1, '419CFF', 1, 'linkColor'],
  ['Label/Placeholder', '000000', 0.25, 'FFFFFF', 0.25, 'placeholderTextColor'],

  ['Background/Window', 'ECECEC', 1, '323232', 1, 'windowBackgroundColor'],
  ['Background/Content', 'FFFFFF', 1, '1E1E1E', 1, 'controlBackgroundColor · list and text backgrounds'],
  ['Background/Content alternate', 'F4F5F5', 1, '2A2A2A', 1, 'alternatingContentBackgroundColors[1]'],
  ['Background/Sidebar', 'E8E8EA', 0.82, '262628', 0.82, 'Sidebar material (Liquid Glass)'],
  ['Background/Bar', 'F6F6F6', 0.86, '2C2C2E', 0.86, '.bar material: player bar, toolbars'],
  ['Background/Menu', 'F2F2F2', 0.9, '28282A', 0.9, '.menu material: menus, popovers'],
  ['Background/Glass', 'FFFFFF', 0.62, '3A3A3C', 0.55, 'Liquid Glass: toolbar item groups'],
  ['Background/Tooltip', 'F5F5F5', 1, '3A3A3C', 1, 'Tooltip window'],
  ['Background/Overlay', '000000', 0.2, '000000', 0.45, 'Sheet and alert dimming'],

  ['Fill/Primary', '000000', 0.1, 'FFFFFF', 0.1, 'systemFill'],
  ['Fill/Secondary', '000000', 0.08, 'FFFFFF', 0.08, 'secondarySystemFill'],
  ['Fill/Tertiary', '000000', 0.05, 'FFFFFF', 0.05, 'tertiarySystemFill'],
  ['Fill/Quaternary', '000000', 0.03, 'FFFFFF', 0.03, 'quaternarySystemFill'],
  ['Fill/On accent', 'FFFFFF', 0.25, 'FFFFFF', 0.25, 'Badge or control on a focused selection'],

  ['Control/Background', '000000', 0.06, 'FFFFFF', 0.12, 'Bordered button and field fill'],
  ['Control/Background hover', '000000', 0.09, 'FFFFFF', 0.16, 'Pointer over a bordered control'],
  ['Control/Background pressed', '000000', 0.15, 'FFFFFF', 0.24, 'Bordered control held down'],
  ['Control/Knob', 'FFFFFF', 1, 'E6E6E6', 1, 'Switch and slider knob'],
  ['Control/Selected segment', 'FFFFFF', 1, '5A5A5E', 1, 'Selected segment of a segmented control'],
  ['Control/Track', '000000', 0.1, 'FFFFFF', 0.14, 'Slider, switch and progress track'],
  ['Control/Border', '000000', 0.14, 'FFFFFF', 0.16, 'Checkbox, radio and field edge'],

  ['Separator', '000000', 0.1, 'FFFFFF', 0.1, 'separatorColor'],
  ['Accent', '007AFF', 1, '0A84FF', 1, 'controlAccentColor · .tint (follows the user\'s accent)'],
  ['Accent pressed', '0062CC', 1, '0A6CD9', 1, 'Accent control held down'],
  ['Accent subtle', '007AFF', 0.14, '0A84FF', 0.22, 'Accent wash: drop targets, current chapter'],
  ['Selection/Focused', '0064E1', 1, '0058D0', 1, 'selectedContentBackgroundColor'],
  ['Selection/Unfocused', '000000', 0.1, 'FFFFFF', 0.12, 'unemphasizedSelectedContentBackgroundColor'],
  ['Focus/Ring', '007AFF', 0.5, '0A84FF', 0.55, 'keyboardFocusIndicatorColor'],

  ['System/Red', 'FF3B30', 1, 'FF453A', 1, 'systemRed'],
  ['System/Orange', 'FF9500', 1, 'FF9F0A', 1, 'systemOrange'],
  ['System/Yellow', 'FFCC00', 1, 'FFD60A', 1, 'systemYellow'],
  ['System/Green', '28CD41', 1, '32D74B', 1, 'systemGreen'],
  ['System/Mint', '00C7BE', 1, '63E6E2', 1, 'systemMint'],
  ['System/Teal', '59ADC4', 1, '6AC4DC', 1, 'systemTeal'],
  ['System/Cyan', '55BEF0', 1, '5AC8F5', 1, 'systemCyan'],
  ['System/Blue', '007AFF', 1, '0A84FF', 1, 'systemBlue'],
  ['System/Indigo', '5856D6', 1, '5E5CE6', 1, 'systemIndigo'],
  ['System/Purple', 'AF52DE', 1, 'BF5AF2', 1, 'systemPurple'],
  ['System/Pink', 'FF2D55', 1, 'FF375F', 1, 'systemPink'],
  ['System/Brown', 'A2845E', 1, 'AC8E68', 1, 'systemBrown'],
  ['System/Gray', '8E8E93', 1, '98989D', 1, 'systemGray'],

  ['Status/Unplayed', '007AFF', 1, '0A84FF', 1, 'Unplayed dot: .tint'],
  ['Status/Error', 'FF3B30', 1, 'FF453A', 1, 'Failed feed or download: .red'],
  ['Status/Warning', 'FF9500', 1, 'FF9F0A', 1, 'Needs attention: .orange'],
  ['Status/Success', '28CD41', 1, '32D74B', 1, 'Finished: .green'],
  ['Status/Favorite', 'FFCC00', 1, 'FFD60A', 1, 'Favorite star: .yellow'],
  ['Status/Error subtle', 'FF3B30', 0.12, 'FF453A', 0.2, 'Error banner background'],
  ['Status/Warning subtle', 'FF9500', 0.14, 'FF9F0A', 0.22, 'Warning banner background'],
  ['Status/Info subtle', '007AFF', 0.1, '0A84FF', 0.18, 'Information banner background'],

  ['Window/Close', 'FF5F57', 1, 'FF5F57', 1, 'Window close button'],
  ['Window/Minimize', 'FEBC2E', 1, 'FEBC2E', 1, 'Window minimize button'],
  ['Window/Zoom', '28C840', 1, '28C840', 1, 'Window zoom button'],
  ['Window/Inactive', '000000', 0.12, 'FFFFFF', 0.16, 'Window buttons in a background window'],
  ['Window/Shadow', '000000', 0.3, '000000', 0.5, 'Window shadow'],

  // Documentation only: the kit's own canvas, not app colors.
  ['Doc/Canvas', 'F4F4F5', 1, '161618', 1, 'Kit canvas'],
  ['Doc/Surface', 'FFFFFF', 1, '1E1E20', 1, 'Kit section'],
  ['Doc/Text', '1D1D1F', 1, 'F5F5F7', 1, 'Kit text'],
  ['Doc/Muted', '6E6E73', 1, '98989D', 1, 'Kit secondary text'],
  ['Doc/Variant outline', 'AF52DE', 0.6, 'BF5AF2', 0.7, 'Component set outline'],
  ['Doc/Hairline', '000000', 0.08, 'FFFFFF', 0.1, 'Kit rules'],
  ['Doc/Spec', 'FF2D55', 1, 'FF375F', 1, 'Redline measurements'],
  ['Doc/Spec fill', 'FF2D55', 0.12, 'FF375F', 0.18, 'Redline areas'],
  ['Doc/Wallpaper top', '7FA7E8', 1, '1F2A44', 1, 'Desktop wallpaper in system mockups'],
  ['Doc/Wallpaper bottom', 'C9A0DC', 1, '3B2340', 1, 'Desktop wallpaper in system mockups'],
];

// macOS text styles (NSFont.TextStyle / SwiftUI Font). [name, size, line height, weight, SwiftUI]
const TEXT_TOKENS = [
  ['Large Title', 26, 32, 'Regular', '.largeTitle'],
  ['Title 1', 22, 26, 'Regular', '.title'],
  ['Title 2', 17, 22, 'Regular', '.title2'],
  ['Title 3', 15, 20, 'Regular', '.title3'],
  ['Headline', 13, 16, 'Bold', '.headline'],
  ['Body', 13, 16, 'Regular', '.body'],
  ['Body Emphasized', 13, 16, 'Semibold', '.body.weight(.semibold)'],
  ['Callout', 12, 15, 'Regular', '.callout'],
  ['Subheadline', 11, 14, 'Regular', '.subheadline'],
  ['Footnote', 10, 13, 'Regular', '.footnote'],
  ['Caption 1', 10, 13, 'Regular', '.caption'],
  ['Caption 2', 10, 13, 'Medium', '.caption2'],
];

const SPACING = [['2', 2], ['4', 4], ['6', 6], ['8', 8], ['10', 10], ['12', 12], ['16', 16], ['20', 20], ['24', 24], ['32', 32], ['40', 40], ['48', 48]];
const RADIUS = [
  ['XS', 4, 'Checkbox, small artwork, tags'],
  ['S', 6, 'Text fields, menu items, tooltips'],
  ['M', 8, 'List and sidebar selection'],
  ['L', 12, 'Popovers, menus, cards, grouped forms'],
  ['XL', 16, 'Sheets and alerts'],
  ['Window', 26, 'Windows with a toolbar (macOS 26)'],
  ['Capsule', 999, 'Buttons, search fields, glass toolbar groups'],
];
const SIZES = [
  ['Control/Small', 20], ['Control/Regular', 24], ['Control/Large', 28], ['Control/Extra large', 36],
  ['Toolbar/Item', 36], ['Row/Sidebar', 28], ['Row/Episode', 56], ['Row/Compact', 24],
  ['Artwork/XS', 20], ['Artwork/S', 40], ['Artwork/M', 44], ['Artwork/L', 64], ['Artwork/XL', 160], ['Artwork/XXL', 240],
  ['Layout/Sidebar min', 180], ['Layout/Sidebar ideal', 220], ['Layout/Inspector min', 220], ['Layout/Inspector ideal', 300],
  ['Layout/Player bar', 60], ['Layout/Window min width', 640], ['Layout/Window min height', 400],
];

function makeTokens() {
  COLOR = figma.variables.createVariableCollection('Color');
  LIGHT = COLOR.modes[0].modeId;
  COLOR.renameMode(LIGHT, 'Light');
  DARK = COLOR.addMode('Dark');
  for (const [name, lh, la, dh, da, desc] of COLOR_TOKENS) {
    const v = figma.variables.createVariable(name, COLOR, 'COLOR');
    v.setValueForMode(LIGHT, rgba(lh, la));
    v.setValueForMode(DARK, rgba(dh, da));
    v.description = desc;
    C[name] = v;
  }
  const num = (collection, prefix, list) => {
    const col = figma.variables.createVariableCollection(collection);
    const m = col.modes[0].modeId;
    col.renameMode(m, 'Default');
    for (const [name, value, desc] of list) {
      const v = figma.variables.createVariable(prefix + name, col, 'FLOAT');
      v.setValueForMode(m, value);
      if (desc) v.description = desc;
      N[prefix + name] = v;
    }
  };
  num('Spacing', 'Space/', SPACING);
  num('Radius', 'Radius/', RADIUS);
  num('Size', '', SIZES);
  for (const [name, size, lh, weight, swift] of TEXT_TOKENS) {
    const s = figma.createTextStyle();
    s.name = name;
    s.fontName = { family: FONT, style: weight };
    s.fontSize = size;
    s.lineHeight = { unit: 'PIXELS', value: lh };
    s.description = swift;
    TS[name] = { id: s.id, size, lh, weight, swift };
  }
}
makeTokens();
