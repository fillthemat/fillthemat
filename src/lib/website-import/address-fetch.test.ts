import type { AddressInfo } from "node:net";
import { createServer, type RequestListener, type Server } from "node:http";
import { afterEach, expect, it } from "vitest";
import { fetchAtAddress } from "./address-fetch";

let server: Server | undefined;

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
});

/** Starts a local site and returns its URL under a name that never resolves. */
async function site(listener: RequestListener): Promise<URL> {
  const started = createServer(listener);
  server = started;
  await new Promise<void>((resolve) => started.listen(0, "127.0.0.1", resolve));
  return new URL(`http://dojo.invalid:${(started.address() as AddressInfo).port}/classes?day=1`);
}

const init = () => ({ headers: { accept: "text/html" }, signal: AbortSignal.timeout(2_000) });

it("connects to the given address and asks for the site by name", async () => {
  const url = await site((request, response) => {
    response.setHeader("content-type", "text/html");
    response.end(`${request.headers.host} ${request.url} ${request.headers.accept}`);
  });
  const response = await fetchAtAddress(url, ["127.0.0.1"], init());
  expect(response.headers.get("content-type")).toBe("text/html");
  expect(await response.text()).toBe(`${url.host} /classes?day=1 text/html`);
});

it("tries the next address when one does not answer", async () => {
  const url = await site((_request, response) => response.end("ok"));
  // Nothing listens on ::1 at this port.
  const response = await fetchAtAddress(url, ["::1", "127.0.0.1"], init());
  expect(await response.text()).toBe("ok");
});

it("returns a redirect instead of following it", async () => {
  const url = await site((_request, response) =>
    response.writeHead(302, { location: "/elsewhere" }).end(),
  );
  const response = await fetchAtAddress(url, ["127.0.0.1"], init());
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe("/elsewhere");
});

it("gives up when the signal aborts", async () => {
  const url = await site(() => {});
  await expect(
    fetchAtAddress(url, ["127.0.0.1", "127.0.0.1"], {
      headers: {},
      signal: AbortSignal.timeout(50),
    }),
  ).rejects.toThrow();
});
