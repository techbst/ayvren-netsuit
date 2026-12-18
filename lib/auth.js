import { cookies } from "next/headers";
import { verifySession } from "./security.js";

export async function requireAdmin() {
  const token = (await cookies()).get("ayrven_session")?.value;
  return verifySession(token);
}
