import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { markHeroShown } from '../utils/heroSession';

const HERO_STYLES = `
  .hero-screen-root {
    /* Fallback for browsers without dvh support */
    --u: min(100vh / 800, max(100vw / 1280, min(100vw / 640, .75px)));
    /* dvh supported scale */
    --u: min(100dvh / 800, max(100vw / 1280, min(100vw / 640, .75px)));

    /* Design Tokens */
    --hero-ink: #ffffff;
    --hero-nav: rgba(238, 242, 255, .90);
    --hero-subhead: rgba(235, 242, 255, 0.92);
    --hero-link: rgba(212, 236, 255, .77);
    --hero-hairline: rgba(190, 222, 255, 0.30);
    --hero-button-bg: #ffffff;
    --hero-button-ink: #0a0a0a;
    --hero-font: "Google Sans", "Product Sans", "Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;

    position: relative;
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    overflow: hidden;
    background-color: #10265c;
    background-image: linear-gradient(
      90deg,
      #132d6b 0%,
      #17367e 22%,
      #153276 45%,
      #122b66 62%,
      #0f2458 80%,
      #0c1d4a 100%
    );
    color: var(--hero-ink);
    font-family: var(--hero-font);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: geometricPrecision;
    font-kerning: normal;
    user-select: none;
    -webkit-user-select: none;
    z-index: 1;
  }

  .hero-screen-root *,
  .hero-screen-root *::before,
  .hero-screen-root *::after {
    box-sizing: border-box;
  }

  .hero-screen-root :focus {
    outline: none;
  }
  .hero-screen-root :focus-visible {
    outline: 2px solid #7fd4ff;
    outline-offset: 4px;
  }
  .hero-screen-root .hero-btn:focus-visible {
    outline-offset: 3px;
  }

  /* MASTHEAD */
  .hero-screen-root .hero-masthead {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: calc(env(safe-area-inset-top, 0px) + (40.5 * var(--u)));
    width: 100%;
    position: relative;
    z-index: 10;
  }

  .hero-screen-root .hero-wordmark-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;
    color: #ffffff;
    transform: translateX(calc(-0.5 * var(--u)));
    height: max(calc(23.5 * var(--u)), 17px);
    cursor: pointer;
    transition: opacity 0.2s ease;
  }
  .hero-screen-root .hero-wordmark-link:hover {
    opacity: 0.92;
  }

  .hero-screen-root .hero-wordmark-svg {
    height: 100%;
    width: auto;
    display: block;
    overflow: visible;
  }

  .hero-screen-root .hero-hairline {
    width: max(calc(284 * var(--u)), 252px);
    height: 1px;
    background: var(--hero-hairline);
    margin-top: calc(24 * var(--u));
    transform-origin: center center;
  }

  .hero-screen-root .hero-nav-links {
    width: max(calc(284 * var(--u)), 252px);
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: calc(17.4 * var(--u)) 0 0 0;
    padding: 0 calc(8.9 * var(--u));
    list-style: none;
  }

  .hero-screen-root .hero-nav-item {
    display: inline-flex;
  }

  .hero-screen-root .hero-nav-link {
    font-size: max(calc(15 * var(--u)), 13px);
    letter-spacing: -0.033em;
    color: var(--hero-nav);
    text-decoration: none;
    font-weight: 400;
    transition: color 0.18s ease;
    cursor: pointer;
    background: transparent;
    border: none;
    padding: 0;
    font-family: inherit;
  }
  .hero-screen-root .hero-nav-link:hover {
    color: #ffffff;
  }

  /* FLEXIBLE GAP */
  .hero-screen-root .hero-flex-gap {
    flex: 82.98 1 0px;
    min-height: calc(24 * var(--u));
    width: 100%;
  }

  /* COPY SECTION */
  .hero-screen-root .hero-copy-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    position: relative;
    z-index: 10;
    width: 100%;
    padding: 0 calc(16 * var(--u));
  }

  .hero-screen-root .hero-headline {
    margin: 0;
    font-weight: 400;
    font-size: max(calc(68 * var(--u)), 34px);
    line-height: 1.08;
    letter-spacing: -0.0279em;
    white-space: nowrap;
    color: var(--hero-ink);
    display: flex;
    flex-direction: column;
    align-items: center;
    font-family: inherit;
  }

  .hero-screen-root .hero-headline .l {
    display: block;
    overflow: hidden;
    padding-top: 0.04em;
    padding-bottom: 0.22em;
    margin-bottom: -0.14em;
  }

  .hero-screen-root:not(.intro) .hero-headline .l {
    overflow: visible;
  }

  .hero-screen-root .hero-headline .l.l2 {
    letter-spacing: -0.0294em;
    transform: translateX(calc(2.6 * var(--u)));
  }

  .hero-screen-root .hero-headline .l .li {
    display: block;
    will-change: transform;
  }

  .hero-screen-root .hero-subhead {
    margin: calc(18.98 * var(--u)) 0 0 0;
    font-size: max(calc(21 * var(--u)), 15px);
    letter-spacing: -0.005em;
    color: var(--hero-subhead);
    text-wrap: balance;
    max-width: calc(640 * var(--u));
    line-height: 1.35;
    font-weight: 400;
  }

  .hero-screen-root .hero-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: max(calc(216 * var(--u)), 196px);
    height: max(calc(46 * var(--u)), 44px);
    border-radius: max(calc(4.5 * var(--u)), 4px);
    font-weight: 500;
    font-size: max(calc(17 * var(--u)), 15px);
    letter-spacing: -0.0265em;
    margin-top: calc(25.64 * var(--u));
    background-color: var(--hero-button-bg);
    color: var(--hero-button-ink);
    text-decoration: none;
    border: none;
    cursor: pointer;
    position: relative;
    font-family: inherit;
    transition: background-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
    will-change: transform, box-shadow;
  }

  .hero-screen-root .hero-btn:hover {
    background-color: #e8eef7;
    box-shadow: 0 0 0 calc(4 * var(--u)) rgba(120, 200, 255, .12),
                0 8px 24px rgba(0, 0, 0, 0.45);
  }
  .hero-screen-root .hero-btn:active {
    transform: scale(0.985);
  }

  .hero-screen-root .hero-discover-wrap {
    display: inline-flex;
    align-items: center;
    gap: 0.44em;
    margin-top: calc(20.55 * var(--u));
    cursor: pointer;
    text-decoration: none;
    color: var(--hero-link);
    font-size: max(calc(14.8 * var(--u)), 13px);
    letter-spacing: -0.051em;
    transition: color 0.18s ease;
    background: transparent;
    border: none;
    padding: 0;
    font-family: inherit;
  }

  .hero-screen-root .hero-discover-wrap:hover {
    color: #ffffff;
  }

  .hero-screen-root .hero-discover-arrow {
    width: 0.68em;
    height: 0.85em;
    display: inline-block;
    overflow: visible;
    transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
    stroke: currentColor;
    fill: none;
  }

  .hero-screen-root .hero-discover-wrap:hover .hero-discover-arrow {
    transform: translateY(0.12em);
  }

  /* VIDEO FIELD (Horizon centered 36.4u above bottom of copy) */
  .hero-screen-root .hero-video-field {
    flex: 318.68 1 0px;
    min-height: calc(160 * var(--u));
    width: 100%;
    position: relative;
    container-type: size;
    overflow: visible;
    z-index: 2;
    pointer-events: none;
  }

  .hero-screen-root .hero-horizon-fallback {
    position: absolute;
    left: 50%;
    top: calc(-36.4 * var(--u));
    transform: translateX(-50%);
    width: 140vw;
    height: 110%;
    background: radial-gradient(
      ellipse 55% 48% at 50% 24%,
      rgba(116, 139, 255, 0.26) 0%,
      rgba(82, 105, 232, 0.12) 32%,
      rgba(10, 22, 62, 0.06) 62%,
      rgba(16, 38, 92, 0) 100%
    );
    pointer-events: none;
    z-index: 1;
  }

  .hero-screen-root .hero-video-asset {
    position: absolute;
    left: 50%;
    top: calc(-36.4 * var(--u));
    transform: translate(-50%, -50.463%);
    width: auto;
    height: max(60vw, 105vh);
    height: max(calc(100cqw * 971 / 1619), calc((100cqh + (36.4 * var(--u))) / 0.49537 + 1px));
    pointer-events: none;
    object-fit: cover;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 4%, black 100%);
    mask-image: linear-gradient(to bottom, transparent 0%, black 4%, black 100%);
    opacity: 0.95;
    z-index: 2;
  }

  .hero-screen-root .hero-ambient-glow {
    position: absolute;
    bottom: 0;
    left: 50%;
    transform: translateX(-50%);
    width: 100%;
    height: 100%;
    background: radial-gradient(circle at 50% 60%, rgba(116, 139, 255, 0.14) 0%, rgba(16, 38, 92, 0) 75%);
    pointer-events: none;
    z-index: 3;
  }

  /* INTRO INITIAL STATES */
  .hero-screen-root.intro .hero-wordmark-link,
  .hero-screen-root.intro .hero-nav-item,
  .hero-screen-root.intro .hero-subhead,
  .hero-screen-root.intro .hero-discover-wrap,
  .hero-screen-root.intro .hero-discover-arrow {
    opacity: 0;
  }
  .hero-screen-root.intro .hero-hairline {
    transform: scaleX(0);
  }
  .hero-screen-root.intro .hero-headline .l .li {
    transform: translateY(115%);
  }
  .hero-screen-root.intro .hero-btn {
    opacity: 0;
    transform: scale(0.975);
  }

  /* RESPONSIVE: Tablet 600px - 1099.98px, min-height 541px */
  @media (min-width: 600px) and (max-width: 1099.98px) and (min-height: 541px) {
    .hero-screen-root {
      --u: min(100dvh / 800, 1px, max(100vw / 1280, 100dvh / 1190, .86px));
    }
    .hero-screen-root .hero-video-field {
      max-height: 48vh;
      max-height: 48dvh;
    }
    .hero-screen-root .hero-nav-link {
      margin: -14px -8px;
      padding: 14px 8px;
    }
    .hero-screen-root .hero-discover-wrap {
      margin-top: calc((20.55 * var(--u)) - 12px);
      margin-bottom: -12px;
      margin-left: -10px;
      margin-right: -10px;
      padding: 12px 10px;
    }
  }

  /* RESPONSIVE: Portrait under 600px */
  @media (max-width: 599.98px) {
    .hero-screen-root {
      --u: min(100svh / 800, max(100vw / 1280, min(100vw / 640, .75px)));
    }
    .hero-screen-root .hero-copy-block {
      padding-left: 24px;
      padding-right: 24px;
    }
    .hero-screen-root .hero-hairline,
    .hero-screen-root .hero-nav-links {
      width: min(max(calc(284 * var(--u)), 252px), calc(100vw - 32px));
    }
    .hero-screen-root .hero-headline {
      font-size: max(26px, min(calc(68 * var(--u)), calc((100vw - 48px) / 8.235)));
      white-space: nowrap;
    }
    .hero-screen-root .hero-subhead {
      font-size: max(16px, min(calc(21 * var(--u)), 3.345vw));
      line-height: 1.25;
      overflow-wrap: break-word;
    }
    .hero-screen-root .hero-video-field {
      max-height: 48vh;
      max-height: 48svh;
    }
    .hero-screen-root .hero-nav-link {
      margin: -14px -8px;
      padding: 14px 8px;
    }
    .hero-screen-root .hero-discover-wrap {
      margin-top: calc((20.55 * var(--u)) - 12px);
      margin-bottom: -12px;
      margin-left: -10px;
      margin-right: -10px;
      padding: 12px 10px;
    }
  }

  /* RESPONSIVE: Landscape shorter than 540px */
  @media (orientation: landscape) and (max-height: 539.98px) {
    .hero-screen-root .hero-wordmark-link {
      height: max(calc(23.5 * var(--u)), 13px);
    }
    .hero-screen-root .hero-hairline,
    .hero-screen-root .hero-nav-links {
      width: max(calc(284 * var(--u)), 210px);
    }
    .hero-screen-root .hero-nav-link {
      font-size: max(calc(15 * var(--u)), 11px);
    }
    .hero-screen-root .hero-headline {
      font-size: max(calc(68 * var(--u)), 28px);
    }
    .hero-screen-root .hero-subhead {
      font-size: max(calc(21 * var(--u)), 12px);
    }
    .hero-screen-root .hero-btn {
      width: max(calc(216 * var(--u)), 150px);
      height: max(calc(46 * var(--u)), 34px);
      font-size: max(calc(17 * var(--u)), 12.5px);
    }
    .hero-screen-root .hero-discover-wrap {
      font-size: max(calc(14.8 * var(--u)), 11px);
    }
    .hero-screen-root .hero-flex-gap {
      min-height: calc(14 * var(--u));
    }
    .hero-screen-root .hero-video-field {
      min-height: calc(120 * var(--u));
    }
  }

  /* Coarse pointer in short landscape */
  @media (orientation: landscape) and (max-height: 539.98px) and (pointer: coarse) {
    .hero-screen-root .hero-nav-link {
      margin: -14px -8px;
      padding: 14px 8px;
    }
    .hero-screen-root .hero-discover-wrap {
      margin-top: calc((20.55 * var(--u)) - 12px);
      margin-bottom: -12px;
      margin-left: -10px;
      margin-right: -10px;
      padding: 12px 10px;
    }
  }

  /* Below 360px outside portrait */
  @media (max-width: 359.98px) and (orientation: landscape) {
    .hero-screen-root .hero-headline {
      white-space: normal;
      font-size: 30px;
    }
  }

  /* Reduced Motion */
  @media (prefers-reduced-motion: reduce) {
    .hero-screen-root *,
    .hero-screen-root *::before,
    .hero-screen-root *::after {
      animation-duration: 0.001ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.001ms !important;
    }
    .hero-screen-root.intro .hero-wordmark-link,
    .hero-screen-root.intro .hero-nav-item,
    .hero-screen-root.intro .hero-subhead,
    .hero-screen-root.intro .hero-btn,
    .hero-screen-root.intro .hero-discover-wrap,
    .hero-screen-root.intro .hero-discover-arrow {
      opacity: 1 !important;
      transform: none !important;
    }
    .hero-screen-root.intro .hero-hairline {
      transform: scaleX(1) !important;
    }
    .hero-screen-root.intro .hero-headline .l .li {
      transform: none !important;
    }
  }
`;

export default function LandingHero() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const wordmarkRef = useRef(null);
  const hairlineRef = useRef(null);
  const navRefs = useRef([]);
  const lineRefs = useRef([]);
  const subheadRef = useRef(null);
  const btnRef = useRef(null);
  const discoverRef = useRef(null);
  const arrowRef = useRef(null);

  const goToLogin = (e) => {
    if (e) e.preventDefault();
    markHeroShown();
    navigate('/login');
  };

  const goToDashboardOrLogin = (e, route = '/dashboard') => {
    if (e) e.preventDefault();
    markHeroShown();
    navigate(user ? route : '/login');
  };

  useEffect(() => {
    markHeroShown();
    const root = rootRef.current;
    if (!root) return undefined;

    const supportsWAAPI = typeof document.documentElement.animate === 'function';
    const supportsMM = typeof window.matchMedia === 'function';
    const prefersReduced = supportsMM && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!supportsWAAPI || !supportsMM || prefersReduced) {
      root.classList.remove('intro');
      document.documentElement.setAttribute('data-intro', 'done');
      return undefined;
    }

    let cancelled = false;
    let activeAnims = [];
    root.classList.add('intro');

    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled && root) {
        root.classList.remove('intro');
        document.documentElement.setAttribute('data-intro', 'done');
      }
    }, 3500);

    const videoEl = videoRef.current;
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    const videoReady = new Promise((resolve) => {
      if (!videoEl || videoEl.readyState >= 2) {
        resolve();
      } else {
        const onLoaded = () => {
          videoEl.removeEventListener('loadeddata', onLoaded);
          resolve();
        };
        videoEl.addEventListener('loadeddata', onLoaded);
      }
    });

    const readyTimeout = new Promise((resolve) => {
      window.setTimeout(resolve, 900);
    });

    Promise.race([Promise.all([fontsReady, videoReady]), readyTimeout]).then(() => {
      if (cancelled) return;
      window.clearTimeout(fallbackTimer);

      const wordmark = wordmarkRef.current;
      const hairline = hairlineRef.current;
      const navItems = navRefs.current.filter(Boolean);
      const lines = lineRefs.current.filter(Boolean);
      const subhead = subheadRef.current;
      const btn = btnRef.current;
      const discover = discoverRef.current;
      const arrow = arrowRef.current;

      const logoHeight = wordmark ? wordmark.getBoundingClientRect().height : 23.5;
      const k = Math.min(Math.max(logoHeight / 23.5, 0.65), 1);

      const quint = 'cubic-bezier(0.22, 1, 0.36, 1)';
      const expo = 'cubic-bezier(0.16, 1, 0.3, 1)';
      const hairlineEase = 'cubic-bezier(0.7, 0, 0.2, 1)';

      if (wordmark) {
        activeAnims.push(
          wordmark.animate(
            [
              { opacity: 0, transform: `translateY(${-6 * k}px)` },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 900, delay: 60, easing: quint, fill: 'both' }
          )
        );
      }

      if (hairline) {
        activeAnims.push(
          hairline.animate(
            [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
            { duration: 1000, delay: 180, easing: hairlineEase, fill: 'both' }
          )
        );
      }

      if (navItems.length >= 3) {
        activeAnims.push(
          navItems[1].animate(
            [
              { opacity: 0, transform: `translateY(${-4 * k}px)` },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 700, delay: 420, easing: quint, fill: 'both' }
          )
        );
        [navItems[0], navItems[2]].forEach((item) => {
          activeAnims.push(
            item.animate(
              [
                { opacity: 0, transform: `translateY(${-4 * k}px)` },
                { opacity: 1, transform: 'translateY(0)' },
              ],
              { duration: 700, delay: 490, easing: quint, fill: 'both' }
            )
          );
        });
      }

      if (lines[0]) {
        activeAnims.push(
          lines[0].animate(
            [{ transform: 'translateY(115%)' }, { transform: 'translateY(0%)' }],
            { duration: 1100, delay: 200, easing: expo, fill: 'both' }
          )
        );
      }
      if (lines[1]) {
        activeAnims.push(
          lines[1].animate(
            [{ transform: 'translateY(115%)' }, { transform: 'translateY(0%)' }],
            { duration: 1100, delay: 290, easing: expo, fill: 'both' }
          )
        );
      }

      if (subhead) {
        activeAnims.push(
          subhead.animate(
            [
              { opacity: 0, transform: `translateY(${10 * k}px)` },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 850, delay: 700, easing: quint, fill: 'both' }
          )
        );
      }

      if (btn) {
        activeAnims.push(
          btn.animate(
            [
              { opacity: 0, transform: `translateY(${12 * k}px) scale(0.975)` },
              { opacity: 1, transform: 'translateY(0) scale(1)' },
            ],
            { duration: 900, delay: 860, easing: expo, fill: 'both' }
          )
        );
      }

      if (discover) {
        activeAnims.push(
          discover.animate(
            [
              { opacity: 0, transform: `translateY(${6 * k}px)` },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 700, delay: 1040, easing: quint, fill: 'both' }
          )
        );
      }

      if (arrow) {
        activeAnims.push(
          arrow.animate(
            [
              { opacity: 0, transform: `translateY(${-5 * k}px)` },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 820, delay: 1120, easing: expo, fill: 'both' }
          )
        );
      }

      Promise.all(activeAnims.map((a) => a.finished))
        .then(() => {
          if (cancelled) return;
          root.classList.remove('intro');
          activeAnims.forEach((a) => {
            try {
              a.cancel();
            } catch {
              /* ignore */
            }
          });
          if (!document.activeElement || document.activeElement === document.body) {
            root.style.display = 'none';
            void root.offsetHeight;
            root.style.display = 'flex';
          }
          document.documentElement.setAttribute('data-intro', 'done');
        })
        .catch(() => {
          if (!cancelled) {
            root.classList.remove('intro');
            document.documentElement.setAttribute('data-intro', 'done');
          }
        });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      activeAnims.forEach((a) => {
        try {
          a.cancel();
        } catch {
          /* ignore */
        }
      });
    };
  }, []);

  return (
    <>
      <style>{HERO_STYLES}</style>
      <main className="hero-screen-root intro" ref={rootRef}>
        <header className="hero-masthead">
          <a
            href="#/login"
            className="hero-wordmark-link"
            aria-label="CSE PathFinder home"
            ref={wordmarkRef}
            onClick={goToLogin}
          >
            <svg className="hero-wordmark-svg" viewBox="0 0 240 28" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L22 14L12 11L2 14L12 2Z" fill="#748BFF" />
              <path d="M12 26L2 14L12 17L22 14L12 26Z" fill="#ffffff" fillOpacity="0.75" />
              <circle cx="12" cy="14" r="2.2" fill="#ffffff" />
              <text
                x="34"
                y="20.5"
                fontFamily="'Manrope', 'Plus Jakarta Sans', system-ui, sans-serif"
                fontSize="17"
                fontWeight="800"
                letterSpacing="0.14em"
                fill="#ffffff"
              >
                PATHFINDER
              </text>
              <rect x="186" y="6" width="38" height="15" rx="3" fill="#748BFF" fillOpacity="0.22" stroke="#748BFF" strokeWidth="0.8" />
              <text
                x="205"
                y="17.2"
                textAnchor="middle"
                fontFamily="'Manrope', system-ui, sans-serif"
                fontSize="9"
                fontWeight="700"
                letterSpacing="0.08em"
                fill="#A9C8FF"
              >
                CSE
              </text>
            </svg>
          </a>

          <div className="hero-hairline" ref={hairlineRef} />

          <nav aria-label="Primary navigation">
            <ul className="hero-nav-links">
              <li className="hero-nav-item" ref={(el) => { navRefs.current[0] = el; }}>
                <a href="#/login" className="hero-nav-link" onClick={(e) => goToDashboardOrLogin(e, '/quiz')}>
                  Assessment
                </a>
              </li>
              <li className="hero-nav-item" ref={(el) => { navRefs.current[1] = el; }}>
                <a href="#/login" className="hero-nav-link" onClick={(e) => goToDashboardOrLogin(e, '/roadmap')}>
                  Roadmap
                </a>
              </li>
              <li className="hero-nav-item" ref={(el) => { navRefs.current[2] = el; }}>
                <a href="#/login" className="hero-nav-link" onClick={goToLogin}>
                  Login
                </a>
              </li>
            </ul>
          </nav>
        </header>

        <div className="hero-flex-gap" />

        <section className="hero-copy-block" aria-label="Hero overview">
          <h1 className="hero-headline">
            <span className="l">
              <span className="li" ref={(el) => { lineRefs.current[0] = el; }}>
                Your engineering future
              </span>
            </span>
            <span className="l l2">
              <span className="li" ref={(el) => { lineRefs.current[1] = el; }}>
                starts with a diagnosis.
              </span>
            </span>
          </h1>

          <p className="hero-subhead" ref={subheadRef}>
            {'Diagnose\u00A0your\u00A0CSE\u00A0strengths. Map\u00A0your\u00A0domain,\u00A0skills,\u00A0and\u00A0roadmap.'}
          </p>

          <a
            href="#/login"
            className="hero-btn"
            ref={btnRef}
            onClick={(e) => goToDashboardOrLogin(e, '/dashboard')}
            role="button"
          >
            Start Assessment
          </a>

          <a
            href="#/login"
            className="hero-discover-wrap"
            ref={discoverRef}
            onClick={(e) => goToDashboardOrLogin(e, '/dashboard')}
          >
            <span>Discover the platform</span>
            <svg className="hero-discover-arrow" viewBox="0 0 11 12.6" ref={arrowRef}>
              <path
                d="M5.5 .4V12M1 7.5L5.5 12L10 7.5"
                strokeWidth="1.45"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </section>

        <div className="hero-video-field">
          <div className="hero-horizon-fallback" aria-hidden="true" />
          <video
            ref={videoRef}
            className="hero-video-asset"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            tabIndex={-1}
          >
            <source
              src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261005_182549_18378239-da8f-48a7-9666-d6e0a6a88561.mp4"
              type="video/mp4"
            />
          </video>
          <div className="hero-ambient-glow" aria-hidden="true" />
        </div>
      </main>
    </>
  );
}
