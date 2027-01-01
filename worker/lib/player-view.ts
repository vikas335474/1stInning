import type { players } from "../db/schema";

type PlayerRow = typeof players.$inferSelect;

export function publicPlayer(player: PlayerRow, canManage: boolean) {
  return {
    id: player.id,
    teamId: player.teamId,
    name: player.name,
    jerseyNumber: player.jerseyNumber,
    position: player.position,
    notes: player.notes,
    userId: player.userId,
    hasPhoto: Boolean(player.photoData && player.photoType),
    updatedAt: player.updatedAt,
    email: canManage ? player.email : null,
    phone: canManage ? player.phone : null,
    address: canManage ? player.address : null,
    guardianName: canManage ? player.guardianName : null,
    guardianEmail: canManage ? player.guardianEmail : null,
    guardianPhone: canManage ? player.guardianPhone : null,
  };
}

export function decodePhoto(data: string): Uint8Array | null {
  try {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}
