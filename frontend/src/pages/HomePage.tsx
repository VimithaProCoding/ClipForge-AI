import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './HomePage.css';
import LiquidDyeBackground from '../styles/LiquidDyeBackground';

const HomePage: React.FC = () => {
  const showcaseRef = useRef<HTMLElement | null>(null);
  const [showcaseVisible, setShowcaseVisible] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const target = showcaseRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShowcaseVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        threshold: 0.14,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const handleScrollToShowcase = () => {
    showcaseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleStartClipping = () => {
    navigate(user ? '/jobs/new' : '/login', {
      state: user ? undefined : { from: '/jobs/new' },
    });
  };

  return (
    <>
      <section className="cf-hero">
        <LiquidDyeBackground />

        <div className="cf-hero-content">
          <h1 className="cf-hero-title cf-reveal-hero cf-reveal-delay-1">
            Turn any video into{' '}
            <span className="cf-hero-title-accent">viral reels.</span>
          </h1>
          <p className="cf-hero-subtitle cf-reveal-hero cf-reveal-delay-2">
            Upload your raw long-form video — no links required. Powered by
            ultra-fast <strong>Groq</strong> AI, ClipForge analyzes every
            moment, finds the best hooks, and renders ready-to-post reels in
            seconds.
          </p>
          <div className="cf-hero-cta-wrap cf-reveal-hero cf-reveal-delay-3">
            <button
              type="button"
              className="cf-btn-get-start"
              onClick={handleStartClipping}
            >
              <span>{user ? 'New Project' : 'Get start'}</span>
              <span className="cf-btn-get-start-arrow" aria-hidden="true">
                →
              </span>
            </button>
          </div>
        </div>

        <button
          type="button"
          className="cf-scroll-btn cf-reveal-hero cf-reveal-delay-4"
          onClick={handleScrollToShowcase}
          aria-label="Scroll to features"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      </section>

      <section
        id="features"
        ref={showcaseRef}
        className={`cf-showcase ${showcaseVisible ? 'is-visible' : ''}`}
      >
        <div className="cf-showcase-header cf-reveal-section">
          <h2 className="cf-showcase-title">Built for modern creators</h2>
          <p className="cf-showcase-subtitle">
            Two powerful Groq-accelerated workflows to transform uploaded
            footage into scroll-stopping short-form content.
          </p>
        </div>

        <div className="cf-cards-grid">
          <article className="cf-feature-card cf-feature-card--clipping cf-reveal-card cf-reveal-card--left">
            <div
              className="cf-card-glow cf-card-glow--purple"
              aria-hidden="true"
            />
            <div className="cf-card-top">
              <div className="cf-card-title-group">
                <h3 className="cf-card-title">ClipForge Clipping</h3>
                <span className="cf-badge cf-badge--new">New</span>
              </div>
              <p className="cf-card-desc">
                Drop your video file and let Groq AI detect peak moments, trim
                dead air, and export vertical reels automatically.
              </p>
              <button
                type="button"
                className="cf-card-cta"
                onClick={handleStartClipping}
              >
                <span>Try it free</span>
                <span className="cf-card-cta-arrow" aria-hidden="true">
                  →
                </span>
              </button>
            </div>

            <div className="cf-preview-stack cf-preview-stack--clipping">
              <div className="cf-preview-slot cf-clip-slot cf-clip-slot--left">
                <span>9:16 Reel</span>
              </div>
              <div className="cf-preview-slot cf-clip-slot cf-clip-slot--center">
                <span>16:9 Video</span>
              </div>
              <div className="cf-preview-slot cf-clip-slot cf-clip-slot--right">
                <span>9:16 Reel</span>
              </div>
            </div>
          </article>

          <article className="cf-feature-card cf-feature-card--agent cf-reveal-card cf-reveal-card--right">
            <div className="cf-card-glow cf-card-glow--pink" aria-hidden="true" />
            <div className="cf-card-top">
              <div className="cf-card-title-group">
                <h3 className="cf-card-title">ClipForge Agent</h3>
                <span className="cf-badge cf-badge--soon">Soon</span>
              </div>
              <p className="cf-card-desc">
                Intelligent scene pacing, smart framing, and Groq-powered
                captions tailored to turn uploaded clips into stories.
              </p>
              <button
                type="button"
                className="cf-card-cta cf-card-cta--agent"
                onClick={handleScrollToShowcase}
              >
                <span>Try it free</span>
                <span className="cf-card-cta-arrow" aria-hidden="true">
                  →
                </span>
              </button>
            </div>

            <div className="cf-preview-stack cf-preview-stack--agent">
              <div className="cf-preview-slot cf-slot-left">
                <span>Scene 01</span>
              </div>
              <div className="cf-preview-slot cf-slot-center">
                <span>AI Cut</span>
              </div>
              <div className="cf-preview-slot cf-slot-right">
                <span>Export</span>
              </div>
            </div>
          </article>
        </div>
      </section>
    </>
  );
};

export default HomePage;