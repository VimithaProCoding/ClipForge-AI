import argparse
import json
import os
import subprocess
import sys

STEP_NAME = "Video rendering"


def emit(status: str, progress: int, message: str) -> None:
    """Emit standardized JSON progress logs to stdout for Node.js child_process."""
    payload = {
        "step": STEP_NAME,
        "status": status,
        "progress": progress,
        "message": message,
    }
    print(json.dumps(payload, ensure_ascii=False), flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Render final video using filter_complex.txt and transcript.json")
    parser.add_argument("-i", "--input", required=True, help="Path to source input video (.mp4)")
    parser.add_argument("-t", "--transcript", required=True, help="Path to transcript.json")
    parser.add_argument("-f", "--filter", required=True, help="Path to filter_complex.txt")
    parser.add_argument("-o", "--output", required=True, help="Path to output rendered video (.mp4)")
    args = parser.parse_args()

    input_video = args.input
    transcript_json = args.transcript
    filter_txt = args.filter
    output_video = args.output

    try:
        if not os.path.exists(input_video):
            emit("error", 0, f"Input video not found: {input_video}")
            sys.exit(1)

        if not os.path.exists(transcript_json):
            emit("error", 0, f"Transcript JSON not found: {transcript_json}")
            sys.exit(1)

        if not os.path.exists(filter_txt):
            emit("error", 0, f"Filter TXT file not found: {filter_txt}")
            sys.exit(1)

        emit("running", 15, "Reading clip timestamps from transcript JSON...")
        with open(transcript_json, "r", encoding="utf-8") as f:
            t_data = json.load(f)

        ai_clip = t_data.get("ai_clip") or {}
        if "start" not in ai_clip or "end" not in ai_clip:
            emit("error", 0, "Missing 'ai_clip.start' or 'ai_clip.end' in transcript JSON.")
            sys.exit(1)

        start_time = float(ai_clip["start"])
        end_time = float(ai_clip["end"])
        duration = round(end_time - start_time, 2)

        if duration <= 0:
            emit("error", 0, "Invalid clip duration: 'ai_clip.end' must be greater than 'ai_clip.start'.")
            sys.exit(1)

        emit("running", 35, "Loading filter complex graph from text file...")
        with open(filter_txt, "r", encoding="utf-8") as f:
            filter_complex = f.read().strip()

        if not filter_complex:
            emit("error", 0, f"Filter TXT file is empty: {filter_txt}")
            sys.exit(1)

        output_dir = os.path.dirname(os.path.abspath(output_video))
        if output_dir:
            os.makedirs(output_dir, exist_ok=True)

        emit("running", 60, f"Rendering video clip ({start_time}s to {end_time}s, duration={duration}s)...")
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel", "error",
            "-ss", str(start_time),
            "-t", str(duration),
            "-i", input_video,
            "-filter_complex", filter_complex,
            "-map", "[v]",
            "-map", "0:a?",
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "23",
            "-c:a", "aac",
            "-b:a", "128k",
            output_video,
        ]

        subprocess.run(cmd, check=True)

        emit("completed", 100, f"Completed! Rendered video saved to {os.path.abspath(output_video)}")

    except subprocess.CalledProcessError as e:
        detail = e.stderr.decode("utf-8", errors="replace").strip() if e.stderr else str(e)
        emit("error", 0, f"FFmpeg rendering failed: {detail}")
        sys.exit(1)
    except Exception as e:
        emit("error", 0, str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()