import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return reply({ error: "Authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (() => {
    try {
      const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
      return keys.default ?? Object.values(keys)[0] ?? "";
    } catch { return ""; }
  })();
  if (!url || !publishableKey || !secretKey) return reply({ error: "Server configuration is incomplete" }, 500);

  const userClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return reply({ error: "Invalid session" }, 401);

  const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const userId = userData.user.id;
  const { data: files, error: listError } = await admin.storage.from("avatars").list(userId, { limit: 100, offset: 0 });
  if (listError) return reply({ error: "Could not inspect account files" }, 500);
  const paths = (files ?? []).filter((file) => file.name && file.name !== ".emptyFolderPlaceholder").map((file) => `${userId}/${file.name}`);
  if (paths.length) {
    const { error: removeError } = await admin.storage.from("avatars").remove(paths);
    if (removeError) return reply({ error: "Could not remove account files" }, 500);
  }
  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) return reply({ error: "Could not delete account" }, 500);
  return reply({ success: true });
});
