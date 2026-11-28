import { create } from "zustand";
import type { Category } from "@/lib/domain/place";
import type { LatLng } from "@/lib/engine/geo";

// The Nearby screen's controls, kept outside the page so that going to a
// place's detail and coming Back lands on the same list: same radius, same
// chip, same search, and the same "browsing from Karla Caves" anchor
// instead of a fresh location prompt.
export type ManualAnchor = { pos: LatLng; label: string };

type NearbyPrefs = {
  radiusM: number;
  category: Category | null;
  query: string;
  savedOnly: boolean;
  manual: ManualAnchor | null;
  set: (p: Partial<Omit<NearbyPrefs, "set">>) => void;
};

export const useNearbyPrefs = create<NearbyPrefs>((set) => ({
  radiusM: 2_000,
  category: null,
  query: "",
  savedOnly: false,
  manual: null,
  set: (p) => set(p),
}));
