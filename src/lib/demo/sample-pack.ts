import { PlaceSchema, type Place } from "@/lib/domain/place";
import { geohash } from "@/lib/engine/geo";

// A small, hand-written pack along the Mumbai–Pune Expressway between Pune
// and Khandala. Coordinates are approximate (±200 m); "famous for" lines are
// written for the test, not scraped. Used by the engine replay test and by
// the desktop demo until real packs exist (topic 06).

type Seed = Omit<Place, "geohash" | "packIds" | "translations" | "facts" | "practical" | "images" | "sources"> &
  Partial<Pick<Place, "translations" | "facts" | "practical" | "images" | "sources">>;

const seeds: Seed[] = [
  // North of the expressway (on the right when driving towards Mumbai)
  { id: "s:karla", name: "Karla Caves", lat: 18.7845, lng: 73.4705, category: "cave", score: 82,
    en: { famousFor: "India's largest ancient Buddhist chaitya hall, carved around 100 BCE.", teaser: "A rock-cut prayer hall with a 45 m vaulted roof and original teak ribs still in place.", script: "" } },
  { id: "s:ekvira", name: "Ekvira Devi Temple", lat: 18.7835, lng: 73.4715, category: "temple", score: 58,
    en: { famousFor: "Hilltop temple of the Koli community's goddess, next to the Karla caves.", teaser: "", script: "" } },
  { id: "s:bhaja", name: "Bhaja Caves", lat: 18.7290, lng: 73.4820, category: "cave", score: 74,
    en: { famousFor: "Twenty-two Buddhist caves from the 2nd century BCE with a famous dancing couple carving.", teaser: "", script: "" } },
  // South of the expressway (on the left when driving towards Mumbai)
  { id: "s:lohagad", name: "Lohagad Fort", lat: 18.7100, lng: 73.4850, category: "fort", score: 78,
    en: { famousFor: "Maratha hill fort where Shivaji kept the treasure from Surat, with the Vinchukata 'scorpion tail' ridge.", teaser: "", script: "" } },
  { id: "s:visapur", name: "Visapur Fort", lat: 18.7175, lng: 73.5030, category: "fort", score: 60,
    en: { famousFor: "Twin fort of Lohagad, larger and higher, built by the Peshwas.", teaser: "", script: "" } },
  { id: "s:pawna", name: "Pawna Lake", lat: 18.6730, lng: 73.4850, category: "lake", score: 56,
    en: { famousFor: "Reservoir popular for lakeside camping with views of Tikona and Tung forts.", teaser: "", script: "" } },
  { id: "s:tikona", name: "Tikona Fort", lat: 18.6360, lng: 73.5090, category: "fort", score: 45,
    en: { famousFor: "Pyramid-shaped hill fort above Pawna lake.", teaser: "", script: "" } },
  // Lonavala town cluster (within a few hundred metres of each other; scores
  // kept above the driving threshold so the cluster rule has something to group)
  { id: "s:lonavala-lake", name: "Lonavala Lake", lat: 18.7410, lng: 73.4020, category: "lake", score: 62,
    en: { famousFor: "Monsoon lake at the edge of town, dry most of the year.", teaser: "", script: "" } },
  { id: "s:ryewood", name: "Ryewood Park", lat: 18.7455, lng: 73.4060, category: "park", score: 58,
    en: { famousFor: "Old botanical garden with towering rain trees and a Shiva temple.", teaser: "", script: "" } },
  { id: "s:wax", name: "Celebrity Wax Museum", lat: 18.7480, lng: 73.4075, category: "museum", score: 56,
    en: { famousFor: "Small wax museum of film and sports celebrities.", teaser: "", script: "" } },
  // Khandala and the ghat
  { id: "s:bhushi", name: "Bhushi Dam", lat: 18.7210, lng: 73.3870, category: "dam", score: 62,
    en: { famousFor: "Stepped spillway where monsoon water flows over the steps, a crowd favourite.", teaser: "", script: "" } },
  { id: "s:tiger", name: "Tiger Point", lat: 18.6990, lng: 73.3900, category: "viewpoint", score: 64,
    en: { famousFor: "Cliff-top viewpoint over the Sahyadri valleys, often inside the clouds.", teaser: "", script: "" } },
  { id: "s:rajmachi-pt", name: "Rajmachi Point", lat: 18.7585, lng: 73.3790, category: "viewpoint", score: 55,
    en: { famousFor: "Viewpoint over Bor Ghat and the twin forts of Rajmachi.", teaser: "", script: "" } },
  { id: "s:amrutanjan", name: "Amrutanjan Point", lat: 18.7700, lng: 73.3650, category: "viewpoint", score: 52,
    en: { famousFor: "Top of the ghat, named after the old balm advertisement that stood here.", teaser: "", script: "" } },
  { id: "s:kune", name: "Kune Falls", lat: 18.7560, lng: 73.3700, category: "waterfall", score: 57,
    en: { famousFor: "Three-tier waterfall dropping 200 m in the monsoon, visible from the ghat road.", teaser: "", script: "" } },
  { id: "s:rajmachi", name: "Rajmachi Fort", lat: 18.8280, lng: 73.3980, category: "fort", score: 66,
    en: { famousFor: "Twin peaks Shrivardhan and Manaranjan, a classic monsoon trek.", teaser: "", script: "" } },
  // Low-importance roadside things that should never be announced while driving
  { id: "s:chikki", name: "Maganlal Chikki", lat: 18.7520, lng: 73.4100, category: "food", score: 22,
    en: { famousFor: "The original Lonavala chikki shop.", teaser: "", script: "" } },
  { id: "s:dehu", name: "Dehu", lat: 18.7190, lng: 73.7640, category: "temple", score: 48,
    en: { famousFor: "Birthplace of the saint-poet Tukaram.", teaser: "", script: "" } },
];

export const SAMPLE_PACK_ID = "sample:pune-lonavala";

export const samplePlaces: Place[] = seeds.map((s) =>
  PlaceSchema.parse({ ...s, packIds: [SAMPLE_PACK_ID], geohash: geohash(s) }),
);

/** In-memory stand-in for the IndexedDB prefix query. */
export const samplePlaceSource = async (cells: string[]) =>
  samplePlaces.filter((p) => cells.some((c) => p.geohash.startsWith(c)));
