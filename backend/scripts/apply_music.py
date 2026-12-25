import argparse
import json
import os
import subprocess
import sys

STEP_NAME = "Background music mixing"

MUSIC_DIR = os.path.join("assets", "music")
MIN_VOLUME = 0.06
MAX_VOLUME = 0.18
DEFAULT_VOLUME = 0.12

SHADE_IN = 5.0
SHADE_OUT = 1.8


def emit(status: str, progress: int, message: str) -> None:
    """Emit standardized JSON progress logs to stdout for Node.js child_process."""
    payload = {
        "step": STEP_NAME,
        "status": status,
        "progress": progress,
        "message": message,
    }
    print(json.dumps(payload, ensure_ascii=False), flush=True)


def get_media_duration(file_path: str) -> float:
    """Detect exact media duration in seconds using ffprobe."""
    cmd = [
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        file_path,
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(result.stdout.strip())


def has_audio_stream(file_path: str) -> bool:
    """Check whether the input media contains at least one audio stream."""
    cmd = [
        "ffprobe",
        "-v", "error",
        "-select_streams", "a",
        "-show_entries", "stream=index",
        "-of", "csv=p=0",
        file_path,
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return bool(result.stdout.strip())


def clamp_volume(raw_volume: object) -> float:
    """Clamp music volume strictly within [MIN_VOLUME, MAX_VOLUME]."""
    try:
        val = float(raw_volume)
    except (TypeError, ValueError):
        val = DEFAULT_VOLUME
    return max(MIN_VOLUME, min(MAX_VOLUME, val))


def main() -> None:
    parser = argparse.ArgumentParser(description="Apply background music to a rendered video")
    parser.add_argument("-i", "--input", required=True, help="Path to input video (.mp4)")
    parser.add_argument("-t", "--transcript", required=True, help="Path to transcript.json")
    parser.add_argument("-o", "--output", required=True, help="Path to output video (.mp4)")
    parser.add_argument(
        "--mode",
        choices=["replace", "duplicate"],
        default="duplicate",
        help="Output mode: 'replace' saves to output and deletes input video, 'duplicate' keeps both (default: duplicate)",
    )
    args = parser.parse_args()

    input_video = args.input
    transcript_json = args.transcript
    output_video = args.output
    mode = args.mode

    try:
        if not os.path.exists(input_video):
            emit("error", 0, f"Input video not found: {input_video}")
            sys.exit(1)

        if not os.path.exists(transcript_json):
            emit("error", 0, f"Transcript JSON not found: {transcript_json}")
            sys.exit(1)

        if mode == "replace" and os.path.abspath(input_video) == os.path.abspath(output_video):
            emit("error", 0, "For '--mode replace', '--output' must be a different path from '--input'.")
            sys.exit(1)

        emit("running", 15, "Reading music configuration from transcript JSON...")
        with open(transcript_json, "r", encoding="utf-8") as f:
            t_data = json.load(f)

        ai_clip = t_data.get("ai_clip") or {}
        music_name = ai_clip.get("music")
        if not music_name or not str(music_name).strip():
            emit("error", 0, "Missing 'ai_clip.music' in transcript JSON.")
            sys.exit(1)

        music_path = os.path.join(MUSIC_DIR, str(music_name).strip())
        if not os.path.exists(music_path):
            emit("error", 0, f"Music file not found: {music_path}")
            sys.exit(1)

        music_volume = clamp_volume(ai_clip.get("music_volume", DEFAULT_VOLUME))

        emit("running", 35, "Inspecting video duration and audio tracks...")
        duration = get_media_duration(input_video)
        video_has_audio = has_audio_stream(input_video)

        shade_in_sec = max(0.0, float(SHADE_IN))
        shade_out_sec = max(0.0, float(SHADE_OUT))

        fade_in_dur = min(shade_in_sec, duration / 2) if shade_in_sec > 0.0 else 0.0
        fade_out_dur = min(shade_out_sec, duration / 2) if shade_out_sec > 0.0 else 0.0
        fade_out_start = max(0.0, duration - fade_out_dur)

        # Build music chain: loop -> trim -> reset PTS -> volume -> optional SHADE_IN / SHADE_OUT
        bg_filters: list[str] = [
            "aloop=loop=-1:size=2147483647",
            f"atrim=0:{duration:.3f}",
            "asetpts=PTS-STARTPTS",
            f"volume={music_volume:.4f}",
        ]

        if fade_in_dur > 0.0:
            bg_filters.append(f"afade=t=in:st=0:d={fade_in_dur:.3f}")
        if fade_out_dur > 0.0:
            bg_filters.append(f"afade=t=out:st={fade_out_start:.3f}:d={fade_out_dur:.3f}")

        music_chain = f"[1:a]{','.join(bg_filters)}[bg]"

        if video_has_audio:
            filter_complex = (
                f"[0:a]asplit=2[voice_main][voice_sc];"
                f"{music_chain};"
                f"[bg][voice_sc]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=250:makeup=1[ducked_bg];"
                f"[voice_main][ducked_bg]amix=inputs=2:duration=first:dropout_transition=2[aout]"
            )
        else:
            filter_complex = f"{music_chain};[bg]anull[aout]"

        output_dir = os.path.dirname(os.path.abspath(output_video))
        if output_dir:
            os.makedirs(output_dir, exist_ok=True)

        emit("running", 65, f"Mixing background music (mode={mode}, vol={music_volume:.2f})...")
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel", "error",
            "-i", input_video,
            "-i", music_path,
            "-filter_complex", filter_complex,
            "-map", "0:v",
            "-map", "[aout]",
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            output_video,
        ]

        subprocess.run(cmd, check=True)

        if mode == "replace":
            emit("running", 92, "Removing original input video...")
            os.remove(input_video)

        emit("completed", 100, f"Completed ({mode})! Saved to {os.path.abspath(output_video)}")

    except Exception as e:
        emit("error", 0, str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()