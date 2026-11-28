import { STYLE_URL } from "./config";
import { loadMapStyle } from "./style";

// Fetch the style, sprites and glyph ranges the map labels need so the
// service worker's map-assets cache holds them before the trip. Best effort.

// Glyph files cover 256 code points each. These are the ranges the real map
// requested over the Pune–Khandala pack (Latin, Latin extended, Devanagari and
// the other Indian scripts OSM names use, punctuation, private use), seen in
// the offline probe of 9.6: about 60 files, ~2 MB, once.
const GLYPH_RANGES = [
  "0-255", "256-511", "512-767", "768-1023", "1024-1279", "1280-1535", "1536-1791", "1792-2047",
  "2304-2559", "2816-3071", "3328-3583", "3584-3839", "3840-4095", "4096-4351", "4608-4863", "4864-5119",
  "5888-6143", "6144-6399", "8192-8447", "11520-11775",
];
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
