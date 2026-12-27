import fs from "node:fs";
import path from "node:path";
import chalk from "chalk";
import db from "../database/db.js";
import { env } from "../config/env.js";
import { runPipeline } from "./pipeline.service.js";

// Redis wenuwata in-memory Map + FIFO queue (single-worker sequential processing)
const jobsMap = new Map();
const jobQueue = [];
let isWorkerBusy = false;

// 1. Helper: API / response walata music_path (null unath) yawanna
export function serializeJob(job) {
    if (!job) return null;
    return {
        ...job,
        music_path: job.music_output_path ?? null
    };
}

function formatTimestamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function createQueuedJob({ userId, inputFile, originalName, options = {} }) {
    const now = formatTimestamp();
    const stmt = db.prepare(`
        INSERT INTO jobs (user_id, status, progress, message, output_file, error_message, created_at, updated_at)
        VALUES (?, 'queued', 0, ?, NULL, NULL, ?, ?)
    `);
    const info = stmt.run(userId, "Queued for processing", now, now);
    const jobId = Number(info.lastInsertRowid);

    // storage/outputs/<jobId> folder eka hadanawa
    const outputDir = path.resolve(env.OUTPUT_DIR || "storage/outputs", String(jobId));
    fs.mkdirSync(outputDir, { recursive: true });

    const jobRecord = db.prepare("SELECT * FROM jobs WHERE id = ?").get(jobId);

    const runtimeJob = {
        ...jobRecord,
        inputFile,
        originalName,
        outputDir,
        options,
        attempts: 0,
        maxAttempts: 2
    };

    jobsMap.set(jobId, runtimeJob);
    return jobRecord;
}

export function enqueueJob(jobId) {
    jobQueue.push(jobId);
    void processNextJob();
}

// runing on background
async function processNextJob() {
    if (isWorkerBusy) return;

    const jobId = jobQueue.shift();
    if (!jobId) return;

    isWorkerBusy = true;
    const job = jobsMap.get(jobId);

    if (!job) {
        isWorkerBusy = false;
        return void processNextJob();
    }

    job.attempts += 1;
    const now = formatTimestamp();
    db.prepare(`
        UPDATE jobs
        SET status = 'processing', message = ?, updated_at = ?
        WHERE id = ?
    `).run(`Processing started (attempt ${job.attempts})`, now, jobId);

    console.log(chalk.yellow(`  Worker: started job ${jobId} (attempt ${job.attempts})`));

    try {
        await runPipeline({
            jobId,
            userId: job.user_id,
            inputFile: job.inputFile,
            originalName: job.originalName,
            outputDir: job.outputDir,
            tempDir: env.TEMP_DIR ? path.resolve(env.TEMP_DIR, String(jobId)) : undefined,
            options: job.options
        });

        const updated = db.prepare("SELECT * FROM jobs WHERE id = ?").get(jobId);
        jobsMap.set(jobId, { ...job, ...updated });
    } catch (err) {
        console.error(chalk.red(`  Worker error on job ${jobId}:`), err.message);

        if (job.attempts < job.maxAttempts) {
            const retryTime = formatTimestamp();
            db.prepare(`
                UPDATE jobs
                SET status = 'retrying', message = ?, updated_at = ?
                WHERE id = ?
            `).run(`Retrying job (${job.attempts}/${job.maxAttempts})`, retryTime, jobId);

            jobQueue.push(jobId);
        } else {
            const failTime = formatTimestamp();
            db.prepare(`
                UPDATE jobs
                SET status = 'failed', error_message = ?, message = 'Job failed', updated_at = ?
                WHERE id = ?
            `).run(err.message || "Pipeline failed", failTime, jobId);
        }
    } finally {
        isWorkerBusy = false;
        if (jobQueue.length > 0) {
            void processNextJob();
        }
    }
}

export function listJobsByUser(userId) {
    const rows = db
        .prepare("SELECT * FROM jobs WHERE user_id = ? ORDER BY id DESC")
        .all(userId);
    return rows.map(serializeJob);
}

export function getOwnedJob(jobId, userId) {
    const job = db
        .prepare("SELECT * FROM jobs WHERE id = ?")
        .get(jobId);

    if (!job || job.user_id !== userId) {
        return null;
    }

    return serializeJob(job);
}

// 3. updateJobProgress thula musicOutputPath + clearOutputFile handle karanna
export function updateJobProgress(
    jobId,
    {
        status = "processing",
        progress = 0,
        message = "",
        outputFile,
        musicOutputPath,
        clearOutputFile = false,
        errorMessage
    } = {}
) {
    const now = formatTimestamp();

    const outputSql = clearOutputFile ? "?" : "COALESCE(?, output_file)";
    const outputParam = clearOutputFile ? null : (outputFile ?? null);

    db.prepare(`
        UPDATE jobs
        SET
            status = ?,
            progress = ?,
            message = ?,
            output_file = ${outputSql},
            music_output_path = ?,
            error_message = COALESCE(?, error_message),
            updated_at = ?
        WHERE id = ?
    `).run(
        status,
        progress,
        message,
        outputParam,
        musicOutputPath,
        errorMessage ?? null,
        now,
        jobId
    );

    const updated = db.prepare("SELECT * FROM jobs WHERE id = ?").get(jobId);
    const existing = jobsMap.get(jobId);
    if (existing && updated) {
        jobsMap.set(jobId, { ...existing, ...updated });
    }
    return serializeJob(updated);
}

export function getQueueStats() {
    return {
        queueLength: jobQueue.length,
        isWorkerBusy,
        trackedJobs: jobsMap.size
    };
}