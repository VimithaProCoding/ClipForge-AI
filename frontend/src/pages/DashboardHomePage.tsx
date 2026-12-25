import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, Upload, Sparkles, Film } from 'lucide-react';
import { listJobs} from '../services/jobs.api';
import type { JobSummary } from '../services/jobs.api';
import { getJobCover } from '../services/jobCoverStore';
import './DashboardHomePage.css';

const ACCENT_CLASSES = ['is-accent-a', 'is-accent-b', 'is-accent-c'];

const DashboardHomePage: React.FC = () => {
  const navigate = useNavigate();
  const [videoInput, setVideoInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [recentJobs, setRecentJobs] = useState<JobSummary[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    listJobs()
      .then((jobs) => {
        if (!active) return;
        setRecentJobs(jobs.slice(0, 3));
      })
      .catch(() => {
        if (!active) return;
        setRecentJobs([]);
      })
      .finally(() => {
        if (active) setLoadingJobs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const goToNewJob = (file?: File) => {
    navigate('/jobs/new', {
      state: file ? { prefillFile: file } : undefined,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const file = fileInputRef.current?.files?.[0];
    goToNewJob(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoInput(file.name);
    goToNewJob(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setVideoInput(file.name);
    goToNewJob(file);
  };

  return (
    <div className="cf-home-wrap">
      <section className="cf-clipping-card" aria-label="ClipForge Clipping">
        <div className="cf-clipping-head">
          <div className="cf-clipping-title-row">
            <Sparkles size={20} className="cf-clipping-sparkle" aria-hidden="true" />
            <h1 className="cf-clipping-title">Clipforge clipping</h1>
          </div>
          <p className="cf-clipping-sub">Turn your long video into viral clips.</p>
        </div>

        <form className="cf-clipping-form" onSubmit={handleSubmit}>
          <div
            className={`cf-input-shell ${isDragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <Link2 size={18} className="cf-input-icon" aria-hidden="true" />
            <input
              type="text"
              className="cf-video-input"
              placeholder="Drag your .mp4 video here or upload"
              value={videoInput}
              onChange={(e) => setVideoInput(e.target.value)}
            />
            <button type="submit" className="cf-get-clips-btn">
              GET CLIPS
            </button>
          </div>
        </form>

        <div className="cf-clipping-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,video/mp4"
            className="cf-hidden-file"
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="cf-upload-local-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} aria-hidden="true" />
            <span>Upload local file</span>
          </button>
        </div>
      </section>

      <section className="cf-recent-section" aria-label="Recent Projects">
        <div className="cf-recent-header">
          <h2 className="cf-recent-title">Recent Projects</h2>
          <button
            type="button"
            className="cf-view-all-btn"
            onClick={() => navigate('/jobs/projects')}
          >
            View all
          </button>
        </div>

        {loadingJobs ? (
          <p className="cf-recent-empty">Loading projects...</p>
        ) : recentJobs.length === 0 ? (
          <div className="cf-recent-empty-box">
            <p className="cf-recent-empty-title">Nothing here yet</p>
            {/* <button
              type="button"
              className="cf-upload-local-btn"
              onClick={() => navigate('/jobs/projects')}
            >
              Create first project
            </button> */}
          </div>
        ) : (
          <div className="cf-recent-grid">
            {recentJobs.map((job, idx) => {
              const cover = getJobCover(job.id);
              const accent = ACCENT_CLASSES[idx % ACCENT_CLASSES.length];
              return (
                <article
                  key={job.id}
                  className="cf-project-card is-clickable"
                  onClick={() => navigate(`/jobs/${job.id}`)}
                >
                  <div className={`cf-project-thumb ${accent}`}>
                    {cover ? (
                      <img src={cover} alt={job.id} className="cf-project-cover-img" />
                    ) : (
                      <Film size={24} className="cf-project-thumb-icon" />
                    )}
                    <span className="cf-project-duration">{job.status}</span>
                  </div>
                  <p className="cf-project-desc">
                    Job #{job.id.slice(0, 8)} • {job.progress}%
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default DashboardHomePage;