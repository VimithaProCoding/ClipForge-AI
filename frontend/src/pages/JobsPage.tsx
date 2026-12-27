import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Film, Plus } from 'lucide-react';
import { listJobs } from '../services/jobs.api';
import type { JobSummary } from '../services/jobs.api';
import { getJobCover } from '../services/jobCoverStore';
import JobDetailView from './jobDetailPage';
import NothingHereIcon from '../styles/nothing-here.png';
import './JobsPage.css';

const THEME_CLASSES = ['is-theme-a', 'is-theme-b', 'is-theme-c'];

type StatusFilter = 'all' | 'completed' | 'processing' | 'failed';

const normalizeStatus = (raw: string | null): StatusFilter => {
  if (raw === 'completed' || raw === 'processing' || raw === 'failed') {
    return raw;
  }
  return 'all';
};

const JobsPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isDetailRoute = Boolean(id && id !== 'projects');

  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const searchQuery = (searchParams.get('q') ?? '').trim().toLowerCase();
  const statusFilter = normalizeStatus(searchParams.get('status'));
  const hasActiveFilter = Boolean(searchQuery) || statusFilter !== 'all';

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

  const coversByJobId = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const job of jobs) {
      map.set(job.id, getJobCover(job.id));
    }
    return map;
  }, [jobs]);

  const indexByJobId = useMemo(() => {
    const map = new Map<string, number>();
    jobs.forEach((job, idx) => map.set(job.id, idx));
    return map;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const normalizedQuery = searchQuery
      .replace(/^#/, '')
      .replace(/^job[\s_-]*/i, '')
      .trim();

    return jobs.filter((job, idx) => {
      const jobStatus = job.status.toLowerCase();
      if (statusFilter !== 'all') {
        if (statusFilter === 'processing') {
          if (jobStatus === 'completed' || jobStatus === 'failed') return false;
        } else if (jobStatus !== statusFilter) {
          return false;
        }
      }

      if (!searchQuery && !normalizedQuery) return true;

      const indexNumber = String(idx + 1);
      const shortId = job.id.slice(0, 8).toLowerCase();
      const fullId = job.id.toLowerCase();

      const exactIndexMatch =
        normalizedQuery.length > 0 &&
        /^\d+$/.test(normalizedQuery) &&
        indexNumber === normalizedQuery;

      return (
        exactIndexMatch ||
        fullId.includes(searchQuery) ||
        shortId.includes(normalizedQuery) ||
        `job ${indexNumber}`.includes(searchQuery) ||
        `#${indexNumber}`.includes(searchQuery)
      );
    });
  }, [jobs, searchQuery, statusFilter]);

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
        <div className="cf-jobs-title-group">
          <h1 className="cf-jobs-title">Projects</h1>
          {hasActiveFilter && <span className="cf-filtered-label">Filtered</span>}
        </div>
        <button
          type="button"
          className="cf-new-project-btn"
          onClick={() => navigate('/jobs/new')}
        >
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>New Project</span>
        </button>
      </div>

      {filteredJobs.length === 0 ? (
        <div className="cf-jobs-empty-filter">
          {/* <span className="cf-filtered-label">Filtered</span> */}
          <p className="cf-jobs-status">No matching projects found.</p>
        </div>
      ) : (
        <div className="cf-jobs-grid">
          {filteredJobs.map((job) => {
            const idx = indexByJobId.get(job.id) ?? 0;
            const cover = coversByJobId.get(job.id) ?? null;
            const clampedProgress = Math.min(100, Math.max(0, job.progress));

            return (
              <article
                key={job.id}
                className={`cf-job-project-card ${
                  job.status === 'failed'
                    ? 'is-theme-c'
                    : THEME_CLASSES[idx % 2]
                }`}
                onClick={() => navigate(`/jobs/${job.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/jobs/${job.id}`);
                  }
                }}
              >
                <div className="cf-job-card-glow" aria-hidden="true" />

                <div className="cf-job-cover-frame">
                  {cover ? (
                    <img
                      src={cover}
                      alt={`Project ${job.id.slice(0, 8)} cover`}
                      className="cf-job-cover-img"
                    />
                  ) : (
                    <div className="cf-job-cover-fallback">
                      <Film size={22} aria-hidden="true" />
                      <span>No cover cached</span>
                    </div>
                  )}
                  <span className={`cf-job-badge is-${job.status}`}>
                    {job.status}
                  </span>
                </div>

                <div className="cf-job-card-body">
                  <div className="cf-job-card-top">
                    <span className="cf-job-id">#{job.id.slice(0, 8)}</span>
                    <span className="cf-job-pct">{clampedProgress}%</span>
                  </div>

                  <div className="cf-job-progress-bar">
                    <div
                      className="cf-job-progress-fill"
                      style={{ width: `${clampedProgress}%` }}
                    />
                  </div>

                  <p className="cf-job-meta">
                    {job.status === 'completed'
                      ? 'Ready to view & download'
                      : job.status === 'failed'
                        ? 'Pipeline failed — open to inspect'
                        : 'Processing in pipeline'}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default JobsPage;