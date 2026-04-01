export interface Session {
  session_key: number;
  meeting_key: number;
  meeting_name?: string;
  session_name: string;
  session_type: string;
  date_start: string;
  date_end: string;
  country_name: string;
  location: string;
  circuit_short_name?: string;
}

export interface Driver {
  driver_number: number;
  full_name: string;
  name_acronym: string;
  team_name: string;
  team_colour?: string;
  headshot_url?: string;
}

export interface MeetingCatalog {
  meeting_key: number;
  meeting_name: string;
  country_name: string;
  location: string;
  date_start: string;
  sessions: Session[];
}

export interface DashboardResponse {
  session: Session;
  drivers?: Driver[];
  leaderboard: Array<Record<string, unknown>>;
  fastestLap: Record<string, unknown> | null;
  events: Array<Record<string, unknown>>;
  weather: Record<string, unknown> | null;
  telemetry: Array<Record<string, unknown>>;
  topPerformers: Record<string, unknown>;
}
