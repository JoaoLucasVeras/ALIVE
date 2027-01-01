/** Colours copied from docs/mockups/ALIVE-mockup-0.1.html. */
const light = {
  ui: 'rgba(255,255,255,0.92)',
  uiSolid: '#ffffff',
  ink: '#1d2622',
  muted: '#5d6a64',
  line: 'rgba(29,38,34,0.14)',
  accent: '#1d9e75',
  accentInk: '#0f6e56',
  accentSoft: '#dff3eb',
  warn: '#b7791f',
  warnSoft: '#fbefd9',
  danger: '#c2412d',
  rival: '#d85a30',
  rival2: '#7f77dd',
  // More peoples. Chosen so that no two look alike to somebody who is colour-blind.
  rival3: '#2043a3',
  rival4: '#90294b',
  rival5: '#f3c530',
  rival6: '#1e2228',
  plains: '#cfdfa6',
  plains2: '#c3d697',
  forest: '#9cc27a',
  tree: '#5e9145',
  tree2: '#79ad58',
  hills: '#dccb98',
  hills2: '#c9b37b',
  mountain: '#b4aea2',
  snow: '#f4f2ec',
  water: '#93bfe0',
  water2: '#b5d6ec',
  wetland: '#b9d3a8',
  wall: '#efe3cd',
  roof: '#b5653f',
  roof2: '#8f4d2f',
  field: '#e7c665',
  field2: '#d4ae4e',
  road: '#d9c69c',
  // From mockup 0.2: cut stone, and the joints between it.
  stone: '#b9b3a8',
  stone2: '#d3cdc1',
  shadow: 'rgba(0,0,0,0.14)',
  // From mockup 0.2, as 0.1 has neither.
  desert: '#ecdcaa',
  desert2: '#e2cf98',
  tundra: '#e3eae0',
  tundra2: '#d6dfd4',
  fog: '#e8ebe8',
  fog2: '#dfe3df',
  label: '#1d2622',
  labelHalo: 'rgba(255,255,255,0.85)',
};

export type Theme = Readonly<typeof light>;
export type ThemeName = 'light' | 'dark';

const dark: Theme = {
  ui: 'rgba(24,30,27,0.92)',
  uiSolid: '#18201c',
  ink: '#e4ece8',
  muted: '#9eaca5',
  line: 'rgba(228,236,232,0.14)',
  accent: '#3cc497',
  accentInk: '#7fe0bd',
  accentSoft: '#163a2e',
  warn: '#e3a645',
  warnSoft: '#3a2c14',
  danger: '#f07a63',
  // The mockup keeps its light rival colours in the dark theme.
  rival: light.rival,
  rival2: light.rival2,
  rival3: '#1b3d9c',
  rival4: light.rival4,
  rival5: light.rival5,
  rival6: '#e7ebf3',
  plains: '#5f7246',
  plains2: '#56683f',
  forest: '#4d6a3a',
  tree: '#2f4f26',
  tree2: '#42683a',
  hills: '#7a6c4c',
  hills2: '#6a5c3e',
  mountain: '#6c6860',
  snow: '#c9c6bd',
  water: '#2f5878',
  water2: '#44729a',
  wetland: '#4f6847',
  wall: '#cfc2a9',
  roof: '#9b5435',
  roof2: '#7a4027',
  field: '#a88f45',
  field2: '#8f7638',
  road: '#8d7d5c',
  stone: '#8a857c',
  stone2: '#a19b90',
  shadow: 'rgba(0,0,0,0.3)',
  desert: '#857650',
  desert2: '#786a45',
  tundra: '#87928b',
  tundra2: '#7a857e',
  fog: '#1e2421',
  fog2: '#232a26',
  label: '#eef4f0',
  labelHalo: 'rgba(0,0,0,0.6)',
};

export const THEMES: Readonly<Record<ThemeName, Theme>> = { light, dark };

const systemIsDark = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

export function currentThemeName(): ThemeName {
  return systemIsDark().matches ? 'dark' : 'light';
}

/** Gives the panels the same colours as the map, as `--accent`, `--ui-solid` and so on. */
export function shareWithStyles(theme: Theme): void {
  for (const [name, colour] of Object.entries(theme)) {
    const property = `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
    document.documentElement.style.setProperty(property, colour);
  }
}

/** Calls back when the system switches theme. Returns a function that stops listening. */
export function onThemeChange(callback: (name: ThemeName) => void): () => void {
  const query = systemIsDark();
  const changed = (): void => callback(query.matches ? 'dark' : 'light');
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}
