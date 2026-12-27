import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { env } from "../config/env.js";

const dbPath = env.DB_PATH
fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });

const db = new Database(dbPath);

// SQLite wala foreign keys default off nisa aniwa ON karanna
db.pragma("foreign_keys = ON");

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'queued',
        progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
        message TEXT DEFAULT NULL,
        output_file TEXT DEFAULT NULL,
        music_output_path TEXT DEFAULT NULL,
        error_message TEXT DEFAULT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        revoked_at TEXT DEFAULT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
`);

function formatTimestamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function createJob({ userId, message = "Queued for processing" }) {
    const now = formatTimestamp();
    const stmt = db.prepare(`
        INSERT INTO jobs (user_id, status, progress, message, output_file, music_output_path, error_message, created_at, updated_at)
        VALUES (?, 'queued', 0, ?, NULL, NULL, NULL, ?, ?)
    `);
    const info = stmt.run(userId, message, now, now);
    return getJobById(info.lastInsertRowid);
}

export function updateJobProgress(id, { status = "running", progress = 0, message = "", outputFile, music_output_path=null, errorMessage } = {}) {
    const now = formatTimestamp();
    const stmt = db.prepare(`
        UPDATE jobs
        SET
            status = ?,
            progress = ?,
            message = ?,
            output_file = COALESCE(?, output_file),
            music_output_path = COALESCE(?, music_output_path),
            error_message = COALESCE(?, error_message),
            updated_at = ?
        WHERE id = ?
    `);
    stmt.run(status, progress, message, outputFile ?? null, music_output_path ?? null, errorMessage ?? null, now, id);
    return getJobById(id);
}

export function completeJob(id, { outputFile = null, message = "Completed successfully" } = {}) {
    const now = formatTimestamp();
    const stmt = db.prepare(`
        UPDATE jobs
        SET status = 'completed', progress = 100, message = ?, output_file = ?, error_message = NULL, updated_at = ?
        WHERE id = ?
    `);
    stmt.run(message, outputFile, now, id);
    return getJobById(id);
}

export function failJob(id, { errorMessage = "Unknown error occurred", message = "Job failed" } = {}) {
    const now = formatTimestamp();
    const stmt = db.prepare(`
        UPDATE jobs
        SET status = 'failed', message = ?, error_message = ?, updated_at = ?
        WHERE id = ?
    `);
    stmt.run(message, errorMessage, now, id);
    return getJobById(id);
}

export function getJobById(id) {
    const stmt = db.prepare(`SELECT * FROM jobs WHERE id = ?`);
    return stmt.get(id);
}

export default db;