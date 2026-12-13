/** Team colours for Jolpica constructor ids (OpenF1 supplies its own for 2023+). */
const TEAM: Record<string, string> = {
  red_bull: "3671C6", mercedes: "27F4D2", ferrari: "E8002D", mclaren: "FF8000",
  aston_martin: "229971", alpine: "0093CC", williams: "64C4FF", rb: "6692FF",
  sauber: "52E252", haas: "B6BABD", audi: "FF2D00", cadillac: "B9B9B9",
  alphatauri: "5E8FAA", alfa: "C92D4B", racing_point: "F596C8", renault: "FFF500",
  toro_rosso: "469BFF", force_india: "F596C8", lotus_f1: "FFB800", manor: "D9262A",
  marussia: "6E0000", caterham: "0B6E3B", lotus_racing: "D4AF37", virgin: "C82E37",
  hrt: "B8A06A", brawn: "B8FD6E", toyota: "CC0000", bmw_sauber: "4B7BD8",
  honda: "E6E6E6", super_aguri: "C8102E", spyker: "FF6600", spyker_mf1: "FF6600",
  mf1: "C8102E", jordan: "EBC110", minardi: "6B6B6B", jaguar: "0B5E3B", bar: "D9D9D9",
  arrows: "FF8200", prost: "1A49B8", stewart: "F2F2F2", benetton: "00A651",
  tyrrell: "2A5DB0", ligier: "3D7DD6", lola: "C0392B", footwork: "D3D3D3",
  team_lotus: "1B5E20", brabham: "2C6FBB", march: "E85D04", cooper: "1D4D2B",
  maserati: "B71C1C", vanwall: "1F5F3F", brm: "4E6E3A", matra: "1E5AA8",
  shadow: "333333", wolf: "1A237E", alfa_romeo: "9B0000", kick_sauber: "52E252",
  rb_f1_team: "6692FF",
};

const PALETTE = ["E07A5F", "3D85C6", "81B29A", "F2CC8F", "B07CC6", "6BC4D9", "D96C8A", "A3B18A"];

export function teamColor(constructorId?: string | null, fallbackName?: string): string {
  if (constructorId && TEAM[constructorId]) return TEAM[constructorId];
  const key = (constructorId || fallbackName || "x").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return PALETTE[key % PALETTE.length];
}
