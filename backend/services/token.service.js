import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function signAccessToken(user) {
    const payload = {
        sub: user.id,
        email: user.email,
        role: user.role ?? "user"
    };

    return jwt.sign(payload, env.JWT_SECRET, {
        expiresIn: env.ACCESS_TOKEN_TTL || "15m"
    });
}

export function verifyAccessToken(token) {
    return jwt.verify(token, env.JWT_SECRET);
}

export function generateRefreshToken() {
    return crypto.randomBytes(64).toString("hex");
}

export function hashToken(rawToken) {
    return crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
}