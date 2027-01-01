// A compact, consistent player label used across every view so two players
// with the same name can always be told apart, without exposing any private
// contact details. When a name is unique the label is just the name. When it is
// duplicated, a jersey number is used if it is present and unique within the
// group; otherwise a short, team-specific identifier derived from the player id
// is shown.

export type LabelablePlayer = {
  id: string;
  name: string;
  jerseyNumber?: string | null;
};

export function playerShortId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9]/g, "");
  return (cleaned.slice(-4) || cleaned).toUpperCase();
}

export function playerLabels<T extends LabelablePlayer>(players: readonly T[]): Map<string, string> {
  const byName = new Map<string, T[]>();
  for (const player of players) {
    const key = player.name.trim().toLowerCase();
    const list = byName.get(key) ?? [];
    list.push(player);
    byName.set(key, list);
  }

  const labels = new Map<string, string>();
  for (const player of players) {
    const key = player.name.trim().toLowerCase();
    const group = byName.get(key) ?? [player];
    if (group.length <= 1) {
      labels.set(player.id, player.name);
      continue;
    }
    const jersey = player.jerseyNumber?.trim();
    const jerseyUnique =
      Boolean(jersey) &&
      group.filter((other) => (other.jerseyNumber?.trim() ?? "") === jersey).length === 1;
    labels.set(player.id, jerseyUnique ? `${player.name} · #${jersey}` : `${player.name} · ID ${playerShortId(player.id)}`);
  }
  return labels;
}

export function playerLabel(player: LabelablePlayer, all: readonly LabelablePlayer[]): string {
  return playerLabels(all).get(player.id) ?? player.name;
}
