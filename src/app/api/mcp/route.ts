import { createMcpHandler } from "@/lib/personal-agents/mcp";

/** Remote MCP server for personal agents (Streamable HTTP, stateless JSON). */
export const POST = createMcpHandler();

// No server-initiated stream and no sessions to end.
function methodNotAllowed() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
