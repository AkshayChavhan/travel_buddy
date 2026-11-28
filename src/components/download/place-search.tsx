"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { geocode, type GeoHit } from "@/lib/download/geocode";

// A text box that suggests places as you type (debounced) and hands back the
// chosen one. Used for trip origin/destination and the city picker.
export function PlaceSearch({ id, label, placeholder, value, onChange }: { id: string; label: string; placeholder: string; value: GeoHit | null; onChange: (hit: GeoHit | null) => void }) {
  const [text, setText] = useState(value?.name ?? "");
  const [hits, setHits] = useState<GeoHit[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || text.trim().length < 3 || text === value?.name) return;
    const t = setTimeout(() => void geocode(text).then(setHits), 400); // Nominatim is rate limited; type, then pause
    return () => clearTimeout(t);
  }, [text, open, value?.name]);

  return (
    <div className="relative flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          setText(e.target.value);
          onChange(null);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="h-12 text-base"
      />
      {open && hits.length > 0 ? (
        <ul role="listbox" className="absolute top-full z-10 mt-1 w-full overflow-hidden rounded-lg border bg-popover shadow-md">
          {hits.map((h) => (
            <li key={`${h.lat},${h.lng}`}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                className="flex min-h-12 w-full flex-col items-start px-3 py-2 text-left hover:bg-muted"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(h);
                  setText(h.name);
                  setOpen(false);
                }}
              >
                <span className="line-clamp-1 text-sm">{h.name}</span>
                <span className="text-xs capitalize text-muted-foreground">{h.kind.replace(/_/g, " ")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
