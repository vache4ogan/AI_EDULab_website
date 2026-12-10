type RpcResponse = {
  status: number;
  body: object;
};

type ScriptRunner = {
  withSuccessHandler(handler: (response: RpcResponse) => void): ScriptRunner;
  withFailureHandler(handler: (error: Error) => void): ScriptRunner;
  portalRequest(method: string, path: string, body: unknown): void;
};

export function portalRequest(path: string, init?: RequestInit): Promise<Response> {
  const { google } = window as Window & { google?: { script: { run: ScriptRunner } } };
  return new Promise((resolve, reject) => {
    if (!google?.script.run) {
      reject(new Error("Соединение с Apps Script недоступно."));
      return;
    }
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    google.script.run
      .withSuccessHandler(({ status, body }) => resolve(Response.json(body, { status })))
      .withFailureHandler(reject)
      .portalRequest(init?.method ?? "GET", path, body);
  });
}
