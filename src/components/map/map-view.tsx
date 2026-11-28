"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl, { type Map as MLMap, type GeoJSONSource, type MapGeoJSONFeature, type MapMouseEvent } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/db";
import type { Place } from "@/lib/domain/place";
import type { LatLng } from "@/lib/engine/geo";
import { circleToGeoJson, lineToGeoJson, placesToGeoJson, pointToGeoJson } from "@/lib/map/geojson";
import { registerTileProtocol } from "@/lib/map/protocol";
import { loadMapStyle, type StyleJson } from "@/lib/map/style";
import type { MapFocus } from "@/lib/map/map-store";

// The one MapLibre component. Data in through props, taps out through
// callbacks; everything imperative about MapLibre stays in this file.

export type MapViewProps = {
  places: Place[];
  position?: LatLng | null;
  radiusM?: number | null;
  path?: Array<[number, number]> | null;
  fit?: [number, number, number, number] | null; // [w, s, e, n], applied once when it first arrives
  focus?: MapFocus | null;
  selectedId?: string | null;
  interactive?: boolean;
  className?: string;
  onSelectPlace?: (id: string | null) => void;
  onReady?: () => void;
};

let protocolRegistered = false;
let stylePromise: Promise<StyleJson> | null = null;

export function MapView({ places, position = null, radiusM = null, path = null, fit = null, focus = null, selectedId = null, interactive = true, className, onSelectPlace, onReady }: MapViewProps) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fitted = useRef(false);

  // Create the map once.
  useEffect(() => {
    if (!el.current) return;
    if (!protocolRegistered) {
      registerTileProtocol(maplibregl, db);
      protocolRegistered = true;
    }
    stylePromise ??= loadMapStyle();
    let map: MLMap | null = null;
    let cancelled = false;
    stylePromise
      .then((style) => {
        if (cancelled || !el.current) return;
        map = new maplibregl.Map({
          container: el.current,
          style: style as unknown as maplibregl.StyleSpecification,
          center: [78, 21], // India, until data or a fit arrives
          zoom: 3.5,
          // A still mini map shows its credit as text next to it instead
          // (the compact control opens itself and covers a small map).
          attributionControl: interactive ? { compact: true } : false,
          interactive,
          // Labels in the user's script are handled by the style; keep the
          // map upright and simple on a phone.
          pitchWithRotate: false,
          dragRotate: false,
        });
        map.touchZoomRotate.disableRotation();
        map.on("load", () => {
          if (!map) return;
          addLayers(map);
          mapRef.current = map;
          setReady(true);
          onReady?.();
        });
        map.on("error", (e) => {
          // Tile and glyph misses offline are expected; only the style failing is fatal.
          if (!mapRef.current) setError(e.error?.message ?? "Map failed to load");
        });
      })
      .catch((e: Error) => {
        stylePromise = null; // try again next time, the network may be back
        setError(e.message);
      });
    return () => {
      cancelled = true;
      mapRef.current = null;
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once; props flow through the effects below
  }, []);

  // Data updates.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("places") as GeoJSONSource | undefined)?.setData(placesToGeoJson(places) as never);
  }, [ready, places]);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("position") as GeoJSONSource | undefined)?.setData(pointToGeoJson(position) as never);
    (map.getSource("radius") as GeoJSONSource | undefined)?.setData(circleToGeoJson(position, radiusM) as never);
  }, [ready, position, radiusM]);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("path") as GeoJSONSource | undefined)?.setData(lineToGeoJson(path) as never);
  }, [ready, path]);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.setFilter("place-selected", ["==", ["get", "id"], selectedId ?? ""]);
  }, [ready, selectedId]);

  // Camera: a focus request wins over the one-time fit.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    if (focus) {
      fitted.current = true;
      map.jumpTo({ center: focus.center, zoom: focus.zoom ?? 14 });
    } else if (fit && !fitted.current) {
      fitted.current = true;
      map.fitBounds([[fit[0], fit[1]], [fit[2], fit[3]]], { padding: 40, duration: 0, maxZoom: 13 });
    }
  }, [ready, focus, fit]);

  // Taps.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !onSelectPlace) return;
    type FeatureEvent = MapMouseEvent & { features?: MapGeoJSONFeature[] };
    const onPin = (e: FeatureEvent) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === "string") onSelectPlace(id);
    };
    const onCluster = async (e: FeatureEvent) => {
      const f = e.features?.[0];
      if (!f || f.geometry.type !== "Point") return;
      const src = map.getSource("places") as GeoJSONSource;
      const zoom = await src.getClusterExpansionZoom(f.properties.cluster_id as number);
      map.easeTo({ center: f.geometry.coordinates as [number, number], zoom });
    };
    const onBlank = (e: MapMouseEvent) => {
      const hits = map.queryRenderedFeatures(e.point, { layers: ["place-pin", "place-cluster"] });
      if (hits.length === 0) onSelectPlace(null);
    };
    map.on("click", "place-pin", onPin);
    map.on("click", "place-cluster", onCluster);
    map.on("click", onBlank);
    return () => {
      map.off("click", "place-pin", onPin);
      map.off("click", "place-cluster", onCluster);
      map.off("click", onBlank);
    };
  }, [ready, onSelectPlace]);

  return (
    <div className={className ?? "relative h-full w-full"} data-testid="map" data-ready={ready ? "true" : "false"}>
      <div ref={el} className="h-full w-full" aria-label="Map" role="region" />
      {error ? (
        <p role="alert" className="absolute inset-x-4 top-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          The map could not load: {error}
        </p>
      ) : null}
    </div>
  );
}

// Sources and layers on top of the basemap. Colours are literal because the
// style spec cannot read CSS variables.
function addLayers(map: MLMap) {
  map.addSource("places", { type: "geojson", data: placesToGeoJson([]) as never, cluster: true, clusterRadius: 44, clusterMaxZoom: 12, promoteId: "id" });
  map.addSource("position", { type: "geojson", data: pointToGeoJson(null) as never });
  map.addSource("radius", { type: "geojson", data: circleToGeoJson(null, null) as never });
  map.addSource("path", { type: "geojson", data: lineToGeoJson(null) as never });

  map.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#2563eb", "fill-opacity": 0.08 } });
  map.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#2563eb", "line-width": 1.5, "line-dasharray": [2, 2] } });
  map.addLayer({ id: "path-line", type: "line", source: "path", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#f59e0b", "line-width": 4, "line-opacity": 0.9 } });

  map.addLayer({
    id: "place-cluster",
    type: "circle",
    source: "places",
    filter: ["has", "point_count"],
    paint: { "circle-color": "#0f172a", "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26], "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" },
  });
  map.addLayer({
    id: "place-cluster-count",
    type: "symbol",
    source: "places",
    filter: ["has", "point_count"],
    layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13 },
    paint: { "text-color": "#ffffff" },
  });
  map.addLayer({
    id: "place-pin",
    type: "circle",
    source: "places",
    filter: ["!", ["has", "point_count"]],
    // Important places are bigger, so the map reads like the guide speaks.
    paint: { "circle-color": "#b45309", "circle-radius": ["interpolate", ["linear"], ["get", "score"], 0, 5, 100, 10], "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" },
  });
  map.addLayer({
    id: "place-selected",
    type: "circle",
    source: "places",
    filter: ["==", ["get", "id"], ""],
    paint: { "circle-color": "#2563eb", "circle-radius": 13, "circle-opacity": 0.35, "circle-stroke-width": 2, "circle-stroke-color": "#2563eb" },
  });
  map.addLayer({
    id: "place-label",
    type: "symbol",
    source: "places",
    filter: ["!", ["has", "point_count"]],
    minzoom: 11,
    layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true },
    paint: { "text-color": "#1f2937", "text-halo-color": "#ffffff", "text-halo-width": 1.5 },
  });
  map.addLayer({
    id: "position-dot",
    type: "circle",
    source: "position",
    paint: { "circle-color": "#2563eb", "circle-radius": 7, "circle-stroke-width": 3, "circle-stroke-color": "#ffffff" },
  });
}
