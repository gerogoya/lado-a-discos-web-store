const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

export async function handle(request, env, send) {
  const reply = (status, message) => Response.json({ message }, { status, headers: cors });
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  if (request.method !== "POST") return reply(405, "POST required");

  async function rpc(name, args, authorization) {
    const key = env(authorization ? "SUPABASE_ANON_KEY" : "SUPABASE_SERVICE_ROLE_KEY");
    const response = await send(env("SUPABASE_URL") + "/rest/v1/rpc/" + name, {
      method: "POST", signal: AbortSignal.timeout(10000),
      headers: { apikey: key, Authorization: authorization || "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify(args)
    });
    if (!response.ok) throw new Error("RPC failed");
    return (await response.json()) === true;
  }
  const transition = (action, ticket) => rpc("transition_catalog_seo", { action, ticket });
  try {
    const callback = request.headers.get("x-seo-callback");
    if (callback) {
      if (callback !== env("SEO_CALLBACK_SECRET")) return reply(403, "Forbidden");
      const { action, ticket } = await request.json();
      if (!["main", "start", "success", "failure"].includes(action)) return reply(400, "Invalid action");
      return await transition(action, ticket) ? reply(200, "Recorded") : reply(409, "Stale request");
    }
    // PostgREST verifies the JWT and evaluates is_admin as the caller.
    const auth = request.headers.get("authorization");
    if (!auth?.startsWith("Bearer ") || !await rpc("is_admin", {}, auth)) return reply(403, "Forbidden");
    const repo = env("SEO_GITHUB_REPO");
    const token = env("SEO_GITHUB_TOKEN");
    if (!repo || !token || !env("SEO_CALLBACK_SECRET")) return reply(503, "Missing configuration");
    const ticket = crypto.randomUUID();
    if (!await transition("reserve", ticket)) return reply(409, "Already requested or current");
    try {
      const dispatched = await send("https://api.github.com/repos/" + repo + "/actions/workflows/deploy-github-pages.yml/dispatches", {
        method: "POST", signal: AbortSignal.timeout(15000),
        headers: { Authorization: "Bearer " + token, "User-Agent": "lado-a-discos",
          Accept: "application/vnd.github+json", "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: { ticket } })
      });
      if (!dispatched.ok) throw new Error("Dispatch failed");
    } catch {
      await transition("reject", ticket);
      return reply(502, "Dispatch failed");
    }
    await transition("accept", ticket);
    return reply(202, "Accepted");
  } catch {
    return reply(503, "Could not verify publication");
  }
}
