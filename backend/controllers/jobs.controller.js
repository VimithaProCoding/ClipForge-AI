import fs from "node:fs";
import path from "node:path";
import {
    createQueuedJob,
    enqueueJob,
    listJobsByUser,
    getOwnedJob
} from "../services/jobs.service.js";

export function listJobs(req, res, next) {
    try {
        const jobs = listJobsByUser(req.user.id);
        return res.status(200).json({ jobs });
    } catch (err) {
        return next(err);
    }
}

export function createJob(req, res, next) {
    try {
        if (!req.file) {
            const err = new Error("Video file is required (field name: 'video')");
            err.statusCode = 400;
            throw err;
        }

        const options = {
            musicMode: req.body?.musicType || "replace",
            fadeIn: req.body?.fadeIn ?? null,
            fadeOut: req.body?.fadeOut ?? null,
            volume: req.body?.volume ?? null
        };

        // 1. DB + Map + storage/outputs/<jobId> folder create karanawa
        const job = createQueuedJob({
            userId: req.user.id,
            inputFile: req.file.path,
            originalName: req.file.originalname,
            options
        });

        // 2. Queue ekata daala runPipeline() background eken trigger karanawa
        enqueueJob(job.id);

        // 3. 202 Accepted return karanawa
        return res.status(202).json({
            accepted: true,
            jobId: job.id,
            statusUrl: `/api/jobs/${job.id}`,
            job
        });
    } catch (err) {
        return next(err);
    }
}

export function getJob(req, res, next) {
    try {
        const jobId = Number(req.params.id);
        if (!Number.isInteger(jobId) || jobId <= 0) {
            const err = new Error("Invalid job id");
            err.statusCode = 400;
            throw err;
        }

        const job = getOwnedJob(jobId, req.user.id);
        if (!job) {
            const err = new Error("Job not found");
            err.statusCode = 404;
            throw err;
        }

        return res.status(200).json(job);
    } catch (err) {
        return next(err);
    }
}

export function downloadJob(req, res, next) {
    try {
        const jobId = Number(req.params.id);
        if (!Number.isInteger(jobId) || jobId <= 0) {
            const err = new Error("Invalid job id");
            err.statusCode = 400;
            throw err;
        }

        const job = getOwnedJob(jobId, req.user.id);
        if (!job) {
            const err = new Error("Job not found");
            err.statusCode = 404;
            throw err;
        }

        if (job.status !== "completed" || !job.output_file) {
            const err = new Error("Output video is not ready yet");
            err.statusCode = 409;
            throw err;
        }

        const resolvedOutput = path.resolve(job.output_file);
        if (!fs.existsSync(resolvedOutput)) {
            const err = new Error("Output file missing on disk");
            err.statusCode = 404;
            throw err;
        }

        return res.download(resolvedOutput, `clipforge-${job.id}.mp4`);
    } catch (err) {
        return next(err);
    }
}