import "server-only";
import geo from "@/data/circuits.geojson.json";

/**
 * Circuit outlines from bacinger/f1-circuits (MIT). Used for calendar thumbnails
 * and for the classic replay, where no car telemetry exists.
 */
type Feature = {
  properties: { id: string; Name: string; Location: string; length: number; firstgp: number };
  geometry: { type: string; coordinates: [number, number][] };
};
const FEATURES = (geo as unknown as { features: Feature[] }).features;

// Jolpica circuitId -> geojson id
const JOLPICA: Record<string, string> = {
  albert_park: "au-1953", bahrain: "bh-2002", shanghai: "cn-2004", catalunya: "es-1991",
  monaco: "mc-1929", villeneuve: "ca-1978", ricard: "fr-1969", red_bull_ring: "at-1969",
  a1_ring: "at-1969", silverstone: "gb-1948", hockenheimring: "de-1932", hungaroring: "hu-1986",
  spa: "be-1925", monza: "it-1922", marina_bay: "sg-2008", sochi: "ru-2014", suzuka: "jp-1962",
  americas: "us-2012", rodriguez: "mx-1962", interlagos: "br-1940", yas_marina: "ae-2009",
  imola: "it-1953", nurburgring: "de-1927", portimao: "pt-2008", mugello: "it-1914",
  sepang: "my-1999", istanbul: "tr-2005", zandvoort: "nl-1948", magny_cours: "fr-1960",
  estoril: "pt-1972", jacarepagua: "br-1977", jeddah: "sa-2021", miami: "us-2022",
  losail: "qa-2004", madring: "es-2026", madrid: "es-2026", baku: "az-2016", vegas: "us-2023",
  indianapolis: "us-1909", galvez: "ar-1952", kyalami: "za-1961", watkins_glen: "us-1956",
};

// OpenF1 circuit_short_name -> geojson id
const OPENF1: Record<string, string> = {
  melbourne: "au-1953", sakhir: "bh-2002", shanghai: "cn-2004", suzuka: "jp-1962",
  jeddah: "sa-2021", miami: "us-2022", imola: "it-1953", "monte carlo": "mc-1929",
  monaco: "mc-1929", catalunya: "es-1991", barcelona: "es-1991", montreal: "ca-1978",
  spielberg: "at-1969", silverstone: "gb-1948", hungaroring: "hu-1986", budapest: "hu-1986",
  "spa-francorchamps": "be-1925", zandvoort: "nl-1948", monza: "it-1922", baku: "az-2016",
  singapore: "sg-2008", austin: "us-2012", "mexico city": "mx-1962", interlagos: "br-1940",
  "sao paulo": "br-1940", "las vegas": "us-2023", lusail: "qa-2004", losail: "qa-2004",
  "yas marina circuit": "ae-2009", "yas marina": "ae-2009", "yas island": "ae-2009",
  madring: "es-2026", madrid: "es-2026",
};

export type Outline = { id: string; name: string; length: number; points: [number, number][] };

const cache = new Map<string, Outline>();

function project(f: Feature): Outline {
  const coords = f.geometry.coordinates;
  const lat0 = (coords.reduce((a, c) => a + c[1], 0) / coords.length) * (Math.PI / 180);
  const raw = coords.map(([lon, lat]) => [lon * Math.cos(lat0), -lat] as [number, number]);
  const xs = raw.map((p) => p[0]), ys = raw.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = 1000 / Math.max(maxX - minX, maxY - minY);
  const offX = (1000 - (maxX - minX) * scale) / 2, offY = (1000 - (maxY - minY) * scale) / 2;
  const points = raw.map(([x, y]) => [
    Math.round(((x - minX) * scale + offX) * 10) / 10,
    Math.round(((y - minY) * scale + offY) * 10) / 10,
  ] as [number, number]);
  return { id: f.properties.id, name: f.properties.Name, length: f.properties.length, points };
}

function byId(id?: string): Outline | null {
  if (!id) return null;
  if (cache.has(id)) return cache.get(id)!;
  const f = FEATURES.find((x) => x.properties.id === id);
  if (!f) return null;
  const o = project(f);
  cache.set(id, o);
  return o;
}

export const outlineForJolpica = (circuitId: string) => byId(JOLPICA[circuitId]);
export const outlineForOpenF1 = (shortName?: string | null, location?: string | null) =>
  byId(OPENF1[(shortName || "").toLowerCase()] || OPENF1[(location || "").toLowerCase()]);

/** SVG path data for an outline in a 1000x1000 box. */
export const outlinePath = (o: Outline | null) =>
  o ? `M${o.points.map((p) => p.join(",")).join("L")}Z` : "";
