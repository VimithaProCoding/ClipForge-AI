import os
import random

MAX_ZOOM = 1.08
PULSE_INTERVAL = 9.0
PULSE_DURATION = 1.4
PAN_SHIFT_PX = 28
DIRECTIONS = ["up", "down", "left", "right"]

VIGNETTE_FADE_END = 5.0


def escape_ffmpeg_ass_path(file_path: str) -> str:
    """Escape file path safely for FFmpeg 'ass' filter across platforms."""
    abs_path = os.path.abspath(file_path).replace("\\", "/")
    abs_path = abs_path.replace(":", "\\:")
    abs_path = abs_path.replace("'", "\\'")
    return abs_path




def build_9x16_blur_filter(in_label: str = "0:v", out_label: str = "v_9x16") -> str:
    """Build 1080x1920 vertical filter with blurred background and centered foreground."""
    return (
        f"[{in_label}]scale=1080:1920:force_original_aspect_ratio=increase,"
        f"crop=1080:1920,boxblur=20:5[bg];"
        f"[{in_label}]scale=1080:-2:force_original_aspect_ratio=decrease[fg];"
        f"[bg][fg]overlay=(W-w)/2:(H-h)/2[{out_label}]"
    )


def build_zoom_pulse_filter(
    in_label: str,
    out_label: str = "v_zoom",
    clip_duration: float = 60.0,
) -> str:
    """Build smooth periodic zoom-and-pan filter for a 1080x1920 vertical video."""
    pulses = []
    t_center = PULSE_INTERVAL
    last_direction = None

    limit_t = max(float(clip_duration), PULSE_INTERVAL)
    while t_center < limit_t:
        available_dirs = [d for d in DIRECTIONS if d != last_direction]
        direction = random.choice(available_dirs)
        last_direction = direction

        start_t = round(max(0.0, t_center - PULSE_DURATION / 2), 2)
        end_t = round(t_center + PULSE_DURATION / 2, 2)
        pulses.append((start_t, end_t, direction))
        t_center += PULSE_INTERVAL

    z_terms = []
    dx_terms = []
    dy_terms = []

    for s, e, d in pulses:
        dur = round(e - s, 3)
        bell = f"pow(sin(PI*(t-{s})/{dur}),2)"
        in_win = f"between(t,{s},{e})"

        z_terms.append(f"if({in_win}, ({MAX_ZOOM}-1.0)*{bell}, 0)")

        if d == "up":
            dy_terms.append(f"if({in_win}, -{PAN_SHIFT_PX}*{bell}, 0)")
        elif d == "down":
            dy_terms.append(f"if({in_win}, {PAN_SHIFT_PX}*{bell}, 0)")
        elif d == "left":
            dx_terms.append(f"if({in_win}, -{PAN_SHIFT_PX}*{bell}, 0)")
        elif d == "right":
            dx_terms.append(f"if({in_win}, {PAN_SHIFT_PX}*{bell}, 0)")

    zoom_expr = "1.0+" + "+".join(z_terms) if z_terms else "1.0"
    dx_expr = "+".join(dx_terms) if dx_terms else "0"
    dy_expr = "+".join(dy_terms) if dy_terms else "0"

    scaled_w_expr = f"round(1080*({zoom_expr})/2)*2"
    scaled_h_expr = f"round(1920*({zoom_expr})/2)*2"

    raw_x = f"(({scaled_w_expr})-1080)/2+({dx_expr})"
    raw_y = f"(({scaled_h_expr})-1920)/2+({dy_expr})"

    x_expr = f"max(0,min(({scaled_w_expr})-1080,{raw_x}))"
    y_expr = f"max(0,min(({scaled_h_expr})-1920,{raw_y}))"

    return (
        f"[{in_label}]scale=w='{scaled_w_expr}':h='{scaled_h_expr}':flags=lanczos:eval=frame,"
        f"crop=w=1080:h=1920:x='{x_expr}':y='{y_expr}':exact=1[{out_label}]"
    )


def build_vignette_filter(
    in_label: str,
    out_label: str = "v_vig",
    fade_end: float = VIGNETTE_FADE_END,
) -> str:
    """Build smooth time-varying vignette filter that eases out after fade_end seconds."""
    angle_expr = f"if(lt(t,{fade_end}), (PI/3)*(1 - 0.65*(t/{fade_end})), PI/9)"
    return f"[{in_label}]vignette=angle='{angle_expr}':eval=frame[{out_label}]"


def build_ass_burn_filter(
    in_label: str,
    out_label: str = "v",
    captions_ass: str | None = None,
    overlay_ass: str | None = None,
) -> str:
    """Chain captions ASS first, then hook overlay ASS, ending with yuv420p."""
    chain_filters: list[str] = []

    # 1. Burn captions ASS first
    if captions_ass:
        if not os.path.exists(captions_ass):
            raise FileNotFoundError(f"Captions ASS file not found: {captions_ass}")
        escaped_captions = escape_ffmpeg_ass_path(captions_ass)
        chain_filters.append(f"ass='{escaped_captions}'")

    # 2. Burn hook overlay ASS second
    if overlay_ass:
        if not os.path.exists(overlay_ass):
            raise FileNotFoundError(f"Overlay ASS file not found: {overlay_ass}")
        escaped_overlay = escape_ffmpeg_ass_path(overlay_ass)
        chain_filters.append(f"ass='{escaped_overlay}'")

    # 3. Ensure standard output pixel format
    chain_filters.append("format=yuv420p")

    return f"[{in_label}]{','.join(chain_filters)}[{out_label}]"
