export type ProfileVisibility = "private" | "searchable" | "friends";

export function canViewProfile({ viewerId, ownerId, visibility, connected }: { viewerId: number; ownerId: number; visibility: ProfileVisibility; connected: boolean }) {
  return viewerId === ownerId || visibility === "searchable" || (visibility === "friends" && connected);
}

export function canRequestConnection({ viewerId, recipientId, visibility, blocked }: { viewerId: number; recipientId: number; visibility: ProfileVisibility; blocked: boolean }) {
  return viewerId !== recipientId && !blocked && visibility !== "private";
}

export function canCopySharedText({ viewerId, recipientId, status, allowCopy }: { viewerId: number; recipientId: number; status: "pending" | "accepted" | "revoked"; allowCopy: boolean }) {
  return viewerId === recipientId && status === "accepted" && allowCopy;
}
