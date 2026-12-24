type Rgba = [number, number, number, number];

function parse(color: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (hex) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1) as Rgba;
  const parts = /^rgba\(([^)]+)\)$/.exec(color)?.[1].split(",").map(Number);
  if (parts?.length === 4) return parts as Rgba;
  throw new Error(`Can't read the color "${color}"`);
}

/** `top` as it looks painted over an opaque `under`. */
function over(top: Rgba, under: Rgba): Rgba {
  const mix = (i: number) => top[i] * top[3] + under[i] * (1 - top[3]);
  return [mix(0), mix(1), mix(2), 1];
}

function luminance([r, g, b]: Rgba): number {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG contrast ratio of a color on a stack of backgrounds, listed from the top down. The last must be opaque. */
export function contrast(color: string, ...backgrounds: string[]): number {
  const base = backgrounds.map(parse).reduceRight((under, layer) => over(layer, under));
  const [high, low] = [luminance(over(parse(color), base)), luminance(base)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}
