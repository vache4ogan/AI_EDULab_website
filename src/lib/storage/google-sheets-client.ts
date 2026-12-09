import { google, sheets_v4 } from "googleapis";

/**
 * Server-only Google Sheets API v4 client using OAuth 2.0 + Refresh Token.
 * Explicitly avoids Service Accounts per project security requirements.
 */
export interface GoogleSheetsConfig {
  spreadsheetId: string;
  researchRange: string;
  applicationsRange: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  writeEnabled: boolean;
}

export function getGoogleSheetsConfig(): GoogleSheetsConfig {
  return {
    spreadsheetId: process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() || "",
    researchRange: process.env.GOOGLE_SHEETS_RESEARCH_RANGE?.trim() || "Research!A2:V",
    applicationsRange: process.env.GOOGLE_SHEETS_APPLICATIONS_RANGE?.trim() || "Applications!A2:S",
    clientId: process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() || "",
    clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() || "",
    refreshToken: process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim() || "",
    writeEnabled: process.env.GOOGLE_SHEETS_WRITE_ENABLED === "true",
  };
}

export function isGoogleOAuthConfigured(config = getGoogleSheetsConfig()): boolean {
  return Boolean(
    config.spreadsheetId && config.clientId && config.clientSecret && config.refreshToken,
  );
}

let cachedClient: sheets_v4.Sheets | null = null;

export function getGoogleSheetsClient(): sheets_v4.Sheets {
  if (typeof window !== "undefined") {
    throw new Error("Google Sheets client must only be used on the server side.");
  }

  if (cachedClient) {
    return cachedClient;
  }

  const config = getGoogleSheetsConfig();
  if (!isGoogleOAuthConfigured(config)) {
    throw new Error(
      "Google OAuth 2.0 credentials (GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REFRESH_TOKEN, GOOGLE_SHEETS_SPREADSHEET_ID) are not fully configured.",
    );
  }

  const oauth2Client = new google.auth.OAuth2(config.clientId, config.clientSecret);
  oauth2Client.setCredentials({
    refresh_token: config.refreshToken,
  });

  cachedClient = google.sheets({
    version: "v4",
    auth: oauth2Client,
  });

  return cachedClient;
}
