import {
  db,
  getStoredGoogleConfig,
  saveStoredGoogleConfig,
  clearStoredGoogleConfig,
  getStoredContacts,
  createOAuthState,
  type StoredGoogleConfig,
} from "./store";

export { db };
export type GoogleConfig = StoredGoogleConfig;

// Retrieve configuration from server store with environment variable fallback
export async function getGoogleConfig(): Promise<GoogleConfig | null> {
  const stored = getStoredGoogleConfig();
  const envClientId = process.env.GOOGLE_CLIENT_ID || "";
  const envClientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  const envRedirectUri = process.env.GOOGLE_REDIRECT_URI || "";

  if (stored && (stored.clientId || stored.refreshToken)) {
    return {
      ...stored,
      clientId: stored.clientId || envClientId,
      clientSecret: stored.clientSecret || envClientSecret,
      redirectUri: stored.redirectUri || envRedirectUri,
    };
  }

  if (envClientId) {
    return {
      clientId: envClientId,
      clientSecret: envClientSecret,
      redirectUri: envRedirectUri,
      spreadsheetName: stored?.spreadsheetName || "CareerPilot_Inquiries",
    };
  }

  return stored;
}

// Save or update configuration securely in server store
export async function saveGoogleConfig(config: Partial<GoogleConfig>): Promise<void> {
  saveStoredGoogleConfig(config);
}

// Disconnect Google integration
export async function disconnectGoogle(): Promise<void> {
  clearStoredGoogleConfig();
}

// Get the authorization URL with per-request CSRF state token
export async function getGoogleAuthUrl(customRedirect?: string, appOrigin: string = ""): Promise<string> {
  const config = await getGoogleConfig();
  if (!config || !config.clientId) {
    throw new Error("Google Client Credentials are not configured. Please complete configuration first.");
  }

  const redirectUri = customRedirect || config.redirectUri || "";
  if (!redirectUri) {
    throw new Error("Google OAuth Redirect URI is required.");
  }

  const state = createOAuthState("google", redirectUri, appOrigin);
  const scopes = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive.file",
    "https://www.googleapis.com/auth/userinfo.profile",
    "https://www.googleapis.com/auth/userinfo.email",
  ].join(" ");

  return (
    `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(config.clientId)}` +
    `&response_type=code` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=${encodeURIComponent(scopes)}` +
    `&access_type=offline` +
    `&prompt=consent` +
    `&state=${encodeURIComponent(state)}`
  );
}

// Exchange authorization code for Access & Refresh tokens
export async function handleGoogleAuthCallback(code: string, customRedirect?: string): Promise<void> {
  const config = await getGoogleConfig();
  if (!config || !config.clientId || !config.clientSecret) {
    throw new Error("Google configuration not found during token exchange.");
  }

  const redirectUri = customRedirect || config.redirectUri || "";

  const tokenUrl = "https://oauth2.googleapis.com/token";
  const params = new URLSearchParams();
  params.append("client_id", config.clientId);
  params.append("client_secret", config.clientSecret);
  params.append("code", code);
  params.append("redirect_uri", redirectUri);
  params.append("grant_type", "authorization_code");

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Google token exchange failed: ${errorText}`);
  }

  const data = await response.json();

  let connectedEmail = "unknown@google.com";
  let connectedName = "Google User";
  try {
    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (profileResponse.ok) {
      const profile = await profileResponse.json();
      connectedEmail = profile.email || connectedEmail;
      connectedName = profile.name || connectedName;
    }
  } catch (err) {
    console.error("Could not fetch Google profile details:", err);
  }

  const expiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;

  const updatedConfig: Partial<GoogleConfig> = {
    accessToken: data.access_token,
    expiresAt,
    connectedEmail,
    connectedName,
    redirectUri,
  };

  if (data.refresh_token) {
    updatedConfig.refreshToken = data.refresh_token;
  }

  await saveGoogleConfig(updatedConfig);
}

// Ensure valid access token, performing a silent refresh if expired or near expiry
export async function getValidAccessToken(): Promise<string | null> {
  const config = await getGoogleConfig();
  if (!config || !config.refreshToken) {
    return null;
  }

  const now = Date.now();
  if (config.accessToken && config.expiresAt && config.expiresAt - now > 300000) {
    return config.accessToken;
  }

  const tokenUrl = "https://oauth2.googleapis.com/token";
  const params = new URLSearchParams();
  params.append("client_id", config.clientId);
  params.append("client_secret", config.clientSecret);
  params.append("refresh_token", config.refreshToken);
  params.append("grant_type", "refresh_token");

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!response.ok) {
    console.error("Google Token Refresh failed:", await response.text());
    return null;
  }

  const data = await response.json();
  const expiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;

  await saveGoogleConfig({
    accessToken: data.access_token,
    expiresAt,
  });

  return data.access_token;
}

// Ensure the target Google Sheet exists, or create a new one
export async function ensureGoogleSheet(accessToken: string): Promise<string> {
  const config = await getGoogleConfig();
  if (config?.spreadsheetId) {
    const checkUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}`;
    const checkRes = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (checkRes.ok) {
      return config.spreadsheetId;
    }
  }

  const title = config?.spreadsheetName || "CareerPilot_Inquiries";
  const createUrl = "https://sheets.googleapis.com/v4/spreadsheets";

  const createRes = await fetch(createUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [{ properties: { title: "Sheet1" } }],
    }),
  });

  if (!createRes.ok) {
    const errorMsg = await createRes.text();
    throw new Error(`Failed to create Google Spreadsheet: ${errorMsg}`);
  }

  const sheetData = await createRes.json();
  const spreadsheetId = sheetData.spreadsheetId;

  const headersUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/Sheet1!A1:E1?valueInputOption=USER_ENTERED`;
  const patchHeaders = await fetch(headersUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      values: [["Full Name", "Email", "Message", "Date & Time", "Status"]],
    }),
  });

  if (!patchHeaders.ok) {
    console.error("Failed to set Google Sheet header values:", await patchHeaders.text());
  }

  await saveGoogleConfig({ spreadsheetId });
  return spreadsheetId;
}

// Append a single form entry to the active Google Sheet
export async function appendContactToGoogleSheets(
  name: string,
  email: string,
  message: string,
  status: string = "New"
): Promise<boolean> {
  try {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
      return false;
    }

    const spreadsheetId = await ensureGoogleSheet(accessToken);
    const range = "Sheet1!A:E";
    const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`;

    const nowStr = new Date().toLocaleString("en-US", { timeZone: "UTC" }) + " (UTC)";
    const response = await fetch(appendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        values: [[name, email, message, nowStr, status]],
      }),
    });

    if (!response.ok) {
      console.error("Google Sheets append failed:", await response.text());
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error appending contact to Google Sheets:", error);
    return false;
  }
}

// Update the status of a specific row in Google Sheets
export async function updateGoogleRowStatus(rowIndex: number, newStatus: string): Promise<boolean> {
  try {
    const accessToken = await getValidAccessToken();
    if (!accessToken) return false;

    const config = await getGoogleConfig();
    if (!config?.spreadsheetId) return false;

    const cellRange = `Sheet1!E${rowIndex + 2}`;
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/${encodeURIComponent(cellRange)}?valueInputOption=USER_ENTERED`;

    const response = await fetch(updateUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        values: [[newStatus]],
      }),
    });

    return response.ok;
  } catch (error) {
    console.error("Error updating status cell inside Google Sheets:", error);
    return false;
  }
}

// Fetch all tickets directly from Google Sheets
export async function fetchGoogleSheetTickets(): Promise<any[]> {
  try {
    const accessToken = await getValidAccessToken();
    if (!accessToken) return [];

    const config = await getGoogleConfig();
    if (!config?.spreadsheetId) return [];

    const getUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/Sheet1!A2:E500`;
    const response = await fetch(getUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) return [];

    const data = await response.json();
    if (!data.values || data.values.length === 0) return [];

    return data.values.map((row: any[], index: number) => ({
      index,
      fullName: row[0] || "",
      email: row[1] || "",
      message: row[2] || "",
      dateTime: row[3] || "",
      status: row[4] || "New",
    }));
  } catch (error) {
    console.error("Error fetching Google Sheet rows:", error);
    return [];
  }
}

// Bulk sync stored inquiries to Google Sheets
export async function syncAllFirestoreContactsToGoogleSheets(): Promise<{ success: boolean; count: number }> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    throw new Error("Google Sheets not authenticated.");
  }

  const spreadsheetId = await ensureGoogleSheet(accessToken);
  const contacts = getStoredContacts().slice().reverse();

  if (contacts.length === 0) {
    return { success: true, count: 0 };
  }

  const rowsToAppend = contacts.map((item) => [
    item.fullName || "Anonymous",
    item.email || "",
    item.message || "",
    item.dateTime || new Date(item.timestamp || Date.now()).toLocaleString("en-US", { timeZone: "UTC" }) + " (UTC)",
    item.status || "New",
  ]);

  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/Sheet1!A2:E500:clear`;
  await fetch(clearUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/Sheet1!A2:append?valueInputOption=USER_ENTERED`;
  const response = await fetch(appendUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ values: rowsToAppend }),
  });

  if (!response.ok) {
    throw new Error(`Append bulk rows failed: ${await response.text()}`);
  }

  return { success: true, count: rowsToAppend.length };
}
