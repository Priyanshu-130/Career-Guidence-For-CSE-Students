import React, { useState } from 'react';
import { HelpCircle, CheckCircle2, XCircle, ArrowRight, RefreshCw } from 'lucide-react';

export default function MiniQuiz({ questions, domainName }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState(new Array(questions.length).fill(null));
  const [showResult, setShowResult] = useState(false);

  const handleSelect = (val) => {
    const newAnswers = [...answers];
    newAnswers[currentIdx] = val;
    setAnswers(newAnswers);
    
    setTimeout(() => {
      if (currentIdx < questions.length - 1) {
        setCurrentIdx(currentIdx + 1);
      } else {
        setShowResult(true);
      }
    }, 400);
  };

  const reset = () => {
    setCurrentIdx(0);
    setAnswers(new Array(questions.length).fill(null));
    setShowResult(false);
  };

  if (showResult) {
    const score = answers.filter(a => a === true).length;
    const isFit = score >= 3;

    return (
      <div style={{
        backgroundColor: 'var(--surface-card)',
        border: '1px solid var(--hairline)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-soft)',
        padding: '3rem',
        textAlign: 'center'
      }}>
        <div style={{ marginBottom: '1.5rem' }}>
          {isFit ? <CheckCircle2 size={64} color="var(--accent-mint)" /> : <HelpCircle size={64} color="var(--accent-indigo)" />}
        </div>
        <h3 style={{
          fontFamily: 'var(--font-display)',
          fontSize: '2rem',
          fontWeight: 500,
          letterSpacing: '-0.025em',
          textTransform: 'uppercase',
          marginBottom: '1rem',
          color: 'var(--ink-primary)'
        }}>
          {isFit ? `Great Fit for ${domainName}!` : `Exploring ${domainName}...`}
        </h3>
        <p style={{ color: 'var(--ink-secondary)', fontSize: '1.0625rem', marginBottom: '2.5rem', lineHeight: 1.6 }}>
          You scored {score} out of {questions.length}. {isFit 
            ? "Your interests and skills align strongly with this domain's requirements." 
            : "This domain might be a new area for you. Check out the prerequisites and roadmap to learn more!"}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button 
            type="button"
            onClick={reset} 
            className="btn-secondary" 
            style={{ gap: '0.5rem', padding: '0.85rem 2rem' }}
          >
            <RefreshCw size={16} /> Retake
          </button>
        </div>
      </div>
    );
  }

  const q = questions[currentIdx];

  return (
    <div style={{
      backgroundColor: 'var(--surface-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 'var(--radius-lg)',
      boxShadow: 'var(--shadow-soft)',
      padding: '3rem'
    }}>
      <div style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-indigo)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>Aptitude Calibration</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', fontFamily: 'var(--font-mono)' }}>{currentIdx + 1} OF {questions.length}</span>
        </div>
        <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(15, 23, 42, 0.08)', borderRadius: '9999px', overflow: 'hidden' }}>
          <div style={{ width: `${((currentIdx + 1) / questions.length) * 100}%`, height: '100%', backgroundColor: 'var(--accent-indigo)', transition: 'width 0.3s' }}></div>
        </div>
      </div>

      <h4 style={{
        fontFamily: 'var(--font-display)',
        fontSize: '1.35rem',
        fontWeight: 500,
        letterSpacing: '-0.02em',
        lineHeight: 1.4,
        color: 'var(--ink-primary)',
        marginBottom: '2.5rem'
      }}>
        {q.q}
      </h4>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <button 
          type="button"
          onClick={() => handleSelect(true)}
          className="btn-primary" 
          style={{ justifyContent: 'space-between', padding: '1.25rem 2rem' }}
        >
          <span>YES, DEFINITELY</span>
          <ArrowRight size={18} />
        </button>
        <button 
          type="button"
          onClick={() => handleSelect(false)}
          className="btn-secondary" 
          style={{ justifyContent: 'space-between', padding: '1.25rem 2rem' }}
        >
          <span>NOT REALLY</span>
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
