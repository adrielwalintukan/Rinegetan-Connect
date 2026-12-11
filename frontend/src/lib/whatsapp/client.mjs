// Server-only: WAHA_URL / WAHA_API_KEY must never reach the browser (no NEXT_PUBLIC_).
// Paths follow the WAHA 2026.11.1 OpenAPI (see .superpowers/sdd/.../waha-api-subset.json).
const PATHS = {
  sendText: "/api/sendText",
  sendImage: "/api/sendImage",
  session: (s) => `/api/sessions/${encodeURIComponent(s)}`,
  groups: (s) => `/api/${encodeURIComponent(s)}/groups?exclude=participants`,
};

/** Error with a short, secret-free message; `status` is the HTTP status or null (network/timeout). */
export class WahaError extends Error {
  /** @param {string} message @param {number | null} [status] */
  constructor(message, status = null) {
    super(message);
    this.name = "WahaError";
    this.status = status;
  }
}

/** @param {Record<string, string | undefined>} [env] */
export function isConfigured(env = process.env) {
  return Boolean(env.WAHA_URL && env.WAHA_API_KEY);
}

/**
 * @param {{ url: string, apiKey: string, session?: string, fetchImpl?: typeof fetch, timeoutMs?: number }} options
 */
export function createWahaClient({ url, apiKey, session = "default", fetchImpl = fetch, timeoutMs = 10000 }) {
  const base = url.replace(/\/+$/, "");

  /** @param {string} path @param {unknown} [body] */
  async function call(path, body) {
    // AbortController + ref'd timer (AbortSignal.timeout's timer is unref'd and can let the process exit mid-request).
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(new DOMException("timeout", "TimeoutError")), timeoutMs);
    let res;
    try {
      res = await fetchImpl(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { "X-Api-Key": apiKey, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctl.signal,
      });
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      throw new WahaError(timedOut ? "WAHA timeout" : "WAHA tidak dapat dihubungi");
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new WahaError(`WAHA menolak permintaan (HTTP ${res.status})`, res.status);
    try {
      return await res.json();
    } catch {
      return null;
    }
  }

  return {
    /** @param {string} chatId @param {string} text @returns {Promise<void>} */
    async sendText(chatId, text) {
      await call(PATHS.sendText, { session, chatId, text });
    },
    /** @param {string} chatId @param {{ mimetype: string, filename: string, data: string }} file @param {string} caption @returns {Promise<void>} */
    async sendImage(chatId, file, caption) {
      await call(PATHS.sendImage, { session, chatId, file, caption });
    },
    /** @returns {Promise<{ id: string, name: string }[]>} */
    async listGroups() {
      const data = await call(PATHS.groups(session));
      // Swagger types this as a bare object: accept an array or an id-keyed map.
      const items = Array.isArray(data) ? data : Object.values(data ?? {});
      return items.map((g) => ({ id: String(g.id ?? g.JID ?? ""), name: String(g.subject ?? g.Name ?? g.name ?? "") })).filter((g) => g.id);
    },
    /** @returns {Promise<{ status: string, me: string | null }>} */
    async sessionStatus() {
      const data = await call(PATHS.session(session));
      return { status: String(data?.status ?? "UNKNOWN"), me: data?.me?.id ?? null };
    },
  };
}

/** @param {Record<string, string | undefined>} [env] @returns {ReturnType<typeof createWahaClient> | null} */
export function wahaFromEnv(env = process.env) {
  if (!isConfigured(env)) return null;
  return createWahaClient({ url: /** @type {string} */ (env.WAHA_URL), apiKey: /** @type {string} */ (env.WAHA_API_KEY), session: env.WAHA_SESSION || "default" });
}
