import { create } from "zustand";

// A request another screen leaves for the Map tab before navigating to it:
// "open centred here", optionally with a place selected or a radius drawn.
export type MapFocus = {
  center: [lng: number, lat: number];
  zoom?: number;
  placeId?: string;
  radiusM?: number;
  tripId?: number;
};

type MapStore = {
  focus: MapFocus | null;
  setFocus: (f: MapFocus | null) => void;
};

export const useMapStore = create<MapStore>((set) => ({
  focus: null,
  setFocus: (focus) => set({ focus }),
}));

/** Zoom that fits a circle of `radiusM` on a phone screen: 1 km → 14, 10 km → 11. */
export function zoomForRadius(radiusM: number): number {
  return Math.max(3, Math.min(16, Math.round(14 - Math.log2(radiusM / 1000))));
}
