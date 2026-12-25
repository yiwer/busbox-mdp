/**
 * Shared HTML escaping and Astryx CSS-token color resolution helpers for AMap custom markers & overlays.
 */

export function escapeMapHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function resolveCssTokenToColor(
  host: HTMLElement | null,
  cssVar: string,
  fallback: string,
): string {
  if (typeof document === 'undefined' || !host) return fallback;
  try {
    const probe = document.createElement('span');
    probe.style.color = `var(${cssVar})`;
    probe.style.display = 'none';
    host.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    host.removeChild(probe);
    return computed || fallback;
  } catch {
    return fallback;
  }
}

export function resolveCssTokenToRgbHex(
  host: HTMLElement | null,
  cssVar: string,
  fallback = 'rgb(24,24,27)',
): string {
  const computed = resolveCssTokenToColor(host, cssVar, fallback);
  if (typeof document === 'undefined' || !host) return computed;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return computed;
    ctx.fillStyle = computed;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    const hex = (n: number) => n.toString(16).padStart(2, '0');
    return ['#', hex(r), hex(g), hex(b)].join('');
  } catch {
    return computed;
  }
}
