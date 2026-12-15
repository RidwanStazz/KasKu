function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function hashPassword(password) {
  const data = new TextEncoder().encode(password + "_salt_dompetku_2026");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequestPost({ request, env, params }) {
  const action = params.action;

  try {
    if (action === "register") {
      const { nama, username, password } = await request.json();
      const cleanUser = String(username || "").trim().toLowerCase();
      if (!nama || !cleanUser || !password || password.length < 4) {
        return json({ error: "Nama, username, dan password (min. 4 karakter) wajib diisi." }, 400);
      }

      const existing = await env.DB.prepare("SELECT id FROM users WHERE username = ?")
        .bind(cleanUser)
        .first();
      if (existing) {
        return json({ error: "Username/Email sudah terdaftar." }, 409);
      }

      const userId = crypto.randomUUID();
      const token = crypto.randomUUID() + "-" + crypto.randomUUID();
      const passHash = await hashPassword(password);
      const now = new Date().toISOString();

      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO users (id, nama, username, password_hash, created_at) VALUES (?, ?, ?, ?, ?)"
        ).bind(userId, nama.trim(), cleanUser, passHash, now),
        env.DB.prepare(
          "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)"
        ).bind(token, userId, now),
      ]);

      return json({ token, user: { id: userId, nama: nama.trim(), username: cleanUser } });
    }

    if (action === "login") {
      const { username, password } = await request.json();
      const cleanUser = String(username || "").trim().toLowerCase();
      const passHash = await hashPassword(password || "");

      const user = await env.DB.prepare(
        "SELECT id, nama, username FROM users WHERE username = ? AND password_hash = ?"
      )
        .bind(cleanUser, passHash)
        .first();

      if (!user) {
        return json({ error: "Username atau password salah." }, 401);
      }

      const token = crypto.randomUUID() + "-" + crypto.randomUUID();
      await env.DB.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)")
        .bind(token, user.id, new Date().toISOString())
        .run();

      return json({ token, user });
    }

    if (action === "logout") {
      const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
      if (token) {
        await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
      }
      return json({ ok: true });
    }

    return json({ error: "Aksi tidak ditemukan" }, 404);
  } catch (err) {
    return json({ error: err.message || "Terjadi kesalahan server" }, 500);
  }
}
