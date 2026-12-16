/**
 * A school's accent colour as CSS custom properties for its public page, so
 * buttons, focus rings and highlights wear the school's brand instead of
 * Fill the Mat's orange. Text on the accent is black or white, whichever
 * contrasts more.
 */
const HEX = /^#[0-9a-f]{6}$/i;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Black text when it out-contrasts white on this colour. */
export function foregroundFor(hex: string): "#0c0b0d" | "#ffffff" {
  const l = relativeLuminance(hex);
  const onBlack = (l + 0.05) / 0.05;
  const onWhite = 1.05 / (l + 0.05);
  return onBlack >= onWhite ? "#0c0b0d" : "#ffffff";
}

export function brandStyle(color: string | null | undefined): Record<string, string> | undefined {
  if (!color || !HEX.test(color)) return undefined;
  const foreground = foregroundFor(color);
  return {
    "--brand": color,
    "--brand-soft": `${color}26`,
    "--primary": color,
    "--primary-foreground": foreground,
    "--ring": color,
  };
}
