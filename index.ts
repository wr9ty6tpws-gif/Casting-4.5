// Supabase Edge Function "team-login"
// Accepts the team password (secret TEAM_PASSWORD) and any extra board passwords
// listed in the secret EXTRA_BOARDS, for example:  {"julius":"julius"}
// (the key is the password, the value is the name of that separate board).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { password } = await req.json();
    const teamPassword = Deno.env.get("TEAM_PASSWORD");
    let extra: Record<string, string> = {};
    try { extra = JSON.parse(Deno.env.get("EXTRA_BOARDS") || "{}"); } catch { extra = {}; }

    let board: string | null = null;
    if (typeof password === "string" && password.length > 0) {
      if (teamPassword && password === teamPassword) board = "main";
      else if (Object.prototype.hasOwnProperty.call(extra, password)) board = String(extra[password]);
    }
    if (!board) return json({ error: "Incorrect password" }, 401);

    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data, error } = await client.auth.signInWithPassword({
      email: Deno.env.get("TEAM_EMAIL")!,
      password: Deno.env.get("TEAM_AUTH_PASSWORD")!,
    });
    if (error || !data.session) return json({ error: "Login failed" }, 500);

    return json({
      session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token },
      board,
    });
  } catch {
    return json({ error: "Bad request" }, 400);
  }
});
