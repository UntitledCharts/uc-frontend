import { API_URL } from "$lib/config.js";
import { t } from "$lib/i18n.svelte.js";
import { statusMessage } from "$lib/errors.js";
import { apiFetch, bearer, jsonBody, readError, send, type Failure, type Result } from "./api.js";
import { safePath } from "./paths.js";
import { PROVIDER_NAMES, type Provider } from "./types.js";

// Discord and Google send people back to /connections/{provider}/callback for both signing in and linking,
// so the browser remembers which one it started and where to go after
export type ConnectionMode = "sign_in" | "link";
export type ConnectionIntent = { provider: Provider; mode: ConnectionMode; next: string };

const INTENT_KEY = "connection-intent";

async function post<T>(path: string, key: string | null, body?: unknown): Promise<{ ok: true; value: T } | Failure> {
  const json = body === undefined ? { headers: {}, body: undefined } : jsonBody(body);
  try {
    const res = await apiFetch(fetch, `${API_URL}${path}`, {
      method: "POST",
      headers: { ...json.headers, ...(key ? bearer(key) : {}) },
      body: json.body,
    });
    return res.ok ? { ok: true, value: (await res.json()) as T } : await readError(res);
  } catch {
    return { ok: false, error: statusMessage(0), code: null };
  }
}

// sends the browser to the provider, a failure comes back instead
export async function startConnection(intent: ConnectionIntent, key: string | null): Promise<Failure | null> {
  const path = intent.mode === "link" ? `/v1/me/connections/${intent.provider}/start` : `/v1/sessions/website/${intent.provider}/start`;
  const res = await post<{ url: string }>(path, intent.mode === "link" ? key : null);
  if (!res.ok) return res;
  try {
    sessionStorage.setItem(INTENT_KEY, JSON.stringify(intent));
  } catch {
    void 0;
  }
  window.location.assign(res.value.url);
  return null;
}

// read once, so going back to the callback page can't run it twice
export function takeIntent(provider: Provider): ConnectionIntent | null {
  try {
    const raw = sessionStorage.getItem(INTENT_KEY);
    sessionStorage.removeItem(INTENT_KEY);
    const intent = raw ? (JSON.parse(raw) as Partial<ConnectionIntent>) : null;
    if (intent?.provider !== provider || (intent.mode !== "sign_in" && intent.mode !== "link")) return null;
    return { provider, mode: intent.mode, next: safePath(intent.next, "/") };
  } catch {
    return null;
  }
}

export type NewSession = { session: string; expires_at: string };

export const finishSignIn = (provider: Provider, code: string, state: string) =>
  post<NewSession>(`/v1/sessions/website/${provider}`, null, { code, state });

export const finishLink = (key: string, provider: Provider, code: string, state: string) =>
  post<unknown>(`/v1/me/connections/${provider}`, key, { code, state });

export const unlinkProvider = (key: string, provider: Provider): Promise<Result> =>
  send(`${API_URL}/v1/me/connections/${provider}`, { method: "DELETE", headers: bearer(key) });

// what the provider round trip can end in that nothing could have checked first
export function connectionFailure(res: Failure, provider: Provider): string {
  const name = PROVIDER_NAMES[provider];
  switch (res.code) {
    case "error.connection.not_linked":
      return t("connections.notLinked", [name]);
    case "error.connection.already_linked":
      return t("connections.alreadyLinked", [name]);
    case "error.connection.state_expired":
      return t("connections.expired");
    case "error.connection.invalid_state":
      return t("connections.invalid");
    case "error.connection.exchange_failed":
      return t("connections.exchangeFailed", [name]);
    default:
      return res.error;
  }
}
