const ART: Record<string, string> = {
  soccer: "/brand/soccer.webp",
  cricket: "/brand/cricket.webp",
  basketball: "/brand/basketball.webp",
  hockey: "/brand/hockey.webp",
  baseball: "/brand/baseball.webp",
  softball: "/brand/softball.webp",
  volleyball: "/brand/volleyball.webp",
  rugby: "/brand/rugby.webp",
  american_football: "/brand/american-football.webp",
  "american-football": "/brand/american-football.webp",
  lacrosse: "/brand/lacrosse.webp",
  tennis: "/brand/tennis.webp",
  netball: "/brand/netball.webp",
};

export const HERO_ART = "/brand/hero.webp";

export function sportArt(sport?: string | null): string {
  if (!sport) return HERO_ART;
  return ART[sport] ?? HERO_ART;
}

export function sportArtAlt(sport?: string | null, sportName?: string | null): string {
  const name = sportName?.trim() || "team";
  if (!sport || sport === "custom") return "Youth players training together";
  return `${name} practice`;
}
