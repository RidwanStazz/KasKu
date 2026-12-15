function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function getUserId(request, env) {
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  if (!token) return null;
  const session = await env.DB.prepare("SELECT user_id FROM sessions WHERE token = ?")
    .bind(token)
    .first();
  return session ? session.user_id : null;
}

export async function onRequestGet({ request, env }) {
  const userId = await getUserId(request, env);
  if (!userId) return json({ error: "Sesi habis, silakan login ulang." }, 401);

  try {
    const row = await env.DB.prepare(
      "SELECT data_json, updated_at FROM user_data WHERE user_id = ?"
    )
      .bind(userId)
      .first();

    if (!row) return json({ empty: true });
    return json({ ...JSON.parse(row.data_json), syncedAt: row.updated_at });
  } catch (err) {
    return json({ error: err.message }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  const userId = await getUserId(request, env);
  if (!userId) return json({ error: "Sesi habis, silakan login ulang." }, 401);

  try {
    const body = await request.json();
    const now = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO user_data (user_id, data_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         data_json = excluded.data_json,
         updated_at = excluded.updated_at`
    )
      .bind(userId, JSON.stringify(body), now)
      .run();

    return json({ ok: true, syncedAt: now });
  } catch (err) {
    return json({ error: err.message }, 500);
  }
}
