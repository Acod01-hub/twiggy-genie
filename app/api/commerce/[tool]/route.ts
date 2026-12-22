import { z } from "zod";
import { userFromRequest } from "../../../../lib/auth";
import { tools } from "../../../../lib/tools";

// REST face of the same functions the MCP tools use, so the rules cannot differ.
export async function POST(req: Request, ctx: { params: Promise<{ tool: string }> }) {
  const user = await userFromRequest(req);
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { tool } = await ctx.params;
  if (!Object.hasOwn(tools, tool)) return Response.json({ error: "unknown action" }, { status: 404 });
  const args = z.object(tools[tool].input).safeParse(await req.json().catch(() => ({})));
  if (!args.success) return Response.json({ error: args.error.issues }, { status: 400 });
  try { return Response.json(await tools[tool].run(user, args.data)); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 422 }); }
}
