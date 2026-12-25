import argparse
import json
import os
import sys

STEP_NAME = "Caption generation"

# custom log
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
    """Convert seconds (e.g. 12.34) to ASS timestamp H:MM:SS.cc."""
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
    """Escape special characters for ASS dialogue text."""
    return text.replace("{", "(").replace("}", ")").strip()


def main() -> None:
    # 1. Parse command-line arguments
    parser = argparse.ArgumentParser(description="Generate ASS Captions from Transcript JSON")
    parser.add_argument("-i", "--input", required=True, help="Path to the input transcript JSON file")
    parser.add_argument("-o", "--output", required=True, help="Path to save the output ASS file")
    args = parser.parse_args()

    input_json_path = args.input
    output_ass_path = args.output

    try:
        # 2. Validate input file
        if not os.path.exists(input_json_path):
            emit("error", 0, f"Transcript file not found: {input_json_path}")
            sys.exit(1)

        # emit("running", 15, "Reading transcript and clip timestamps...")
        with open(input_json_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        ai_clip = data.get("ai_clip")
        if not ai_clip or "start" not in ai_clip or "end" not in ai_clip:
            emit("error", 0, "Missing 'ai_clip.start' or 'ai_clip.end' in transcript JSON.")
            sys.exit(1)

        clip_start = float(ai_clip["start"])
        clip_end = float(ai_clip["end"])
        if clip_end <= clip_start:
            emit("error", 0, "Invalid clip range: 'ai_clip.end' must be greater than 'ai_clip.start'.")
            sys.exit(1)

        # 3. Build ASS header and filter segments within the selected clip range
        # emit("running", 50, "Building ASS subtitle events...")

        ass_header = """[Script Info]
            Title: Auto Shorts Captions
            ScriptType: v4.00+
            PlayResX: 1080
            PlayResY: 1920
            ScaledBorderAndShadow: yes

            [V4+ Styles]
            Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
            Style: Default,Arial,78,&H00FFFFFF,&H0000FFFF,&H00000000,&H80000000,-1,0,0,0,100,100,1,0,1,4,2,2,80,80,260,1

            [Events]
            Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
            """

        events = []
        for seg in data.get("segments", []):
            seg_start = float(seg["start"])
            seg_end = float(seg["end"])

            if seg_end <= clip_start or seg_start >= clip_end:
                continue

            rel_start = max(0.0, seg_start - clip_start)
            rel_end = min(clip_end - clip_start, seg_end - clip_start)

            if rel_end <= rel_start:
                continue

            start_str = sec_to_ass_time(rel_start)
            end_str = sec_to_ass_time(rel_end)
            text_str = escape_ass_text(seg.get("text", ""))

            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{text_str}")

        # 4. Ensure output directory exists and write ASS file
        # emit("running", 88, "Saving ASS captions file...")

        with open(output_ass_path, "w", encoding="utf-8") as f:
            f.write(ass_header + "\n".join(events) + ("\n" if events else ""))

        emit("completed", 100, f"Completed! Created {len(events)} subtitle lines.")

    except Exception as e:
        emit("error", 0, str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()