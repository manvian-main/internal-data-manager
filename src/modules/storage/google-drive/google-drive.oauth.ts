import "server-only";
import { getStorageEnv } from "@/lib/env";
import { StorageReauthError } from "@/modules/storage/google-drive/google-drive.client";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export function buildDriveAuthorizationUrl(state: string): string {
  const env = getStorageEnv();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.GOOGLE_DRIVE_OAUTH_CLIENT_ID);
  url.searchParams.set("redirect_uri", env.GOOGLE_DRIVE_OAUTH_REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", DRIVE_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "select_account consent");
  url.searchParams.set("include_granted_scopes", "false");
  url.searchParams.set("state", state);
  return url.toString();
}

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
};

async function requestToken(body: URLSearchParams): Promise<TokenResponse> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const payload = (await response.json()) as TokenResponse;
  if (!response.ok || !payload.access_token) {
    if (payload.error === "invalid_grant") {
      throw new StorageReauthError();
    }
    throw new Error("Google did not return a Drive access token");
  }

  return payload;
}

export async function exchangeAuthorizationCode(code: string) {
  const env = getStorageEnv();
  const payload = await requestToken(
    new URLSearchParams({
      code,
      client_id: env.GOOGLE_DRIVE_OAUTH_CLIENT_ID,
      client_secret: env.GOOGLE_DRIVE_OAUTH_CLIENT_SECRET,
      redirect_uri: env.GOOGLE_DRIVE_OAUTH_REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  );

  if (!payload.refresh_token) {
    throw new Error("Google did not return a refresh token");
  }

  return {
    accessToken: payload.access_token as string,
    refreshToken: payload.refresh_token,
    expiresIn: payload.expires_in ?? 3600,
  };
}

export async function refreshAccessToken(refreshToken: string) {
  const env = getStorageEnv();
  const payload = await requestToken(
    new URLSearchParams({
      refresh_token: refreshToken,
      client_id: env.GOOGLE_DRIVE_OAUTH_CLIENT_ID,
      client_secret: env.GOOGLE_DRIVE_OAUTH_CLIENT_SECRET,
      grant_type: "refresh_token",
    }),
  );

  return {
    accessToken: payload.access_token as string,
    expiresIn: payload.expires_in ?? 3600,
  };
}
