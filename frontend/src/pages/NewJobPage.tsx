import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  Globe,
  ChevronDown,
  Sparkles,
  Bot,
  Music,
  Volume2,
  Layers,
  X,
  Film,
  Check,
} from 'lucide-react';
import { TopNavOnly } from '../layouts/AppLayout';
import { createJob } from '../services/jobs.api';
import { saveJobCover } from '../services/jobCoverStore';
import './NewJobPage.css';

type MusicType = 'With Music' | 'Original Audio' | 'Both versions';

interface VideoMeta {
  file: File;
  name: string;
  coverUrl: string;
  quality: string;
  duration: string;
}

interface NewJobLocationState {
  prefillFile?: File;
}

const LANGUAGE_OPTIONS = ['Auto detect'] as const;
const AI_MODEL_OPTIONS = ['Groq ai'] as const;

const formatDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const getQualityLabel = (height: number): string => {
  if (height >= 2160) return '4K';
  if (height >= 1440) return '1440p';
  if (height >= 1080) return '1080p';
  if (height >= 720) return '720p';
  if (height >= 480) return '480p';
  return height > 0 ? `${height}p` : 'MP4';
};

const isMp4File = (file: File): boolean =>
  file.type === 'video/mp4' || file.name.toLowerCase().endsWith('.mp4');

const extractMp4Metadata = (file: File): Promise<VideoMeta> => {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    let settled = false;
    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
    };

    const finish = (coverUrl: string, quality: string, duration: string) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      cleanup();
      resolve({ file, name: file.name, coverUrl, quality, duration });
    };

    video.onloadedmetadata = () => {
      const quality = getQualityLabel(video.videoHeight || 0);
      const duration = formatDuration(video.duration || 0);
      const seekTime = video.duration > 1 ? 0.2 : 0;

      video.currentTime = seekTime;

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          const vw = video.videoWidth || 320;
          const vh = video.videoHeight || 180;
          canvas.width = vw;
          canvas.height = vh;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, vw, vh);
          }
          const coverUrl = canvas.toDataURL('image/jpeg', 0.82);
          finish(coverUrl, quality, duration);
        } catch {
          finish('', quality, duration);
        }
      };
    };

    video.onerror = () => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      cleanup();
      reject(new Error('Could not read MP4 metadata.'));
    };

    window.setTimeout(() => {
      if (!settled) {
        finish('', 'MP4', '00:00');
      }
    }, 3000);
  });
};

const NewJobPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [videoMeta, setVideoMeta] = useState<VideoMeta | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [videoLanguage, setVideoLanguage] = useState<string>('Auto detect');
  const [isLangOpen, setIsLangOpen] = useState(false);

  const [aiModel, setAiModel] = useState<string>('Groq ai');
  const [isModelOpen, setIsModelOpen] = useState(false);

  const [musicType, setMusicType] = useState<MusicType>('With Music');
  const clipCount = 1;

  const handleVideoFile = useCallback(async (file?: File) => {
    if (!file) return;
    setFileError('');

    if (!isMp4File(file)) {
      setFileError('Only .mp4 video files are supported.');
      return;
    }

    try {
      const meta = await extractMp4Metadata(file);
      setVideoMeta(meta);
    } catch {
      setFileError('Failed to load MP4 preview.');
    }
  }, []);

  useEffect(() => {
    const state = location.state as NewJobLocationState | null;
    const prefillFile = state?.prefillFile;
    if (prefillFile) {
      void handleVideoFile(prefillFile);
    }
  }, [location.state, handleVideoFile]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (langMenuRef.current && !langMenuRef.current.contains(target)) {
        setIsLangOpen(false);
      }
      if (modelMenuRef.current && !modelMenuRef.current.contains(target)) {
        setIsModelOpen(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLangOpen(false);
        setIsModelOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleVideoFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!videoMeta) {
      setFileError('Please drag or select an MP4 file first.');
      return;
    }

    setSubmitting(true);
    setFileError('');

    try {
      const created = await createJob(videoMeta.file, {
        language: videoLanguage,
        aiModel,
        musicType,
        clipCount,
      });

      if (videoMeta.coverUrl && created.id) {
        saveJobCover(created.id, videoMeta.coverUrl);
      }

      navigate(`/jobs/${created.id}`, { replace: true });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Failed to create job.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cf-addjob-shell">
      <TopNavOnly onBrandClick={() => navigate('/jobs')} />

      <div className="cf-addjob-subbar">
        <button
          type="button"
          className="cf-back-btn"
          onClick={() => navigate('/jobs')}
        >
          <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      <main className="cf-addjob-main">
        <form className="cf-addjob-card cf-stagger-1" onSubmit={(e) => void handleSubmit(e)}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,video/mp4"
            className="cf-hidden-input"
            onChange={(e) => {
              void handleVideoFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {!videoMeta ? (
            <div
              className={`cf-dropzone cf-stagger-2 ${isDragging ? 'is-dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <Upload size={26} className="cf-dropzone-icon" aria-hidden="true" />
              <p className="cf-dropzone-title">Drag &amp; drop your MP4 video here</p>
              <span className="cf-dropzone-sub">MP4 only</span>
              <button
                type="button"
                className="cf-open-file-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                Open local file
              </button>
            </div>
          ) : (
            <div className="cf-file-preview cf-pop-in">
              <div className="cf-file-thumb-wrap">
                {videoMeta.coverUrl ? (
                  <img
                    src={videoMeta.coverUrl}
                    alt={videoMeta.name}
                    className="cf-file-thumb"
                  />
                ) : (
                  <div className="cf-file-thumb-fallback">
                    <Film size={20} />
                  </div>
                )}
              </div>

              <div className="cf-file-info">
                <p className="cf-file-name" title={videoMeta.name}>
                  {videoMeta.name}
                </p>
              </div>

              <div className="cf-file-badges">
                <span className="cf-meta-badge">{videoMeta.quality}</span>
                <span className="cf-meta-badge is-muted">{videoMeta.duration}</span>
                <button
                  type="button"
                  className="cf-remove-file-btn"
                  aria-label="Remove video"
                  onClick={() => setVideoMeta(null)}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}

          {fileError && <p className="cf-file-error cf-shake-in">{fileError}</p>}

          <div className="cf-field-group cf-stagger-3" ref={langMenuRef}>
            <span className="cf-field-label">Video language</span>
            <div className={`cf-dropdown ${isLangOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className="cf-dropdown-trigger"
                aria-expanded={isLangOpen}
                onClick={() => {
                  setIsLangOpen((prev) => !prev);
                  setIsModelOpen(false);
                }}
              >
                <Globe size={17} className="cf-select-leading-icon" aria-hidden="true" />
                <span className="cf-dropdown-value">{videoLanguage}</span>
                <ChevronDown size={17} className="cf-select-chevron" aria-hidden="true" />
              </button>

              {isLangOpen && (
                <ul className="cf-dropdown-menu" role="listbox">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const selected = videoLanguage === opt;
                    return (
                      <li key={opt} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          className={`cf-dropdown-option ${selected ? 'is-selected' : ''}`}
                          onClick={() => {
                            setVideoLanguage(opt);
                            setIsLangOpen(false);
                          }}
                        >
                          <span>{opt}</span>
                          {selected && <Check size={15} aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="cf-field-group cf-stagger-4" ref={modelMenuRef}>
            <span className="cf-field-label">AI model</span>
            <div className={`cf-dropdown ${isModelOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className="cf-dropdown-trigger is-ai-shaded"
                aria-expanded={isModelOpen}
                onClick={() => {
                  setIsModelOpen((prev) => !prev);
                  setIsLangOpen(false);
                }}
              >
                <Bot size={17} className="cf-select-leading-icon is-ai" aria-hidden="true" />
                <span className="cf-dropdown-value">{aiModel}</span>
                <ChevronDown size={17} className="cf-select-chevron" aria-hidden="true" />
              </button>

              {isModelOpen && (
                <ul className="cf-dropdown-menu" role="listbox">
                  {AI_MODEL_OPTIONS.map((opt) => {
                    const selected = aiModel === opt;
                    return (
                      <li key={opt} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          className={`cf-dropdown-option ${selected ? 'is-selected' : ''}`}
                          onClick={() => {
                            setAiModel(opt);
                            setIsModelOpen(false);
                          }}
                        >
                          <span>{opt}</span>
                          {selected && <Check size={15} aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="cf-field-group cf-stagger-5">
            <span className="cf-field-label">Select music type</span>
            <div className="cf-segmented-3" role="group" aria-label="Select music type">
              <button
                type="button"
                className={`cf-segment-btn ${musicType === 'With Music' ? 'is-active' : ''}`}
                onClick={() => setMusicType('With Music')}
              >
                <Music size={15} aria-hidden="true" />
                <span>With Music</span>
              </button>

              <button
                type="button"
                className={`cf-segment-btn ${musicType === 'Original Audio' ? 'is-active' : ''}`}
                onClick={() => setMusicType('Original Audio')}
              >
                <Volume2 size={15} aria-hidden="true" />
                <span>Original Audio</span>
              </button>

              <button
                type="button"
                className={`cf-segment-btn ${musicType === 'Both versions' ? 'is-active' : ''}`}
                onClick={() => setMusicType('Both versions')}
              >
                <Layers size={15} aria-hidden="true" />
                <span>Both versions</span>
              </button>
            </div>
          </div>

          <div className="cf-clips-box cf-stagger-6">
            <div className="cf-clips-top">
              <span className="cf-clips-title">Number of clips</span>
              <span className="cf-clips-value">{clipCount}</span>
            </div>
            <div className="cf-clips-track" aria-hidden="true">
              <div className="cf-clips-fill" />
              <div className="cf-clips-thumb" />
            </div>
            <div className="cf-clips-bounds">
              <span>1 clip</span>
              <span>1 clip</span>
            </div>
          </div>

          <button type="submit" className="cf-generate-btn cf-stagger-7" disabled={submitting}>
            <Sparkles size={17} aria-hidden="true" />
            <span>{submitting ? 'Uploading...' : 'Genarate Clips'}</span>
          </button>
        </form>
      </main>
    </div>
  );
};

export default NewJobPage;