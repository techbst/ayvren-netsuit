export const runtime = "nodejs";

export async function POST() {
  const response = Response.json({ status: "ok" });
  response.headers.append("set-cookie", `ayrven_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  return response;
}
