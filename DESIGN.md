# Design system

How the app looks, why, and how to add to it without breaking the look.
The values live in `src/theme/tokens.ts`. This file explains them.

## The idea

**Le cahier et l'encrier.** By day the app is a page of a school notebook written in violet
ink. By night it is the ink itself. Everything calm is ink on paper; everything that belongs to
the game (XP, streak, badges) is what a student adds on top: highlighter, a stamp.

- **One accent: the ink** (`accent`, a blue-violet). Main buttons, links, the selected tab.
  It is never green or red, because in a quiz those two already mean right and wrong.
- **The game pops, in one place per screen.** Highlighter yellow (`gold`) for XP, a flame
  orange (`flame`) for the streak. Yellow is the complement of violet, so it stands out without
  a second "brand" color. Badges are ink stamps (`Stamp`), slightly askew.
- **Calm base.** Lots of air, one sentence per screen set large, no shadows on cards (a
  hairline instead). Shadows are kept for what floats: sheets, dialogs, toasts.

## Tokens

### Colors (`palettes.light`, `palettes.dark`)

| Token                                 | Light     | Dark      | Use                                               |
| ------------------------------------- | --------- | --------- | ------------------------------------------------- |
| `background`                          | `#F4F2FB` | `#131230` | The page                                          |
| `surface`                             | `#FFFFFF` | `#1E1D45` | Cards, inputs, tab bar                            |
| `track`                               | `#E3DFF4` | `#2F2D66` | Empty part of a bar, idle chips                   |
| `text`                                | `#1C1A3B` | `#EFEEFC` | Text                                              |
| `muted`                               | `#5B5880` | `#ABA8D3` | Secondary text                                    |
| `border`                              | `#DAD6EE` | `#33316B` | Hairlines (decorative only)                       |
| `borderStrong`                        | `#8581AC` | `#7673B8` | Outline of inputs and choices (3:1)               |
| `accent` / `accentLedge` / `onAccent` | `#4136C9` | `#AAA4FF` | The ink; the edge under a button; text on the ink |
| `accentSoft`                          | `#E7E4FB` | `#2B2963` | Tinted backgrounds (selected tab, question kind)  |
| `gold` / `goldLedge` / `onGold`       | `#FFC53D` | `#FFCB47` | XP bar and "+X XP" (a fill, never text)           |
| `goldTrack`                           | `#67629A` | `#2F2D66` | Empty part of the XP bar (3:1 against `gold`)     |
| `goldText`                            | `#7A5200` | `#FFCB47` | XP figures written on the page                    |
| `flame` / `flameText` / `flameSoft`   | `#F2681C` | `#FF8E47` | Streak                                            |
| `success` / `successSoft`             | `#1B7A3E` | `#74DD96` | Right answer, mastery                             |
| `danger` / `dangerSoft`               | `#BF2630` | `#FF8F93` | Wrong answer, destructive actions                 |
| `overlay`, `toast`, `onToast`         |           |           | Behind sheets; the toast                          |

Contrast is checked by a test (`__tests__/theme.test.tsx`): every text/background pair the
components use is at least 4.5:1 in both themes, and control outlines at least 3:1. If you
change a color, that test tells you what broke.

The XP bar has its own track (`goldTrack`). On the light lavender `track` the yellow fill
would reach only 1.2:1, so in the light theme the highlighter runs in a darker ink groove
(3.5:1). In the dark theme `goldTrack` equals `track`. The figure ("120 / 300 XP") is
written next to the bar anyway.

### Type (`typeScale`, used as `text.*`)

Two families, clearly different:

- **Bricolage Grotesque Bold** (`display`): titles, buttons, figures. A French grotesque with
  some character in its curves: it carries the personality.
- **Atkinson Hyperlegible** (`body`, `bodyBold`): everything that is read. It was drawn so
  that similar glyphs cannot be confused (I, l, 1; O, 0), which matters for maths read on a
  phone in the metro. Maths symbols it lacks (ℂ, √, ∈) fall back to the system font.

| Role                      | Family          | Size / line |
| ------------------------- | --------------- | ----------- |
| `display`                 | Bricolage Bold  | 34 / 40     |
| `title`                   | Bricolage Bold  | 28 / 34     |
| `heading`                 | Bricolage Bold  | 21 / 27     |
| `question`                | Atkinson Bold   | 21 / 30     |
| `body` / `bodyStrong`     | Atkinson / Bold | 17 / 25     |
| `label` (buttons)         | Bricolage Bold  | 18 / 24     |
| `caption`/`captionStrong` | Atkinson / Bold | 14 / 20     |

Each weight is its own font file. **Never add `fontWeight`** on top of a `text.*` style: use
the bold role instead. No all-caps labels.

### Spacing, radius, sizes

- `spacing`: 4, 8, 16, 24, 40, 64 (`xs` to `xxl`).
- `radius`: `sm` 8 (bars, checkbox), `md` 14 (buttons, inputs, choices), `lg` 22 (cards,
  sheets), `pill` (chips, stamps). Small parts are tight, containers are soft: not one radius
  everywhere.
- `tapTarget` 56: height of main controls. `minTouch` 44: the floor for anything tappable.
- `ledge` 4: the darker edge under a main button. The button sinks on it when pressed.
- `maxContentWidth` 520: content stays a phone-wide column on tablets and desktop.
- `shadows.floating`: only for sheets, dialogs and toasts.

## Themes

- Default: the device setting. Override in Compte: Automatique / Clair / Sombre, saved on the
  device (`src/lib/themeStore.ts`, key `theme.v1`).
- **Native:** `useTheme()` returns the light or dark palette.
- **Web:** `useTheme()` returns one palette made of CSS variables (`var(--c-accent)`…). The two
  sets of values are written in the page by `app/+html.tsx`, and a tiny script applies the
  saved override before the first paint. So the pre-rendered page is in the right theme at
  once, with no flash. Consequence: **a color token is an opaque string**. Do not parse it, do
  not append an alpha to it; add a token instead.
- The PWA `theme-color` follows the page background in each theme. `public/manifest.json` can
  only hold one color: it holds the light one.

## Principles

1. **One hand.** The main action of a screen is anchored at the bottom. Everything tappable is
   at least 44 px; main controls 56 px.
2. **Large text must not break a screen.** Use `minHeight`, never a fixed `height`, on anything
   that holds text. Screens scroll.
3. **Never color alone.** Right and wrong have a mark (✓ ✗) and a word. The selected tab has a
   pill and a bold label. A locked badge is dashed and says "pas encore obtenu".
4. **Reduce motion means no motion.** Anything animated reads `useReducedMotion()`
   (`src/lib/motion.ts`) and shows its final state at once when it is on.
5. **Neutral about effort.** No guilt, no countdown, no notification. A streak of zero is
   written "Pas de série en cours" and nothing else.
6. **Words say what happens.** Sentence case, plain verbs, the same name for a thing everywhere.

## Components (`src/components`)

| Component                              | For                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------- |
| `PrimaryButton`                        | Actions. `variant`: primary, secondary, danger. `size="hero"` once per screen at most |
| `TextLink`                             | Navigation in text. `muted` for secondary links                                       |
| `Card`                                 | A group of related content                                                            |
| `Screen`                               | A titled, scrollable screen. `back={false}` for a tab                                 |
| `TextField`, `Checkbox`, `ChoiceChips` | Forms. `ChoiceChips` is a radio group                                                 |
| `Sheet`, `ConfirmDialog`, `Toast`      | What floats above the page                                                            |
| `Notice`                               | An error or a confirmation under a form                                               |
| `EmptyState`                           | Nothing here yet, and what to do about it                                             |
| `ProgressBar`                          | A bar. `tone="gold"` is reserved for XP                                               |
| `LevelMeter`, `StreakChip`, `Stamp`    | The game layer                                                                        |
| `Icon`                                 | The pictograms (tabs, flame, fiche, animation)                                        |
| `LibraryCard`, `DraftBadge`            | A fiche or an animation in a list; "Brouillon" (dashed, like every "not yet")         |
| `ItemFooter`                           | Under a library item: who verified it and when, source or attribution, report link    |
| `FicheBody`, `AnimationFrame`          | The fiche's HTML (`ficheCss.ts`) and the sandboxed animation frame. Web only for now  |
| `TabBar`                               | The bottom tab bar                                                                    |

## The library

- **A fiche is a page of the notebook.** Its text sits against an ink margin rule
  (`borderLeft` in `accent`), in the app's own faces: Atkinson for the text, Bricolage for the
  part titles. Maths is MathML, drawn by the browser in the device's math font.
- **The chapter filter is at the bottom** of the Bibliothèque, above the tab bar, where the
  thumb is. It only appears when there is more than one chapter to choose from.
- **An animation takes the whole screen** at its aspect ratio; "Retour" is a full-width button
  at the bottom.

## How to add a screen

1. Create the route in `app/` (or in `app/(tabs)/` for a tab, and declare it in
   `app/(tabs)/_layout.tsx` with an icon in `TabBar`).
2. Wrap it in `Screen`, or for a full-height layout use a `View` with
   `backgroundColor: colors.background` and `useInsets()`.
3. Styles go through the theme, never through raw values:

   ```tsx
   import { createStyles, spacing, text } from '../src/theme';

   const useStyles = createStyles(({ colors }) => ({
     title: { ...text.heading, color: colors.text },
     box: { padding: spacing.lg, backgroundColor: colors.surface },
   }));

   export default function MyScreen() {
     const styles = useStyles();
     // ...
   }
   ```

4. Put the main action at the bottom. Check the screen in both themes, at a large text size,
   and with "reduce motion" on.
5. If the screen stores anything new about the user, update `app/confidentialite.tsx`.
