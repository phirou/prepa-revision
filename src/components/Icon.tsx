import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/**
 * The few pictograms of the app, drawn on a 24 × 24 grid. Filled shapes, one color; an inner
 * shape is a hole (even-odd fill).
 */
const PATHS = {
  // Réviser: a lightning bolt (a short burst of work).
  bolt: 'M13.6 2.2 5 13.4c-.4.5 0 1.2.6 1.2h4.6l-1.2 6.6c-.1.8.9 1.2 1.4.6L19 10.6c.4-.5 0-1.2-.6-1.2h-4.6l1.2-6.6c.1-.8-.9-1.2-1.4-.6Z',
  // Bibliothèque: an open book.
  book: 'M11 6.2C9.3 5 7.2 4.4 4.9 4.4c-.8 0-1.4.6-1.4 1.4v10.8c0 .8.6 1.4 1.4 1.4 2.2 0 4.3.5 6.1 1.5V6.2Zm2 0v13.3c1.8-1 3.9-1.5 6.1-1.5.8 0 1.4-.6 1.4-1.4V5.8c0-.8-.6-1.4-1.4-1.4-2.3 0-4.4.6-6.1 1.8Z',
  // Progression: three rising bars.
  chart:
    'M4.5 13.5h2.6c.6 0 1 .4 1 1v4c0 .6-.4 1-1 1H4.5c-.6 0-1-.4-1-1v-4c0-.6.4-1 1-1Zm6.2-4.5h2.6c.6 0 1 .4 1 1v8.5c0 .6-.4 1-1 1h-2.6c-.6 0-1-.4-1-1V10c0-.6.4-1 1-1Zm6.2-4.5h2.6c.6 0 1 .4 1 1v13c0 .6-.4 1-1 1h-2.6c-.6 0-1-.4-1-1v-13c0-.6.4-1 1-1Z',
  // Compte: a head and shoulders.
  person:
    'M12 12a4.2 4.2 0 1 0 0-8.4A4.2 4.2 0 0 0 12 12Zm0 2c-3.9 0-7.2 2-7.9 4.9-.2.8.4 1.5 1.2 1.5h13.4c.8 0 1.4-.7 1.2-1.5C19.2 16 15.9 14 12 14Z',
  // A fiche: a page with a folded corner and two lines (the lines are cut out).
  fiche:
    'M6.5 2.5h7.7c.5 0 .9.2 1.2.5l3.6 3.6c.3.3.5.7.5 1.2V20c0 .8-.7 1.5-1.5 1.5H6.5C5.7 21.5 5 20.8 5 20V4c0-.8.7-1.5 1.5-1.5ZM8.5 12a1 1 0 0 0 0 2h7a1 1 0 1 0 0-2h-7Zm0 4a1 1 0 0 0 0 2h4.5a1 1 0 1 0 0-2H8.5Z',
  // An animation: a play mark cut out of a disc.
  animation:
    'M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19Zm-1.6 5.7c-.7-.4-1.6.1-1.6.9v5.8c0 .8.9 1.3 1.6.9l4.8-2.9c.7-.4.7-1.4 0-1.8l-4.8-2.9Z',
  // Streak: a flame.
  flame:
    'M12.3 2.3c-.3-.3-.9-.2-1 .3-.5 2.3-1.7 3.7-3 5.2C6.8 9.5 5.3 11.3 5.3 14.3a6.7 6.7 0 0 0 13.4 0c0-2-.8-3.7-1.8-5.1-.3-.4-.9-.4-1.1.1-.3.7-.7 1.3-1.3 1.8 0-3.4-.8-6.8-2.2-8.8Z',
} as const;

export type IconName = keyof typeof PATHS;

// react-native-svg hands its props to the <svg> element as they are on web, so the web gets
// the DOM attribute and native keeps its own props (React warns about unknown DOM props).
const HIDDEN = Platform.select({
  web: { 'aria-hidden': true },
  default: {
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  },
} as const);

type Props = { name: IconName; color: string; size?: number };

/** Decorative: the text next to an icon always says the same thing, so it is hidden from screen readers. */
export function Icon({ name, color, size = 24 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...HIDDEN}>
      <Path d={PATHS[name]} fill={color} fillRule="evenodd" />
    </Svg>
  );
}
