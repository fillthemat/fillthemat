import { type IncomingMessage, request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { Readable } from "node:stream";

/** Requests a URL at the addresses its host has already been resolved to. */
export type AddressFetcher = (
  url: URL,
  addresses: string[],
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<Response>;

function requestAt(
  url: URL,
  address: string,
  { headers, signal }: Parameters<AddressFetcher>[2],
): Promise<IncomingMessage> {
  const secure = url.protocol === "https:";
  return new Promise((resolve, reject) => {
    (secure ? httpsRequest : httpRequest)(
      {
        host: address,
        port: url.port || (secure ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        // `identity`: unlike fetch, node:http does not decompress bodies.
        headers: { ...headers, host: url.host, "accept-encoding": "identity" },
        // The certificate must still match the site's name, not its address.
        ...(secure && !url.hostname.startsWith("[") ? { servername: url.hostname } : {}),
        agent: false,
        signal,
      },
      resolve,
    )
      .on("error", reject)
      .end();
  });
}

/**
 * Connects to the given addresses in order until one answers. Does not look up
 * the host again or follow redirects. Uses node:http because it takes an
 * address and a certificate name the same way in Bun and Node; fetch does not.
 */
export const fetchAtAddress: AddressFetcher = async (url, addresses, init) => {
  let failure: unknown = new Error("No address to connect to");
  for (const address of addresses) {
    try {
      const message = await requestAt(url, address, init);
      const status = message.statusCode ?? 502;
      const headers = new Headers();
      for (const name of ["content-type", "location"] as const) {
        const value = message.headers[name];
        if (value) headers.set(name, value);
      }
      if (status === 204 || status === 205 || status === 304) {
        message.destroy();
        return new Response(null, { status, headers });
      }
      return new Response(Readable.toWeb(message) as unknown as ReadableStream<Uint8Array>, {
        status,
        headers,
      });
    } catch (error) {
      failure = error;
      if (init.signal.aborted) break;
    }
  }
  throw failure;
};
