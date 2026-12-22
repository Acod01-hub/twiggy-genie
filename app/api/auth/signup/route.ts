import { z } from "zod";
import { hashPassword, issueToken } from "../../../../lib/auth";
import { createUser, Profile } from "../../../../lib/profile";

const Signup = Profile.extend({ email: z.string().email(), password: z.string().min(8) });

export async function POST(req: Request) {
  const parsed = Signup.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });
  const { email, password, ...profile } = parsed.data;
  try {
    const id = await createUser(profile, email.toLowerCase(), hashPassword(password));
    return Response.json({ token: await issueToken(id) }, { status: 201 });
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      return Response.json({ error: "email already registered" }, { status: 409 });
    throw e;
  }
}
