declare const google: {
  script: { run: {
    withSuccessHandler(handler: (response: { status: number; body: unknown }) => void): {
      withFailureHandler(handler: (error: Error) => void): {
        portalRequest(method: string, path: string, body: unknown): void;
      };
    };
  } };
};

type PortalResponse = { status: number; body: unknown };
let catalogRequest: Promise<PortalResponse> | null = null;
let lastCatalog: PortalResponse | null = null;
let loadedAt = 0;

function request(method: string, path: string, body: unknown): Promise<PortalResponse> {
  return new Promise((resolve, reject) => {
    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)
      .portalRequest(method, path, body);
  });
}

export async function portalFetch(input: string, options: RequestInit = {}) {
  const method = options.method || "GET";
  const catalogKind = method === "GET" && input.match(/^\/api\/students\/(tasks|topics)$/)?.[1];
  let response: PortalResponse;
  if (catalogKind || (method === "GET" && input === "/api/students/catalog")) {
    if (!catalogRequest) {
      catalogRequest = (async () => {
        if (lastCatalog && Date.now() - loadedAt < 60000) {
          const current = await request("GET", "/api/students/catalog/revision", null);
          if (current.status === 200 && (current.body as { revision: string }).revision ===
            (lastCatalog.body as { revision: string }).revision) return lastCatalog;
        }
        const latest = await request("GET", "/api/students/catalog", null);
        if (latest.status === 200) { lastCatalog = latest; loadedAt = Date.now(); }
        return latest;
      })()
        .finally(() => { catalogRequest = null; });
    }
    response = await catalogRequest;
    if (response.status === 200 && catalogKind) {
      response = { ...response, body: (response.body as Record<string, unknown>)[catalogKind] };
    }
  } else {
    response = await request(method, input, options.body ? JSON.parse(String(options.body)) : null);
  }
  return {
    ok: response.status >= 200 && response.status < 300,
    status: response.status,
    json: async () => response.body,
  };
}
