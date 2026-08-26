import { describe, expect, it } from "vitest";
import { GOOGLE_TOKEN_ENDPOINT, requireGoogleOAuthConfig } from "./googleOAuth";

describe("configuração Google OAuth", () => {
  it("aceita somente um par completo de credenciais no ambiente de execução", () => {
    const config = {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    };

    if (!config.clientId && !config.clientSecret) {
      expect(() => requireGoogleOAuthConfig(config)).toThrow("not configured");
      return;
    }

    expect(requireGoogleOAuthConfig(config)).toEqual(config);
  });

  it("é reconhecida pelo endpoint oficial de token do Google", async () => {
    const config = requireGoogleOAuthConfig({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    });
    const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: "authorization_code",
        code: "credential-validation-without-user-session",
        redirect_uri: "http://localhost:3000/api/auth/google/callback",
      }),
    });
    const body = await response.json() as { error?: string };

    // A fake code must be rejected, but the client itself must not be.
    expect(response.status).toBe(400);
    expect(body.error).not.toBe("invalid_client");
  });
});
