import fs from "node:fs";
import path from "node:path";
import chalk from "chalk";

import { findBestClip } from "./ai-clip.service.js";
import { findBestMusic } from "./ai-music.service.js";
import {
    runTranscribe,
    runGenerateCaptionAss,
    runGenerateOverlaysAss,
    runBuildFilterComplex,
    runApplyMusic,
    runRenderVideo
} from "./process-runner.service.js";
import { updateJobProgress } from "./jobs.service.js";
import { getOwnedJob } from "./jobs.service.js"

const MUSIC_CATALOG_PATH = path.resolve("config", "music_catalog.json");
const MUSIC_ASSETS_DIR = path.resolve("assets", "music");

function normalizeMusicType(options = {}) {
    const raw = options?.musicType ?? options?.musicMode ?? "Both versions";
    const value = String(raw).trim().toLowerCase();

    if (value === "original audio" || value === "original" || value === "none") {
        return "Original Audio";
    }
    if (value === "with music" || value === "replace") {
        return "With Music";
    }
    return "Both versions";
}

export async function runPipeline({
    jobId,
    userId,
    inputFile,
    originalName = "clip.mp4",
    outputDir,
    tempDir,
    options = {}
}) {
    const startTime = Date.now();
    const resolvedOutputDir = path.resolve(outputDir);
    fs.mkdirSync(resolvedOutputDir, { recursive: true });

    if (tempDir) {
        fs.mkdirSync(path.resolve(tempDir), { recursive: true });
    }

    const transcriptPath = path.join(resolvedOutputDir, "transcript.json");
    const clipPromptPath = path.join(resolvedOutputDir, "ai_clip_prompt_preview.txt");
    const musicPromptPath = path.join(resolvedOutputDir, "ai_music_prompt_preview.txt");
    const captionsAssPath = path.join(resolvedOutputDir, "captions.ass");
    const overlayAssPath = path.join(resolvedOutputDir, "overlay.ass");
    const filterComplexPath = path.join(resolvedOutputDir, "filter_complex.txt");

    const safeBaseName = path.basename(originalName || "clip.mp4", path.extname(originalName || "clip.mp4"));
    const renderedClipPath = path.join(resolvedOutputDir, `${safeBaseName}_clip.mp4`);
    const finalMusicClipPath = path.join(resolvedOutputDir, `${safeBaseName}_music.mp4`);

    const musicType = normalizeMusicType(options);

    try {
        updateJobProgress(jobId, { status: "processing", progress: 10, message: "Transcribing audio..." });
        await runTranscribe(inputFile, transcriptPath, jobId);

        updateJobProgress(jobId, { status: "processing", progress: 25, message: "Selecting best clip..." });
        await findBestClip(transcriptPath, clipPromptPath, jobId);

        if (musicType !== "Original Audio") {
            updateJobProgress(jobId, { status: "processing", progress: 40, message: "Selecting background music..." });
            await findBestMusic(
                transcriptPath,
                MUSIC_CATALOG_PATH,
                MUSIC_ASSETS_DIR,
                musicPromptPath,
                jobId
            );
        }

        updateJobProgress(jobId, { status: "processing", progress: 55, message: "Generating captions & overlays..." });
        await runGenerateCaptionAss(transcriptPath, captionsAssPath, jobId);
        await runGenerateOverlaysAss(transcriptPath, overlayAssPath, jobId);

        updateJobProgress(jobId, { status: "processing", progress: 70, message: "Building filter graph..." });
        await runBuildFilterComplex(
            transcriptPath,
            filterComplexPath,
            captionsAssPath,
            overlayAssPath,
            jobId
        );

        updateJobProgress(jobId, { status: "processing", progress: 85, message: "Rendering video..." });
        await runRenderVideo(inputFile, transcriptPath, filterComplexPath, renderedClipPath, jobId);

        let outputFile = renderedClipPath;
        let musicOutputPath = null;

        if (musicType === "Original Audio") {
            outputFile = renderedClipPath;
            musicOutputPath = null;
        } else if (musicType === "With Music") {
            updateJobProgress(jobId, { status: "processing", progress: 95, message: "Applying music (replace original)..." });
            await runApplyMusic(renderedClipPath, transcriptPath, finalMusicClipPath, "replace", jobId);
            outputFile = null;
            musicOutputPath = finalMusicClipPath;
        } else {
            // Both versions
            updateJobProgress(jobId, { status: "processing", progress: 95, message: "Applying music (both versions)..." });
            await runApplyMusic(renderedClipPath, transcriptPath, finalMusicClipPath, "duplicate", jobId);
            outputFile = renderedClipPath;
            musicOutputPath = finalMusicClipPath;
        }

        updateJobProgress(jobId, {
            status: "completed",
            progress: 100,
            message: "Completed successfully",
            outputFile,
            musicOutputPath,
            clearOutputFile: musicType === "With Music"
        });

        const elapsedMin = (((Date.now() - startTime) / 1000) / 60).toFixed(1);
        console.log(chalk.bold(`[${jobId}]`) + chalk.green(` Done! Worked ${elapsedMin}m (user ${userId}, mode=${musicType})`));

        return musicOutputPath || outputFile;
    } catch (err) {
        console.log(chalk.bold(`[${jobId}]`) + " " + chalk.red(err.message));
        updateJobProgress(jobId, {
            status: "failed",
            progress: 0,
            message: "Pipeline failed",
            errorMessage: err.message
        });
        throw err;
    }
}

// const renderedClipPath = "C:\\Users\\vihara\\OneDrive\\Documents\\PROGRAMING\\ACTION\\clipforge-ai\\services\\out.mp4"
// let outputFile = "C:\\Users\\vihara\\OneDrive\\Documents\\PROGRAMING\\ACTION\\clipforge-ai\\services\\out_clip.mp4"
// let musicOutputPath = null;
// const musicType = "Both version"
// const transcriptPath = "C:\\Users\\vihara\\OneDrive\\Documents\\PROGRAMING\\ACTION\\clipforge-ai\\services\\transcript.json"
// const finalMusicClipPath = "C:\\Users\\vihara\\OneDrive\\Documents\\PROGRAMING\\ACTION\\clipforge-ai\\services\\out_music.mp4"
// const jobId = 6

// if (musicType === "Original Audio") {
//             outputFile = renderedClipPath;
//             musicOutputPath = null;
// } else if (musicType === "With Music") {
//             await runApplyMusic(renderedClipPath, transcriptPath, finalMusicClipPath, "replace", jobId);
//             outputFile = null;
//             musicOutputPath = finalMusicClipPath;
// } else {
//             // Both versions
//             await runApplyMusic(renderedClipPath, transcriptPath, finalMusicClipPath, "duplicate", jobId);
//             outputFile = renderedClipPath;
//             musicOutputPath = finalMusicClipPath;
// }

// updateJobProgress(jobId, {
//             status: "completed",
//             progress: 100,
//             message: "Completed successfully",
//             outputFile,
//             musicOutputPath,
//             clearOutputFile: musicType === "With Music"
//         });

// console.log(outputFile, musicOutputPath);

// bug fixed. type ==both fronend eke dekama pennanath server eken dekama yawannath hadanna

// updateJobProgress(9, {
//             status: "completed",
//             progress: 100,
//             message: "Completed successfully",
//             outputFile: "C:\\Users\\vihara\\OneDrive\\Documents\\PROGRAMING\\ACTION\\clipforge-ai\\storage\\outputs\\9\\Avengers_ Doomsday _ Special Look _ In Theaters December 18_clip.mp4",
//             musicOutputPath: "C:\\Users\\vihara\\OneDrive\\Documents\\PROGRAMING\\ACTION\\clipforge-ai\\storage\\outputs\\9\\Avengers_ Doomsday _ Special Look _ In Theaters December 18_music.mp4",
//             clearOutputFile: null,
//         });
