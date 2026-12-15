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

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function legacySha256(password) {
  const data = new TextEncoder().encode(password + "_salt_dompetku_2026");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return toHex(hashBuffer);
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

async function verifySecret(secret, storedHash) {
  if (!storedHash) return false;
  if (storedHash.startsWith("pbkdf2$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 3) return false;
    const saltBytes = fromHex(parts[1]);
    const expectedHex = parts[2];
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
    return constantTimeEqual(toHex(derived), expectedHex);
  }
  const legacy = await legacySha256(secret);
  return constantTimeEqual(legacy, storedHash);
}

function generateRecoveryCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `KASKU-${code.slice(0, 4)}-${code.slice(4, 8)}`;
}

async function ensureAuthSchema(db) {
  try {
    await db.prepare("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'").run();
  } catch {
    // column already exists
  }
  try {
    await db.prepare("ALTER TABLE users ADD COLUMN recovery_hash TEXT").run();
  } catch {
    // column already exists
  }
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS password_reset_requests (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        note TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL
      )`
    )
    .run();
}

async function ensureEarliestUserAdminIfNone(db) {
  const adminRow = await db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").first();
  if (adminRow) return;
  const earliest = await db
    .prepare("SELECT id FROM users ORDER BY created_at ASC LIMIT 1")
    .first();
  if (earliest) {
    await db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").bind(earliest.id).run();
  }
}

async function getSessionUser(request, db) {
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  if (!token) return null;
  const row = await db
    .prepare(
      `SELECT u.id, u.nama, u.username, u.role, u.password_hash, s.token
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .bind(token)
    .first();
  return row || null;
}

export async function onRequestPost({ request, env, params }) {
  const action = params.action;

  try {
    await ensureAuthSchema(env.DB);

    if (action === "register") {
      const { nama, username, password } = await request.json();
      const cleanNama = String(nama || "").trim();
      const cleanUser = String(username || "").trim().toLowerCase();
      if (!cleanNama || !cleanUser || !password || String(password).length < 4) {
        return json({ error: "Nama, username, dan password (min. 4 karakter) wajib diisi." }, 400);
      }

      const existing = await env.DB.prepare("SELECT id FROM users WHERE username = ?")
        .bind(cleanUser)
        .first();
      if (existing) {
        return json({ error: "Username/Email sudah terdaftar." }, 409);
      }

      const countRow = await env.DB.prepare("SELECT COUNT(*) as total FROM users").first();
      const totalUsers = Number(countRow?.total ?? 0);
      const role = totalUsers === 0 ? "admin" : "user";

      const userId = crypto.randomUUID();
      const token = crypto.randomUUID() + "-" + crypto.randomUUID();
      const passHash = await hashSecret(String(password));
      const recoveryCode = generateRecoveryCode();
      const recoveryHash = await hashSecret(recoveryCode);
      const now = new Date().toISOString();

      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO users (id, nama, username, password_hash, role, recovery_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(userId, cleanNama, cleanUser, passHash, role, recoveryHash, now),
        env.DB.prepare(
          "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)"
        ).bind(token, userId, now),
      ]);

      return json({
        token,
        user: { id: userId, nama: cleanNama, username: cleanUser, role },
        recoveryCode,
      });
    }

    if (action === "login") {
      const { username, password } = await request.json();
      const cleanUser = String(username || "").trim().toLowerCase();

      const userRow = await env.DB.prepare(
        "SELECT id, nama, username, password_hash, role FROM users WHERE username = ?"
      )
        .bind(cleanUser)
        .first();

      const valid = userRow ? await verifySecret(String(password || ""), userRow.password_hash) : false;
      if (!userRow || !valid) {
        return json({ error: "Username atau password salah." }, 401);
      }

      // Upgrade legacy SHA-256 password hash transparently
      if (!userRow.password_hash.startsWith("pbkdf2$")) {
        const upgradedHash = await hashSecret(String(password));
        await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
          .bind(upgradedHash, userRow.id)
          .run();
      }

      await ensureEarliestUserAdminIfNone(env.DB);
      const refreshed = await env.DB.prepare(
        "SELECT id, nama, username, role FROM users WHERE id = ?"
      )
        .bind(userRow.id)
        .first();

      const token = crypto.randomUUID() + "-" + crypto.randomUUID();
      await env.DB.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)")
        .bind(token, userRow.id, new Date().toISOString())
        .run();

      return json({
        token,
        user: {
          id: refreshed.id,
          nama: refreshed.nama,
          username: refreshed.username,
          role: refreshed.role === "admin" ? "admin" : "user",
        },
      });
    }

    if (action === "logout") {
      const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
      if (token) {
        await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
      }
      return json({ ok: true });
    }

    if (action === "change-password") {
      const sessionUser = await getSessionUser(request, env.DB);
      if (!sessionUser) {
        return json({ error: "Sesi habis, silakan login ulang." }, 401);
      }

      const { currentPassword, newPassword } = await request.json();
      if (!newPassword || String(newPassword).length < 4) {
        return json({ error: "Password baru minimal 4 karakter." }, 400);
      }

      const valid = await verifySecret(String(currentPassword || ""), sessionUser.password_hash);
      if (!valid) {
        return json({ error: "Password saat ini tidak cocok." }, 400);
      }

      const newHash = await hashSecret(String(newPassword));
      await env.DB.batch([
        env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(
          newHash,
          sessionUser.id
        ),
        env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").bind(
          sessionUser.id,
          sessionUser.token
        ),
      ]);

      return json({ ok: true });
    }

    if (action === "regenerate-recovery-code") {
      const sessionUser = await getSessionUser(request, env.DB);
      if (!sessionUser) {
        return json({ error: "Sesi habis, silakan login ulang." }, 401);
      }
      const recoveryCode = generateRecoveryCode();
      const recoveryHash = await hashSecret(recoveryCode);
      await env.DB.prepare("UPDATE users SET recovery_hash = ? WHERE id = ?")
        .bind(recoveryHash, sessionUser.id)
        .run();
      return json({ ok: true, recoveryCode });
    }

    if (action === "forgot-password") {
      const { mode, username, recoveryCode, newPassword, note } = await request.json();
      const cleanUser = String(username || "").trim().toLowerCase();
      if (!cleanUser) {
        return json({ error: "Username atau email wajib diisi." }, 400);
      }

      const targetUser = await env.DB.prepare(
        "SELECT id, username, recovery_hash FROM users WHERE username = ?"
      )
        .bind(cleanUser)
        .first();

      if (mode === "recovery") {
        if (!newPassword || String(newPassword).length < 4) {
          return json({ error: "Password baru minimal 4 karakter." }, 400);
        }
        const cleanCode = String(recoveryCode || "").trim().toUpperCase();
        const validCode =
          targetUser && targetUser.recovery_hash
            ? await verifySecret(cleanCode, targetUser.recovery_hash)
            : false;

        if (!validCode) {
          return json({ error: "Username atau kode pemulihan tidak cocok." }, 400);
        }

        const newHash = await hashSecret(String(newPassword));
        const nextRecovery = generateRecoveryCode();
        const nextRecoveryHash = await hashSecret(nextRecovery);

        await env.DB.batch([
          env.DB.prepare("UPDATE users SET password_hash = ?, recovery_hash = ? WHERE id = ?").bind(
            newHash,
            nextRecoveryHash,
            targetUser.id
          ),
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetUser.id),
        ]);

        return json({ ok: true, recoveryCode: nextRecovery });
      }

      // Admin-assisted reset request
      if (targetUser) {
        const reqId = crypto.randomUUID();
        const now = new Date().toISOString();
        await env.DB.prepare(
          "INSERT INTO password_reset_requests (id, user_id, username, note, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)"
        )
          .bind(reqId, targetUser.id, targetUser.username, String(note || "").slice(0, 160), now)
          .run();
      }
      return json({
        ok: true,
        message: "Permintaan reset password telah dikirim ke Admin. Silakan hubungi Admin untuk password baru.",
      });
    }

    return json({ error: "Aksi tidak ditemukan" }, 404);
  } catch (err) {
    return json({ error: err.message || "Terjadi kesalahan server" }, 500);
  }
}
