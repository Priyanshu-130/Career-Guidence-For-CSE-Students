import React, { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { User, Mail, Lock, School, Calendar, BookOpen, Loader2, ArrowRight, ArrowLeft, Compass, CheckCircle } from 'lucide-react';
import { getApiBaseUrl } from '../utils/roadmapHelper';
import { hasHeroBeenShown } from '../utils/heroSession';

export default function Register() {
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', college: '', year: '1st Year', branch: 'CSE'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  if (!hasHeroBeenShown()) {
    return <Navigate to="/" replace />;
  }

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await resp.json();
      if (resp.ok) {
        navigate('/login');
      } else {
        setError(data.message || 'Registration failed');
      }
    } catch (err) {
      setError('Connection failed. Backend may be offline.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      gridTemplateColumns: '1.2fr 1fr',
      backgroundColor: 'var(--bg-page)',
      color: 'var(--ink-primary)',
      fontFamily: 'var(--font-body)',
    }}>
      {/* Visual Side (Left) */}
      <div style={{ 
        position: 'relative', 
        background: 'var(--bg-left-gradient)',
        display: 'flex', 
        flexDirection: 'column', 
        justifyContent: 'center', 
        padding: '6rem',
        overflow: 'hidden',
        borderRight: '1px solid var(--hairline)'
      }}>
        {/* Glow Effects */}
        <div style={{ 
          position: 'absolute', top: '10%', left: '10%', width: '400px', height: '400px', 
          background: 'radial-gradient(circle, rgba(91, 108, 249, 0.14) 0%, transparent 70%)', 
          filter: 'blur(60px)' 
        }}></div>

        <div style={{ position: 'relative', zIndex: 1 }} className="animate-in">
          <Link
            to="/"
            aria-label="Back to CSE PathFinder home"
            style={{ 
              width: '56px', height: '56px', background: 'var(--ink-primary)',
              border: '1px solid var(--hairline)',
              boxShadow: 'var(--shadow-soft)',
              borderRadius: '8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', 
              color: '#FFFFFF', marginBottom: '2.5rem', textDecoration: 'none'
            }}
          >
            <Compass size={28} />
          </Link>
          
          <h1 style={{ fontSize: '4.25rem', fontWeight: 700, letterSpacing: '-0.028em', lineHeight: 0.98, marginBottom: '1.75rem', color: 'var(--ink-primary)', fontFamily: 'var(--font-display)', textTransform: 'uppercase' }}>
            Build Your <span style={{ color: 'var(--accent-coral)' }}>Legacy.</span>
          </h1>
          
          <p style={{ fontSize: '1.125rem', fontWeight: 400, color: 'var(--ink-secondary)', maxWidth: '500px', lineHeight: 1.45, letterSpacing: '-0.008em', textWrap: 'balance', marginBottom: '3.5rem' }}>
            Join thousands of engineering students discovering their true specialized potential through our advanced curriculum mapping.
          </p>

          <div style={{ display: 'grid', gap: '1.35rem' }}>
            {['Personalized 8-Semester Roadmaps', 'Adaptive Psychometric Diagnostics', 'Persistent Progress Tracking'].map(feat => (
              <div key={feat} style={{ display: 'flex', gap: '1rem', alignItems: 'center', color: 'var(--ink-primary)' }}>
                <CheckCircle size={20} color="var(--accent-mint)" />
                <span style={{ fontWeight: 500, fontSize: '0.95rem', color: 'var(--ink-secondary)' }}>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ position: 'absolute', bottom: '3rem', left: '6rem', color: 'var(--ink-muted)', fontSize: '0.8125rem', fontWeight: 500, letterSpacing: '0.02em', fontFamily: 'var(--font-mono)' }}>
          ESTABLISHED 2026 // CSE PATHFINDER
        </div>
      </div>

      {/* Form Side (Right) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem', backgroundColor: 'var(--bg-page)' }}>
        <div style={{ width: '100%', maxWidth: '460px' }} className="animate-in">
          <div style={{ marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Link
              to="/"
              className="btn-top-pill"
            >
              <ArrowLeft size={16} /> Back to Home
            </Link>
            <Link
              to="/login"
              style={{
                fontSize: '14px',
                fontWeight: 500,
                letterSpacing: '-0.02em',
                color: 'var(--accent-indigo)',
                textDecoration: 'none',
              }}
            >
              Sign In
            </Link>
          </div>
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '2.25rem', fontWeight: 500, letterSpacing: '-0.025em', textTransform: 'uppercase', marginBottom: '0.5rem', color: 'var(--ink-primary)', fontFamily: 'var(--font-display)' }}>Register Account</h2>
            <p style={{ color: 'var(--ink-secondary)', fontWeight: 400, lineHeight: 1.45, letterSpacing: '-0.008em', textWrap: 'balance', fontSize: '1rem' }}>Start your specialized engineering journey today</p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1.25rem' }}>
            {error && (
              <div style={{ 
                padding: '1rem', background: 'rgba(217, 119, 6, 0.10)', border: '1px solid rgba(217, 119, 6, 0.35)', 
                color: '#92400E', borderRadius: '6px', fontSize: '0.8125rem', fontWeight: 500
              }}>
                {error}
              </div>
            )}

            <div style={{ position: 'relative' }}>
              <User size={18} style={{ ...iconStyle }} />
              <input name="name" placeholder="Full Name" required onChange={handleChange} className="form-input" style={{ paddingLeft: '3rem' }} />
            </div>

            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ ...iconStyle }} />
              <input name="email" type="email" placeholder="Email Address" required onChange={handleChange} className="form-input" style={{ paddingLeft: '3rem' }} />
            </div>

            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ ...iconStyle }} />
              <input name="password" type="password" placeholder="Create Password" required onChange={handleChange} className="form-input" style={{ paddingLeft: '3rem' }} />
            </div>

            <div style={{ position: 'relative' }}>
              <School size={18} style={{ ...iconStyle }} />
              <input name="college" placeholder="College/University Name" required onChange={handleChange} className="form-input" style={{ paddingLeft: '3rem' }} />
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ position: 'relative' }}>
                <Calendar size={18} style={{ ...iconStyle }} />
                <select name="year" onChange={handleChange} className="form-input" style={{ paddingLeft: '3rem', appearance: 'none' }}>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </div>
              <div style={{ position: 'relative' }}>
                <BookOpen size={18} style={{ ...iconStyle }} />
                <select name="branch" onChange={handleChange} className="form-input" style={{ paddingLeft: '3rem', appearance: 'none' }}>
                  <option value="CSE">CSE</option>
                  <option value="IT">IT</option>
                  <option value="ECE">ECE</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', padding: '1rem', marginTop: '1rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : <>Create Professional Profile <ArrowRight size={18} /></>}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: '2.5rem', fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
            Already registered? <Link to="/login" style={{ fontSize: '14px', color: 'var(--accent-coral)', fontWeight: 500, letterSpacing: '-0.02em', textDecoration: 'underline' }}>Login to Dashboard</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

const iconStyle = { position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' };
