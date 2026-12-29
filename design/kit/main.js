// Pages in order. Each builder fills its own page.
const BUILDERS = [['Cover', typeof buildCover !== 'undefined' && buildCover], ['Foundations', typeof buildFoundations !== 'undefined' && buildFoundations], ['Components', typeof buildComponents !== 'undefined' && buildComponents], ['Patterns', typeof buildPatterns !== 'undefined' && buildPatterns], ['Screens · Start and add', buildScreensStart], ['Screens · Library', buildScreensLibrary], ['Screens · Playback', buildScreensPlayback], ['Screens · Downloads and system', buildScreensSystem], ['Screens · Adaptive', buildScreensAdaptive]];
const first = figma.root.children[0];
const result = {};
for (const [i, [name, build]] of BUILDERS.entries()) {
  if (!build) continue;
  const page = i === 0 ? first : figma.createPage();
  page.name = name;
  page.backgrounds = [{ type: 'SOLID', color: { r: 0.957, g: 0.957, b: 0.961 } }];
  figma.currentPage = page;
  build(page);
  result[name] = page.children.length;
}
return result;
