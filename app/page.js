import { cookies } from "next/headers";
import { verifySession } from "../lib/security.js";
import Dashboard from "./ui/dashboard.js";
import Login from "./ui/login.js";

export const dynamic = "force-dynamic";

export default async function Home() {
  const token = (await cookies()).get("ayrven_session")?.value;
  if (!(await verifySession(token))) return <Login />;
  return <Dashboard />;
}
