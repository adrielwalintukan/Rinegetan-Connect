// Server-only: WAHA_URL / WAHA_API_KEY must never reach the browser (no NEXT_PUBLIC_).
// Paths follow the WAHA 2026.11.1 OpenAPI (see .superpowers/sdd/.../waha-api-subset.json).
const PATHS = {
  sendText: "/api/sendText",
  sendImage: "/api/sendImage",
  session: (s) => `/api/sessions/${encodeURIComponent(s)}`,
  logout: (s) => `/api/sessions/${encodeURIComponent(s)}/logout`,
  start: (s) => `/api/sessions/${encodeURIComponent(s)}/start`,
  qr: (s) => `/api/${encodeURIComponent(s)}/auth/qr?format=image`,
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

  /**
   * The timeout covers the whole call, body included. `strict` = the caller needs a parsed JSON body
   * (reads); sends only need res.ok, so an unparseable body is ignored there.
   * @param {string} path @param {unknown} [body] @param {boolean} [strict] @param {boolean} [binary] raw bytes + content-type instead of JSON
   */
  async function call(path, body, strict = false, binary = false) {
    // AbortController + ref'd timer (AbortSignal.timeout's timer is unref'd and can let the process exit mid-request).
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(new DOMException("timeout", "TimeoutError")), timeoutMs);
    // Raced against the body read because a fetch stub (or a stalled stream) may ignore the signal.
    const aborted = new Promise((_, reject) => ctl.signal.addEventListener("abort", () => reject(ctl.signal.reason)));
    aborted.catch(() => {});
    let text;
    let mimetype = "";
    try {
      const res = await Promise.race([
        fetchImpl(base + path, {
          method: body === undefined ? "GET" : "POST",
          headers: { "X-Api-Key": apiKey, "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: ctl.signal,
        }),
        aborted,
      ]);
      if (!res.ok) throw new WahaError(`WAHA menolak permintaan (HTTP ${res.status})`, res.status);
      if (binary) {
        mimetype = res.headers.get("content-type") ?? "";
        text = Buffer.from(await Promise.race([res.arrayBuffer(), aborted]));
      } else text = await Promise.race([res.text(), aborted]);
    } catch (error) {
      if (error instanceof WahaError) throw error;
      const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      throw new WahaError(timedOut ? "WAHA timeout" : "WAHA tidak dapat dihubungi");
    } finally {
      clearTimeout(timer);
    }
    if (binary) return { mimetype, data: text };
    try {
      return JSON.parse(text);
    } catch {
      if (strict) throw new WahaError("Respons WAHA tidak valid");
      return null;
    }
  }

  /** @param {unknown} data */
  function requireObject(data) {
    if (data === null || typeof data !== "object") throw new WahaError("Respons WAHA tidak valid");
    return /** @type {any} */ (data);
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
      const data = await call(PATHS.groups(session), undefined, true);
      // Swagger types this as a bare object: accept an array or an id-keyed map.
      const items = Array.isArray(data) ? data : Object.values(requireObject(data));
      return items.map((g) => ({ id: String(g.id ?? g.JID ?? ""), name: String(g.subject ?? g.Name ?? g.name ?? "") })).filter((g) => g.id);
    },
    /** @returns {Promise<void>} */
    async logout() {
      await call(PATHS.logout(session), {});
    },
    /** @returns {Promise<void>} */
    async start() {
      await call(PATHS.start(session), {});
    },
    /** @returns {Promise<{ mimetype: string, data: Buffer }>} */
    async qrImage() {
      const qr = /** @type {any} */ (await call(PATHS.qr(session), undefined, true, true));
      if (!qr.mimetype.startsWith("image/")) throw new WahaError("Respons WAHA tidak valid");
      return qr;
    },
    /** @returns {Promise<{ status: string, me: string | null }>} */
    async sessionStatus() {
      const data = requireObject(await call(PATHS.session(session), undefined, true));
      return { status: String(data.status ?? "UNKNOWN"), me: data.me?.id ?? null };
    },
  };
}

/** @param {Record<string, string | undefined>} [env] @returns {ReturnType<typeof createWahaClient> | null} */
export function wahaFromEnv(env = process.env) {
  if (!isConfigured(env)) return null;
  return createWahaClient({ url: /** @type {string} */ (env.WAHA_URL), apiKey: /** @type {string} */ (env.WAHA_API_KEY), session: env.WAHA_SESSION || "default" });
}
