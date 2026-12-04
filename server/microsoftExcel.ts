import {
  db,
  getStoredMicrosoftConfig,
  saveStoredMicrosoftConfig,
  clearStoredMicrosoftConfig,
  getStoredContacts,
  createOAuthState,
  type StoredMicrosoftConfig,
} from "./store";

export { db };
export type MicrosoftConfig = StoredMicrosoftConfig;

// Base64 of a valid minimal Excel sheet with one Sheet1
const BLANK_XLSX_BASE64 =
  "UEsDBBQAAAAIADG6o1IAAAAAAAAAAAAAAAAGAAAAX3JlbHMvLnJlbHOtksFOwzAMhu9IvEOrdyg0IdB2CAnEAdg48gZNW8VpYidp7N0bF8SgInHiF9vS7/+vY7v9MpvZg8foK6v6RdcgONfO9bWqf8bvzSNozKInm72p6i8Odfu6u7vDk6XpRF9FVaX0NSpX9pC0pMoY5FpW5U/m7XvS6FzYqR0egep0uVb1I8f9Z49PclN3ZisW/V0pZ93ZksYq1+mSFrZzW9/2z1I7lsc+g7r7N6K+19CgL8bA8e3rC9K1n4tQp8Y50m+2EaU7Bf2fWjD1gQ+FpGZ7zUvOAszD36y8B1BLAwQUAAAACADGuqNSAAAAAAAAAAAAAAAAHwAAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxzfZC/TsMwEMV3pD5D5S1pWhAoSjtCoQ6AxpE3NPYmscvEnpPauzcugIJEwsZ39pff/z7b7ZfZzB6ixKIsYNE2IDjX3vW1grX6mDxCYxYDWdfYClbYyLr52N3d4dnSDqIvolWpYitshL7PFFHFDVlkSlvVkvnbY/KeNHrXYTeG2S0fVD0InL93eCunbGeu4mG+K2WtO1vwWKV6Lp8W9HNDPz72V6mZimOfQdP/G9HQa2jRF8PA2+/XD0id7YtQp8Y50u98XzS9p8H8p06Yf0p07OAnR8p8AsInUEsDBBQAAAAIADK6o1IAAAAAAAAAAAAAAAALAAAAeGwvX3JlbHMvLnJlbHMrUjBv8C1LzClNVShKTczJyVfQy8wrLs/JSSzJzM9zzs/PT89L1cvLzE1MSY0vLk3LM8hLLCnWK0mtKAGygSwuSAWyFKDykzOL4zOT81KLM/NyU/NyU1KLS7JzkzOKc3NSi+PzQfzi4tRcAOZaHTFKAAAAUEsDBBQAAAAIADK6o1IAAAAAAAAAAAAAAAALAAAAeGwvd29ya2Jvb2sueG1srUvMKU1VKEpNzMnJV9DLzCsuz8lJLMnMzzPWy0ssKdYrSa0oAbKBLC5IBbIUoPKTM4vjM5PzUosz83JT83JTUotLsnOTM4pzc1KL4/NB/OLi1FwA5lodMUoAAABQSwMEFAAAAAgAMrqjUgAAAAAAAAAAAAAAAAsAAAB4bC9zaGVldHMvc2hlZXQxLnhtbCtKzClNVShKTczJyVfQy8wrLs/JSSzJzM8z1MtLLCnWK0mtKAGygSwuSAWyFKDykzOL4zOT81KLM/NyU/NyU1KLS7JzkzOKc3NSi+PzQfzi4tRcAOZaHTFKAAAAUEsBAhQAFAAAAAgAMbqjUgAAAAAAAAAAAAAAAAYAAAAAAAAAAAABAAAAAAFfcmVscy8ucmVsc1BLAQIUABQAAAAIADGuqNSAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAEAAAAAAYmwvX3JlbHMvd29ya2Jvb2subXhtbC5yZWxzUEsBAhQAFAAAAAgAMrqjUgAAAAAAAAAAAAAAAAsAAAAAAAAAAAABAAAAAAB4bC9fcmVscy8ucmVsc1BLAQIUABQAAAAIADK6o1IAAAAAAAAAAAAAAAALAAAAAAAAAAAAAQAAAAAAeGwvd29ya2Jvb2useG1sUEsBAhQAFAAAAAgAMrqjUgAAAAAAAAAAAAAAAAsAAAAAAAAAAAABAAAAAAB4bC9zaGVldHMvc2hlZXQxLnhtbFBLBQYAAAAABQAFAIkAAABTAAAAAAA=";

export interface ContactTicket {
  id?: string;
  fullName: string;
  email: string;
  message: string;
  dateTime: string;
  status: string;
  index: number;
}

// Retrieve configuration from server store with environment variable fallback
export async function getMicrosoftConfig(): Promise<MicrosoftConfig | null> {
  const stored = getStoredMicrosoftConfig();
  const envClientId = process.env.MICROSOFT_CLIENT_ID || "";
  const envClientSecret = process.env.MICROSOFT_CLIENT_SECRET || "";
  const envRedirectUri = process.env.MICROSOFT_REDIRECT_URI || "";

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
      excelFilePath: stored?.excelFilePath || "/CareerPilot_Inquiries.xlsx",
      excelTableId: stored?.excelTableId || "Table1",
    };
  }

  return stored;
}

// Save or update configuration in server store
export async function saveMicrosoftConfig(config: Partial<MicrosoftConfig>): Promise<void> {
  saveStoredMicrosoftConfig(config);
}

// Disconnect Microsoft integration
export async function disconnectMicrosoft(): Promise<void> {
  clearStoredMicrosoftConfig();
}

// Get the authorization URL with per-request CSRF state token
export async function getMicrosoftAuthUrl(customRedirect?: string, appOrigin: string = ""): Promise<string> {
  const config = await getMicrosoftConfig();
  if (!config || !config.clientId) {
    throw new Error("Microsoft Client Credentials are not configured. Please complete configuration first.");
  }

  const redirectUri = customRedirect || config.redirectUri || "";
  if (!redirectUri) {
    throw new Error("Microsoft OAuth Redirect URI is required.");
  }

  const state = createOAuthState("microsoft", redirectUri, appOrigin);
  const scopes = "offline_access Files.ReadWrite User.Read";

  return (
    `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?` +
    `client_id=${encodeURIComponent(config.clientId)}` +
    `&response_type=code` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&response_mode=query` +
    `&scope=${encodeURIComponent(scopes)}` +
    `&state=${encodeURIComponent(state)}`
  );
}

// Exchange authorization code for Access & Refresh tokens
export async function handleMicrosoftAuthCallback(code: string, customRedirect?: string): Promise<void> {
  const config = await getMicrosoftConfig();
  if (!config || !config.clientId || !config.clientSecret) {
    throw new Error("Microsoft configuration not found during token exchange.");
  }

  const redirectUri = customRedirect || config.redirectUri || "";

  const tokenUrl = "https://login.microsoftonline.com/common/oauth2/v2.0/token";
  const params = new URLSearchParams();
  params.append("client_id", config.clientId);
  params.append("client_secret", config.clientSecret);
  params.append("code", code);
  params.append("redirect_uri", redirectUri);
  params.append("grant_type", "authorization_code");
  params.append("scope", "offline_access Files.ReadWrite User.Read");

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Token exchange failed: ${errorText}`);
  }

  const data = await response.json();

  let connectedEmail = "unknown@microsoft.com";
  let connectedName = "Microsoft User";
  try {
    const profileResponse = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (profileResponse.ok) {
      const profile = await profileResponse.json();
      connectedEmail = profile.mail || profile.userPrincipalName || connectedEmail;
      connectedName = profile.displayName || connectedName;
    }
  } catch (err) {
    console.error("Could not fetch user profile details:", err);
  }

  const expiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;

  await saveMicrosoftConfig({
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt,
    connectedEmail,
    connectedName,
    redirectUri,
  });
}

// Ensure valid access token, performing a silent refresh if expired or near expiry
export async function getValidAccessToken(): Promise<string | null> {
  const config = await getMicrosoftConfig();
  if (!config || !config.refreshToken) {
    return null;
  }

  const now = Date.now();
  if (config.accessToken && config.expiresAt && config.expiresAt - now > 300000) {
    return config.accessToken;
  }

  const tokenUrl = "https://login.microsoftonline.com/common/oauth2/v2.0/token";
  const params = new URLSearchParams();
  params.append("client_id", config.clientId);
  params.append("client_secret", config.clientSecret);
  params.append("refresh_token", config.refreshToken);
  params.append("grant_type", "refresh_token");
  params.append("scope", "offline_access Files.ReadWrite User.Read");

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!response.ok) {
    console.error("Microsoft Token Refresh failed:", await response.text());
    return null;
  }

  const data = await response.json();
  const expiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;

  await saveMicrosoftConfig({
    accessToken: data.access_token,
    refreshToken: data.refresh_token || config.refreshToken,
    expiresAt,
  });

  return data.access_token;
}

// Ensure the target Excel file and Table1 exist on OneDrive
export async function ensureExcelFileAndTable(accessToken: string): Promise<{ fileExists: boolean; tableExists: boolean }> {
  const config = await getMicrosoftConfig();
  const filePath = config?.excelFilePath || "/CareerPilot_Inquiries.xlsx";
  const encodedPath = encodeURIComponent(filePath.startsWith("/") ? filePath.slice(1) : filePath);

  const checkUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}`;

  const fileResponse = await fetch(checkUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  let createdFile = false;
  if (fileResponse.status === 404) {
    const uploadUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/content`;
    const binaryBuffer = Buffer.from(BLANK_XLSX_BASE64, "base64");

    const putResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
      body: binaryBuffer,
    });

    if (!putResponse.ok) {
      const errorMsg = await putResponse.text();
      throw new Error(`Failed to create Excel file in OneDrive: ${errorMsg}`);
    }

    createdFile = true;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  } else if (!fileResponse.ok) {
    const errorMsg = await fileResponse.text();
    throw new Error(`OneDrive API file access error: ${errorMsg}`);
  }

  if (createdFile) {
    const headersUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/workbook/worksheets('Sheet1')/range(address='A1:E1')`;
    const patchHeaders = await fetch(headersUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        values: [["Full Name", "Email", "Message", "Date & Time", "Status"]],
      }),
    });

    if (!patchHeaders.ok) {
      console.error("Failed to patch Excel header values:", await patchHeaders.text());
    }

    const tableUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/workbook/worksheets('Sheet1')/tables/add`;
    const addTable = await fetch(tableUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        address: "A1:E1",
        hasHeaders: true,
      }),
    });

    if (!addTable.ok) {
      console.error("Failed to initialize table structure inside Excel file:", await addTable.text());
    }
  }

  return { fileExists: true, tableExists: true };
}

// Append a new row to Excel Online workbook
export async function appendContactToExcel(fullName: string, email: string, message: string, status = "New"): Promise<boolean> {
  try {
    const token = await getValidAccessToken();
    if (!token) {
      return false;
    }

    await ensureExcelFileAndTable(token);

    const config = await getMicrosoftConfig();
    const filePath = config?.excelFilePath || "/CareerPilot_Inquiries.xlsx";
    const encodedPath = encodeURIComponent(filePath.startsWith("/") ? filePath.slice(1) : filePath);

    const appendUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/workbook/worksheets('Sheet1')/tables('Table1')/rows`;
    const localTimeStr = new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles" });

    const response = await fetch(appendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        values: [[fullName, email, message, localTimeStr, status]],
      }),
    });

    if (!response.ok) {
      console.error("Failed to append row to Microsoft Excel Table1:", await response.text());
      return false;
    }

    return true;
  } catch (error) {
    console.error("Microsoft Excel Sync exception:", error);
    return false;
  }
}

function getFallbackStoredTickets(): ContactTicket[] {
  return getStoredContacts().map((c) => ({
    id: c.id,
    fullName: c.fullName || "Guest Candidate",
    email: c.email || "guest@nexora.io",
    message: c.message || "",
    dateTime: c.dateTime || new Date(c.timestamp || Date.now()).toLocaleString("en-US", { timeZone: "America/Los_Angeles" }),
    status: c.status || "New",
    index: -1,
  }));
}

// Read rows from the Microsoft Excel workbook, or fall back to stored contact submissions
export async function getExcelContactTickets(): Promise<ContactTicket[]> {
  try {
    const token = await getValidAccessToken();
    if (!token) {
      return getFallbackStoredTickets();
    }

    const config = await getMicrosoftConfig();
    const filePath = config?.excelFilePath || "/CareerPilot_Inquiries.xlsx";
    const encodedPath = encodeURIComponent(filePath.startsWith("/") ? filePath.slice(1) : filePath);

    await ensureExcelFileAndTable(token);

    const readUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/workbook/worksheets('Sheet1')/tables('Table1')/rows`;

    const response = await fetch(readUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      return getFallbackStoredTickets();
    }

    const data = await response.json();
    const rows = data.value || [];

    const tickets: ContactTicket[] = rows.map((row: any, i: number) => {
      const cols = row.values && row.values[0] ? row.values[0] : [];
      return {
        fullName: cols[0] || "Guest Inquirer",
        email: cols[1] || "no-email@nexora.io",
        message: cols[2] || "",
        dateTime: cols[3] || new Date().toISOString(),
        status: cols[4] || "New",
        index: i,
      };
    });

    return tickets.reverse();
  } catch (error) {
    console.error("Error reading Microsoft Excel tickets, falling back:", error);
    return getFallbackStoredTickets();
  }
}

// Sync stored contact inquiries to Excel
export async function syncFirestoreTicketsToExcel(): Promise<{ syncedCount: number; error?: string }> {
  try {
    const token = await getValidAccessToken();
    if (!token) {
      return { syncedCount: 0, error: "Microsoft account is not authenticated." };
    }

    const tickets = getFallbackStoredTickets();
    if (tickets.length === 0) {
      return { syncedCount: 0 };
    }

    await ensureExcelFileAndTable(token);

    const config = await getMicrosoftConfig();
    const filePath = config?.excelFilePath || "/CareerPilot_Inquiries.xlsx";
    const encodedPath = encodeURIComponent(filePath.startsWith("/") ? filePath.slice(1) : filePath);

    const checkUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/workbook/worksheets('Sheet1')/tables('Table1')/rows`;
    const checkRes = await fetch(checkUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const existingEmailsAndMsgs = new Set<string>();
    if (checkRes.ok) {
      const checkData = await checkRes.json();
      const checkRows = checkData.value || [];
      checkRows.forEach((r: any) => {
        const cols = r.values && r.values[0] ? r.values[0] : [];
        if (cols[1] && cols[2]) {
          existingEmailsAndMsgs.add(`${String(cols[1]).trim().toLowerCase()}_${String(cols[2]).trim().toLowerCase()}`);
        }
      });
    }

    let syncedCount = 0;
    const appendUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/workbook/worksheets('Sheet1')/tables('Table1')/rows`;
    const ticketsToSync = [...tickets].reverse();

    for (const t of ticketsToSync) {
      const key = `${t.email.trim().toLowerCase()}_${t.message.trim().toLowerCase()}`;
      if (existingEmailsAndMsgs.has(key)) {
        continue;
      }

      const response = await fetch(appendUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          values: [[t.fullName, t.email, t.message, t.dateTime, t.status]],
        }),
      });

      if (response.ok) {
        syncedCount++;
      } else {
        console.error("Failed to sync row during bulk upload:", await response.text());
      }
    }

    return { syncedCount };
  } catch (err: any) {
    console.error("Bulk sync error:", err);
    return { syncedCount: 0, error: err.message };
  }
}

// Surgical update of a contact ticket status column in Excel Online
export async function updateExcelTicketStatus(rowIndex: number, newStatus: string): Promise<boolean> {
  try {
    const token = await getValidAccessToken();
    if (!token) {
      return false;
    }

    const config = await getMicrosoftConfig();
    const filePath = config?.excelFilePath || "/CareerPilot_Inquiries.xlsx";
    const encodedPath = encodeURIComponent(filePath.startsWith("/") ? filePath.slice(1) : filePath);

    const cellAddress = `E${rowIndex + 2}`;
    const updateUrl = `https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/workbook/worksheets('Sheet1')/range(address='${cellAddress}')`;

    const response = await fetch(updateUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        values: [[newStatus]],
      }),
    });

    if (!response.ok) {
      console.error(`Failed to PATCH Excel status cell ${cellAddress}:`, await response.text());
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error updating Excel status:", error);
    return false;
  }
}
