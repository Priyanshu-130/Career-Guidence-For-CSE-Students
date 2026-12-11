import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import domainsData from '../data/domains.json';
import { getApiBaseUrl } from '../utils/roadmapHelper';
import { getMastery, predictDomainAndMarket } from '../services/apiService';
import {
  buildPhase6RecommendationFromSession,
  buildStudentFriendlyWhyThisOne,
} from '../data/adaptive/recommendationEngine';
import { getPhase4DomainBundle } from '../data/phase4DataLoader';
import {
  ArrowRight,
  Loader2,
  ExternalLink,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  Briefcase,
  Sparkles,
  MapPin,
} from 'lucide-react';

const DOMAIN_DEFAULT_SKILLS = {
  ai: 'Python, Machine Learning, SQL',
  data: 'Python, SQL, Data Analysis, Excel',
  web: 'JavaScript, React, HTML/CSS, SQL',
  security: 'Linux, Networking, Cybersecurity, Python',
  cloud: 'AWS, Docker, Linux, Git',
  systems: 'Linux, Networking, Python, Java',
  iot: 'Python, C++, Arduino, Linux',
  robotics: 'Python, C++, Machine Learning',
  vlsi: 'Digital Logic, C++, Verilog',
  networking: 'TCP/IP, Networking, Linux',
};

const PREREQ_TO_SKILL_TEXT = {
  prog_fund: 'Python, Java, C++',
  math_stats: 'Statistics, Excel, Data Analysis',
  web_design: 'HTML/CSS, JavaScript, Figma, React',
  dsa_logic: 'Data Structures, Algorithms',
  dbms_data: 'SQL, Database Management',
  linux_cloud: 'Linux, Git, AWS, Docker',
  security_net: 'Networking, Cybersecurity',
};

export default function Results() {
  const [resultsData, setResultsData] = useState(() => {
    try {
      const raw =
        sessionStorage.getItem('quiz_results') ||
        localStorage.getItem('cpath_latest_quiz_results');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [adaptiveMastery, setAdaptiveMastery] = useState({});
  const [mlMarketData, setMlMarketData] = useState(null);
  const [mlLoading, setMlLoading] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const apiBase = getApiBaseUrl();

  useEffect(() => {
    let cancelled = false;

    const loadHistoricResult = async () => {
      try {
        const masteryResp = await getMastery(user?.email || 'guest_student@pathfinder.edu');
        if (!cancelled && masteryResp && masteryResp.status === 'success') {
          setAdaptiveMastery(masteryResp.current_mastery || masteryResp.mastery || {});
        }
      } catch (err) {
        console.warn('Could not load adaptive mastery:', err);
      }

      if (resultsData || !user || user.isGuest) return;

      if (!cancelled) setLoading(true);
      try {
        const resp = await fetch(`${apiBase}/api/results/${user.email}`);
        const data = await resp.json();
        if (cancelled) return;

        if (data.status === 'success' && data.results.length > 0) {
          const latest = data.results[0];

          const matchedDom = domainsData.find(
            (d) =>
              d.title.toLowerCase().includes(latest.recommended_domain.toLowerCase()) ||
              latest.recommended_domain.toLowerCase().includes(d.title.toLowerCase())
          );

          const rawScores = latest.all_scores || {};
          const cleanScores = {};
          Object.entries(rawScores).forEach(([k, v]) => {
            cleanScores[k] = v > 100 ? Math.min(100, Math.round(v / 10)) : Math.min(100, Math.round(v));
          });

          setResultsData({
            track: latest.quiz_type,
            top_domain: latest.recommended_domain,
            confidence_score: latest.confidence_score,
            all_scores: cleanScores,
            domain_id: matchedDom ? matchedDom.id : 'ai',
          });
        } else {
          const cached = localStorage.getItem('cpath_latest_quiz_results');
          if (cached) {
            setResultsData(JSON.parse(cached));
          }
        }
      } catch (err) {
        console.error('Failed to load past results:', err);
        if (!cancelled) {
          try {
            const cached = localStorage.getItem('cpath_latest_quiz_results');
            if (cached) {
              setResultsData(JSON.parse(cached));
              return;
            }
          } catch { /* ignore malformed offline cache */ }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadHistoricResult();
    return () => {
      cancelled = true;
    };
  }, [user, apiBase, resultsData]);

  const phase6Recommendation = useMemo(() => {
    if (!resultsData || resultsData.noResult) return null;
    if (resultsData.phase6Recommendation?.topDomain) {
      const existing = resultsData.phase6Recommendation;
      const needsFriendlyRefresh =
        !Array.isArray(existing.whyThisOne) ||
        existing.whyThisOne.length === 0 ||
        existing.whyThisOne.some((b) =>
          /RIASEC|O\*NET|Euclidean|Knowledge-Ladder|weight\s+0\./i.test(String(b))
        );
      if (needsFriendlyRefresh) {
        return {
          ...existing,
          whyThisOne: buildStudentFriendlyWhyThisOne(existing.topDomain, {
            ...resultsData,
            adaptiveMastery,
          }),
        };
      }
      return existing;
    }
    return buildPhase6RecommendationFromSession({
      ...resultsData,
      adaptiveMastery,
    });
  }, [resultsData, adaptiveMastery]);

  useEffect(() => {
    if (!resultsData || resultsData.noResult || !phase6Recommendation?.topDomain) {
      setMlMarketData(null);
      setMlLoading(false);
      return;
    }

    let cancelled = false;
    const domId = phase6Recommendation.topDomain.domainId || 'ai';

    const prereqIds =
      resultsData?.declaredPrerequisites ||
      resultsData?.prerequisiteProfile?.declaredPrerequisites ||
      [];
    const mappedPrereqs = Array.isArray(prereqIds)
      ? prereqIds.map((id) => PREREQ_TO_SKILL_TEXT[id] || id).filter(Boolean)
      : [];
    const customPart = resultsData?.customKnowledge ? [resultsData.customKnowledge] : [];
    const combined = [...mappedPrereqs, ...customPart].join(', ').trim();
    const initialSkills =
      combined ||
      DOMAIN_DEFAULT_SKILLS[domId] ||
      'Python, SQL, Machine Learning';

    const runInitialPrediction = async () => {
      setMlLoading(true);
      const data = await predictDomainAndMarket({
        skills: initialSkills,
        preferredDomain: domId,
      });
      if (!cancelled) {
        setMlMarketData(data);
        setMlLoading(false);
      }
    };

    runInitialPrediction();
    return () => {
      cancelled = true;
    };
  }, [
    resultsData,
    phase6Recommendation?.topDomain,
    resultsData?.declaredPrerequisites,
    resultsData?.prerequisiteProfile?.declaredPrerequisites,
    resultsData?.customKnowledge,
  ]);

  // Loading State
  if (loading) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-3)' }}>
        <div className="state-container" style={{ maxWidth: '440px', width: '100%' }}>
          <Loader2 size={36} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
          <h2 className="state-title">Loading your result...</h2>
          <p className="state-description">Analyzing your quiz answers, problem-solving style, and career fit...</p>
        </div>
      </div>
    );
  }

  // No Result State (e.g., all "I don't know" or insufficient real answers)
  if (resultsData?.noResult || phase6Recommendation?.noResult) {
    const summary = resultsData?.readiness_summary || {};
    const totalShown = summary.total_questions ?? (resultsData?.auditTrail?.length || 0);
    const answeredCount = summary.answered_count ?? 0;
    const dontKnowCount = summary.dont_know_count ?? 0;
    const skippedCount = summary.skipped_count ?? 0;

    return (
      <div style={{
        minHeight: '100%',
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text)',
        padding: 'var(--space-4) var(--space-2) var(--space-8)',
      }}>
        <div style={{ maxWidth: '780px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div
            className="card"
            style={{
              padding: 'clamp(var(--space-3), 4vw, var(--space-5))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 'var(--space-3)',
              border: '2px solid var(--color-border)',
            }}
          >
            <HelpCircle size={48} style={{ color: 'var(--color-accent)' }} />
            <div>
              <span className="mono-tag">Assessment Incomplete — No Domain Recommended</span>
              <h1 style={{ margin: 'var(--space-1) 0 var(--space-1) 0', fontSize: 'clamp(1.5rem, 3vw, 2rem)', color: 'var(--color-text)' }}>
                {resultsData?.noResultTitle || 'No Result — Not Enough Answers'}
              </h1>
              <p style={{ margin: 0, color: 'var(--color-text-2)', fontSize: 'var(--text-base)', lineHeight: 1.65, maxWidth: '600px' }}>
                {resultsData?.noResultMessage ||
                  'Because you selected "I don\'t know" or skipped too many questions, we did not generate a domain recommendation. Please retake the assessment and choose at least 15 options that match your curiosity.'}
              </p>
            </div>

            {totalShown > 0 && (
              <div
                style={{
                  width: '100%',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: 'var(--space-2)',
                  marginTop: 'var(--space-1)',
                }}
              >
                <div style={{ padding: 'var(--space-2)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)' }}>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-3)', fontFamily: 'var(--font-mono)' }}>QUESTIONS</div>
                  <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--color-text)' }}>{totalShown}</div>
                </div>
                <div style={{ padding: 'var(--space-2)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)' }}>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-3)', fontFamily: 'var(--font-mono)' }}>ANSWERED</div>
                  <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--color-text)' }}>{answeredCount}</div>
                </div>
                <div style={{ padding: 'var(--space-2)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)' }}>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-3)', fontFamily: 'var(--font-mono)' }}>I DON&apos;T KNOW</div>
                  <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--color-accent)' }}>{dontKnowCount}</div>
                </div>
                <div style={{ padding: 'var(--space-2)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)' }}>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-3)', fontFamily: 'var(--font-mono)' }}>SKIPPED</div>
                  <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--color-text-2)' }}>{skippedCount}</div>
                </div>
              </div>
            )}

            <div
              style={{
                width: '100%',
                padding: 'var(--space-2) var(--space-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-bg-alt)',
                borderLeft: '3px solid var(--color-accent)',
                textAlign: 'left',
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-2)',
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: 'var(--color-text)' }}>Tip:</strong> Interest questions have no right or wrong answer. Pick whichever option sounds closest to what you&apos;d enjoy exploring, or browse the domains list first to see what each CSE path is about.
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', justifyContent: 'center', marginTop: 'var(--space-1)' }}>
              <button
                type="button"
                onClick={() => navigate('/quiz')}
                className="btn-primary"
              >
                <RotateCcw size={18} />
                <span>Retake Assessment</span>
              </button>
              <Link to="/domains" className="btn-secondary">
                <span>Explore All CSE Domains</span>
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Empty State
  if (!resultsData || !phase6Recommendation?.topDomain) {
    return (
      <div style={{
        minHeight: '100%',
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text)',
        padding: 'var(--space-4) var(--space-2) var(--space-8)',
      }}>
        <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="state-container" style={{ width: '100%' }}>
            <HelpCircle size={44} style={{ color: 'var(--color-text-3)' }} />
            <h2 className="state-title">No Assessment Result Yet</h2>
            <p className="state-description">
              You haven&apos;t completed the career assessment yet. Answer short questions about logic and interests to see your recommended CSE domain.
            </p>
            <div style={{ marginTop: 'var(--space-2)' }}>
              <Link to="/quiz" className="btn-primary">
                Start Assessment <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const topDomain = phase6Recommendation.topDomain;
  const whyThisOneBullets = (phase6Recommendation.whyThisOne || []).slice(0, 3);

  const phase4Bundle = getPhase4DomainBundle(topDomain.domainId);
  const matchedDomain =
    domainsData.find((d) => d.id === topDomain.domainId) ||
    phase4Bundle?.domain ||
    domainsData[0];

  const domainSummary =
    phase4Bundle?.domain?.overview ||
    topDomain.overview ||
    matchedDomain?.description ||
    'Best match based on the choices you made in the quiz, your problem-solving style, and Indian job-market demand.';

  return (
    <div style={{
      minHeight: '100%',
      backgroundColor: 'var(--color-bg)',
      color: 'var(--color-text)',
      padding: 'var(--space-4) var(--space-2) var(--space-8)',
    }}>
      <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>

        {/* ============================================================
            STEP 1: ONLY THE TOP RECOMMENDED DOMAIN
            ============================================================ */}
        <section aria-labelledby="recommended-domain-heading">
          <div style={{ marginBottom: 'var(--space-1)' }}>
            <span className="mono-tag">Your Recommended Specialization</span>
          </div>

          <div
            className="card"
            style={{
              border: '2px solid var(--color-accent)',
              padding: 'clamp(var(--space-3), 4vw, var(--space-5))',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              <div style={{ flex: '1 1 320px' }}>
                <h1 id="recommended-domain-heading" style={{ margin: '0 0 var(--space-1) 0', color: 'var(--color-text)' }}>
                  {topDomain.title}
                </h1>
                <p style={{ fontSize: 'var(--text-base)', color: 'var(--color-text-2)', maxWidth: '620px', margin: 0, lineHeight: 1.6 }}>
                  {domainSummary}
                </p>
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'var(--color-accent-lt)',
                  border: '1.5px solid var(--color-accent)',
                  borderRadius: 'var(--radius-md)',
                  padding: 'var(--space-2) var(--space-3)',
                  minWidth: '124px',
                }}
              >
                <span style={{ fontSize: 'var(--text-3xl)', fontWeight: 800, color: 'var(--color-accent)', lineHeight: 1 }}>
                  {topDomain.finalScorePct}%
                </span>
                <span style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--color-text)', marginTop: '4px' }}>
                  FINAL SCORE
                </span>
              </div>
            </div>

            {/* Single clear primary CTA directly to the recommended domain's page */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 'var(--space-2)',
                paddingTop: 'var(--space-2)',
                borderTop: '1px solid var(--color-border)',
              }}
            >
              <Link
                to={`/domain/${topDomain.domainId}`}
                className="btn-primary"
                style={{ flex: '1 1 260px' }}
              >
                <span>Open {topDomain.title} Domain Page</span>
                <ArrowRight size={18} />
              </Link>
              <Link
                to={`/roadmap/${topDomain.domainId}`}
                className="btn-secondary"
                style={{ flex: '0 1 auto' }}
              >
                <span>Semester Roadmap</span>
                <ExternalLink size={16} />
              </Link>
              <button
                type="button"
                onClick={() => navigate('/quiz')}
                className="btn-ghost"
                style={{ fontSize: 'var(--text-sm)' }}
              >
                <RotateCcw size={16} />
                <span>Retake Assessment</span>
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================
            STEP 2: WHY THIS ONE (MAX 3 BULLETS)
            ============================================================ */}
        <section id="why-this-one-section" aria-labelledby="why-this-one-heading">
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
              <CheckCircle2 size={22} style={{ color: 'var(--color-success)' }} />
              <h2 id="why-this-one-heading" style={{ fontSize: 'var(--text-xl)', margin: 0 }}>
                Why this one
              </h2>
            </div>

            <ul
              style={{
                margin: 0,
                paddingLeft: 'var(--space-3)',
                color: 'var(--color-text-2)',
                fontSize: 'var(--text-base)',
                lineHeight: 1.7,
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-1)',
              }}
            >
              {whyThisOneBullets.map((bullet, idx) => (
                <li key={idx}>{bullet}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============================================================
            STEP 2.5: INDIAN TECH JOB MARKET (2026)
            ============================================================ */}
        <MlMarketSection
          mlMarketData={mlMarketData}
          mlLoading={mlLoading}
        />
      </div>
    </div>
  );
}

/**
 * Indian Tech Job Market Insights and fresher-friendly job openings section
 * for the completed assessment Results view.
 */
function MlMarketSection({
  mlMarketData,
  mlLoading,
}) {
  return (
    <section aria-labelledby="ml-market-heading">
      <div
        className="card"
        style={{
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--color-accent)',
                marginBottom: '6px',
              }}
            >
              <Sparkles size={14} />
              <span>ML Domain Fit &amp; Indian Tech Market</span>
            </div>
            <h2
              id="ml-market-heading"
              style={{
                margin: 0,
                fontSize: '1.3rem',
                fontWeight: 700,
                color: 'var(--color-text)',
              }}
            >
              Real-World Skill Readiness &amp; Job Openings
            </h2>
            <p
              style={{
                margin: '6px 0 0',
                fontSize: '0.92rem',
                color: 'var(--color-text-2)',
              }}
            >
              Live Indian tech market insights and fresher-friendly job openings tailored to your recommended specialization.
            </p>
          </div>
        </div>

        {mlLoading && !mlMarketData && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '16px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-2)',
            }}
          >
            <Loader2 size={18} className="animate-spin" />
            <span>Querying Indian job market data...</span>
          </div>
        )}

        {mlMarketData && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Indian Market Insights Stats Bar */}
            {mlMarketData.market_insights && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-bg)',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-3)' }}>
                    Total Active Openings
                  </div>
                  <div
                    style={{
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      color: 'var(--color-text)',
                      marginTop: '4px',
                    }}
                  >
                    {Number(mlMarketData.market_insights.total_openings || 0).toLocaleString('en-IN')}
                  </div>
                </div>

                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-bg)',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-3)' }}>
                    Fresher-Friendly Share
                  </div>
                  <div
                    style={{
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      color: 'var(--color-success)',
                      marginTop: '4px',
                    }}
                  >
                    {Number(mlMarketData.market_insights.fresher_friendly_ratio_pct || 0).toFixed(1)}%
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--color-text-2)', marginTop: '2px' }}>
                    {Number(mlMarketData.market_insights.fresher_friendly_count || 0).toLocaleString('en-IN')} entry-level roles
                  </div>
                </div>

                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-bg)',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-3)' }}>
                    Median Salary &amp; IQR
                  </div>
                  <div
                    style={{
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      color: 'var(--color-accent)',
                      marginTop: '4px',
                    }}
                  >
                    {mlMarketData.market_insights.median_salary_lpa != null
                      ? `₹${mlMarketData.market_insights.median_salary_lpa} LPA`
                      : 'N/A'}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--color-text-2)', marginTop: '2px' }}>
                    Range: {mlMarketData.market_insights.salary_range_lpa || 'Competitive'}
                  </div>
                </div>

                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-bg)',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: 'var(--color-text-3)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <MapPin size={13} />
                    <span>Top Hiring Hubs</span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '6px',
                      marginTop: '6px',
                    }}
                  >
                    {(mlMarketData.market_insights.top_hiring_hubs || []).slice(0, 4).map((hub) => (
                      <span
                        key={hub.city}
                        className="mono-tag"
                        style={{
                          fontSize: '0.75rem',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--color-surface)',
                          border: '1px solid var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        {hub.city} ({hub.count})
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Matching Indian Job Listings */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  marginBottom: '12px',
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--color-text)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Briefcase size={18} />
                  <span>Matching Indian Tech Job Openings</span>
                </h3>
                <span style={{ fontSize: '0.82rem', color: 'var(--color-text-3)' }}>
                  Prioritizing fresher-friendly roles
                </span>
              </div>

              {(mlMarketData.job_listings || []).length > 0 ? (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: '12px',
                  }}
                >
                  {mlMarketData.job_listings.map((job, idx) => (
                    <div
                      key={`${job.job_title}-${job.company_name}-${idx}`}
                      style={{
                        padding: '14px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-bg)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '8px',
                          }}
                        >
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: '0.95rem',
                              color: 'var(--color-text)',
                              lineHeight: 1.35,
                            }}
                          >
                            {job.job_title}
                          </div>
                          {job.is_fresher_friendly && (
                            <span
                              className="mono-tag"
                              style={{
                                flexShrink: 0,
                                fontSize: '0.7rem',
                                padding: '2px 7px',
                                borderRadius: '999px',
                                backgroundColor: 'var(--color-accent-lt)',
                                color: 'var(--color-success)',
                                border: '1px solid var(--color-border)',
                                fontWeight: 700,
                              }}
                            >
                              Fresher Friendly
                            </span>
                          )}
                        </div>

                        <div
                          style={{
                            fontSize: '0.86rem',
                            color: 'var(--color-text-2)',
                            marginTop: '4px',
                          }}
                        >
                          {job.company_name} &bull; {job.primary_city}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          paddingTop: '8px',
                          borderTop: '1px solid var(--color-border)',
                          fontSize: '0.82rem',
                        }}
                      >
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                          <span
                            className="mono-tag"
                            style={{ fontWeight: 700, color: 'var(--color-accent)' }}
                          >
                            {job.salary_display ||
                              (job.salary_midpoint_lpa != null
                                ? `₹${job.salary_midpoint_lpa} LPA`
                                : 'Competitive')}
                          </span>
                          {job.experience_raw && (
                            <span style={{ color: 'var(--color-text-3)' }}>
                              {job.experience_raw}
                            </span>
                          )}
                        </div>

                        {job.job_url && (
                          <a
                            href={job.job_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontWeight: 600,
                              color: 'var(--color-accent)',
                              textDecoration: 'none',
                            }}
                          >
                            <span>Apply</span>
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-text-2)',
                    fontSize: '0.9rem',
                  }}
                >
                  No live job openings returned for the current filter.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
