import { openApiDocument } from "@/lib/personal-agents/openapi";
import { getSiteUrl } from "@/lib/site-url";

export function GET(request: Request) {
  return Response.json(openApiDocument(getSiteUrl(request.headers)), {
    headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" },
  });
}
