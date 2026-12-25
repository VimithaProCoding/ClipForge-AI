import argon2 from "argon2";
import db from "../database/db.js";
import { env } from "../config/env.js";
import {
    signAccessToken,
    generateRefreshToken,
    hashToken
} from "./token.service.js";

export const REFRESH_COOKIE_NAME = "refresh_token";

export function formatTimestamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function getRefreshExpiryIso(days = env.REFRESH_TOKEN_TTL_DAYS || 7) {
    const expiry = new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000);
    return expiry.toISOString();
}

export function getRefreshCookieOptions() {
    const ttlDays = Number(env.REFRESH_TOKEN_TTL_DAYS || 7);
    return {
        httpOnly: true,
        sameSite: "lax",
        secure: env.NODE_ENV === "production",
        path: "/api/auth",
        maxAge: ttlDays * 24 * 60 * 60 * 1000
    };
}

export async function registerUser({ email, password }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail || !password) {
        const err = new Error("Email and password are required");
        err.statusCode = 400;
        throw err;
    }

    const existing = db
        .prepare("SELECT id FROM users WHERE email = ?")
        .get(normalizedEmail);

    if (existing) {
        const err = new Error("Email already registered");
        err.statusCode = 409;
        throw err;
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const createdAt = formatTimestamp();

    const info = db
        .prepare(`
            INSERT INTO users (email, password_hash, role, created_at)
            VALUES (?, ?, 'user', ?)
        `)
        .run(normalizedEmail, passwordHash, createdAt);

    return {
        id: info.lastInsertRowid,
        email: normalizedEmail,
        role: "user",
        created_at: createdAt
    };
}

export async function loginUser({ email, password }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const user = db
        .prepare("SELECT id, email, password_hash, role FROM users WHERE email = ?")
        .get(normalizedEmail);

    if (!user) {
        const err = new Error("Invalid email or password");
        err.statusCode = 401;
        throw err;
    }

    const isValid = await argon2.verify(user.password_hash, password);
    if (!isValid) {
        // security measure: do not reveal whether the email or password was incorrect
        const err = new Error("Invalid email or password");
        err.statusCode = 401;
        throw err;
    }

    const accessToken = signAccessToken(user);
    const rawRefreshToken = generateRefreshToken();
    const tokenHash = hashToken(rawRefreshToken);
    const expiresAt = getRefreshExpiryIso();
    const createdAt = formatTimestamp();

    db.prepare(`
        INSERT INTO refresh_tokens (user_id, token_hash, expires_at, revoked_at, created_at)
        VALUES (?, ?, ?, NULL, ?)
    `).run(user.id, tokenHash, expiresAt, createdAt);

    return {
        user: {
            id: user.id,
            email: user.email,
            role: user.role
        },
        accessToken,
        refreshToken: rawRefreshToken
    };
}

export function revokeRefreshToken(rawRefreshToken) {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    const revokedAt = formatTimestamp();

    db.prepare(`
        UPDATE refresh_tokens
        SET revoked_at = ?
        WHERE token_hash = ? AND revoked_at IS NULL
    `).run(revokedAt, tokenHash);
}

export function logOutUser(res, rawRefreshToken) {
    revokeRefreshToken(rawRefreshToken);
    const opts = getRefreshCookieOptions();
    res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: opts.httpOnly,
        sameSite: opts.sameSite,
        secure: opts.secure,
        path: opts.path
    });
}