import { STYLE_URL } from "./config";
import { loadMapStyle } from "./style";

// Fetch the style, sprites and glyph ranges the map labels need so the
// service worker's map-assets cache holds them before the trip. Best effort.

// Unicode blocks the labels use: Basic Latin, Latin-1, Devanagari (Hindi,
// Marathi), General Punctuation. Each glyph file covers 256 code points.
const GLYPH_RANGES = ["0-255", "256-511", "2304-2559", "8192-8447"];
const FONTS = ["Noto Sans Regular", "Noto Sans Bold", "Noto Sans Italic"];

export async function warmMapAssets(fetchFn: typeof fetch = fetch, signal?: AbortSignal): Promise<number> {
  const urls: string[] = [STYLE_URL];
  try {
    const style = await loadMapStyle(fetchFn);
    if (typeof style.sprite === "string") urls.push(`${style.sprite}.json`, `${style.sprite}.png`, `${style.sprite}@2x.json`, `${style.sprite}@2x.png`);
    if (style.glyphs) for (const f of FONTS) for (const r of GLYPH_RANGES) urls.push(style.glyphs.replace("{fontstack}", encodeURIComponent(f)).replace("{range}", r));
  } catch {
    return 0;
  }
  let ok = 0;
  for (const u of urls) {
    if (signal?.aborted) break;
    try {
      const res = await fetchFn(u, { signal });
      if (res.ok) ok++;
    } catch {
      /* offline or blocked: the next map open will try again */
    }
  }
  return ok;
}
