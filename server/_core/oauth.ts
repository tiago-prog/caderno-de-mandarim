import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { parse as parseCookieHeader } from "cookie";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import {
  createGoogleAuthorizationRequest,
  decodePendingGoogleOAuth,
  encodePendingGoogleOAuth,
  GOOGLE_STATE_COOKIE,
  GOOGLE_TOKEN_ENDPOINT,
  GOOGLE_USERINFO_ENDPOINT,
  isValidGoogleState,
  parseGoogleProfile,
  requireGoogleOAuthConfig,
} from "./googleOAuth";
import { sdk } from "./sdk";
import { ENV } from "./env";

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/auth/google", (req: Request, res: Response) => {
    try {
      const origin = getQueryParam(req, "origin");
      const request = createGoogleAuthorizationRequest(
        requireGoogleOAuthConfig({ clientId: ENV.googleClientId, clientSecret: ENV.googleClientSecret }),
        origin ?? ""
      );
      const sessionOptions = getSessionCookieOptions(req);
      res.cookie(GOOGLE_STATE_COOKIE, encodePendingGoogleOAuth(request.pending), {
        ...sessionOptions,
        sameSite: "lax",
        maxAge: 10 * 60 * 1000,
      });
      res.redirect(302, request.authorizationUrl);
    } catch (error) {
      console.error("[Google OAuth] Login initialization failed", error);
      res.status(503).json({ error: "Google OAuth is not configured" });
    }
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    const pending = decodePendingGoogleOAuth(parseCookieHeader(req.headers.cookie ?? "")[GOOGLE_STATE_COOKIE]);
    if (!pending || !isValidGoogleState(pending, state)) {
      res.status(403).json({ error: "invalid oauth state" });
      return;
    }
    res.clearCookie(GOOGLE_STATE_COOKIE, { ...getSessionCookieOptions(req), sameSite: "lax" });

    try {
      const config = requireGoogleOAuthConfig({ clientId: ENV.googleClientId, clientSecret: ENV.googleClientSecret });
      const redirectUri = `${pending.origin}/api/auth/google/callback`;
      const tokenResponse = await fetch(GOOGLE_TOKEN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
        }),
      });
      if (!tokenResponse.ok) throw new Error("Google code exchange failed");
      const tokenPayload = await tokenResponse.json() as { access_token?: string };
      if (!tokenPayload.access_token) throw new Error("Google did not return an access token");

      const profileResponse = await fetch(GOOGLE_USERINFO_ENDPOINT, {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      });
      if (!profileResponse.ok) throw new Error("Google user information lookup failed");
      const profile = parseGoogleProfile(await profileResponse.json());
      const user = await db.linkGoogleIdentity(profile);

      const sessionToken = await sdk.createSessionToken(user.openId, {
        name: user.name,
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.redirect(302, `${pending.origin}/`);
    } catch (error) {
      console.error("[Google OAuth] Callback failed", error);
      res.status(500).json({ error: "Google OAuth callback failed" });
    }
  });
}
