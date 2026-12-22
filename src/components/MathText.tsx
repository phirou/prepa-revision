import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

export type MathTextProps = {
  /** As written (Markdown and LaTeX source). */
  text: string;
  /** `text` rendered at build time, when it is not plain text. */
  html?: string;
  /** Plain text put before it, in the same line (the ✓ of a right answer). */
  prefix?: string;
  style?: StyleProp<TextStyle>;
  accessibilityRole?: TextProps['accessibilityRole'];
  selectable?: boolean;
};

/**
 * A line of a question. Native (iOS, Android): the text as written, formulas not drawn yet;
 * the web is the target for now, see MathText.web.tsx (Metro picks the file for the platform).
 * To draw formulas on native later, see the notes in FicheBody.tsx (a locked-down WebView).
 */
export function MathText({ text, html, prefix, ...rest }: MathTextProps) {
  void html;
  return (
    <Text {...rest}>
      {prefix}
      {text}
    </Text>
  );
}
