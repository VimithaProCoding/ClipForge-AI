import fs from "fs";
import chalk from "chalk";
import {env} from "../config/env.js";

const SYSTEM_PROMPT = `You are a viral short-form video editor (TikTok, YouTube Shorts, Reels).
Analyze the timestamped transcript lines carefully.
Do NOT blindly pick a single line's start or end if a sentence/idea continues into the next line.
Find ONE continuous, complete, and engaging segment (around 45 to 60 seconds, NEVER over 60 seconds) where thoughts start cleanly and finish cleanly without cutting a sentence mid-way.
Use the exact timestamps present in the transcript lines to set accurate start and end times.

Also generate a short, punchy "hook_text" (3 to 6 words max) to display near the top above the main content during the first few seconds of the short so viewers immediately see why they should watch, plus a brief "reason".

Return ONLY valid JSON in this exact structure:
{
  "start": 10.5,
  "end": 65.2,
  "hook_text": "Free Unlimited AI Coding Setup",
  "hook_title": "Short catchy hook text (max 7 words)",
  "reason": "Brief 1-sentence reason why this clip is engaging and completes the thought cleanly"
}`;

function buildUserPrompt(data) {
  // Format segments with start/end timestamps so the model can pick exact boundaries
  const formattedLines = (data.segments).map((seg) => {
    return `[${seg.start}s - ${seg.end}s] ${seg.text}`;
  });
  const transcriptText = formattedLines.join("\n");

  return `Total video duration: ${data.duration}s. Language: ${data.language}.\nTranscript:\n${transcriptText}`;
}


export async function findBestClip(transcript_path, preview_path = null, jobId="") {
  try {
    const groqApiKey = env.GROQ_API_KEY;
    if (!groqApiKey) {
      throw new Error("GROQ_API_KEY is not configured in environment variables.");
    }

    if (!transcript_path || !fs.existsSync(transcript_path)) {
      throw new Error(`Transcript file not found: ${transcript_path}`);
    }

    const data = JSON.parse(fs.readFileSync(transcript_path, "utf-8"));
    const userPrompt = buildUserPrompt(data);

    // Optionally write prompt preview for debugging when preview_path is provided
    if (preview_path) {
      const previewContent = `=== SYSTEM PROMPT ===\n${SYSTEM_PROMPT}\n\n=== USER PROMPT ===\n${userPrompt}`;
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
        temperature: 0.3,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (response.status===429) { // Rate limit
      throw new Error(`Rate limit reached (TPM). Please wait a few seconds and try again.`);
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq API Error (${response.status}): ${errText}`);
    }

    const result = await response.json();
    const aiContent = result.choices?.[0]?.message?.content;
    if (!aiContent) {
      throw new Error("Groq API returned an empty response. (Please wait a few seconds and try again.)");
    }

    let parsed;
    try {
      parsed = JSON.parse(aiContent);
    } catch (parseError) {
      throw new Error(`JSON error: "${aiContent}"`);
    }

    const start = Number(parsed.start);
    const end = Number(parsed.end);

    const clipLength = Number((end - start).toFixed(2));

    // Persist selected clip metadata into transcript JSON while preserving existing fields
    data.ai_clip = {
      start: start,
      end: end,
      duration: clipLength,
      hook_text: parsed.hook_text || parsed.hook_title || "",
      hook_title: parsed.hook_title || parsed.hook_text || "",
      reason: parsed.reason || ""
    };

    fs.writeFileSync(transcript_path, JSON.stringify(data, null, 2), "utf-8");

    console.log(chalk.bold(`[${jobId}] AI [100%]: Best clip selected`))
    return;
  } catch (err) {
    throw new Error(`AI Clip Selection failed: ${err}`);
  }
}