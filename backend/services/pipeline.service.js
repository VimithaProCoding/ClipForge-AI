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

const MUSIC_CATALOG_PATH = path.resolve("config", "music_catalog.json");
const MUSIC_ASSETS_DIR = path.resolve("assets", "music");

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

    // Shared output artifact paths
    const transcriptPath = path.join(resolvedOutputDir, "transcript.json");
    const clipPromptPath = path.join(resolvedOutputDir, "ai_clip_prompt_preview.txt");
    const musicPromptPath = path.join(resolvedOutputDir, "ai_music_prompt_preview.txt");
    const captionsAssPath = path.join(resolvedOutputDir, "captions.ass");
    const overlayAssPath = path.join(resolvedOutputDir, "overlay.ass");
    const filterComplexPath = path.join(resolvedOutputDir, "filter_complex.txt");

    const safeBaseName = path.basename(originalName || "clip.mp4", path.extname(originalName || "clip.mp4"));
    const renderedClipPath = path.join(resolvedOutputDir, `${safeBaseName}_clip.mp4`);
    const finalMusicClipPath = path.join(resolvedOutputDir, "music_clip.mp4");

    const musicMode = options?.musicMode || "duplicate";

    try {
        // 1. Transcribe
        updateJobProgress(jobId, { status: "processing", progress: 10, message: "Transcribing audio..." });
        await runTranscribe(inputFile, transcriptPath, jobId);

        // 2. AI clip selection
        updateJobProgress(jobId, { status: "processing", progress: 25, message: "Selecting best clip..." });
        await findBestClip(transcriptPath, clipPromptPath, jobId);

        // 3. AI music selection
        updateJobProgress(jobId, { status: "processing", progress: 40, message: "Selecting background music..." });
        await findBestMusic(
            transcriptPath,
            MUSIC_CATALOG_PATH,
            MUSIC_ASSETS_DIR,
            musicPromptPath,
            jobId
        );

        // 4. Generate captions & overlays (ASS)
        updateJobProgress(jobId, { status: "processing", progress: 55, message: "Generating captions & overlays..." });
        await runGenerateCaptionAss(transcriptPath, captionsAssPath, jobId);
        await runGenerateOverlaysAss(transcriptPath, overlayAssPath, jobId);

        // 5. Build FFmpeg filter_complex
        updateJobProgress(jobId, { status: "processing", progress: 70, message: "Building filter graph..." });
        await runBuildFilterComplex(
            transcriptPath,
            filterComplexPath,
            captionsAssPath,
            overlayAssPath,
            jobId
        );

        // 6. Render video
        updateJobProgress(jobId, { status: "processing", progress: 85, message: "Rendering video..." });
        await runRenderVideo(inputFile, transcriptPath, filterComplexPath, renderedClipPath, jobId);

        // 7. Apply music
        updateJobProgress(jobId, { status: "processing", progress: 95, message: "Applying music..." });
        await runApplyMusic(
            renderedClipPath,
            transcriptPath,
            finalMusicClipPath,
            musicMode,
            jobId
        );

        // 8. Complete
        updateJobProgress(jobId, {
            status: "completed",
            progress: 100,
            message: "Completed successfully",
            outputFile: finalMusicClipPath
        });

        const elapsedMin = (((Date.now() - startTime) / 1000) / 60).toFixed(1);
        console.log(chalk.bold(`[${jobId}]`) + chalk.green(` Done! Worked ${elapsedMin}m (user ${userId})`));

        return finalMusicClipPath;
    } catch (err) {
        console.log(chalk.bold(`[${jobId}]`) + " " + chalk.red(err.message));
        throw err;
    }
}