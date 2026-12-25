import { send } from "@/lib/api";

/** Downloads everything Connora holds about one person. The backend answers only to an admin. */
export async function POST(req: Request) {
  // A form on another website can't ask for this in an admin's name.
  if (req.headers.get("sec-fetch-site") !== "same-origin") return new Response("Open this from the Admin page.", { status: 403 });
  const { data, error } = await send("POST", "/admin/people/export", { email: (await req.formData()).get("email") });
  if (error) return new Response(error, { status: 400 });
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="connora-data.json"', "Cache-Control": "no-store" } });
}
