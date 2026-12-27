import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Download,
  Film,
  Music,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  getJob,
  downloadJobBlob,
  type JobDetail,
  type JobDownloadVariant,
} from "../services/jobs.api";
import { getJobCover } from "../services/jobCoverStore";
import "./JobDetailPage.css";

interface PipelineStep {
  id: number;
  key: string;
  label: string;
  progress: number;
  message: string;
}

export const PIPELINE_STEPS: PipelineStep[] = [
  { id: 1, key: "transcribe", label: "Transcribe", progress: 10, message: "Transcribing audio..." },
  { id: 2, key: "clip", label: "Clip AI", progress: 25, message: "Selecting best clip..." },
  { id: 3, key: "music", label: "Music AI", progress: 40, message: "Selecting background music..." },
  { id: 4, key: "captions", label: "ASS Captions", progress: 55, message: "Generating captions & overlays..." },
  { id: 5, key: "filter", label: "FFmpeg Graph", progress: 70, message: "Building filter graph..." },
  { id: 6, key: "render", label: "Render", progress: 85, message: "Rendering video..." },
  { id: 7, key: "apply-music", label: "Apply Music", progress: 95, message: "Applying music..." },
  { id: 8, key: "complete", label: "Done", progress: 100, message: "Your clips are ready" },
];

interface JobDetailPageProps {
  jobId: string;
  onBackToProjects: () => void;
}

interface OutputCardSpec {
  key: string;
  variant: JobDownloadVariant;
  title: string;
  badge: string;
  subtitle: string;
  highlights: string[];
  fileName: string;
  path: string;
  icon: "film" | "music";
}

const getStepIndexFromProgress = (progress: number): number => {
  if (progress >= 100) return PIPELINE_STEPS.length - 1;
  for (let i = PIPELINE_STEPS.length - 1; i >= 0; i--) {
    if (progress >= PIPELINE_STEPS[i].progress) return i;
  }
  return 0;
};

const basenameFromPath = (value: string): string => {
  const parts = value.split(/[/\\]/);
  return parts[parts.length - 1] || value;
};

const JobDetailPage: React.FC<JobDetailPageProps> = ({ jobId, onBackToProjects }) => {
  const [job, setJob] = useState<JobDetail | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [coverFrame] = useState<string | null>(() => getJobCover(jobId));
  const [errorStepIndex, setErrorStepIndex] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState("Starting job...");
  const [isRetrying, setIsRetrying] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [isSwapping, setIsSwapping] = useState(false);
  const [swapTargetIndex, setSwapTargetIndex] = useState<number | null>(null);
  const [detailTick, setDetailTick] = useState(0);

  const lastProgressRef = useRef(0);
  const pollRef = useRef<number | null>(null);
  const swapTimerRef = useRef<number | null>(null);

  const [coverRevealed, setCoverRevealed] = useState(true);
  const revealTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setJob(null);
    setIsInitialLoading(true);
    setErrorStepIndex(null);
    setStatusLabel("Starting job...");
    setActiveCardIndex(0);
    setIsSwapping(false);
    setSwapTargetIndex(null);
    lastProgressRef.current = 0;

    let cancelled = false;

    const pollOnce = async () => {
      try {
        const detail = await getJob(jobId);
        if (cancelled) return;

        setJob(detail);
        setIsInitialLoading(false);
        lastProgressRef.current = detail.progress;

        if (detail.status === "failed") {
          const failIdx = getStepIndexFromProgress(detail.progress);
          setErrorStepIndex(failIdx);
          setIsRetrying(false);
          setStatusLabel(detail.error || `Failed at step ${failIdx + 1}`);
          return;
        }

        if (detail.status === "completed") {
          setErrorStepIndex(null);
          setIsRetrying(false);
          setStatusLabel("Your clips are ready");
          if (pollRef.current !== null) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
          }
          return;
        }

        if (errorStepIndex !== null) {
          setErrorStepIndex(null);
          setIsRetrying(true);
          setStatusLabel("Retrying from server...");
        } else {
          setIsRetrying(false);
          const idx = getStepIndexFromProgress(detail.progress);
          setStatusLabel(detail.message || PIPELINE_STEPS[idx]?.message || "Processing...");
        }
      } catch (err) {
        if (cancelled) return;
        setIsInitialLoading(false);
        const failIdx = getStepIndexFromProgress(lastProgressRef.current);
        setErrorStepIndex(failIdx);
        setIsRetrying(true);
        const msg = err instanceof Error ? err.message : "Connection error";
        setStatusLabel(`Error at (${failIdx + 1}) • Retrying in 5s... (${msg})`);
      }
    };

    void pollOnce();
    pollRef.current = window.setInterval(() => {
      void pollOnce();
    }, 5000);

    return () => {
      cancelled = true;
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [jobId]);

  const progress = job?.progress ?? 0;
  const isCompleted = job?.status === "completed";
  const isFailed = job?.status === "failed" || errorStepIndex !== null;
  const isProcessing = !isCompleted && !isFailed;
  const activeStepIndex = getStepIndexFromProgress(progress);

  const outputCards = useMemo<OutputCardSpec[]>(() => {
    if (!job || !isCompleted) return [];

    const hasMain = Boolean(job.outputFile && job.outputFile.trim());
    const hasMusic = Boolean(job.musicOutput && job.musicOutput.trim());
    const cards: OutputCardSpec[] = [];

    const clipHighlights = [
      "AI selected the strongest hook timestamps from your video",
      "Synced .ass captions with blurred 9:16 vertical framing",
      "Clean export with no watermarks and subtle zoom pulses",
    ];

    if (hasMain && job.outputFile) {
      cards.push({
        key: "main",
        variant: "main",
        title: "Final 9:16 Clip",
        badge: "PRIMARY",
        subtitle: "AI selected timestamps, captions, and no watermarks.",
        highlights: clipHighlights,
        fileName: basenameFromPath(job.outputFile),
        path: job.outputFile,
        icon: "film",
      });
    }

    if (hasMusic && job.musicOutput) {
      cards.push({
        key: "music",
        variant: "music",
        title: hasMain ? "Music Ducking Cut" : "Music Version",
        badge: hasMain ? "ALT AUDIO" : "MUSIC",
        subtitle:
          "Includes all clip details plus original YT music with fade-in and fade-out ducking.",
        highlights: [
          ...clipHighlights,
          "Original YT music track matched to the clip mood",
          "Smooth fade-in and fade-out with voice-safe ducking",
        ],
        fileName: basenameFromPath(job.musicOutput),
        path: job.musicOutput,
        icon: "music",
      });
    }

    return cards;
  }, [job, isCompleted]);

  useEffect(() => {
    if (activeCardIndex >= outputCards.length && outputCards.length > 0) {
      setActiveCardIndex(0);
    }
  }, [activeCardIndex, outputCards.length]);

  const hasDualCards = outputCards.length >= 2;
  const currentCard = outputCards[activeCardIndex] ?? outputCards[0] ?? null;
  const nextIndex = hasDualCards ? (activeCardIndex + 1) % outputCards.length : 0;
  const backCard = hasDualCards ? outputCards[nextIndex] : null;
  const displayedDetailCard =
    isSwapping && swapTargetIndex !== null
      ? outputCards[swapTargetIndex] ?? currentCard
      : currentCard;

  const handleCycleNext = () => {
    if (!hasDualCards || isSwapping) return;

    setCoverRevealed(false);
    setSwapTargetIndex(nextIndex);
    setIsSwapping(true);
    setDetailTick((t) => t + 1);

    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
    }
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
    }

    swapTimerRef.current = window.setTimeout(() => {
      setActiveCardIndex(nextIndex);
      setSwapTargetIndex(null);
      setIsSwapping(false);

      revealTimerRef.current = window.setTimeout(() => {
        setCoverRevealed(true);
      }, 60);
    }, 580);
  };

  const handleDownload = async (spec: OutputCardSpec) => {
    if (downloadingKey) return;
    setDownloadingKey(spec.key);
    try {
      const blob = await downloadJobBlob(jobId, spec.variant);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = spec.fileName || `clipforge_${jobId.slice(0, 8)}_${spec.key}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <div className="fp-shell">
      <div className="fp-top-row">
        <button type="button" className="fp-see-all-btn" onClick={onBackToProjects}>
          <ArrowLeft size={15} />
          <span>Back to projects</span>
        </button>
      </div>

      <div className="fp-card">
        {isInitialLoading && !job ? (
          <div className="fp-skeleton" aria-busy="true" aria-label="Loading job details">
            <div className="fp-skel-bar" />
            <div className="fp-skel-stepper">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="fp-skel-node" />
              ))}
            </div>
            <div className="fp-skel-stage" />
          </div>
        ) : (
          <>
            <div className="fp-external-status">
              <div className="fp-external-status-left">
                {isRetrying && <RefreshCw size={15} className="fp-spin" />}
                <span
                  className={
                    errorStepIndex !== null
                      ? "fp-error-msg"
                      : isProcessing || isRetrying
                        ? "pending-msg"
                        : "fp-status-msg"
                  }
                >
                  {statusLabel}
                </span>
              </div>
              <span className="fp-pct-label">{progress}%</span>
            </div>

            {!isCompleted && (
              <nav className="fp-stepper" aria-label="Pipeline progress">
                {PIPELINE_STEPS.map((step, idx) => {
                  const isError = errorStepIndex === idx;
                  const isDone =
                    !isError &&
                    ((errorStepIndex !== null && idx < errorStepIndex) ||
                      (errorStepIndex === null && activeStepIndex > idx));
                  const isCurrent = !isError && isProcessing && activeStepIndex === idx;
                  const connectorFilled =
                    errorStepIndex !== null ? idx < errorStepIndex : activeStepIndex > idx;

                  return (
                    <React.Fragment key={step.key}>
                      <div
                        className={[
                          "fp-node-wrap",
                          isDone ? "is-done" : "",
                          isCurrent ? "is-current" : "",
                          isError ? "is-error" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        title={`${step.label} (${step.progress}%)`}
                      >
                        <div className="fp-node">
                          {isDone ? <Check size={14} strokeWidth={2.75} /> : step.id}
                        </div>
                        <span className="fp-node-label">{step.label}</span>
                        <span className="fp-node-pct">{step.progress}%</span>
                      </div>

                      {idx < PIPELINE_STEPS.length - 1 && (
                        <div
                          className={`fp-connector ${connectorFilled ? "is-filled" : ""}`}
                          aria-hidden="true"
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </nav>
            )}

            {!isCompleted ? (
              <div
                className={[
                  "fp-stage",
                  isProcessing ? "is-generating" : "",
                  errorStepIndex !== null ? "is-error" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {coverFrame ? (
                  <img src={coverFrame} alt="Video cover frame" className="fp-cover-img" />
                ) : (
                  <div className="fp-placeholder">
                    <Sparkles size={26} className="fp-placeholder-icon" />
                    <p>Job #{jobId.slice(0, 8)}</p>
                  </div>
                )}

                {isProcessing && (
                  <div className="fp-liquid-overlay" aria-hidden="true">
                    <div
                      className="fp-liquid-fill"
                      style={{ "--fill-height": `${Math.max(progress, 12)}%` } as React.CSSProperties}
                    >
                      <div className="fp-wave fp-wave--back" />
                      <div className="fp-wave fp-wave--front" />
                    </div>
                    <div className="fp-shimmer-mesh" />
                  </div>
                )}
              </div>
            ) : (
              currentCard &&
              displayedDetailCard && (
                <section className="fp-completed-layout" aria-label="Completed clips">
                  <div className="fp-deck-col">
                    <div className={`fp-deck-3d ${hasDualCards ? "is-dual" : "is-single"}`}>
                      {hasDualCards && (
                        <div
                          className={`fp-3d-card ${isSwapping ? "is-leaving" : "is-back"}`}
                          aria-hidden="true"
                        />
                      )}

                      <article className="fp-3d-card is-front">
                        <div className="fp-clip-media-916">
                          {coverFrame ? (
                            <img
                              src={coverFrame}
                              alt={currentCard.title}
                              className={`fp-clip-cover-center ${coverRevealed ? "is-revealed" : ""}`}
                            />
                          ) : (
                            <div className="fp-clip-fallback">
                              <Sparkles size={22} />
                            </div>
                          )}
                          <div className="fp-clip-scrim" />
                          <span className="fp-clip-badge">
                            {currentCard.icon === "music" ? <Music size={12} /> : <Film size={12} />}
                            {currentCard.badge}
                          </span>
                        </div>
                      </article>

                      {hasDualCards && (
                        <button
                          type="button"
                          className="fp-deck-next-btn"
                          onClick={handleCycleNext}
                          disabled={isSwapping}
                          aria-label="Next clip"
                          title="Next clip"
                        >
                          <ChevronRight size={20} strokeWidth={2.5} />
                        </button>
                      )}
                    </div>
                  </div>

                  <aside className="fp-detail-panel" aria-live="polite">
                    <div
                      key={`meta-${displayedDetailCard.key}-${detailTick}`}
                      className="fp-detail-inner fp-detail-swap"
                    >
                      <div className="fp-clip-title-row">
                        <h3 className="fp-clip-title">{displayedDetailCard.title}</h3>
                        <span className="fp-ratio-tag">9:16</span>
                      </div>

                      <p className="fp-clip-sub">{displayedDetailCard.subtitle}</p>

                      <ul className="fp-detail-list">
                        {displayedDetailCard.highlights.map((item) => (
                          <li key={item} className="fp-detail-list-item">
                            <span className="fp-detail-bullet" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="fp-detail-file-box">
                        <span className="fp-detail-file-label">Output file</span>
                        <span className="fp-clip-file" title={displayedDetailCard.path}>
                          {displayedDetailCard.fileName}
                        </span>
                      </div>

                      <div className="fp-detail-actions">
                        <button
                          type="button"
                          className="fp-clip-dl-btn"
                          onClick={() => void handleDownload(displayedDetailCard)}
                          disabled={downloadingKey === displayedDetailCard.key}
                        >
                          {downloadingKey === displayedDetailCard.key ? (
                            <RefreshCw size={15} className="fp-spin" />
                          ) : (
                            <Download size={15} />
                          )}
                          <span>
                            {downloadingKey === displayedDetailCard.key
                              ? "Saving..."
                              : "Download"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </aside>
                </section>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default JobDetailPage;