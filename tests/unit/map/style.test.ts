import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rewriteStyle, VECTOR_SOURCE_ID, type StyleJson } from "@/lib/map/style";
import { TILE_URL_TEMPLATE } from "@/lib/map/config";

// A trimmed copy of OpenFreeMap's Liberty style (sources, glyphs, sprite and
// a few representative layers), recorded 2026-11-28.
const liberty = JSON.parse(readFileSync(new URL("../../fixtures/map/liberty-trimmed.json", import.meta.url), "utf8")) as StyleJson;

describe("rewriteStyle", () => {
  it("points every vector layer at the tb:// source and drops raster ones", () => {
    const out = rewriteStyle(liberty);
    expect(Object.keys(out.sources)).toEqual([VECTOR_SOURCE_ID]);
    expect(out.sources[VECTOR_SOURCE_ID]).toMatchObject({ type: "vector", tiles: [TILE_URL_TEMPLATE], maxzoom: 14 });
    expect(out.layers.find((l) => l.source === "ne2_shaded")).toBeUndefined();
    expect(out.layers.some((l) => l.type === "background")).toBe(true);
    for (const l of out.layers) if (l.type !== "background") expect(l.source).toBe(VECTOR_SOURCE_ID);
    expect(out.layers.length).toBe(liberty.layers.length - liberty.layers.filter((l) => l.source === "ne2_shaded").length);
    expect(out.glyphs).toBe(liberty.glyphs);
    expect(out.sprite).toBe(liberty.sprite);
  });
});
