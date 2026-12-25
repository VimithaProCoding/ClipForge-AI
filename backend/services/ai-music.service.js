import fs from "fs";
import path from "path";
import "dotenv/config";
import chalk from "chalk";
import { env } from "../config/env.js";

const MIN_VOLUME = 0.06;
const MAX_VOLUME = 0.18;
const DEFAULT_VOLUME = 0.10;
const systemPrompt = `You are a background music and audio-mix assistant for short-form videos (YouTube Shorts, Reels, TikTok).
You will receive:
1. A short-form clip's metadata: hook_title, hook_text, and reason.
2. A categorized music catalog JSON mapping moods to arrays of music file names.

Your task:
1. Choose the single most suitable music file name that matches the mood, pace, and tone of the clip.
2. Choose a suitable background music volume ("music_volume") strictly between ${MIN_VOLUME} and ${MAX_VOLUME} (where ${MIN_VOLUME} is softer/subtler for dense speech or calm/dark tones, and up to ${MAX_VOLUME} is slightly livelier for upbeat/energetic clips without overpowering voice).

Rules:
- Pick ONLY an exact file name present in the provided music catalog (for example: "Sunny_Travel.mp3").
- Do NOT invent new file names or include folder paths.
- "music_volume" must be a number between ${MIN_VOLUME} and ${MAX_VOLUME} (up to 2 decimal places).
- Return ONLY valid JSON in this exact structure:
{
  "music": "Exact_File_Name.mp3",
  "music_volume": 0.11
}`;

function buildUserPrompt(clipContext, musicCatalog) {
  return `Clip Details:
${JSON.stringify(clipContext, null, 2)}

Available Music Catalog:
${JSON.stringify(musicCatalog, null, 2)}`;
}

function checkMusicExists(fileName, allMusicFiles, musicDir) {
  const inCatalog = allMusicFiles.includes(fileName);
  if (!inCatalog) {
    return false;
  }

  if (musicDir) {
    const fullPath = path.join(musicDir, fileName);
    if (!fs.existsSync(fullPath)) {
      return false;
    }
  }

  return true;
}

function normalizeVolume(rawVol) {
  const num = Number(rawVol);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    return DEFAULT_VOLUME;
  }

  // Clamp volume within safe voice-friendly bounds
  const clamped = Math.min(MAX_VOLUME, Math.max(MIN_VOLUME, num));
  return Number(clamped.toFixed(2));
}

export async function findBestMusic(transcript_path, music_json_path, music_dir, preview_path = null, jobId="") {
  try {
    const groqApiKey = env.GROQ_API_KEY || ""
    if (!groqApiKey) {
      throw new Error("GROQ_API_KEY not found in environment variables.");
    }

    if (!transcript_path || !fs.existsSync(transcript_path)) {
      throw new Error(`Transcript file not found: ${transcript_path}`);
    }

    if (!music_json_path || !fs.existsSync(music_json_path)) {
      throw new Error(`Music catalog file not found: ${music_json_path}`);
    }

    const transcriptData = JSON.parse(fs.readFileSync(transcript_path, "utf-8"));
    const musicCatalog = JSON.parse(fs.readFileSync(music_json_path, "utf-8"));

    if (!transcriptData.ai_clip) {
      throw new Error("Missing 'ai_clip' object inside transcript JSON.");
    }

    const aiClip = transcriptData.ai_clip;
    const clipContext = {
      hook_title: aiClip.hook_title || "",
      hook_text: aiClip.hook_text || "",
      reason: aiClip.reason || "",
    };

    const allMusicFiles = Object.values(musicCatalog).flat()

    if (allMusicFiles.length === 0) {
      throw new Error("No music tracks found in music catalog.");
    }

    const userPrompt = buildUserPrompt(clipContext, musicCatalog);

    // Optionally save prompt preview for debugging
    if (preview_path) {
      const previewContent = `=== SYSTEM PROMPT ===\n${systemPrompt}\n\n=== USER PROMPT ===\n${userPrompt}`;
      fs.writeFileSync(preview_path, previewContent, "utf-8");
    }

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${groqApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL || "openai/gpt-oss-120b",
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (response.status===429) { // Rate limit
      throw new Error(`Rate limit reached (TPM). (Please wait a few seconds and try again.)`);
    }

    if (!response.ok) {
      const errText = await response.text();

      throw new Error(`Groq API Error (${response.status}): ${errText}`);
    }

    const result = await response.json();
    const rawContent = result.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      throw new Error("Groq API returned an empty response.");
    }

    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch (parseError) {
      throw new Error(`JSON error: "${rawContent}"`);
    }

    let selectedMusic = parsed.music.trim()
    const selectedVolume = normalizeVolume(parsed.music_volume);

    // Fallback to the first available track if AI picks an invalid or missing file
    if (!checkMusicExists(selectedMusic, allMusicFiles, music_dir)) {
      selectedMusic =  ""
    }

    transcriptData.ai_clip.music = selectedMusic;
    transcriptData.ai_clip.music_volume = selectedVolume;

    fs.writeFileSync(transcript_path, JSON.stringify(transcriptData, null, 2), "utf-8");

    console.log(chalk.bold(`[${jobId}] AI [100%]: Audio track selected`))
    return;
  } catch (err) {
    throw new Error(`AI Music Selection failed: ${err.message}`);
  }
}
