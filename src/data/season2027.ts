/**
 * 2027 season as announced (FIA calendar, published team line-ups as of late 2026).
 * Sources: fia.com 2027 calendar announcement, racefans.net 2027 calendar, racingnews365 line-ups.
 * Once Jolpica publishes the 2027 schedule, the calendar page uses that instead.
 */
export const SEASON_2027 = {
  testing: { from: "2027-02-24", to: "2027-02-27", where: "Bahrain International Circuit" },
  rounds: [
    { r: 1, name: "Bahrain Grand Prix", circuit: "bahrain", venue: "Bahrain International Circuit", from: "2027-03-12", race: "2027-03-14", sprint: true },
    { r: 2, name: "Saudi Arabian Grand Prix", circuit: "jeddah", venue: "Jeddah Corniche Circuit", from: "2027-03-19", race: "2027-03-21", sprint: false },
    { r: 3, name: "Australian Grand Prix", circuit: "albert_park", venue: "Albert Park, Melbourne", from: "2027-04-02", race: "2027-04-04", sprint: true },
    { r: 4, name: "Japanese Grand Prix", circuit: "suzuka", venue: "Suzuka", from: "2027-04-09", race: "2027-04-11", sprint: true },
    { r: 5, name: "Chinese Grand Prix", circuit: "shanghai", venue: "Shanghai International Circuit", from: "2027-04-16", race: "2027-04-18", sprint: false },
    { r: 6, name: "Miami Grand Prix", circuit: "miami", venue: "Miami International Autodrome", from: "2027-04-30", race: "2027-05-02", sprint: false },
    { r: 7, name: "Canadian Grand Prix", circuit: "villeneuve", venue: "Circuit Gilles Villeneuve, Montréal", from: "2027-05-21", race: "2027-05-23", sprint: true },
    { r: 8, name: "Monaco Grand Prix", circuit: "monaco", venue: "Circuit de Monaco", from: "2027-06-04", race: "2027-06-06", sprint: true },
    { r: 9, name: "Portuguese Grand Prix", circuit: "portimao", venue: "Autódromo do Algarve, Portimão", from: "2027-06-18", race: "2027-06-20", sprint: false },
    { r: 10, name: "British Grand Prix", circuit: "silverstone", venue: "Silverstone", from: "2027-07-02", race: "2027-07-04", sprint: true },
    { r: 11, name: "Austrian Grand Prix", circuit: "red_bull_ring", venue: "Red Bull Ring, Spielberg", from: "2027-07-09", race: "2027-07-11", sprint: false },
    { r: 12, name: "Belgian Grand Prix", circuit: "spa", venue: "Spa-Francorchamps", from: "2027-07-23", race: "2027-07-25", sprint: false },
    { r: 13, name: "Hungarian Grand Prix", circuit: "hungaroring", venue: "Hungaroring, Budapest", from: "2027-07-30", race: "2027-08-01", sprint: false },
    { r: 14, name: "Italian Grand Prix", circuit: "monza", venue: "Monza", from: "2027-09-03", race: "2027-09-05", sprint: true },
    { r: 15, name: "Spanish Grand Prix", circuit: "madring", venue: "Madring, Madrid", from: "2027-09-10", race: "2027-09-12", sprint: false },
    { r: 16, name: "Azerbaijan Grand Prix", circuit: "baku", venue: "Baku City Circuit", from: "2027-09-24", race: "2027-09-26", sprint: false },
    { r: 17, name: "Turkish Grand Prix", circuit: "istanbul", venue: "Istanbul Park", from: "2027-10-01", race: "2027-10-03", sprint: false },
    { r: 18, name: "Singapore Grand Prix", circuit: "marina_bay", venue: "Marina Bay", from: "2027-10-08", race: "2027-10-10", sprint: false },
    { r: 19, name: "United States Grand Prix", circuit: "americas", venue: "Circuit of the Americas, Austin", from: "2027-10-22", race: "2027-10-24", sprint: false },
    { r: 20, name: "Mexico City Grand Prix", circuit: "rodriguez", venue: "Autódromo Hermanos Rodríguez", from: "2027-10-29", race: "2027-10-31", sprint: false },
    { r: 21, name: "São Paulo Grand Prix", circuit: "interlagos", venue: "Interlagos", from: "2027-11-05", race: "2027-11-07", sprint: true },
    { r: 22, name: "Las Vegas Grand Prix", circuit: "vegas", venue: "Las Vegas Strip Circuit", from: "2027-11-18", race: "2027-11-20", sprint: false },
    { r: 23, name: "Qatar Grand Prix", circuit: "losail", venue: "Lusail International Circuit", from: "2027-12-03", race: "2027-12-05", sprint: true },
    { r: 24, name: "Abu Dhabi Grand Prix", circuit: "yas_marina", venue: "Yas Marina", from: "2027-12-10", race: "2027-12-12", sprint: true },
  ],
  teams: [
    { id: "mclaren", name: "McLaren", drivers: [{ id: "norris", name: "Lando Norris" }, { id: "piastri", name: "Oscar Piastri" }] },
    { id: "mercedes", name: "Mercedes", drivers: [{ id: "antonelli", name: "Andrea Kimi Antonelli" }, { id: "russell", name: "George Russell" }] },
    { id: "red_bull", name: "Red Bull", drivers: [{ id: "max_verstappen", name: "Max Verstappen" }, { id: "hadjar", name: "Isack Hadjar" }] },
    { id: "ferrari", name: "Ferrari", drivers: [{ id: "hamilton", name: "Lewis Hamilton" }, { id: "leclerc", name: "Charles Leclerc" }] },
    { id: "williams", name: "Williams", drivers: [{ id: "sainz", name: "Carlos Sainz" }, { id: "albon", name: "Alexander Albon" }] },
    { id: "rb", name: "Racing Bulls", drivers: [{ id: "lawson", name: "Liam Lawson" }, { id: "lindblad", name: "Arvid Lindblad" }] },
    { id: "aston_martin", name: "Aston Martin", drivers: [{ id: "alonso", name: "Fernando Alonso" }, { id: "stroll", name: "Lance Stroll" }] },
    { id: "haas", name: "Haas", drivers: [{ id: "bearman", name: "Oliver Bearman" }, { id: "camara", name: "Rafael Câmara" }] },
    { id: "audi", name: "Audi", drivers: [{ id: "hulkenberg", name: "Nico Hülkenberg" }, { id: "bortoleto", name: "Gabriel Bortoleto" }] },
    { id: "alpine", name: "Alpine", drivers: [{ id: "gasly", name: "Pierre Gasly" }, { id: "colapinto", name: "Franco Colapinto" }] },
    { id: "cadillac", name: "Cadillac", drivers: [{ id: "bottas", name: "Valtteri Bottas" }, { id: "perez", name: "Sergio Pérez" }] },
  ],
  sources: [
    { label: "FIA: 2027 calendar announced", href: "https://www.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced" },
    { label: "RaceFans: 2027 F1 calendar", href: "https://www.racefans.net/2027-f1-season/2027-f1-calendar/" },
    { label: "RacingNews365: 2027 line-ups", href: "https://racingnews365.com/complete-f1-2027-confirmed-driver-line-ups" },
  ],
};
