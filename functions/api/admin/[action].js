function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hashSecret(secret) {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = toHex(saltBytes);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return `pbkdf2$${saltHex}$${toHex(derived)}`;
}

async function getAdminUser(request, db) {
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  if (!token) return null;
  const row = await db
    .prepare(
      `SELECT u.id, u.nama, u.username, u.role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .bind(token)
    .first();
  if (!row || row.role !== "admin") return null;
  return row;
}

export async function onRequestGet({ request, env, params }) {
  if (params.action !== "users") {
    return json({ error: "Endpoint tidak ditemukan" }, 404);
  }

  const admin = await getAdminUser(request, env.DB);
  if (!admin) {
    return json({ error: "Akses ditolak. Hanya admin yang diizinkan." }, 403);
  }

  try {
    const usersRes = await env.DB.prepare(
      "SELECT id, nama, username, role, created_at FROM users ORDER BY created_at ASC"
    ).all();

    let resetRequests = [];
    try {
      const reqRes = await env.DB.prepare(
        "SELECT id, user_id, username, note, status, created_at FROM password_reset_requests WHERE status = 'pending' ORDER BY created_at DESC"
      ).all();
      resetRequests = reqRes.results || [];
    } catch {
      resetRequests = [];
    }

    return json({
      users: (usersRes.results || []).map((u) => ({
        id: u.id,
        nama: u.nama,
        username: u.username,
        role: u.role === "admin" ? "admin" : "user",
        createdAt: u.created_at,
      })),
      resetRequests: resetRequests.map((r) => ({
        id: r.id,
        userId: r.user_id,
        username: r.username,
        note: r.note || "",
        status: r.status,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    return json({ error: err.message || "Gagal memuat data pengguna." }, 500);
  }
}

export async function onRequestPost({ request, env, params }) {
  const action = params.action;
  const admin = await getAdminUser(request, env.DB);
  if (!admin) {
    return json({ error: "Akses ditolak. Hanya admin yang diizinkan." }, 403);
  }

  try {
    if (action === "reset-password") {
      const { userId, newPassword } = await request.json();
      if (!userId || !newPassword || String(newPassword).length < 4) {
        return json({ error: "User dan password baru (min. 4 karakter) wajib diisi." }, 400);
      }

      const target = await env.DB.prepare("SELECT id FROM users WHERE id = ?")
        .bind(String(userId))
        .first();
      if (!target) {
        return json({ error: "Pengguna tidak ditemukan." }, 404);
      }

      const newHash = await hashSecret(String(newPassword));
      await env.DB.batch([
        env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(newHash, target.id),
        env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id),
        env.DB.prepare(
          "UPDATE password_reset_requests SET status = 'resolved' WHERE user_id = ? AND status = 'pending'"
        ).bind(target.id),
      ]);

      return json({ ok: true });
    }

    if (action === "delete-user") {
      const { userId } = await request.json();
      if (!userId) {
        return json({ error: "ID pengguna wajib diisi." }, 400);
      }
      if (String(userId) === admin.id) {
        return json({ error: "Anda tidak dapat menghapus akun admin Anda sendiri." }, 400);
      }

      const target = await env.DB.prepare("SELECT id, role FROM users WHERE id = ?")
        .bind(String(userId))
        .first();
      if (!target) {
        return json({ error: "Pengguna tidak ditemukan." }, 404);
      }

      await env.DB.batch([
        env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id),
        env.DB.prepare("DELETE FROM user_data WHERE user_id = ?").bind(target.id),
        env.DB.prepare("DELETE FROM password_reset_requests WHERE user_id = ?").bind(target.id),
        env.DB.prepare("DELETE FROM users WHERE id = ?").bind(target.id),
      ]);

      return json({ ok: true });
    }

    if (action === "dismiss-reset") {
      const { requestId } = await request.json();
      if (!requestId) {
        return json({ error: "ID permintaan wajib diisi." }, 400);
      }
      await env.DB.prepare("UPDATE password_reset_requests SET status = 'dismissed' WHERE id = ?")
        .bind(String(requestId))
        .run();
      return json({ ok: true });
    }

    return json({ error: "Aksi admin tidak ditemukan" }, 404);
  } catch (err) {
    return json({ error: err.message || "Terjadi kesalahan server" }, 500);
  }
}
