import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, 
  Filter
} from 'lucide-react';

import { computeItemAnalytics, updateQuestionStatus, explainResult } from '../data/adaptive/analyticsEngine';
import { DEMO_SCENARIOS } from '../data/adaptive/demoScenarios';
import { domainMapping } from '../data/adaptive/adaptiveEngine';

import itemBankData from '../data/adaptive/item_bank.json';
import rulesConfig from '../data/adaptive/rules_version.json';
import mappingConfig from '../data/adaptive/domain_mapping_version.json';

export default function AdminDashboard() {
  const [bank, setBank] = useState(itemBankData.questions || []);
  const [analytics, setAnalytics] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [filterFlag, setFilterFlag] = useState('all');
  const [selectedScenarioId, setSelectedScenarioId] = useState(DEMO_SCENARIOS[0].id);
  const [scenarioExplanation, setScenarioExplanation] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  // 1. Compute Analytics
  useEffect(() => {
    const combinedAttempts = [];
    DEMO_SCENARIOS.forEach(sc => {
      sc.attempts.forEach(att => {
        combinedAttempts.push({
          ...att,
          student_email: sc.student.email
        });
      });
    });

    // Also include real student attempts recorded in localStorage
    try {
      const realAttemptsRaw = localStorage.getItem('cpath_assessment_attempts');
      if (realAttemptsRaw) {
        const realList = JSON.parse(realAttemptsRaw);
        if (Array.isArray(realList)) {
          realList.forEach(att => {
            const skippedFlag = Boolean(
              att.isSkipped ?? att.is_skipped ?? (att.status === 'skipped' || att.answer === 'skipped' || att.answer === 'SKIP')
            );
            combinedAttempts.push({
              question_id: att.questionId || att.question_id,
              correct: att.isCorrect ?? att.correct ?? false,
              answer: att.selectedAnswer || att.answer || '',
              is_dont_know: att.isDontKnow ?? att.is_dont_know ?? false,
              is_skipped: skippedFlag,
              status: att.status || (skippedFlag ? 'skipped' : undefined),
              time_taken: att.timeSpentSeconds || att.time_taken || 20,
              student_email: att.studentEmail || att.student_email || 'student@pathfinder.edu'
            });
          });
        }
      }
    } catch (e) {
      console.warn('Could not read local attempts:', e);
    }

    const results = computeItemAnalytics(bank, combinedAttempts);
    setAnalytics(results);
  }, [bank]);

  // 2. Compute Explainability for Selected Scenario
  useEffect(() => {
    const sc = DEMO_SCENARIOS.find(s => s.id === selectedScenarioId) || DEMO_SCENARIOS[0];
    const hypothesis = domainMapping(sc.riasecVector, null, mappingConfig);
    const exp = explainResult({
      studentEmail: sc.student.email,
      studentProfile: sc.student,
      diagnosticResults: sc.diagnosticResults,
      attempts: sc.attempts,
      mastery: sc.mastery,
      hypothesisResult: hypothesis,
      behaviorEvents: sc.behaviorEvents
    });
    setScenarioExplanation(exp);
  }, [selectedScenarioId]);

  // 3. Admin Status Toggle (e.g. Retire item)
  const handleToggleRetire = (questionId, currentStatus) => {
    try {
      const nextStatus = currentStatus === 'retired' ? 'approved' : 'retired';
      const reason = nextStatus === 'retired' ? 'Flagged and retired by curriculum administrator via Admin Console.' : 'Re-approved by administrator.';
      const res = updateQuestionStatus(bank, questionId, nextStatus, reason);
      setBank(res.updatedBank);
      setStatusMessage(res.message);
      setTimeout(() => setStatusMessage(''), 4000);
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredItems = bank.filter(item => {
    const matchesTopic = selectedTopic === 'all' || item.topic === selectedTopic;
    const itemAnalytics = analytics.find(a => a.questionId === item.id);
    const flags = itemAnalytics?.flags || [];
    const matchesFlag = filterFlag === 'all' 
      || (filterFlag === 'flagged' && flags.length > 0)
      || (filterFlag === 'retired' && item.status === 'retired')
      || (filterFlag === 'approved' && item.status === 'approved')
      || flags.includes(filterFlag);
    return matchesTopic && matchesFlag;
  });

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'transparent',
      color: 'var(--ink-primary)',
      fontFamily: 'var(--font-body)',
      padding: '2.5rem 1.5rem 6rem'
    }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        
        {/* HEADER */}
        <div style={{ marginBottom: '3rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.35rem 0.85rem',
            backgroundColor: 'rgba(245, 158, 11, 0.10)',
            border: '1px solid var(--accent-indigo)',
            color: 'var(--accent-indigo)',
            fontWeight: 700,
            fontSize: '0.75rem',
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: '1rem'
          }}>
            <ShieldCheck size={16} /> CURRICULUM ADMINISTRATION & EXPLAINABILITY
          </div>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2.5rem, 5vw, 4rem)',
            fontWeight: 800,
            textTransform: 'uppercase',
            color: 'var(--ink-primary)',
            margin: '0 0 1rem 0'
          }}>
            ADAPTIVE ENGINE <span style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', color: 'var(--accent-indigo)', textTransform: 'none' }}>Console & Analytics</span>
          </h1>
          <p style={{ color: 'var(--ink-secondary)', fontSize: '1.0625rem', maxWidth: '820px', margin: 0, lineHeight: 1.6 }}>
            Inspect question status, psychometric analytics, audit event logs, and review the transparent mathematical derivations behind student topic levels and domain recommendations.
          </p>
        </div>

        {statusMessage && (
          <div style={{
            padding: '1rem 1.5rem',
            backgroundColor: 'rgba(16, 185, 129, 0.10)',
            border: '1px solid #059669',
            color: '#059669',
            marginBottom: '2rem',
            fontWeight: 700,
            fontSize: '0.875rem'
          }}>
            ✓ {statusMessage}
          </div>
        )}

        {/* SECTION 1: LIVE EXPLAIN MY RESULT SCREEN (DEMO SCENARIOS) */}
        <div style={{
          backgroundColor: 'var(--surface-card)',
          border: '1px solid var(--hairline)',
          borderRadius: '1.25rem',
          padding: '2.5rem',
          marginBottom: '3rem',
          boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
            <div>
              <h2 style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.75rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                color: 'var(--ink-primary)',
                margin: '0 0 0.35rem 0'
              }}>
                🔍 "Explain My Result" Inspection View
              </h2>
              <p style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)', margin: 0 }}>
                Select any benchmark demo scenario to inspect its full transparent derivation report.
              </p>
            </div>
            <select 
              value={selectedScenarioId} 
              onChange={(e) => setSelectedScenarioId(e.target.value)}
              style={{
                minWidth: '320px',
                padding: '0.75rem 1rem',
                backgroundColor: 'var(--surface-card)',
                border: '1px solid var(--hairline)',
                color: 'var(--ink-primary)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.875rem',
                outline: 'none'
              }}
            >
              {DEMO_SCENARIOS.map(s => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>

          {scenarioExplanation && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
              <div style={{
                padding: '1.25rem 1.5rem',
                backgroundColor: 'var(--surface-input)',
                border: '1px solid var(--hairline)',
                borderLeft: '4px solid var(--accent-indigo)'
              }}>
                <div style={{ fontWeight: 800, color: 'var(--ink-primary)', fontSize: '1rem', marginBottom: '0.35rem' }}>
                  Student Dossier: {scenarioExplanation.studentEmail}
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--ink-secondary)', fontFamily: 'var(--font-mono)' }}>
                  Rules Version: {scenarioExplanation.modelRuleVersion} · Hypothesis Version: {scenarioExplanation.mappingVersion}
                </div>
              </div>

              {/* Topic Level Derivations */}
              <div>
                <h4 style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: 'var(--ink-primary)',
                  margin: '0 0 1rem 0'
                }}>
                  Topic Mastery Placements
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                  {Object.values(scenarioExplanation.topicExplanations).map(exp => (
                    <div key={exp.topic} style={{ padding: '1.25rem', backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)' }}>
                      <div style={{ textTransform: 'uppercase', fontWeight: 800, fontSize: '1rem', color: 'var(--accent-indigo)', fontFamily: 'var(--font-mono)', marginBottom: '0.35rem' }}>
                        {exp.topic}
                      </div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--ink-primary)', marginBottom: '0.5rem' }}>
                        Assigned Level: 0{exp.finalLevel} / 04 (Confidence: {exp.confidence})
                      </div>
                      <p style={{ fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.5, marginBottom: '0.75rem' }}>
                        {exp.summaryText}
                      </p>
                      {exp.ladderTransitions.length > 0 && (
                        <div style={{ borderTop: '1px dashed var(--hairline)', paddingTop: '0.5rem', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                          <strong>Ladder Events:</strong>
                          <ul style={{ margin: '0.25rem 0 0 1rem', padding: 0 }}>
                            {exp.ladderTransitions.map((evt, i) => (
                              <li key={i}>{evt}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Domain Score Derivations */}
              <div>
                <h4 style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: 'var(--ink-primary)',
                  margin: '0 0 1rem 0'
                }}>
                  Domain Affinity Formula Derivations
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
                  {scenarioExplanation.domainExplanations.map(dom => (
                    <div key={dom.domainId} style={{ padding: '1.25rem', backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <span style={{ fontWeight: 800, color: 'var(--ink-primary)' }}>Rank #{dom.rank}: {dom.title}</span>
                        <span style={{ fontWeight: 800, color: 'var(--accent-indigo)' }}>{dom.compositeScore}%</span>
                      </div>
                      <div style={{
                        fontSize: '0.75rem',
                        color: 'var(--ink-primary)',
                        fontFamily: 'var(--font-mono)',
                        marginBottom: '0.75rem',
                        backgroundColor: 'var(--surface-input)',
                        border: '1px solid var(--hairline)',
                        padding: '0.5rem'
                      }}>
                        {dom.derivationFormula}
                      </div>
                      <p style={{ fontSize: '0.8125rem', color: 'var(--ink-secondary)', margin: 0, lineHeight: 1.5 }}>
                        {dom.reasoning}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}
        </div>

        {/* SECTION 2: QUESTION BANK MANAGEMENT & PSYCHOMETRIC ANALYTICS */}
        <div style={{
          backgroundColor: 'var(--surface-card)',
          border: '1px solid var(--hairline)',
          borderRadius: '1.25rem',
          padding: '2.5rem',
          marginBottom: '3rem',
          boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
            <div>
              <h2 style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.75rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                color: 'var(--ink-primary)',
                margin: '0 0 0.35rem 0'
              }}>
                📊 Item Bank Diagnostics & Lifecycle Management
              </h2>
              <p style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)', margin: 0 }}>
                Audit % correct (facility), 'I don't know' rates, skip rates, and retire or approve items using automated psychometric flags.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                style={{ padding: '0.65rem 1rem', backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)', color: 'var(--ink-primary)', fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}
              >
                <option value="all">All Topics</option>
                <option value="python">Python</option>
                <option value="sql">SQL</option>
                <option value="java">Java</option>
                <option value="bebras_logic">Bebras Logic</option>
                <option value="starter_diagnostic">Diagnostic</option>
                <option value="career_interest">Interest</option>
              </select>

              <select
                value={filterFlag}
                onChange={(e) => setFilterFlag(e.target.value)}
                style={{ padding: '0.65rem 1rem', backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)', color: 'var(--ink-primary)', fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}
              >
                <option value="all">All Statuses & Flags</option>
                <option value="flagged">Any Warning Flag</option>
                <option value="too_easy">Too Easy (&gt;90% pass)</option>
                <option value="too_hard">Too Hard (&lt;20% pass)</option>
                <option value="high_idk_rate">High IDK (&gt;60%)</option>
                <option value="confusing">Confusing / Misleading</option>
                <option value="retired">Retired Items</option>
                <option value="approved">Approved Items</option>
              </select>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--hairline)', color: 'var(--accent-indigo)', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                  <th style={{ padding: '0.85rem' }}>ID & TOPIC</th>
                  <th style={{ padding: '0.85rem' }}>QUESTION SNIPPET</th>
                  <th style={{ padding: '0.85rem' }}>DIFF</th>
                  <th style={{ padding: '0.85rem' }}>STATUS</th>
                  <th style={{ padding: '0.85rem' }}>FACILITY %</th>
                  <th style={{ padding: '0.85rem' }}>IDK %</th>
                  <th style={{ padding: '0.85rem' }}>SKIP %</th>
                  <th style={{ padding: '0.85rem' }}>FLAGS & ADVICE</th>
                  <th style={{ padding: '0.85rem' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.slice(0, 15).map(item => {
                  const itemStat = analytics.find(a => a.questionId === item.id);
                  const isRetired = item.status === 'retired';
                  const flags = itemStat?.flags || [];

                  return (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--hairline)', opacity: isRetired ? 0.6 : 1.0, backgroundColor: isRetired ? 'var(--surface-input)' : 'var(--surface-card)' }}>
                      <td style={{ padding: '0.85rem', fontWeight: 700 }}>
                        <div style={{ color: 'var(--ink-primary)' }}>{item.id}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--accent-indigo)', fontFamily: 'var(--font-mono)' }}>{item.topic}</div>
                      </td>
                      <td style={{ padding: '0.85rem', maxWidth: '300px' }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--ink-primary)' }}>
                          {item.questionText}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--ink-secondary)', fontFamily: 'var(--font-mono)' }}>{item.license}</div>
                      </td>
                      <td style={{ padding: '0.85rem', fontFamily: 'var(--font-mono)' }}>L0{item.difficulty}</td>
                      <td style={{ padding: '0.85rem' }}>
                        <span style={{ 
                          padding: '0.2rem 0.6rem',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          fontFamily: 'var(--font-mono)',
                          background: isRetired ? 'rgba(245, 158, 11, 0.10)' : 'rgba(16, 185, 129, 0.10)',
                          border: `1px solid ${isRetired ? 'var(--accent-indigo)' : '#059669'}`,
                          color: isRetired ? 'var(--accent-indigo)' : '#059669'
                        }}>
                          {item.status.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '0.85rem', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {itemStat?.facility !== null ? `${Math.round(itemStat.facility * 100)}%` : '—'}
                      </td>
                      <td style={{ padding: '0.85rem', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {itemStat?.idkRate !== null ? `${Math.round(itemStat.idkRate * 100)}%` : '—'}
                      </td>
                      <td style={{ padding: '0.85rem', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {itemStat?.skipRate !== null && itemStat?.skipRate !== undefined ? `${Math.round(itemStat.skipRate * 100)}%` : '—'}
                      </td>
                      <td style={{ padding: '0.85rem' }}>
                        {flags.length > 0 ? (
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                            {flags.map(f => (
                              <span key={f} style={{ padding: '0.15rem 0.45rem', backgroundColor: 'rgba(245, 158, 11, 0.10)', border: '1px solid #B45309', color: '#B45309', fontSize: '0.7rem', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                                {f}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: '#059669', fontSize: '0.75rem', fontWeight: 700 }}>✓ Healthy</span>
                        )}
                      </td>
                      <td style={{ padding: '0.85rem' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleRetire(item.id, item.status)}
                          style={{
                            padding: '0.4rem 0.85rem',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            fontFamily: 'var(--font-mono)',
                            cursor: 'pointer',
                            background: isRetired ? 'rgba(245, 158, 11, 0.10)' : 'var(--surface-card)',
                            color: isRetired ? 'var(--accent-indigo)' : 'var(--ink-primary)',
                            border: `1px solid ${isRetired ? 'var(--accent-indigo)' : 'var(--hairline)'}`
                          }}
                        >
                          {isRetired ? 'RE-APPROVE' : 'RETIRE'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 3: VERSIONED CONFIGURATIONS & METHODOLOGY NOTICE */}
        <div style={{
          backgroundColor: 'var(--surface-card)',
          border: '1px solid var(--hairline)',
          borderRadius: '1.25rem',
          padding: '2.5rem',
          boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
        }}>
          <h2 style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.75rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            color: 'var(--ink-primary)',
            margin: '0 0 1.25rem 0'
          }}>
            ⚙️ Active Versioned Configs & Honest Academic Disclosure
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
            <div style={{ backgroundColor: 'var(--surface-input)', border: '1px solid var(--hairline)', padding: '1.5rem' }}>
              <h4 style={{ fontWeight: 800, color: 'var(--ink-primary)', margin: '0 0 0.5rem 0' }}>Rules Engine: {rulesConfig.rules_version}</h4>
              <p style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)', lineHeight: 1.6, margin: 0 }}>
                Governs ladder promotion (2 consecutive correct), demotion (2 consecutive wrong), and topic question mix percentages.
              </p>
            </div>
            <div style={{ backgroundColor: 'var(--surface-input)', border: '1px solid var(--hairline)', padding: '1.5rem' }}>
              <h4 style={{ fontWeight: 800, color: 'var(--ink-primary)', margin: '0 0 0.5rem 0' }}>Hypothesis Mapping: {mappingConfig.mapping_version}</h4>
              <p style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)', lineHeight: 1.6, margin: 0 }}>
                {mappingConfig.disclaimer}. O*NET career exploration vectors are experimental hypotheses subject to student feedback recalibration.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
