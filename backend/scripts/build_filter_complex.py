import argparse
import json
import os
import random
import sys
from ffmpeg_filters import (
    VIGNETTE_FADE_END,
    build_9x16_blur_filter,
    build_ass_burn_filter,
    build_vignette_filter,
    build_zoom_pulse_filter,
)

STEP_NAME = "Filter graph generation"


def emit(status: str, progress: int, message: str) -> None:
    """Emit standardized JSON progress logs to stdout for Node.js child_process."""
    payload = {
        "step": STEP_NAME,
        "status": status,
        "progress": progress,
        "message": message,
    }
    print(json.dumps(payload, ensure_ascii=False), flush=True)


def assemble_filter_complex(
    clip_duration: float,
    captions_ass: str | None = None,
    overlay_ass: str | None = None,
) -> str:
    """Assemble all video filter steps into a single filter_complex string."""
    parts: list[str] = []

    # Step 1: 9:16 blurred background + centered foreground
    parts.append(build_9x16_blur_filter(in_label="0:v", out_label="v_9x16"))

    # Step 2: Periodic zoom pulse
    parts.append(
        build_zoom_pulse_filter(
            in_label="v_9x16",
            out_label="v_zoom",
            clip_duration=clip_duration,
        )
    )

    # Step 3: Vignette fade-out 4-corner
    parts.append(
        build_vignette_filter(
            in_label="v_zoom",
            out_label="v_vig",
            fade_end=VIGNETTE_FADE_END,
        )
    )

    # Step 4: Captions ASS -> Overlay ASS -> format=yuv420p -> [v]
    parts.append(
        build_ass_burn_filter(
            in_label="v_vig",
            out_label="v",
            captions_ass=captions_ass,
            overlay_ass=overlay_ass,
        )
    )

    return ";".join(parts)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build FFmpeg filter_complex text file from transcript.json")
    parser.add_argument("-i", "--input", required=True, help="Path to transcript.json")
    parser.add_argument("-o", "--output", required=True, help="Path to save output .txt filter file")
    parser.add_argument("--captions", default=None, help="Optional path to captions.ass")
    parser.add_argument("--overlay", default=None, help="Optional path to hook_overlay.ass")
    args = parser.parse_args()

    transcript_path = args.input
    output_txt_path = args.output

    try:
        if not os.path.exists(transcript_path):
            emit("error", 0, f"Transcript file not found: {transcript_path}")
            sys.exit(1)

        emit("running", 25, "Reading clip timestamps from transcript JSON...")
        with open(transcript_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        ai_clip = data.get("ai_clip") or {}
        if "start" not in ai_clip or "end" not in ai_clip:
            emit("error", 0, "Missing 'ai_clip.start' or 'ai_clip.end' in transcript JSON.")
            sys.exit(1)

        start_time = float(ai_clip["start"])
        end_time = float(ai_clip["end"])
        duration = round(end_time - start_time, 2)

        if duration <= 0:
            emit("error", 0, "Invalid clip duration: 'ai_clip.end' must be greater than 'ai_clip.start'.")
            sys.exit(1)

        emit("running", 65, f"Building filter complex (clip: {start_time}s to {end_time}s, duration: {duration}s)...")
        filter_complex = assemble_filter_complex(
            clip_duration=duration,
            captions_ass=args.captions,
            overlay_ass=args.overlay,
        )

        emit("running", 90, "Saving filter complex to text file...")
        output_dir = os.path.dirname(os.path.abspath(output_txt_path))
        if output_dir:
            os.makedirs(output_dir, exist_ok=True)

        with open(output_txt_path, "w", encoding="utf-8") as f:
            f.write(filter_complex + "\n")

        emit("completed", 100, f"Completed! Saved filter complex to {output_txt_path}")

    except Exception as e:
        emit("error", 0, str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()