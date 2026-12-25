import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Download, Sparkles } from 'lucide-react';
import { getJob, downloadJobBlob} from '../services/jobs.api';
import type { JobDetail } from '../services/jobs.api';
import { getJobCover } from '../services/jobCoverStore';
import './JobDetailPage.css';

interface PipelineStep {
  id: number;
  key: string;
  label: string;
  progress: number;
  message: string;
}

export const PIPELINE_STEPS: PipelineStep[] = [
  { id: 1, key: 'transcribe', label: 'Transcribe', progress: 10, message: 'Transcribing audio...' },
  { id: 2, key: 'clip', label: 'Clip AI', progress: 25, message: 'Selecting best clip...' },
  { id: 3, key: 'music', label: 'Music AI', progress: 40, message: 'Selecting background music...' },
  { id: 4, key: 'captions', label: 'ASS Captions', progress: 55, message: 'Generating captions & overlays...' },
  { id: 5, key: 'filter', label: 'FFmpeg Graph', progress: 70, message: 'Building filter graph...' },
  { id: 6, key: 'render', label: 'Render', progress: 85, message: 'Rendering video...' },
  { id: 7, key: 'apply-music', label: 'Apply Music', progress: 95, message: 'Applying music...' },
  { id: 8, key: 'complete', label: 'Done', progress: 100, message: 'Completed successfully' },
];

interface JobDetailPageProps {
  jobId: string;
  onBackToProjects: () => void;
}

const getStepIndexFromProgress = (progress: number): number => {
  if (progress >= 100) return PIPELINE_STEPS.length - 1;
  for (let i = PIPELINE_STEPS.length - 1; i >= 0; i--) {
    if (progress >= PIPELINE_STEPS[i].progress) return i;
  }
  return 0;
};

const JobDetailPage: React.FC<JobDetailPageProps> = ({ jobId, onBackToProjects }) => {
  const [job, setJob] = useState<JobDetail | null>(null);
  const [coverFrame] = useState<string | null>(() => getJobCover(jobId));
  const [errorStepIndex, setErrorStepIndex] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState('Starting job...');
  const [isRetrying, setIsRetrying] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const lastProgressRef = useRef(0);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const pollOnce = async () => {
      try {
        const detail = await getJob(jobId);
        if (cancelled) return;

        setJob(detail);
        lastProgressRef.current = detail.progress;

        if (detail.status === 'failed') {
          const failIdx = getStepIndexFromProgress(detail.progress);
          setErrorStepIndex(failIdx);
          setIsRetrying(false);
          setStatusLabel(detail.error || `Failed at step ${failIdx + 1}`);
          return;
        }

        if (detail.status === 'completed') {
          setErrorStepIndex(null);
          setIsRetrying(false);
          setStatusLabel('Completed successfully');
          if (pollRef.current !== null) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
          }
          return;
        }

        // Recovered from previous error -> retrying
        if (errorStepIndex !== null) {
          setErrorStepIndex(null);
          setIsRetrying(true);
          setStatusLabel('Retrying from server...');
        } else {
          setIsRetrying(false);
          const idx = getStepIndexFromProgress(detail.progress);
          setStatusLabel(PIPELINE_STEPS[idx]?.message || 'Processing...');
        }
      } catch (err) {
        if (cancelled) return;
        const failIdx = getStepIndexFromProgress(lastProgressRef.current);
        setErrorStepIndex(failIdx);
        setIsRetrying(true);
        const msg = err instanceof Error ? err.message : 'Connection error';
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
  const isCompleted = job?.status === 'completed';
  const isProcessing = !isCompleted && errorStepIndex === null && job?.status !== 'failed';
  const activeStepIndex = getStepIndexFromProgress(progress);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await downloadJobBlob(jobId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `clipforge_${jobId.slice(0, 8)}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setDownloading(false);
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
        <nav className="fp-stepper" aria-label="Pipeline progress">
          {PIPELINE_STEPS.map((step, idx) => {
            const isError = errorStepIndex === idx;
            const isDone =
              !isError &&
              (isCompleted ||
                (errorStepIndex !== null && idx < errorStepIndex) ||
                (errorStepIndex === null && activeStepIndex > idx));
            const isCurrent = !isError && isProcessing && activeStepIndex === idx;
            const connectorFilled =
              errorStepIndex !== null ? idx < errorStepIndex : isCompleted || activeStepIndex > idx;

            return (
              <React.Fragment key={step.key}>
                <div
                  className={[
                    'fp-node-wrap',
                    isDone ? 'is-done' : '',
                    isCurrent ? 'is-current' : '',
                    isError ? 'is-error' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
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
                    className={`fp-connector ${connectorFilled ? 'is-filled' : ''}`}
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div
          className={[
            'fp-stage',
            isProcessing ? 'is-generating' : '',
            isCompleted ? 'is-completed' : '',
            errorStepIndex !== null ? 'is-error' : '',
          ]
            .filter(Boolean)
            .join(' ')}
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
                style={{ '--fill-height': `${Math.max(progress, 12)}%` } as React.CSSProperties}
              >
                <div className="fp-wave fp-wave--back" />
                <div className="fp-wave fp-wave--front" />
              </div>
              <div className="fp-shimmer-mesh" />
            </div>
          )}

          {isCompleted && (
            <button
              type="button"
              className="fp-download-icon-btn"
              onClick={() => void handleDownload()}
              disabled={downloading}
              aria-label="Download output video"
              title="Download"
            >
              <Download size={18} strokeWidth={2.2} />
            </button>
          )}

          <div className="fp-stage-footer">
            <span
              className={
                errorStepIndex !== null
                  ? 'fp-error-msg'
                  : isProcessing || isRetrying
                    ? 'pending-msg'
                    : 'fp-status-msg'
              }
            >
              {statusLabel}
            </span>
            <span className="fp-pct-label">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobDetailPage;