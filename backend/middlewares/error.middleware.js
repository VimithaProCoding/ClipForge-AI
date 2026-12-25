import crypto from "node:crypto";
import multer from "multer";
import chalk from "chalk";

export function errorMiddleware(err, req, res, next) {
    // mulin headers yawanawa itapasse body eka yawanawa. res.download ekakadi error ekak awoth res.status(500) dala res ekak yawanna ba ERR_HTTP_HEADER_SENT kiyala ehema wenne mulin headers gihin nisa eka harigassanna next(err) karama error handler eka default express ekatama handle karanna kiyanawa
    if (res.headersSent) {
        return next(err);
    }

    // 1. Multer errors
    if (err instanceof multer.MulterError) {
        let message = "File upload error";
        if (err.code === "LIMIT_FILE_SIZE") {
            message = "Uploaded file exceeds the maximum allowed size";
        } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
            message = "Unexpected file field. Use 'video' field name";
        }

        return res.status(400).json({
            error: message,
            code: err.code
        });
    }

    // 2. Custom / 4xx errors
    const statusCode = Number(err.statusCode);
    if (statusCode >= 400 && statusCode < 500) {
        return res.status(statusCode).json({
            error: err.message || "Bad request",
            ...(err.code ? { code: err.code } : {})
        });
    }

    // 3. SQLite constraint/query errors
    if (typeof err.code === "string" && err.code.startsWith("SQLITE_")) {
        return res.status(400).json({
            error: "Database constraint/query error",
            code: err.code
        });
    }

    // 4. Unexpected 500 errors -> errorId + server log + generic response
    const errorId = crypto.randomUUID();
    console.error(chalk.red(`[ERROR ${errorId}] ${req.method} ${req.originalUrl}`), err);

    return res.status(500).json({
        error: "Something went wrong",
        errorId
    });
}