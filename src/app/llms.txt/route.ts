import { llmsTxt } from "@/lib/personal-agents/llms-txt";
import { getSiteUrl } from "@/lib/site-url";

export function GET(request: Request) {
  return new Response(llmsTxt(getSiteUrl(request.headers)), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
