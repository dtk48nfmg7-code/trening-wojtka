import "server-only";
import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { Agent, type Dispatcher, fetch as undiciFetch, ProxyAgent } from "undici";
import { env } from "../env";
import { AppError } from "../errors";

export const USER_AGENT = "DealCheckBot/0.1 (pobranie na zlecenie uzytkownika)";
const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 8_000;

export function isPublicAddress(ip: string): boolean {
  if (!ipaddr.isValid(ip)) return false;
  return ipaddr.process(ip).range() === "unicast";
}

export function assertSafeUrl(raw: string): URL {
  const u = new URL(raw);
  const okPort = u.port === "" || u.port === "80" || u.port === "443";
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const literal = ipaddr.isValid(host);
  if (!/^https?:$/.test(u.protocol) || !okPort || u.username || u.password || (literal ? !isPublicAddress(host) : !host.includes(".")))
    throw new AppError("bad_url", "Tego adresu nie możemy otworzyć.", 422);
  return u;
}

/**
 * Ochrona przed SSRF: nazwę rozwiązujemy sami, wymagamy wyłącznie publicznych adresów
 * i łączymy się dokładnie z tym adresem, który sprawdziliśmy (bez okna na podmianę DNS).
 */
async function dispatcherFor(u: URL): Promise<Dispatcher> {
  const proxy = env().DEALCHECK_EGRESS_PROXY;
  if (proxy) return new ProxyAgent(proxy);
  const found = await lookup(u.hostname.replace(/^\[|\]$/g, ""), { all: true }).catch(() => []);
  if (!found.length || !found.every((a) => isPublicAddress(a.address)))
    throw new AppError("bad_url", "Tego adresu nie możemy otworzyć.", 422);
  const pinned = found[0];
  return new Agent({
    connect: {
      lookup: (_host, opts, cb) =>
        opts.all ? cb(null, [{ address: pinned.address, family: pinned.family }]) : cb(null, pinned.address, pinned.family),
    },
  });
}

export interface SafeResponse {
  status: number;
  url: URL;
  body: string;
  contentType: string;
  location: string | null;
}

/** Jedno żądanie bez przekierowań, z limitem czasu i rozmiaru. */
export async function safeGet(raw: string): Promise<SafeResponse> {
  const url = assertSafeUrl(raw);
  const dispatcher = await dispatcherFor(url);
  try {
    const res = await undiciFetch(url, {
      dispatcher,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "user-agent": USER_AGENT, accept: "text/html,text/plain;q=0.8", "accept-language": "pl" },
    });
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (res.body) {
      for await (const c of res.body as AsyncIterable<Uint8Array>) {
        size += c.byteLength;
        if (size > MAX_BYTES) break;
        chunks.push(c);
      }
    }
    return {
      status: res.status,
      url,
      body: new TextDecoder().decode(Buffer.concat(chunks)),
      contentType: res.headers.get("content-type") ?? "",
      location: res.headers.get("location"),
    };
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError("fetch_failed", "Strona nie odpowiedziała.", 502);
  } finally {
    void dispatcher.destroy().catch(() => {});
  }
}
