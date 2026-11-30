// Color math for the extraction scripts (sRGB hex in, numbers out). No dependencies.
export const parse = (hex) => {
  const h = String(hex).replace('#', '');
  const n = (i) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length >= 8 ? n(6) / 255 : 1 };
};
const to2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
export const toHex = ({ r, g, b, a = 1 }) => `#${to2(r)}${to2(g)}${to2(b)}${a >= 0.999 ? '' : to2(a * 255)}`;
export const alpha = (hex) => parse(hex).a;
export const opaque = (hex) => String(hex).slice(0, 7).toUpperCase();

// paint `fg` (may have alpha) over an opaque `bg`
export const over = (fg, bg) => {
  const f = parse(fg), b = parse(bg);
  if (f.a >= 0.999) return opaque(fg);
  return toHex({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a) });
};

const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = (hex) => { const { r, g, b } = parse(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
export const contrast = (fg, bg) => {
  const b = opaque(bg), f = over(fg, b);
  const [l1, l2] = [luminance(f), luminance(b)].sort((x, y) => y - x);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
};

export const hsl = (hex) => {
  let { r, g, b } = parse(hex); r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h: Math.round(h), s: Math.round(s * 100) / 100, l: Math.round(l * 100) / 100 };
};
// chroma-like "how colorful": 0 for greys
export const colorful = (hex) => { const { s, l } = hsl(hex); return Math.round(s * (1 - Math.abs(2 * l - 1)) * 100) / 100; };
export const isNeutral = (hex) => colorful(hex) < 0.12;

// OKLab, for perceptual distance (deltaE * 100 ~ "just noticeable" at 2)
export const oklab = (hex) => {
  const { r, g, b } = parse(hex);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
export const deltaE = (a, b) => {
  const [x, y] = [oklab(opaque(a)), oklab(opaque(b))];
  const da = Math.abs(alpha(a) - alpha(b));
  return Math.round((Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) + da * 0.3) * 1000) / 10;
};

// mix two opaque colors (t = weight of b)
export const mix = (a, b, t) => { const x = parse(a), y = parse(b); return toHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t }); };

// OKLab -> hex; null when outside sRGB
const fromOklab = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  if (rgb.some((v) => v < -0.0005 || v > 1.0005)) return null;
  const enc = (v) => { v = Math.min(1, Math.max(0, v)); return Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255); };
  return toHex({ r: enc(rgb[0]), g: enc(rgb[1]), b: enc(rgb[2]) });
};

// nearest color to `fg` that reaches `target` contrast on `bg`: only the perceived lightness changes (OKLab L), hue and
// chroma are kept (chroma is reduced only when the color would leave sRGB), so a red stays a red instead of turning brown
export const fixContrast = (fg, bg, target = 4.5) => {
  if (contrast(fg, bg) >= target) return null;
  const dir = luminance(opaque(bg)) > 0.4 ? -1 : 1;
  const [L0, a0, b0] = oklab(over(fg, opaque(bg)));
  for (let L = L0; L >= 0 && L <= 1; L += dir * 0.005) {
    for (let k = 1; k >= 0; k -= 0.05) {
      const c = fromOklab([L, a0 * k, b0 * k]);
      if (c) { if (contrast(c, bg) >= target) return c; break; }
    }
  }
  return dir < 0 ? '#000000' : '#FFFFFF';
};
