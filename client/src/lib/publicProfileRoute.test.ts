import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const social = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Social.tsx"), "utf8");
const publicProfile = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "PublicProfile.tsx"), "utf8");
const shell = fs.readFileSync(path.resolve(import.meta.dirname, "..", "components", "LearningShell.tsx"), "utf8");

describe("perfil público contextual", () => {
  it("abre colegas e resultados de pesquisa na rota de perfil, não em um overlay", () => {
    expect(social).toContain('navigate(`/people/${encodeURIComponent(handle)}`)');
    expect(social).not.toContain("social-profile-overlay");
    expect(social).not.toContain("selectedHandle");
  });

  it("mantém o convite de conexão dentro de um diálogo dedicado", () => {
    expect(publicProfile).toContain("connectionDialogOpen");
    expect(publicProfile).toContain("<Dialog open={connectionDialogOpen}");
    expect(publicProfile).toContain("Enviar convite");
    expect(publicProfile).toContain("trpc.social.connection.request.useMutation");
  });

  it("mantém Pessoas selecionado enquanto o perfil público está aberto", () => {
    expect(shell).toContain('location.startsWith("/social") || location.startsWith("/people/")');
  });
});
