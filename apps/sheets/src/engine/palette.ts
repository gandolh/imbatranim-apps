export type PaletteColor = { argb?: string; theme?: number; tint?: number; indexed?: number };
export type PaletteParts = { theme?: string; styles?: string };
export type Palette = (color: PaletteColor | undefined) => string | undefined;

// The order a workbook counts them in: the light one of a pair before the dark one, unlike in the theme's own XML.
const THEME_SLOTS = [
  "lt1",
  "dk1",
  "lt2",
  "dk2",
  "accent1",
  "accent2",
  "accent3",
  "accent4",
  "accent5",
  "accent6",
  "hlink",
  "folHlink",
];
const USUAL_THEME = "FFFFFF 000000 EEECE1 1F497D 4F81BD C0504D 9BBB59 8064A2 4BACC6 F79646 0000FF 800080".split(" ");
const BRIGHT = "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF";
const NUMBERED = `${BRIGHT} ${BRIGHT}
  800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF
  000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99
  3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333`.split(
  /\s+/,
);

const LEVELS = 255;
const SCALE = 240;
const whole = (a: number, b: number) => Math.trunc(a / b);
const around = (hue: number) => (hue + SCALE) % SCALE;

function tinted(value: number, tint: number, full: number): number {
  return tint < 0 ? value * (1 + tint) : value * (1 - tint) + full * tint;
}

// Hue, lightness and saturation in whole numbers up to 240, as Windows converts them: with fractions the result is a
// step or two away from the colours of Excel's palette.
function toHls([r, g, b]: number[]): { hue: number; lightness: number; saturation: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sum = max + min;
  const spread = max - min;
  const lightness = whole(sum * SCALE + LEVELS, 2 * LEVELS);
  const room = lightness <= SCALE / 2 ? sum : 2 * LEVELS - sum;
  const saturation = whole(spread * SCALE + whole(room, 2), room);
  const toward = (channel: number) => whole((max - channel) * (SCALE / 6) + whole(spread, 2), spread);
  let hue = (2 * SCALE) / 3 + toward(g) - toward(r);
  if (g === max) hue = SCALE / 3 + toward(r) - toward(b);
  if (r === max) hue = toward(b) - toward(g);
  return { hue: around(hue), lightness, saturation };
}

function toRgb({ hue, lightness, saturation }: { hue: number; lightness: number; saturation: number }): number[] {
  const high =
    lightness <= SCALE / 2
      ? whole(lightness * (SCALE + saturation) + SCALE / 2, SCALE)
      : lightness + saturation - whole(lightness * saturation + SCALE / 2, SCALE);
  const low = 2 * lightness - high;
  const between = (steps: number) => low + whole((high - low) * steps + SCALE / 12, SCALE / 6);
  const channel = (at: number) => {
    if (at < SCALE / 6) return between(at);
    if (at < SCALE / 2) return high;
    return at < (SCALE * 2) / 3 ? between((SCALE * 2) / 3 - at) : low;
  };
  return [hue + SCALE / 3, hue, hue - SCALE / 3].map((at) => whole(channel(around(at)) * LEVELS + SCALE / 2, SCALE));
}

function applyTint(hex: string, tint: number | undefined): string {
  if (!tint) return hex;
  const rgb = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const grey = rgb.every((value) => value === rgb[0]);
  const hls = grey ? undefined : toHls(rgb);
  const result = hls
    ? toRgb({ ...hls, lightness: Math.trunc(tinted(hls.lightness, tint, SCALE)) })
    : rgb.map((value) => Math.round(tinted(value, tint, LEVELS)));
  return result.map((value) => value.toString(16).padStart(2, "0")).join("");
}

function themeColors(xml: string): (string | undefined)[] {
  return THEME_SLOTS.map((name) => {
    const [, inner = ""] = new RegExp(`<(?:\\w+:)?${name}>([\\s\\S]*?)</`).exec(xml) ?? [];
    const attribute = inner.includes("sysClr") ? "lastClr" : "val";
    return new RegExp(`\\b${attribute}="([0-9a-fA-F]{6})"`).exec(inner)?.[1];
  });
}

function numberedColors(xml: string): string[] {
  const [own = ""] = /<indexedColors>[\s\S]*?<\/indexedColors>/.exec(xml) ?? [];
  return [...own.matchAll(/\brgb="[0-9a-fA-F]{2}([0-9a-fA-F]{6})"/g)].map(([, hex]) => hex);
}

export function readPalette({ theme, styles = "" }: PaletteParts = {}): Palette {
  const themed = theme === undefined ? USUAL_THEME : themeColors(theme);
  const own = numberedColors(styles);
  const find = ({ argb, theme: slot, tint, indexed }: PaletteColor): string | undefined => {
    if (argb) return argb.replace(/^#/, "").slice(-6);
    if (slot !== undefined) return themed[slot] && applyTint(themed[slot], tint);
    return indexed === undefined ? undefined : (own[indexed] ?? NUMBERED[indexed]);
  };
  return (color) => {
    const hex = color && find(color);
    return hex ? "#" + hex.toUpperCase() : undefined;
  };
}

export function hexToArgb(color?: string | null): string | undefined {
  if (!color) return undefined;
  const channels = /^rgba?\((\d+)\D+(\d+)\D+(\d+)/.exec(color)?.slice(1);
  const hex = channels ? channels.map((n) => Number(n).toString(16).padStart(2, "0")).join("") : color;
  return "FF" + hex.replace(/^#/, "").slice(-6).toUpperCase();
}
