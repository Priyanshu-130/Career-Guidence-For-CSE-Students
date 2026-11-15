import React, { Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import TopNav from './components/TopNav';
import Sidebar from './components/Sidebar';
import LandingHero from './pages/LandingHero';

const Home = lazy(() => import('./pages/Home'));
const DomainsList = lazy(() => import('./pages/DomainsList'));
const DomainDetail = lazy(() => import('./pages/DomainDetail'));
const Roadmap = lazy(() => import('./pages/Roadmap'));
const QuizSelection = lazy(() => import('./pages/QuizSelection'));
const QuizRunner = lazy(() => import('./pages/QuizRunner'));
const Results = lazy(() => import('./pages/Results'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const CareerFinder = lazy(() => import('./pages/CareerFinder'));
const Progress = lazy(() => import('./pages/Progress'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const DomainAssessmentRunner = lazy(() => import('./pages/DomainAssessmentRunner'));
const DomainComparisonDashboard = lazy(() => import('./pages/DomainComparisonDashboard'));
const DomainResourcesAndBooster = lazy(() => import('./pages/DomainResourcesAndBooster'));

function ProtectedLayout({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;

  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-viewport">
        <TopNav />
        <div className="animate-page" style={{ flex: 1 }}>{children}</div>
      </main>
    </div>
  );
}

// Admin console: hidden route (/admin), rendered without the student Sidebar so it never appears in student navigation.
function AdminLayout({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <main className="main-viewport" style={{ marginLeft: 0, width: '100%', minHeight: '100vh' }}>
      <div style={{ flex: 1 }}>{children}</div>
    </main>
  );
}

function PublicLayout({ children }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
}

// "Roadmap" nav item: open the roadmap for the student's latest recommended domain,
// or let them pick a domain if they have no result yet.
function RoadmapEntry() {
  let domainId = null;
  try {
    const raw =
      sessionStorage.getItem('quiz_results') ||
      localStorage.getItem('cpath_latest_quiz_results');
    if (raw) domainId = JSON.parse(raw)?.domain_id || null;
  } catch { /* ignore malformed storage */ }
  return <Navigate to={domainId ? `/roadmap/${domainId}` : '/domains'} replace />;
}

function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Suspense
          fallback={
            <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-2)', fontFamily: 'var(--font-mono)', fontSize: '0.9rem' }}>
              Loading...
            </div>
          }
        >
          <Routes>
            {/* Public / Auth routes */}
            <Route path="/" element={<LandingHero />} />
            <Route path="/hero" element={<LandingHero />} />
            <Route path="/login" element={<PublicLayout><Login /></PublicLayout>} />
            <Route path="/register" element={<PublicLayout><Register /></PublicLayout>} />

            {/* Multi-Page Application Core Routes inside persistent Sidebar + TopNav */}
            <Route path="/dashboard" element={<ProtectedLayout><Home /></ProtectedLayout>} />
            
            {/* DOM-03: Domains & Specializations */}
            <Route path="/domains" element={<ProtectedLayout><DomainsList /></ProtectedLayout>} />
            <Route path="/domain/:id" element={<ProtectedLayout><DomainDetail /></ProtectedLayout>} />

            {/* Dedicated Multi-Domain Resources & Stand Out Beyond Entry-Level Hub */}
            <Route path="/resources" element={<ProtectedLayout><DomainResourcesAndBooster /></ProtectedLayout>} />
            <Route path="/resources/:id" element={<ProtectedLayout><DomainResourcesAndBooster /></ProtectedLayout>} />
            
            {/* MAP-04: Curriculum Roadmaps */}
            <Route path="/roadmap" element={<ProtectedLayout><RoadmapEntry /></ProtectedLayout>} />
            <Route path="/roadmap/:id" element={<ProtectedLayout><Roadmap /></ProtectedLayout>} />
            
            {/* LAB-02: Diagnostic Assessment */}
            <Route path="/quiz" element={<ProtectedLayout><QuizSelection /></ProtectedLayout>} />
            <Route path="/quiz/:track" element={<ProtectedLayout><QuizRunner /></ProtectedLayout>} />
            <Route path="/assess" element={<Navigate to="/quiz" replace />} />
            {/* Hidden admin/telemetry console: not linked from student navigation */}
            <Route path="/admin" element={<AdminLayout><AdminDashboard /></AdminLayout>} />
            
            {/* RES-06: Telemetry & Results */}
            <Route path="/results" element={<ProtectedLayout><Results /></ProtectedLayout>} />
            
            {/* Phase 6: Domain-Specific Assessment & Comparison */}
            <Route path="/domain-assessment/:domainId" element={<ProtectedLayout><DomainAssessmentRunner /></ProtectedLayout>} />
            <Route path="/domain-comparison" element={<ProtectedLayout><DomainComparisonDashboard /></ProtectedLayout>} />
            
            {/* TRK-05: Student Trajectory & Progress */}
            <Route path="/progress" element={<ProtectedLayout><Progress /></ProtectedLayout>} />
            <Route path="/career-finder" element={<ProtectedLayout><CareerFinder /></ProtectedLayout>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    </AuthProvider>
  );
}

export default App;
