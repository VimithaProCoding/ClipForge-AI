import crypto from "node:crypto";
import db from "../database/db.js";
import { env } from "../config/env.js";
import {
    registerUser,
    loginUser,
    logOutUser,
    getRefreshCookieOptions,
    REFRESH_COOKIE_NAME
} from "../services/auth.service.js";
import {
    signAccessToken,
    generateRefreshToken,
    hashToken
} from "../services/token.service.js";

function formatTimestamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function getRefreshExpiryIso(days = env.REFRESH_TOKEN_TTL_DAYS || 7) {
    return new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000).toISOString();
}

export async function register(req, res, next) {
    try {
        const { email, password } = req.body ?? {};
        const user = await registerUser({ email, password });

        return res.status(201).json({
            message: "User registered successfully",
            user
        });
    } catch (err) {
        return next(err);
    }
}

export async function login(req, res, next) {
    try {
        const { email, password } = req.body ?? {};
        const { user, accessToken, refreshToken } = await loginUser({ email, password });

        res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

        return res.status(200).json({
            message: "Login successful",
            accessToken,
            user
        });
    } catch (err) {
        return next(err);
    }
}

export async function refresh(req, res, next) {
    try {
        const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;

        if (!rawRefreshToken) {
            const err = new Error("Refresh token is required");
            err.statusCode = 401;
            throw err;
        }

        const tokenHash = hashToken(rawRefreshToken);
        const storedToken = db
            .prepare(`
                SELECT id, user_id, expires_at, revoked_at
                FROM refresh_tokens
                WHERE token_hash = ?
            `)
            .get(tokenHash);

        if (!storedToken || storedToken.revoked_at !== null) {
            // v2 next update: revoke all tokens/ban for this user if a revoked token is used
            const err = new Error("Invalid or revoked refresh token");
            err.statusCode = 401;
            throw err;
        }

        if (new Date(storedToken.expires_at).getTime() <= Date.now()) {
            const err = new Error("Refresh token expired");
            err.statusCode = 401;
            throw err;
        }

        const user = db
            .prepare("SELECT id, email, role FROM users WHERE id = ?")
            .get(storedToken.user_id);

        if (!user) {
            const err = new Error("User not found");
            err.statusCode = 401;
            throw err;
        }

        // Token rotation: parana token revoke karala aluth ekak save karanawa
        const now = formatTimestamp();
        const newRawRefreshToken = generateRefreshToken();
        const newTokenHash = hashToken(newRawRefreshToken);
        const newExpiresAt = getRefreshExpiryIso();

        // commit if all tasks successed.
        const rotateTx = db.transaction(() => {
            db.prepare("UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?").run(now, storedToken.id);
            db.prepare(`
                INSERT INTO refresh_tokens (user_id, token_hash, expires_at, revoked_at, created_at)
                VALUES (?, ?, ?, NULL, ?)
            `).run(user.id, newTokenHash, newExpiresAt, now);
        });
        rotateTx();

        const accessToken = signAccessToken(user);
        res.cookie(REFRESH_COOKIE_NAME, newRawRefreshToken, getRefreshCookieOptions());

        return res.status(200).json({
            accessToken,
            user
        });
    } catch (err) {
        return next(err);
    }
}

export async function logout(req, res, next) {
    try {
        const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
        logOutUser(res, rawRefreshToken);

        return res.status(200).json({
            message: "Logged out successfully"
        });
    } catch (err) {
        return next(err);
    }
}