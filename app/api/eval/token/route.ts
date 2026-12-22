import { issueToken } from "../../../../lib/auth";
import { createUser, Profile } from "../../../../lib/profile";

export async function POST(req: Request) {
  const parsed = Profile.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });
  const userId = await createUser(parsed.data);
  return Response.json({ token: await issueToken(userId) });
}
