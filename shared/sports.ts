export const SPORT_IDS = [
  "soccer",
  "basketball",
  "baseball",
  "softball",
  "cricket",
  "hockey",
  "volleyball",
  "rugby",
  "american_football",
  "lacrosse",
  "tennis",
  "netball",
  "custom",
] as const;

export type SportId = (typeof SPORT_IDS)[number];

export type SportLabels = {
  match: string;
  practice: string;
  matchPlural: string;
  practicePlural: string;
};

const DEFAULT_LABELS: SportLabels = {
  match: "Game",
  practice: "Practice",
  matchPlural: "Games",
  practicePlural: "Practices",
};

const MATCH_TRAINING: SportLabels = {
  match: "Match",
  practice: "Training",
  matchPlural: "Matches",
  practicePlural: "Training sessions",
};

const SPORT_LABELS: Record<Exclude<SportId, "custom">, SportLabels> = {
  soccer: MATCH_TRAINING,
  cricket: MATCH_TRAINING,
  rugby: MATCH_TRAINING,
  netball: MATCH_TRAINING,
  basketball: DEFAULT_LABELS,
  baseball: DEFAULT_LABELS,
  softball: DEFAULT_LABELS,
  hockey: DEFAULT_LABELS,
  volleyball: DEFAULT_LABELS,
  american_football: DEFAULT_LABELS,
  lacrosse: DEFAULT_LABELS,
  tennis: {
    match: "Match",
    practice: "Practice",
    matchPlural: "Matches",
    practicePlural: "Practices",
  },
};

export const SPORT_OPTIONS: { id: SportId; name: string }[] = [
  { id: "soccer", name: "Soccer / Football" },
  { id: "basketball", name: "Basketball" },
  { id: "baseball", name: "Baseball" },
  { id: "softball", name: "Softball" },
  { id: "cricket", name: "Cricket" },
  { id: "hockey", name: "Hockey" },
  { id: "volleyball", name: "Volleyball" },
  { id: "rugby", name: "Rugby" },
  { id: "american_football", name: "American football" },
  { id: "lacrosse", name: "Lacrosse" },
  { id: "tennis", name: "Tennis" },
  { id: "netball", name: "Netball" },
  { id: "custom", name: "Custom sport" },
];

export function isSportId(value: string): value is SportId {
  return (SPORT_IDS as readonly string[]).includes(value);
}

export function sportDisplayName(sport: string, customSport?: string | null): string {
  if (sport === "custom") {
    return customSport?.trim() || "Custom sport";
  }
  return SPORT_OPTIONS.find((option) => option.id === sport)?.name ?? sport;
}

export function sportLabels(sport: string): SportLabels {
  if (sport === "custom" || !isSportId(sport)) {
    return DEFAULT_LABELS;
  }
  return SPORT_LABELS[sport as Exclude<SportId, "custom">];
}
