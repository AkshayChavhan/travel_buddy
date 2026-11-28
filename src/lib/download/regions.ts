// Ready-made regions for the Download screen. Boxes are [west, south, east,
// north], kept under the server's 3°×3° limit. Coordinates are approximate
// and only need to enclose the area generously.
export type RegionPreset = { id: string; name: string; hint: string; bbox: [number, number, number, number] };

export const REGION_PRESETS: RegionPreset[] = [
  { id: "lonavala", name: "Lonavala & Khandala", hint: "Caves, forts, waterfalls on the Mumbai–Pune Expressway", bbox: [73.25, 18.55, 73.7, 18.9] },
  { id: "pune", name: "Pune district", hint: "Shaniwar Wada, Sinhagad, Aga Khan Palace and the Sahyadri forts", bbox: [73.3, 17.9, 74.4, 19.2] },
  { id: "mumbai", name: "Mumbai & Thane", hint: "Gateway of India, Elephanta, Kanheri caves, Sanjay Gandhi National Park", bbox: [72.7, 18.85, 73.2, 19.5] },
  { id: "konkan", name: "Konkan coast", hint: "Beaches and sea forts from Alibag to Ratnagiri", bbox: [72.8, 16.9, 73.6, 18.75] },
  { id: "nashik", name: "Nashik & Trimbak", hint: "Trimbakeshwar, Pandavleni caves, wine country", bbox: [73.4, 19.6, 74.3, 20.3] },
  { id: "aurangabad", name: "Ajanta & Ellora", hint: "Ellora, Ajanta, Daulatabad fort, Bibi ka Maqbara", bbox: [74.9, 19.6, 76.2, 20.75] },
  { id: "goa", name: "Goa", hint: "Churches of Old Goa, beaches, Dudhsagar falls", bbox: [73.65, 14.85, 74.35, 15.85] },
  { id: "bhopal", name: "Bhopal, Sanchi & Bhimbetka", hint: "Sanchi stupa, Bhimbetka rock shelters, Bhojpur", bbox: [77.0, 22.6, 78.1, 23.7] },
  { id: "jaipur", name: "Jaipur", hint: "Amber fort, Hawa Mahal, Jantar Mantar", bbox: [75.5, 26.6, 76.2, 27.2] },
  { id: "agra", name: "Agra & Mathura", hint: "Taj Mahal, Agra fort, Fatehpur Sikri, Vrindavan", bbox: [77.3, 26.9, 78.3, 27.7] },
  { id: "delhi", name: "Delhi", hint: "Red Fort, Qutub Minar, Humayun's tomb", bbox: [76.8, 28.35, 77.45, 28.9] },
];

/** Rough size estimate shown before a download starts: ~700 B per place, places per square degree from the Pune–Khandala build. */
export function estimatePlaces(bbox: [number, number, number, number]): number {
  const area = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]);
  return Math.round(area * 450);
}
