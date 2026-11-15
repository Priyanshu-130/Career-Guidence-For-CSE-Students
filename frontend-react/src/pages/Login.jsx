import React, { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { hasHeroBeenShown } from '../utils/heroSession';
import { getApiBaseUrl } from '../utils/roadmapHelper';
import { Mail, Lock, Loader2, ArrowRight, ArrowLeft, Compass, ShieldCheck, Zap, UserCheck } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login, continuesAsGuest } = useAuth();
  const navigate = useNavigate();

  if (!hasHeroBeenShown()) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await resp.json();
      if (resp.ok && data.status === 'success') {
        login(data.student);
        navigate('/dashboard');
      } else {
        setError(data.message || 'Invalid email or password.');
      }
    } catch {
      setError('Connection failed. Backend server may be offline.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = () => {
    continuesAsGuest();
    navigate('/dashboard');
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
            Engineer Your <span style={{ color: 'var(--accent-coral)' }}>Potential.</span>
          </h1>

          <p style={{ fontSize: '1.125rem', fontWeight: 400, color: 'var(--ink-secondary)', maxWidth: '500px', lineHeight: 1.45, letterSpacing: '-0.008em', textWrap: 'balance', marginBottom: '3.5rem' }}>
            The professional diagnostic platform for CSE students to identify their ideal career trajectory using situational logic.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
            <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'flex-start' }}>
              <div style={{ padding: '0.75rem', background: 'var(--accent-coral-soft)', border: '1px solid rgba(242, 100, 64, 0.28)', borderRadius: '8px', color: 'var(--accent-coral)' }}>
                <Zap size={22} />
              </div>
              <div>
                <h4 style={{ fontSize: '12.5px', fontWeight: 500, letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '0.25rem', color: 'var(--ink-primary)', fontFamily: 'var(--font-display)' }}>Precision Diagnostics</h4>
                <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9375rem', fontWeight: 400, lineHeight: 1.45, letterSpacing: '-0.008em', margin: 0 }}>Evaluate interest, aptitude, and orientation across 9 domains.</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'flex-start' }}>
              <div style={{ padding: '0.75rem', background: 'var(--accent-mint-soft)', border: '1px solid rgba(16, 185, 129, 0.28)', borderRadius: '8px', color: 'var(--accent-mint)' }}>
                <ShieldCheck size={22} />
              </div>
              <div>
                <h4 style={{ fontSize: '12.5px', fontWeight: 500, letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '0.25rem', color: 'var(--ink-primary)', fontFamily: 'var(--font-display)' }}>Persistent Dashboard</h4>
                <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9375rem', fontWeight: 400, lineHeight: 1.45, letterSpacing: '-0.008em', margin: 0 }}>Save assessment history and track your semester-by-semester course progress.</p>
              </div>
            </div>
          </div>
        </div>

        <div style={{ position: 'absolute', bottom: '3rem', left: '6rem', color: 'var(--ink-muted)', fontSize: '0.8125rem', fontWeight: 500, letterSpacing: '0.02em', fontFamily: 'var(--font-mono)' }}>
          &copy; 2026 CSE PATHFINDER // VERSION 2.0
        </div>
      </div>

      {/* Form Side (Right) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '3rem 2rem', position: 'relative', backgroundColor: 'var(--bg-page)' }}>
        <div style={{ width: '100%', maxWidth: '420px' }} className="animate-in">
          <div style={{ marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Link
              to="/"
              className="btn-top-pill"
            >
              <ArrowLeft size={16} /> Back to Home
            </Link>
          </div>
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '2.25rem', fontWeight: 500, letterSpacing: '-0.025em', textTransform: 'uppercase', marginBottom: '0.5rem', color: 'var(--ink-primary)', fontFamily: 'var(--font-display)' }}>Welcome Back</h2>
            <p style={{ color: 'var(--ink-secondary)', fontWeight: 400, lineHeight: 1.45, letterSpacing: '-0.008em', textWrap: 'balance', fontSize: '1rem' }}>
              Sign in to your CSE Pathfinder account to continue your career journey.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1.25rem' }}>
            {error && (
              <div style={{ 
                padding: '1rem', background: 'rgba(217, 119, 6, 0.10)', border: '1px solid rgba(217, 119, 6, 0.35)', 
                borderRadius: '6px', color: '#92400E', fontSize: '0.875rem', fontWeight: 500
              }}>
                {error}
              </div>
            )}

            <div style={{ position: 'relative' }}>
              <Mail size={18} style={iconStyle} />
              <input 
                name="email" 
                type="email" 
                placeholder="Email Address" 
                required 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                className="form-input" 
                style={{ paddingLeft: '3rem' }} 
              />
            </div>

            <div style={{ position: 'relative' }}>
              <Lock size={18} style={iconStyle} />
              <input 
                name="password" 
                type="password" 
                placeholder="Password" 
                required 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                className="form-input" 
                style={{ paddingLeft: '3rem' }} 
              />
            </div>

            <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', padding: '1rem', fontSize: '1rem', marginTop: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : <>Sign In <ArrowRight size={18} /></>}
            </button>
          </form>

          <div style={{ margin: '2rem 0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--hairline)' }}></div>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 500, fontFamily: 'var(--font-mono)' }}>OR</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--hairline)' }}></div>
          </div>

          <button 
            type="button" 
            onClick={handleGuestLogin} 
            className="btn-secondary" 
            style={{ width: '100%', padding: '0.875rem', fontSize: '0.9375rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          >
            <UserCheck size={18} /> Continue as Guest
          </button>

          <p style={{ textAlign: 'center', marginTop: '2.5rem', fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
            Don&apos;t have an account? <Link to="/register" style={{ fontSize: '14px', color: 'var(--accent-coral)', fontWeight: 500, letterSpacing: '-0.02em', textDecoration: 'underline' }}>Create Profile</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

const iconStyle = { position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' };
