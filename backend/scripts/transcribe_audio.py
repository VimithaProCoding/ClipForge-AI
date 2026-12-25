import argparse
import json
import os
import sys
import time
from faster_whisper import WhisperModel

STEP_NAME = "Transcription process"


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
    # 1. Parse command-line arguments
    parser = argparse.ArgumentParser(description="Faster Whisper Transcription Tool")
    parser.add_argument("-i", "--input", required=True, help="Path to the input video file")
    parser.add_argument("-o", "--output", required=True, help="Path to save the output JSON file")
    args = parser.parse_args()

    video_path = args.input
    output_json_path = args.output

    try:
        # 2. Validate input file before loading the model
        if not os.path.exists(video_path):
            emit("error", 0, f"Video file not found: {video_path}")
            sys.exit(1)

        # 3. Load Whisper model
        emit("running", 8, "Loading Whisper transcription model...")
        model = WhisperModel("base", device="cpu", compute_type="int8")

        # 4. Start transcription
        emit("running", 45, "Transcribing audio and extracting word timestamps...")
        start_time = time.time()
        segments, info = model.transcribe(video_path, beam_size=5, word_timestamps=True)

        total_duration = round(info.duration, 2) if info.duration else 0.0

        transcript_data = {
            "video_file": video_path,
            "language": info.language,
            "language_probability": round(info.language_probability, 2),
            "duration": total_duration,
            "segments": [],
        }

        # 5. Process segments and emit milestone progress updates (25% -> 85%)
        for idx, segment in enumerate(segments):
            words_list = []
            if segment.words:
                for w in segment.words:
                    words_list.append({
                        "word": w.word.strip(),
                        "start": round(w.start, 2),
                        "end": round(w.end, 2),
                    })

            seg_dict = {
                "id": idx,
                "start": round(segment.start, 2),
                "end": round(segment.end, 2),
                "text": segment.text.strip(),
                "words": words_list,
            }
            transcript_data["segments"].append(seg_dict)

        emit("running", 85, f"Transcribing speech...")

        # 6. Ensure output directory exists and save transcript JSON
        emit("running", 92, "Saving transcript JSON...")
        output_dir = os.path.dirname(os.path.abspath(output_json_path))
        if output_dir:
            os.makedirs(output_dir, exist_ok=True)

        with open(output_json_path, "w", encoding="utf-8") as f:
            json.dump(transcript_data, f, ensure_ascii=False, indent=2)

        elapsed_time = round(time.time() - start_time, 2)

        # 7. Emit final completion status
        emit("completed", 100, f"Completed! in {elapsed_time}s.")

    except Exception as e:
        emit("error", 0, str(e))
        sys.exit(1)


if __name__ == "__main__":
    main()