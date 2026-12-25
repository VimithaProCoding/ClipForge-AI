import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus} from 'lucide-react';
import { listJobs} from '../services/jobs.api';
import type { JobSummary } from '../services/jobs.api';
import JobDetailView from './jobDetailPage';
import NothingHereIcon from '../styles/nothing-here.png';
import './JobsPage.css';

const THEME_CLASSES = ['is-theme-a', 'is-theme-b', 'is-theme-c'];

const JobsPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();

  const isDetailRoute = Boolean(id && id !== 'projects');

  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isDetailRoute) return;
    let active = true;
    setLoading(true);
    listJobs()
      .then((data) => {
        if (!active) return;
        setJobs(data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load projects.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isDetailRoute]);

  if (isDetailRoute && id) {
    return (
      <JobDetailView
        jobId={id}
        onBackToProjects={() => navigate('/jobs/projects')}
      />
    );
  }

  if (loading) {
    return <p className="cf-jobs-status">Loading projects...</p>;
  }

  if (error) {
    return <p className="cf-jobs-status is-error">{error}</p>;
  }

  if (jobs.length === 0) {
    return (
      <section className="cf-projects-empty" aria-label="Projects empty state">
        <div className="cf-projects-empty-inner">
          <img
            src={NothingHereIcon}
            alt="ClipForge AI empty projects"
            className="cf-projects-empty-icon"
          />
          <h1 className="cf-projects-title">Nothing here yet</h1>
          <p className="cf-projects-sub">Create your first project to get started.</p>
          <button
            type="button"
            className="cf-new-project-btn"
            onClick={() => navigate('/jobs/new')}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>New Project</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="cf-jobs-page" aria-label="All projects">
      <div className="cf-jobs-header">
        <h1 className="cf-jobs-title">Projects</h1>
        <button
          type="button"
          className="cf-new-project-btn"
          onClick={() => navigate('/jobs/new')}
        >
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>New Project</span>
        </button>
      </div>

      <div className="cf-jobs-grid">
        {jobs.map((job, idx) => (
          <article
            key={job.id}
            className={`cf-job-theme-card ${THEME_CLASSES[idx % THEME_CLASSES.length]}`}
            onClick={() => navigate(`/jobs/${job.id}`)}
          >
            <div className="cf-job-card-top">
              <span className="cf-job-id">#{job.id.slice(0, 8)}</span>
              <span className="cf-job-badge">{job.status}</span>
            </div>
            <div className="cf-job-progress-bar">
              <div
                className="cf-job-progress-fill"
                style={{ width: `${Math.min(100, Math.max(0, job.progress))}%` }}
              />
            </div>
            <p className="cf-job-meta">Progress: {job.progress}%</p>
          </article>
        ))}
      </div>
    </section>
  );
};

export default JobsPage;