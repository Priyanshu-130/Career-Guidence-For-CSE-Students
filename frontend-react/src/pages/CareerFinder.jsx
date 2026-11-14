import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CAREER_QUESTIONS, CAREER_PROFILES } from '../data/careerQuestions';
import { ChevronRight, ChevronLeft, RefreshCw, Zap, Check } from 'lucide-react';

export default function CareerFinder() {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState(new Array(CAREER_QUESTIONS.length).fill(null));
  const [showResult, setShowResult] = useState(false);
  const [finalDomain, setFinalDomain] = useState(null);

  const progress = ((currentIdx + 1) / CAREER_QUESTIONS.length) * 100;

  const handleSelect = (optionIdx) => {
    const newAnswers = [...answers];
    newAnswers[currentIdx] = optionIdx;
    setAnswers(newAnswers);
    
    setTimeout(() => {
      if (currentIdx < CAREER_QUESTIONS.length - 1) {
        setCurrentIdx(currentIdx + 1);
      } else {
        calculateResult(newAnswers);
      }
    }, 250);
  };

  const calculateResult = (finalAnswers) => {
    const totals = {};
    Object.keys(CAREER_PROFILES).forEach(id => totals[id] = 0);

    finalAnswers.forEach((ansIdx, qIdx) => {
      if (ansIdx === null) return;
      const scores = CAREER_QUESTIONS[qIdx].options[ansIdx].scores;
      Object.entries(scores).forEach(([domain, score]) => {
        if (totals[domain] !== undefined) totals[domain] += score;
      });
    });

    let topDomainId = Object.keys(totals).reduce((a, b) => totals[a] > totals[b] ? a : b);
    setFinalDomain(CAREER_PROFILES[topDomainId]);
    setShowResult(true);
  };

  if (showResult && finalDomain) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: 'var(--surface-input)',
        color: 'var(--ink-primary)',
        fontFamily: 'var(--font-body)',
        padding: '3rem 1.5rem 6rem'
      }}>
        <div style={{ maxWidth: '820px', margin: '0 auto', textAlign: 'center' }}>
          <div style={{
            backgroundColor: 'var(--surface-card)',
            border: '1px solid var(--hairline)',
            padding: '4rem 2.5rem'
          }}>
            <div style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: 'var(--accent-indigo)',
              fontWeight: 700,
              marginBottom: '1.5rem'
            }}>
              QUICK DIAGNOSTIC // VERDICT COMPILED
            </div>

            <div style={{ fontSize: '4.5rem', marginBottom: '1.5rem' }}>{finalDomain.icon}</div>
            
            <h1 style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.5rem, 5vw, 4rem)',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: 'var(--ink-primary)',
              margin: '0 0 1rem 0'
            }}>
              {finalDomain.name}
            </h1>

            <p style={{
              color: 'var(--ink-secondary)',
              fontSize: '1.125rem',
              lineHeight: 1.7,
              maxWidth: '620px',
              margin: '0 auto 3rem auto'
            }}>
              {finalDomain.description}
            </p>
            
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link 
                to={`/domain/${finalDomain.id}`} 
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  backgroundColor: 'var(--accent-indigo)',
                  color: '#FFFFFF',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.125rem',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  padding: '1rem 2.5rem',
                  textDecoration: 'none',
                  border: '1px solid var(--accent-indigo)',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--accent-indigo)';
                  e.currentTarget.style.borderColor = 'var(--accent-indigo)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--accent-indigo)';
                  e.currentTarget.style.borderColor = 'var(--accent-indigo)';
                }}
              >
                <span>EXPLORE THIS PATH</span>
                <ChevronRight size={18} />
              </Link>

              <button 
                onClick={() => { setShowResult(false); setCurrentIdx(0); setAnswers(new Array(CAREER_QUESTIONS.length).fill(null)); }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  backgroundColor: 'var(--surface-card)',
                  color: 'var(--ink-primary)',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.125rem',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  padding: '1rem 2rem',
                  border: '1px solid var(--hairline)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--accent-indigo)';
                  e.currentTarget.style.backgroundColor = 'var(--surface-input)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--hairline)';
                  e.currentTarget.style.backgroundColor = 'var(--surface-card)';
                }}
              >
                <RefreshCw size={16} />
                <span>RETAKE DIAGNOSTIC</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = CAREER_QUESTIONS[currentIdx];

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--surface-input)',
      color: 'var(--ink-primary)',
      fontFamily: 'var(--font-body)',
      padding: '2rem 1.5rem 6rem'
    }}>
      {/* Top progress track */}
      <div style={{ maxWidth: '920px', margin: '0 auto 2.5rem auto' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '1rem',
          borderBottom: '1px solid var(--hairline)',
          marginBottom: '1rem',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.75rem',
          color: 'var(--ink-secondary)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--ink-primary)' }}>
            <Zap size={14} style={{ color: 'var(--accent-indigo)' }} />
            <span style={{ fontWeight: 700 }}>RAPID CAREER DIAGNOSTIC</span>
          </div>
          <div>
            QUESTION {currentIdx + 1} OF {CAREER_QUESTIONS.length}
          </div>
        </div>

        <div style={{ height: '4px', width: '100%', backgroundColor: 'var(--hairline)' }}>
          <div style={{ 
            height: '100%', 
            width: `${progress}%`, 
            backgroundColor: 'var(--accent-indigo)',
            transition: 'width 0.3s ease'
          }} />
        </div>
      </div>

      <div style={{ maxWidth: '920px', margin: '0 auto' }}>
        
        {/* Question Header */}
        <div style={{ marginBottom: '3rem' }}>
          <div style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.75rem',
            fontWeight: 700,
            color: 'var(--accent-indigo)',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            marginBottom: '0.5rem'
          }}>
            QUESTION 0{currentIdx + 1} // SITUATIONAL PREFERENCE
          </div>
          <h2 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2.2rem, 5vw, 3.25rem)',
            fontWeight: 800,
            textTransform: 'uppercase',
            lineHeight: 1.05,
            color: 'var(--ink-primary)',
            margin: 0
          }}>
            {currentQ.text}
          </h2>
        </div>

        {/* Option Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.25rem'
        }}>
          {currentQ.options.map((opt, idx) => {
            const isSelected = answers[currentIdx] === idx;
            return (
              <button 
                key={idx}
                type="button"
                onClick={() => handleSelect(idx)}
                style={{ 
                  padding: '2rem', 
                  textAlign: 'left',
                  border: isSelected ? '2px solid var(--accent-indigo)' : '1px solid var(--hairline)',
                  backgroundColor: isSelected ? 'rgba(245, 158, 11, 0.10)' : 'var(--surface-card)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem'
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.borderColor = 'var(--accent-indigo)';
                    e.currentTarget.style.backgroundColor = 'var(--surface-input)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.borderColor = 'var(--hairline)';
                    e.currentTarget.style.backgroundColor = 'var(--surface-card)';
                  }
                }}
              >
                <div>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.75rem'
                  }}>
                    <div style={{
                      fontWeight: 800,
                      fontSize: '1.25rem',
                      fontFamily: 'var(--font-display)',
                      textTransform: 'uppercase',
                      color: 'var(--ink-primary)'
                    }}>
                      {opt.title}
                    </div>
                    <div style={{
                      width: '18px',
                      height: '18px',
                      border: `2px solid ${isSelected ? 'var(--accent-indigo)' : 'var(--hairline)'}`,
                      backgroundColor: isSelected ? 'var(--accent-indigo)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {isSelected && <Check size={12} color="#FFFFFF" />}
                    </div>
                  </div>

                  <div style={{
                    fontSize: '0.9375rem',
                    color: isSelected ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                    lineHeight: 1.6,
                    fontFamily: 'var(--font-body)'
                  }}>
                    {opt.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Back navigation */}
        <div style={{ marginTop: '3.5rem', display: 'flex', justifyContent: 'flex-start' }}>
          <button 
            type="button"
            onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))}
            disabled={currentIdx === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'transparent',
              border: 'none',
              color: 'var(--ink-secondary)',
              cursor: currentIdx === 0 ? 'default' : 'pointer',
              opacity: currentIdx === 0 ? 0 : 1,
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8125rem',
              fontWeight: 600,
              padding: '0.5rem 0'
            }}
          >
            <ChevronLeft size={16} />
            <span>PREVIOUS QUESTION</span>
          </button>
        </div>

      </div>
    </div>
  );
}
