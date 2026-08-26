import { describe, expect, it } from "vitest";
import { canCopySharedText, canRequestConnection, canViewProfile } from "./socialPolicy";

describe("políticas sociais", () => {
  it("permite ao próprio usuário ver o perfil e impede exposição de perfis privados", () => {
    expect(canViewProfile({ viewerId: 1, ownerId: 1, visibility: "private", connected: false })).toBe(true);
    expect(canViewProfile({ viewerId: 2, ownerId: 1, visibility: "private", connected: false })).toBe(false);
    expect(canViewProfile({ viewerId: 2, ownerId: 1, visibility: "friends", connected: true })).toBe(true);
    expect(canViewProfile({ viewerId: 2, ownerId: 1, visibility: "friends", connected: false })).toBe(false);
  });

  it("aceita conexão somente quando o perfil está disponível e não bloqueado", () => {
    expect(canRequestConnection({ viewerId: 2, recipientId: 1, visibility: "searchable", blocked: false })).toBe(true);
    expect(canRequestConnection({ viewerId: 2, recipientId: 1, visibility: "private", blocked: false })).toBe(false);
    expect(canRequestConnection({ viewerId: 2, recipientId: 1, visibility: "searchable", blocked: true })).toBe(false);
    expect(canRequestConnection({ viewerId: 1, recipientId: 1, visibility: "searchable", blocked: false })).toBe(false);
  });

  it("só libera cópia para o destinatário após aceite e autorização explícita", () => {
    expect(canCopySharedText({ viewerId: 2, recipientId: 2, status: "accepted", allowCopy: true })).toBe(true);
    expect(canCopySharedText({ viewerId: 2, recipientId: 2, status: "accepted", allowCopy: false })).toBe(false);
    expect(canCopySharedText({ viewerId: 2, recipientId: 2, status: "pending", allowCopy: true })).toBe(false);
    expect(canCopySharedText({ viewerId: 3, recipientId: 2, status: "accepted", allowCopy: true })).toBe(false);
  });
});
