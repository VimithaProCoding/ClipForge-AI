import { verifyAccessToken } from "../services/token.service.js";

export function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            const err = new Error("Authorization token required");
            err.statusCode = 401;
            throw err;
        }

        const token = authHeader.split(" ")[1]?.trim();
        if (!token) {
            const err = new Error("Authorization token missing");
            err.statusCode = 401;
            throw err;
        }

        const payload = verifyAccessToken(token);
        // req.user athule id, email, role set karanawa
        req.user = {
            id: payload.sub,
            email: payload.email,
            role: payload.role
        };

        return next();
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            err.statusCode = 401;
            err.message = "Access token expired";
        } else if (err.name === "JsonWebTokenError") {
            err.statusCode = 401;
            err.message = "Invalid access token";
        }
        return next(err);
    }
}

export function requireAdmin(requiredRole = "admin") {
    return (req, res, next) => {
        if (!req.user) {
            const err = new Error("Authentication required");
            err.statusCode = 401;
            return next(err);
        }

        if (req.user.role !== requiredRole) {
            const err = new Error("Forbidden: insufficient permissions");
            err.statusCode = 403;
            return next(err);
        }

        return next();
    };
}