import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFromRequest } from "../../lib/auth";
import { tools } from "../../lib/tools";

export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });
  for (const [name, t] of Object.entries(tools))
    server.registerTool(name, { description: t.description, inputSchema: t.input, outputSchema: t.output },
      async (args: any) => {
        try {
          const out = await t.run(user, args);
          return { content: [{ type: "text" as const, text: JSON.stringify(out) }], structuredContent: out };
        } catch (e) {
          return { content: [{ type: "text" as const, text: (e as Error).message }], isError: true };
        }
      });
  // stateless: a new server and transport per request suits serverless
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}
const notAllowed = () => new Response("Method not allowed", { status: 405 });
export { notAllowed as GET, notAllowed as DELETE };
