import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return reply({ error: "Authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const secretKey =
    Deno.env.get("SUPABASE_SECRET_KEY") ??
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
    (() => {
      try {
        const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
        return keys.default ?? Object.values(keys)[0] ?? "";
      } catch {
        return "";
      }
    })();

  if (!url || !publishableKey || !secretKey) {
    return reply({ error: "Server configuration is incomplete" }, 500);
  }

  // Validate the user's access token with the public project key.
  // The secret key is reserved for admin/database operations below.
  const userClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Verify JWT signature and expiry using the project's JWKS. Unlike getUser(),
  // getClaims() does not require the Auth session row to be present.
  const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
  const claims = claimsData?.claims;
  const userId = typeof claims?.sub === "string" ? claims.sub : "";
  if (claimsError || !userId || claims?.role !== "authenticated") {
    console.error("delete-account JWT validation failed:", claimsError?.message ?? "Missing subject or invalid role");
    return reply({ error: "Invalid access token", detail: claimsError?.message ?? "Token claims are invalid" }, 401);
  }

  const admin = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Remove every avatar file owned by this user before deleting the Auth account.
  const { data: files, error: listError } = await admin.storage.from("avatars").list(userId, {
    limit: 100,
    offset: 0,
  });
  if (listError) return reply({ error: "Could not inspect account files" }, 500);

  const paths = (files ?? [])
    .filter((file) => file.name && file.name !== ".emptyFolderPlaceholder")
    .map((file) => `${userId}/${file.name}`);
  if (paths.length) {
    const { error } = await admin.storage.from("avatars").remove(paths);
    if (error) return reply({ error: "Could not remove account files" }, 500);
  }

  // Explicit cleanup is required: these user_id/sender_id columns currently
  // have no FK to auth.users. Preserve the other participant's conversation.
  const { error: messagesError } = await admin.from("messages").delete().eq("sender_id", userId);
  if (messagesError) return reply({ error: "Could not remove account messages" }, 500);

  // A conversation requires a non-null creator. Transfer ownership metadata
  // to the remaining participant before removing this user's membership.
  const { data: ownedConversations, error: ownedError } = await admin
    .from("conversations")
    .select("id")
    .eq("created_by", userId);
  if (ownedError) return reply({ error: "Could not inspect account conversations" }, 500);

  for (const conversation of ownedConversations ?? []) {
    const { data: remainingMembers, error } = await admin
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversation.id)
      .neq("user_id", userId)
      .limit(1);
    if (error) return reply({ error: "Could not inspect conversation members" }, 500);
    if (remainingMembers?.length) {
      const { error: transferError } = await admin
        .from("conversations")
        .update({ created_by: remainingMembers[0].user_id })
        .eq("id", conversation.id);
      if (transferError) return reply({ error: "Could not preserve conversation ownership" }, 500);
    }
  }

  const { error: membersError } = await admin
    .from("conversation_members")
    .delete()
    .eq("user_id", userId);
  if (membersError) return reply({ error: "Could not remove account memberships" }, 500);

  // Delete only conversations that have no participants left.
  const { data: conversations, error: conversationsError } = await admin
    .from("conversations")
    .select("id");
  if (conversationsError) return reply({ error: "Could not inspect remaining conversations" }, 500);

  for (const conversation of conversations ?? []) {
    const { count, error } = await admin
      .from("conversation_members")
      .select("user_id", { count: "exact", head: true })
      .eq("conversation_id", conversation.id);
    if (error) return reply({ error: "Could not verify remaining conversation members" }, 500);
    if (count === 0) {
      const { error: deleteConversationError } = await admin
        .from("conversations")
        .delete()
        .eq("id", conversation.id);
      if (deleteConversationError) return reply({ error: "Could not remove empty conversations" }, 500);
    }
  }

  const { error: profileError } = await admin.from("profiles").delete().eq("id", userId);
  if (profileError) return reply({ error: "Could not remove account profile" }, 500);

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) return reply({ error: "Could not delete account" }, 500);

  return reply({ success: true });
});
