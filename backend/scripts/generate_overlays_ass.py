import argparse
import json
import os
import sys

STEP_NAME = "Overlay generation"

HOOK_START = 0.2
HOOK_END = 4.8
FADE_IN_MS = 280
FADE_OUT_MS = 350


def emit(status: str, progress: int, message: str) -> None:
    """Emit standardized JSON progress logs to stdout for Node.js child_process."""
    payload = {
        "step": STEP_NAME,
        "status": status,
        "progress": progress,
        "message": message,
    }
    print(json.dumps(payload, ensure_ascii=False), flush=True)


def sec_to_ass_time(seconds: float) -> str:
    """Convert seconds (e.g. 4.8) to ASS timestamp H:MM:SS.cc."""
    if seconds < 0:
        seconds = 0.0
    total_cs = int(round(seconds * 100))
    cs = total_cs % 100
    total_sec = total_cs // 100
    s = total_sec % 60
    total_min = total_sec // 60
    m = total_min % 60
    h = total_min // 60
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def escape_ass_text(text: str) -> str:
    """Escape curly braces and whitespace for ASS dialogue text."""
    return text.replace("{", "(").replace("}", ")").strip()


def main() -> None:
    # 1. Parse command-line arguments
    parser = argparse.ArgumentParser(description="Generate ASS Hook Overlay from Transcript JSON")
    parser.add_argument("-i", "--input", required=True, help="Path to the input transcript JSON file")
    parser.add_argument("-o", "--output", required=True, help="Path to save the output ASS file")
    args = parser.parse_args()

    input_json_path = args.input
    output_ass_path = args.output

    try:
        # 2. Validate input transcript JSON file
        if not os.path.exists(input_json_path):
            emit("error", 0, f"Transcript file not found: {input_json_path}")
            sys.exit(1)

        # emit("running", 20, "Reading transcript and hook title...")
        with open(input_json_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        ai_clip = data.get("ai_clip") or {}
        hook_title = (ai_clip.get("hook_title") or ai_clip.get("hook_text") or "").strip()
        if not hook_title:
            emit("error", 0, "Missing 'ai_clip.hook_title' in transcript JSON.")
            sys.exit(1)

        # 3. Build ASS hook overlay content
        # emit("running", 60, "Building ASS hook overlay...")
        clean_hook = escape_ass_text(hook_title)
        start_str = sec_to_ass_time(HOOK_START)
        end_str = sec_to_ass_time(HOOK_END)

        ass_content = (
            "[Script Info]\n"
            "Title: Hook Title Overlay\n"
            "ScriptType: v4.00+\n"
            "PlayResX: 1080\n"
            "PlayResY: 1920\n"
            "ScaledBorderAndShadow: yes\n\n"
            "[V4+ Styles]\n"
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
            "Style: HookStyle,Arial,54,&H00FFFFFF,&H0000FFFF,&H00111111,&HE6141418,-1,0,0,0,100,100,1,0,3,18,0,8,70,70,430,1\n\n"
            "[Events]\n"
            "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
            f"Dialogue: 1,{start_str},{end_str},HookStyle,,0,0,0,,"
            f"{{\\fad({FADE_IN_MS},{FADE_OUT_MS})\\move(540,400,540,455,0,260)}}{clean_hook}\n"
        )

        # 4. Ensure output directory exists and save ASS file
        # emit("running", 90, "Saving hook overlay ASS file...")
        output_dir = os.path.dirname(os.path.abspath(output_ass_path))
        if output_dir:
            os.makedirs(output_dir, exist_ok=True)

        with open(output_ass_path, "w", encoding="utf-8") as f:
            f.write(ass_content)

        emit("completed", 100, "Completed! Hook overlay ASS generated.")

    except Exception as e:
        emit("error", 0, str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()