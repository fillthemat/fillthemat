import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FAILURE_STATUS } from "./http";
import { openApiDocument } from "./openapi";

vi.mock("server-only", () => ({}));

const apiRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../app/api/v1");

/** Every `route.ts` under /api/v1 as an OpenAPI path and its exported methods. */
function publicRoutes(dir = apiRoot): { path: string; methods: string[] }[] {
  const routes: { path: string; methods: string[] }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) routes.push(...publicRoutes(full));
    else if (entry.name === "route.ts") {
      const source = readFileSync(full, "utf8");
      const methods = [...source.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)].map(
        (match) => match[1]!.toLowerCase(),
      );
      const route = path
        .relative(path.resolve(apiRoot, "../../.."), path.dirname(full))
        .replace(/^app/, "")
        .replace(/\[([^\]]+)\]/g, "{$1}");
      routes.push({ path: route, methods: methods.sort() });
    }
  }
  return routes;
}

describe("openApiDocument", () => {
  const document = openApiDocument("https://fillthemat.test");

  it("documents exactly the public routes and their methods", () => {
    const documented = Object.entries(document.paths)
      .map(([route, operations]) => ({ path: route, methods: Object.keys(operations).sort() }))
      .sort((a, b) => a.path.localeCompare(b.path));
    const routes = publicRoutes().sort((a, b) => a.path.localeCompare(b.path));
    expect(routes.length).toBeGreaterThan(0);
    expect(documented).toEqual(routes);
  });

  it("lists every error code the API can return", () => {
    const codes = document.components.schemas.Error.properties.error.enum;
    for (const code of Object.keys(FAILURE_STATUS)) expect(codes).toContain(code);
    expect(codes).toContain("rate_limited");
  });

  it("serves from the requesting site and says the API never books", () => {
    expect(document.servers).toEqual([{ url: "https://fillthemat.test" }]);
    expect(document.info.description).toContain("This API never books");
  });
});
