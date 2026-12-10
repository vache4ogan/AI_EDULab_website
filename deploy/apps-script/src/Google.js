const TOKEN_URL_ = "https://oauth2.googleapis.com/token";
const SHEETS_URL_ = "https://sheets.googleapis.com/v4/spreadsheets/";
const SHEETS_SCOPE_ = "https://www.googleapis.com/auth/spreadsheets";

function accessToken_() {
  const credentialJson = PropertiesService.getScriptProperties().getProperty("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (!credentialJson) throw new Error("Свойство GOOGLE_SERVICE_ACCOUNT_JSON не задано.");
  let credentials;
  try {
    credentials = JSON.parse(credentialJson);
  } catch {
    throw new Error("Некорректный JSON сервисного аккаунта.");
  }
  if (credentials?.type !== "service_account" || !credentials.client_email || !credentials.private_key) {
    throw new Error("Неполный ключ сервисного аккаунта.");
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = "sheets-oauth:" + (credentials.private_key_id || credentials.client_email);
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const encode = (value) => Utilities.base64EncodeWebSafe(value).replace(/=+$/, "");
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  if (credentials.private_key_id) header.kid = credentials.private_key_id;
  const claims = {
    iss: credentials.client_email, scope: SHEETS_SCOPE_, aud: TOKEN_URL_, iat: now, exp: now + 3600,
  };
  const unsigned = encode(JSON.stringify(header)) + "." + encode(JSON.stringify(claims));
  const signature = Utilities.computeRsaSha256Signature(unsigned, credentials.private_key);

  const response = UrlFetchApp.fetch(TOKEN_URL_, {
    method: "post",
    followRedirects: false,
    muteHttpExceptions: true,
    payload: {
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: unsigned + "." + encode(signature),
    },
  });
  const status = response.getResponseCode();
  if (status !== 200) throw new Error("Авторизация сервисного аккаунта Google: HTTP " + status);
  const { access_token: token, expires_in: expiresIn } = JSON.parse(response.getContentText());
  if (!token) throw new Error("Google не выдал токен сервисному аккаунту.");
  const ttl = Math.min(3300, Number(expiresIn) - 60);
  if (ttl > 0) cache.put(cacheKey, token, ttl);
  return token;
}

function readSpreadsheet_(book, options) {
  const query = Object.entries(options).flatMap(([key, values]) =>
    (Array.isArray(values) ? values : [values]).map((value) => key + "=" + encodeURIComponent(value)),
  );
  return requestSheets_(encodeURIComponent(book) + "?" + query.join("&"), "get");
}

function updateSpreadsheet_(book, requests) {
  requestSheets_(encodeURIComponent(book) + ":batchUpdate", "post", { requests });
}

function requestSheets_(path, method, body) {
  const options = {
    method, headers: { Authorization: "Bearer " + accessToken_() },
    followRedirects: false, muteHttpExceptions: true,
  };
  if (body) {
    options.contentType = "application/json";
    options.payload = JSON.stringify(body);
  }
  const response = UrlFetchApp.fetch(SHEETS_URL_ + path, options);
  const status = response.getResponseCode();
  if (status < 200 || status >= 300) throw new Error("Google Sheets " + method + ": HTTP " + status);
  return body ? null : JSON.parse(response.getContentText());
}
