import {rateLimit} from "express-rate-limit";

// Login & Register walata brute-force nawattanna (15 min -> 10 requests)
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: "Too many auth requests. Please try again after 15 minutes."
    }
});

// Video upload job spam nawattanna (15 min -> 10 uploads)
export const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: "Too many upload requests. Please try again after 15 minutes."
    }
});