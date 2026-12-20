// Design tokens: the raw values of the design system (see DESIGN.md).
// Pure data, no React Native import: app/+html.tsx reads this file in Node at build time.
//
// The idea: by day, a page of a school notebook written in violet ink ("le cahier");
// by night, the ink itself ("l'encrier"). One accent (the ink). The game layer (XP, streak,
// badges) uses highlighter yellow and a flame orange, which pop against the violet.

export type Scheme = 'light' | 'dark';

export type Palette = {
  /** The page behind everything. */
  background: string;
  /** Cards, inputs, sheets: one step above the page. */
  surface: string;
  /** The empty part of a progress bar, unselected chips. */
  track: string;
  text: string;
  /** Secondary text. AA on background, surface and track. */
  muted: string;
  /** Hairlines between areas. Decorative: never the only sign of a control. */
  border: string;
  /** Outline of inputs and choices: at least 3:1 on background and surface. */
  borderStrong: string;
  /** The ink: main buttons, links, the selected tab. */
  accent: string;
  /** The darker edge under a main button. */
  accentLedge: string;
  onAccent: string;
  accentSoft: string;
  /** Highlighter yellow: the XP bar. Never used for text (see goldText). */
  gold: string;
  goldLedge: string;
  /** The empty part of the XP bar: the yellow fill stands out from it at 3:1 at least. */
  goldTrack: string;
  onGold: string;
  /** XP figures written on the page. */
  goldText: string;
  goldSoft: string;
  /** The streak flame (a shape, not text). */
  flame: string;
  flameText: string;
  flameSoft: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  /** Behind sheets and dialogs. */
  overlay: string;
  toast: string;
  onToast: string;
};

export const palettes: Record<Scheme, Palette> = {
  light: {
    background: '#F4F2FB',
    surface: '#FFFFFF',
    track: '#E3DFF4',
    text: '#1C1A3B',
    muted: '#5B5880',
    border: '#DAD6EE',
    borderStrong: '#8581AC',
    accent: '#4136C9',
    accentLedge: '#2C2496',
    onAccent: '#FFFFFF',
    accentSoft: '#E7E4FB',
    gold: '#FFC53D',
    goldLedge: '#C98A00',
    goldTrack: '#67629A',
    onGold: '#3D2900',
    goldText: '#7A5200',
    goldSoft: '#FFF1CC',
    flame: '#F2681C',
    flameText: '#A8410A',
    flameSoft: '#FDE7D8',
    success: '#1B7A3E',
    successSoft: '#E2F4E7',
    danger: '#BF2630',
    dangerSoft: '#FBE9EA',
    overlay: 'rgba(28, 26, 59, 0.55)',
    toast: '#1C1A3B',
    onToast: '#FFFFFF',
  },
  dark: {
    background: '#131230',
    surface: '#1E1D45',
    track: '#2F2D66',
    text: '#EFEEFC',
    muted: '#ABA8D3',
    border: '#33316B',
    borderStrong: '#7673B8',
    accent: '#AAA4FF',
    accentLedge: '#7C75DE',
    onAccent: '#15133A',
    accentSoft: '#2B2963',
    gold: '#FFCB47',
    goldLedge: '#B8860B',
    goldTrack: '#2F2D66',
    onGold: '#3D2900',
    goldText: '#FFCB47',
    goldSoft: '#3B3115',
    flame: '#FF8E47',
    flameText: '#FF9E61',
    flameSoft: '#40261A',
    success: '#74DD96',
    successSoft: '#173A2B',
    danger: '#FF8F93',
    dangerSoft: '#45212C',
    overlay: 'rgba(5, 5, 20, 0.7)',
    toast: '#EFEEFC',
    onToast: '#15133A',
  },
};

export type Shadows = {
  /** Sheets, dialogs, toasts: things that float above the page. */
  floating: string;
};

export const shadowTokens: Record<Scheme, Shadows> = {
  light: { floating: '0px 12px 32px rgba(28, 26, 59, 0.18)' },
  // On the dark page a shadow is invisible: surfaces are told apart by their color instead.
  dark: { floating: '0px 12px 32px rgba(0, 0, 0, 0.5)' },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 40,
  xxl: 64,
};

/** Not one radius for everything: small parts are tight, containers are soft. */
export const radius = {
  /** Bars, checkbox, small marks. */
  sm: 8,
  /** Inputs, choices, buttons. */
  md: 14,
  /** Cards, sheets, dialogs. */
  lg: 22,
  /** Chips and anything round. */
  pill: 999,
};

/** Minimum height of the main controls (comfortable one-thumb use). */
export const tapTarget = 56;
/** Minimum size of any tappable thing (WCAG 2.5.5 / platform guidelines). */
export const minTouch = 44;
/** Depth of the edge under a main button. */
export const ledge = 4;
/** Content never grows wider than this (tablet, desktop browser). */
export const maxContentWidth = 520;

/** Font files, by the family name the app uses. Loaded in app/_layout.tsx. */
export const fontNames = {
  /** Bricolage Grotesque Bold: titles, buttons, figures. */
  display: 'BricolageGrotesque_700Bold',
  /** Atkinson Hyperlegible: everything that is read. */
  body: 'AtkinsonHyperlegible_400Regular',
  bodyBold: 'AtkinsonHyperlegible_700Bold',
} as const;

/** One step per role. Sizes in px; they scale with the device text size on native. */
export const typeScale = {
  /** The one big sentence of a screen (home). */
  display: { font: 'display', fontSize: 34, lineHeight: 40 },
  /** Screen titles. */
  title: { font: 'display', fontSize: 28, lineHeight: 34 },
  /** Card and section titles. */
  heading: { font: 'display', fontSize: 21, lineHeight: 27 },
  /** The statement of a question: bold body face, for maths legibility. */
  question: { font: 'bodyBold', fontSize: 21, lineHeight: 30 },
  body: { font: 'body', fontSize: 17, lineHeight: 25 },
  bodyStrong: { font: 'bodyBold', fontSize: 17, lineHeight: 25 },
  /** Button labels. */
  label: { font: 'display', fontSize: 18, lineHeight: 24 },
  caption: { font: 'body', fontSize: 14, lineHeight: 20 },
  captionStrong: { font: 'bodyBold', fontSize: 14, lineHeight: 20 },
} as const satisfies Record<
  string,
  { font: keyof typeof fontNames; fontSize: number; lineHeight: number }
>;

// ------------------------------------------------------------------------------------------
// Web: the two palettes as CSS variables, so the theme is right from the first paint of the
// pre-rendered page (no flash of the wrong theme, nothing to fix after hydration).
// ------------------------------------------------------------------------------------------

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function colorVariable(name: keyof Palette): string {
  return `--c-${kebab(name)}`;
}

export function shadowVariable(name: keyof Shadows): string {
  return `--shadow-${kebab(name)}`;
}

function declarations(scheme: Scheme): string {
  const colors = Object.entries(palettes[scheme]).map(
    ([name, value]) => `${colorVariable(name as keyof Palette)}:${value}`,
  );
  const shadows = Object.entries(shadowTokens[scheme]).map(
    ([name, value]) => `${shadowVariable(name as keyof Shadows)}:${value}`,
  );
  return [...colors, ...shadows, `color-scheme:${scheme}`].join(';');
}

/** Storage key of the "Automatique / Clair / Sombre" choice (see src/lib/themeStore.ts). */
export const THEME_KEY = 'theme.v1';

/**
 * The stylesheet of the theme. `data-theme` on <html> is the override chosen in Compte;
 * without it the device setting decides.
 */
export function themeCss(): string {
  return [
    `:root{${declarations('light')}}`,
    `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${declarations('dark')}}}`,
    `:root[data-theme="dark"]{${declarations('dark')}}`,
    `html,body{background-color:var(${colorVariable('background')})}`,
  ].join('');
}

/**
 * Runs in <head> before the first paint: applies the saved override, so a user who chose
 * "Sombre" on a light device never sees a light page. Mirrors applyWebTheme in themeStore.ts.
 */
export function themeBootScript(): string {
  const { light, dark } = palettes;
  return `(function(){try{var t=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_KEY)}));if(t!=='light'&&t!=='dark')return;document.documentElement.setAttribute('data-theme',t);var c=t==='dark'?${JSON.stringify(dark.background)}:${JSON.stringify(light.background)};var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++)m[i].setAttribute('content',c)}catch(e){}})();`;
}
