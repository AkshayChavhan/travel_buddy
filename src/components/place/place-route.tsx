"use client";

import { useParams } from "next/navigation";
import { PlaceDetail } from "./place-detail";

export function PlaceRoute() {
  const { id } = useParams<{ id: string }>();
  return <PlaceDetail id={decodeURIComponent(id)} />;
}
