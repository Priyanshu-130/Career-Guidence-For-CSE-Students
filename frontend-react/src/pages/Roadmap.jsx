import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ChevronLeft,
  BookOpen,
  Check,
  Sparkles,
  ListTodo
} from 'lucide-react';
import domainsData from '../data/domains.json';
import { getPhase4DomainBundle } from '../data/phase4DataLoader';
import { getCustomizedRoadmap } from '../utils/roadmapHelper';
import { getMastery, getDomainAssessment } from '../services/apiService';
import { TrajectoryPlanningAgent } from '../data/adaptive/domainAssessmentAgent';
import { useAuth } from '../context/AuthContext';

const PHASE4_ROADMAP_ALIAS = {
  mobile: 'web',
  systems: 'iot',
};

export default function Roadmap() {
  const { id } = useParams();
  const { user } = useAuth();
  const aliasId = PHASE4_ROADMAP_ALIAS[id] || id;
  const baseDomain = domainsData.find(d => d.id === aliasId);
  const phase4Bundle = aliasId !== id ? getPhase4DomainBundle(id) : null;
  const domain = baseDomain
    ? {
        ...baseDomain,
        id: aliasId,
        routeId: id,
        title: phase4Bundle?.domain?.name || baseDomain.title,
        description: phase4Bundle?.domain?.overview || baseDomain.description,
      }
    : null;

  // View tabs: 'roadmap' (8-Semester Academic) | 'trajectory' (Milestone Tracker)
  const [activeTab, setActiveTab] = useState('roadmap');
  const [verifiedMastery, setVerifiedMastery] = useState({});
  const [aiPersonalizedRoadmap, setAiPersonalizedRoadmap] = useState(null);
  const [trajectoryData, setTrajectoryData] = useState(null);

  // Completed Semesters Tracking
  const [completedSemesters, setCompletedSemesters] = useState(() => {
    try {
      const saved = localStorage.getItem(`roadmap_progress_${id}`);
      return saved ? JSON.parse(saved) : [1];
    } catch { /* ignore storage error */
      return [1];
    }
  });

  // Individual Milestone Checkbox Tracking
  const [milestoneChecklist, setMilestoneChecklist] = useState(() => {
    try {
      const saved = localStorage.getItem(`trajectory_checklist_${id}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const loadData = async () => {
      const email = user?.email || 'guest_student@pathfinder.edu';
      
      // 1. Load adaptive mastery
      try {
        const res = await getMastery(email);
        if (res && res.current_mastery) {
          setVerifiedMastery(res.current_mastery);
        }
      } catch (e) {
        console.error('Failed to load mastery:', e);
      }

      // 2. Check for AI-Agent-Generated Domain Assessment Roadmap
      try {
        let loadedRoadmap = null;
        let loadedTrajectory = null;

        const sessionRoadmap = sessionStorage.getItem(`domain_roadmap_${id}`);
        const sessionTraj = sessionStorage.getItem(`domain_trajectory_${id}`);
        if (sessionRoadmap) {
          loadedRoadmap = JSON.parse(sessionRoadmap);
          if (sessionTraj) loadedTrajectory = JSON.parse(sessionTraj);
        }

        if (!loadedRoadmap) {
          const apiRes = await getDomainAssessment(email, id);
          if (apiRes && apiRes.assessment && apiRes.assessment.roadmap_data) {
            loadedRoadmap = apiRes.assessment.roadmap_data;
            if (apiRes.assessment.trajectory_data) {
              loadedTrajectory = apiRes.assessment.trajectory_data;
            }
          }
        }

        if (loadedRoadmap) {
          setAiPersonalizedRoadmap(loadedRoadmap);
          if (loadedTrajectory) {
            setTrajectoryData(loadedTrajectory);
          } else {
            setTrajectoryData(TrajectoryPlanningAgent.planTrajectory({ domainId: id, roadmap: loadedRoadmap }));
          }
        }
      } catch (err) {
        console.warn('Could not load AI personalized roadmap:', err);
      }
    };

    loadData();
  }, [user, id]);

  const toggleSemester = (semNum) => {
    let next;
    if (completedSemesters.includes(semNum)) {
      next = completedSemesters.filter(s => s !== semNum);
    } else {
      next = [...completedSemesters, semNum];
    }
    setCompletedSemesters(next);
    try {
      localStorage.setItem(`roadmap_progress_${id}`, JSON.stringify(next));
    } catch { /* ignore storage error */ }
  };

  const toggleMilestone = (milestoneKey) => {
    const updated = {
      ...milestoneChecklist,
      [milestoneKey]: !milestoneChecklist[milestoneKey]
    };
    setMilestoneChecklist(updated);
    try {
      localStorage.setItem(`trajectory_checklist_${id}`, JSON.stringify(updated));
    } catch { /* ignore storage error */ }
  };

  if (!domain) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: 'var(--surface-input)',
        padding: '5rem 1.5rem',
        textAlign: 'center',
        fontFamily: 'var(--font-body)'
      }}>
        <h2 style={{ fontSize: '2rem', marginBottom: '1.5rem', color: 'var(--ink-primary)' }}>Roadmap Not Found</h2>
        <Link 
          to="/domains" 
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.85rem 2rem',
            backgroundColor: 'var(--accent-indigo)',
            color: '#FFFFFF',
            textDecoration: 'none',
            fontWeight: 700
          }}
        >
          Return to Specializations
        </Link>
      </div>
    );
  }

  // Academic Semesters
  const hasAiRoadmap = Boolean(aiPersonalizedRoadmap && aiPersonalizedRoadmap.semesters);
  const semesters = hasAiRoadmap ? aiPersonalizedRoadmap.semesters : getCustomizedRoadmap(domain, verifiedMastery);
  const progressPct = Math.round((completedSemesters.length / 8) * 100);

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--surface-input)',
      color: 'var(--ink-primary)',
      fontFamily: 'var(--font-body)',
      padding: '2.5rem 1.5rem 6rem'
    }}>
      <div style={{ maxWidth: '1160px', margin: '0 auto' }}>
        
        {/* Back link + semester progress */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '2rem',
          fontSize: '1rem',
          color: 'var(--ink-secondary)'
        }}>
          <Link
            to="/results"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--ink-secondary)', textDecoration: 'none', fontWeight: 600 }}
          >
            <ChevronLeft size={16} />
            <span>Back to my result</span>
          </Link>
          <span>Semesters completed: <strong style={{ color: 'var(--ink-primary)' }}>{completedSemesters.length} of 8</strong> ({progressPct}%)</span>
        </div>

        {/* 2. HERO HEADER */}
        <section style={{ marginBottom: '2.5rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.35rem 0.75rem',
            border: '1px solid #F59E0B',
            backgroundColor: 'rgba(245, 158, 11, 0.10)',
            color: '#B45309',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.75rem',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            fontWeight: 800,
            marginBottom: '1rem',
            borderRadius: '4px'
          }}>
            <Sparkles size={13} />
            <span>PERSONALIZED ACADEMIC & CAREER ROADMAP</span>
          </div>

          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2.5rem, 5vw, 4.5rem)',
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: '-0.02em',
            textTransform: 'uppercase',
            marginBottom: '0.75rem',
            color: 'var(--ink-primary)'
          }}>
            {domain.title} Developer Roadmap
          </h1>

          <p style={{
            fontSize: '1.0625rem',
            color: 'var(--ink-secondary)',
            maxWidth: '840px',
            lineHeight: 1.6,
            margin: '0 0 1.5rem 0'
          }}>
            {domain.description || 'Structured 8-semester academic curriculum and milestone trajectory tailored to your specialization.'}
          </p>

          {/* AI Intelligence Badges if Personalized */}
          {hasAiRoadmap && aiPersonalizedRoadmap.intelligenceSourcesUsed && (
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              marginBottom: '1.5rem',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem'
            }}>
              <span style={{ padding: '0.3rem 0.65rem', backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)', color: 'var(--ink-primary)' }}>
                SOURCE A: <strong>{aiPersonalizedRoadmap.intelligenceSourcesUsed.sourceA_InitialDiagnostic.interestScore}% Initial Interest</strong>
              </span>
              <span style={{ padding: '0.3rem 0.65rem', backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)', color: 'var(--accent-indigo)' }}>
                SOURCE B: <strong>{aiPersonalizedRoadmap.intelligenceSourcesUsed.sourceB_DomainAssessment.knowledgeScore}% Verified Knowledge</strong>
              </span>
              <span style={{ padding: '0.3rem 0.65rem', backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)', color: '#10B981' }}>
                SOURCE C: <strong>{aiPersonalizedRoadmap.studentAcademicProfile?.academicYear} (Sem {aiPersonalizedRoadmap.studentAcademicProfile?.currentSemester})</strong>
              </span>
            </div>
          )}

          {/* Progress Bar Container */}
          <div style={{
            backgroundColor: 'var(--surface-card)',
            border: '1px solid var(--hairline)',
            padding: '1.25rem 1.5rem',
            marginBottom: '2rem',
            borderRadius: '8px'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem',
              marginBottom: '0.6rem'
            }}>
              <span style={{ color: 'var(--ink-primary)', fontWeight: 700 }}>
                CURRICULUM MILESTONE PROGRESSION
              </span>
              <span style={{ color: 'var(--accent-indigo)', fontWeight: 700 }}>
                {`${progressPct}% COMPLETE (${completedSemesters.length}/8 Semesters)`}
              </span>
            </div>
            <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--hairline)', overflow: 'hidden', borderRadius: '4px' }}>
              <div style={{
                width: `${progressPct}%`,
                height: '100%',
                backgroundColor: 'var(--accent-indigo)',
                transition: 'width 0.4s ease'
              }} />
            </div>
          </div>

          {/* TWO VIEW TABS */}
          <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '2px solid var(--hairline)', paddingBottom: '0.5rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => setActiveTab('roadmap')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.65rem 1.5rem',
                fontFamily: 'var(--font-display)',
                fontSize: '1.1rem',
                fontWeight: 800,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                border: 'none',
                backgroundColor: activeTab === 'roadmap' ? 'var(--accent-indigo)' : 'var(--surface-card)',
                color: activeTab === 'roadmap' ? '#FFFFFF' : 'var(--ink-secondary)',
                cursor: 'pointer',
                borderRadius: '6px'
              }}
            >
              <BookOpen size={16} />
              <span>8-Semester Academic Breakdown</span>
            </button>

            <button
              onClick={() => setActiveTab('trajectory')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.65rem 1.5rem',
                fontFamily: 'var(--font-display)',
                fontSize: '1.1rem',
                fontWeight: 800,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                border: 'none',
                backgroundColor: activeTab === 'trajectory' ? 'var(--accent-indigo)' : 'var(--surface-card)',
                color: activeTab === 'trajectory' ? '#FFFFFF' : 'var(--ink-secondary)',
                cursor: 'pointer',
                borderRadius: '6px'
              }}
            >
              <ListTodo size={16} />
              <span>Student Trajectory & Milestones</span>
            </button>
          </div>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* TAB 1: 8-SEMESTER ACADEMIC ROADMAP (ALL 9 COMPONENTS PER SEMESTER) */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'roadmap' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {semesters.map((sem) => {
              const semNum = sem.semester;
              const isDone = completedSemesters.includes(semNum);

              return (
                <div
                  key={semNum}
                  style={{
                    backgroundColor: 'var(--surface-card)',
                    border: isDone ? '2px solid #10B981' : (sem.isCurrentSemester ? '2px solid var(--accent-indigo)' : '1px solid var(--hairline)'),
                    padding: '2rem 2.5rem',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                    position: 'relative',
                    borderRadius: '8px'
                  }}
                >
                  {/* Semester Header Strip */}
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '1rem',
                    marginBottom: '1.25rem',
                    paddingBottom: '1rem',
                    borderBottom: '1px solid var(--hairline)'
                  }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                        <span style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          backgroundColor: 'var(--accent-indigo)',
                          color: '#FFFFFF',
                          padding: '0.2rem 0.6rem',
                          borderRadius: '4px'
                        }}>
                          SEMESTER 0{semNum}
                        </span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                          {sem.year || (semNum <= 2 ? 'Year 1' : (semNum <= 4 ? 'Year 2' : (semNum <= 6 ? 'Year 3' : 'Year 4')))}
                        </span>
                        {sem.semesterPacing && (
                          <span style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.6875rem',
                            fontWeight: 700,
                            backgroundColor: sem.semesterPacing.includes('Accelerated') ? 'rgba(16, 185, 129, 0.10)' : 'var(--surface-input)',
                            color: sem.semesterPacing.includes('Accelerated') ? '#047857' : 'var(--ink-secondary)',
                            padding: '0.15rem 0.5rem',
                            border: '1px solid var(--hairline)',
                            borderRadius: '4px'
                          }}>
                            {sem.semesterPacing.toUpperCase()}
                          </span>
                        )}
                      </div>

                      <h2 style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '2rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        color: 'var(--ink-primary)',
                        margin: 0
                      }}>
                        {sem.title}
                      </h2>
                    </div>

                    <button
                      onClick={() => toggleSemester(semNum)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.5rem 1rem',
                        backgroundColor: isDone ? 'rgba(16, 185, 129, 0.10)' : 'var(--surface-card)',
                        color: isDone ? '#047857' : 'var(--ink-primary)',
                        border: isDone ? '1px solid #10B981' : '1px solid var(--hairline)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        borderRadius: '6px'
                      }}
                    >
                      {isDone ? <Check size={14} color="#10B981" /> : <div style={{ width: 12, height: 12, border: '1px solid var(--ink-secondary)' }} />}
                      <span>{isDone ? 'COMPLETED' : 'MARK AS COMPLETED'}</span>
                    </button>
                  </div>

                  {/* Adaptation Note if Available */}
                  {sem.adaptationNote && (
                    <div style={{
                      backgroundColor: 'var(--surface-input)',
                      borderLeft: '3px solid var(--accent-indigo)',
                      padding: '0.75rem 1rem',
                      marginBottom: '1.5rem',
                      fontSize: '0.8125rem',
                      color: 'var(--accent-indigo)',
                      lineHeight: 1.5
                    }}>
                      <strong>Adaptive Intelligence:</strong> {sem.adaptationNote}
                    </div>
                  )}

                  {/* 9 DETAILED CURRICULUM SECTIONS */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                    
                    {/* 1. Learning Objectives */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: 'var(--accent-indigo)', marginBottom: '0.5rem' }}>
                        1. LEARNING OBJECTIVES
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                        {(sem.learningObjectives || ['Master core domain fundamentals', 'Complete semester implementation labs']).map((obj, i) => (
                          <li key={i}>{obj}</li>
                        ))}
                      </ul>
                    </div>

                    {/* 2. Technical Subjects & Concepts */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: 'var(--accent-indigo)', marginBottom: '0.5rem' }}>
                        2. TECHNICAL SUBJECTS & CONCEPTS
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                        {(sem.technicalSubjects || [sem.course?.title || 'Core Domain Studies']).map((subj, i) => (
                          <li key={i}>{subj}</li>
                        ))}
                      </ul>
                    </div>

                    {/* 3. Required Tools & Languages */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: '#10B981', marginBottom: '0.5rem' }}>
                        3. PROGRAMMING LANGUAGES & TOOLS
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.4rem' }}>
                        {(sem.toolsAndLanguages || ['Python', 'Git', 'VS Code']).map((tool, i) => (
                          <span key={i} style={{
                            padding: '0.2rem 0.5rem',
                            backgroundColor: 'var(--surface-card)',
                            border: '1px solid var(--hairline)',
                            fontSize: '0.75rem',
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--ink-primary)',
                            borderRadius: '4px'
                          }}>
                            {tool}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* 4. Domain-Specific Skills */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: '#8B5CF6', marginBottom: '0.5rem' }}>
                        4. DOMAIN-SPECIFIC SKILLS
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                        {(sem.domainSkills || ['Algorithmic Reasoning', 'System Design']).map((skill, i) => (
                          <li key={i}>{skill}</li>
                        ))}
                      </ul>
                    </div>

                    {/* 5. Recommended Courses & Resources */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: '#B45309', marginBottom: '0.5rem' }}>
                        5. RECOMMENDED COURSES & RESOURCES
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                        {(sem.recommendedResources || [{ title: 'CS Foundation Course', type: 'Course' }]).map((res, i) => (
                          <li key={i}>
                            <strong>{res.title || res}</strong> {res.type && `(${res.type})`}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* 6. Practical Projects & Milestones */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: '#DC2626', marginBottom: '0.5rem' }}>
                        6. PRACTICAL IMPLEMENTATION PROJECTS
                      </div>
                      {(sem.practicalProjects || [{ title: 'Semester Capstone Prototype', description: 'Functional implementation' }]).map((proj, i) => (
                        <div key={i} style={{ marginBottom: '0.5rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)' }}>
                          <strong>{proj.title || proj}</strong>
                          {proj.description && <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>{proj.description}</p>}
                        </div>
                      ))}
                    </div>

                    {/* 7. DSA & Core CS Preparation */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: '#047857', marginBottom: '0.5rem' }}>
                        7. DSA & CORE CS PREPARATION
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                        {(sem.dsaAndCoreCS || ['Arrays & Strings', 'Big-O Complexity']).map((dsa, i) => (
                          <li key={i}>{dsa}</li>
                        ))}
                      </ul>
                    </div>

                    {/* 8. Internship & Placement Milestones */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: 'var(--accent-indigo)', marginBottom: '0.5rem' }}>
                        8. INTERNSHIP & CAREER TARGETS
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                        {(sem.internshipPlacementMilestones || ['Update GitHub with semester lab projects', 'Solve 50 LeetCode problems']).map((car, i) => (
                          <li key={i}>{car}</li>
                        ))}
                      </ul>
                    </div>

                    {/* 9. Expected Outcomes & Criteria */}
                    <div style={{ backgroundColor: 'var(--surface-input)', padding: '1.25rem', border: '1px solid var(--hairline)', borderRadius: '6px' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: 'var(--ink-secondary)', marginBottom: '0.5rem' }}>
                        9. MEASURABLE OUTCOMES
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                        {(sem.expectedOutcomes || ['Working project demo committed to GitHub', 'Passing grade in domain course']).map((out, i) => (
                          <li key={i}>{out}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* TAB 3: STUDENT TRAJECTORY & MILESTONES CHECKLIST                   */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'trajectory' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{
              backgroundColor: 'var(--surface-card)',
              border: '1px solid var(--hairline)',
              padding: '1.5rem',
              borderRadius: '8px'
            }}>
              <h3 style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.5rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                color: 'var(--ink-primary)',
                margin: '0 0 1rem 0'
              }}>
                Four-Year Placement & Capstone Trajectory
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                {(trajectoryData?.careerMilestones || [
                  { phase: 'Year 1 (Sem 1-2)', focus: 'Foundational Programming & Computational Logic', status: completedSemesters.length >= 2 ? 'Achieved' : 'In Progress' },
                  { phase: 'Year 2 (Sem 3-4)', focus: 'DSA Mastery & Domain Mini-Projects', status: completedSemesters.length >= 4 ? 'Achieved' : 'Upcoming' },
                  { phase: 'Year 3 (Sem 5-6)', focus: 'Summer Internship & High-Impact Open Source Portfolio', status: completedSemesters.length >= 6 ? 'Achieved' : 'Upcoming' },
                  { phase: 'Year 4 (Sem 7-8)', focus: 'Campus Placements, System Design & Capstone Launch', status: completedSemesters.length >= 8 ? 'Achieved' : 'Upcoming' }
                ]).map((car, i) => (
                  <div key={i} style={{ padding: '1rem', border: '1px solid var(--hairline)', backgroundColor: 'var(--surface-input)', borderRadius: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <strong style={{ fontSize: '0.875rem', color: 'var(--ink-primary)' }}>{car.phase}</strong>
                      <span style={{
                        fontSize: '0.6875rem',
                        fontWeight: 800,
                        fontFamily: 'var(--font-mono)',
                        color: car.status === 'Achieved' ? '#047857' : (car.status === 'In Progress' ? '#B45309' : 'var(--ink-secondary)')
                      }}>
                        {car.status}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--ink-secondary)', lineHeight: 1.4 }}>{car.focus}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Semester Trajectory Milestones Checklist */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {(trajectoryData?.milestones || semesters.map(s => ({
                id: `sem_${s.semester}_trajectory`,
                semesterNum: s.semester,
                semesterTitle: `Semester 0${s.semester}: ${s.title}`,
                academicYear: s.year,
                isCompleted: completedSemesters.includes(s.semester),
                keyMilestones: [
                  { type: 'Core Skill', text: s.domainSkills?.[0] || 'Core Subject Mastery' },
                  { type: 'Technical Project', text: s.practicalProjects?.[0]?.title || 'Practical Implementation Lab' },
                  { type: 'Course / Certification', text: s.recommendedResources?.[0]?.title || 'Online Certification Track' },
                  { type: 'DSA / Placement', text: s.dsaAndCoreCS?.[0] || 'Data Structures Practice' },
                  { type: 'Career / Portfolio', text: s.internshipPlacementMilestones?.[0] || 'GitHub Repository Milestone' }
                ],
                measurableOutcome: s.expectedOutcomes?.[0] || 'Verified semester project demo.'
              }))).map((traj) => (
                <div
                  key={traj.id}
                  style={{
                    backgroundColor: 'var(--surface-card)',
                    border: '1px solid var(--hairline)',
                    padding: '1.5rem',
                    borderRadius: '8px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 800, backgroundColor: 'var(--accent-indigo)', color: '#FFFFFF', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                        SEM {traj.semesterNum}
                      </span>
                      <strong style={{ fontSize: '1.05rem', color: 'var(--ink-primary)' }}>{traj.semesterTitle}</strong>
                    </div>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                      {traj.academicYear}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {traj.keyMilestones.map((km, idx) => {
                      const mKey = `${traj.id}_${idx}`;
                      const isChecked = Boolean(milestoneChecklist[mKey]);

                      return (
                        <div
                          key={idx}
                          onClick={() => toggleMilestone(mKey)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            padding: '0.65rem 0.85rem',
                            backgroundColor: isChecked ? 'rgba(16, 185, 129, 0.10)' : 'var(--surface-input)',
                            border: isChecked ? '1px solid rgba(16, 185, 129, 0.40)' : '1px solid var(--hairline)',
                            borderRadius: '6px',
                            cursor: 'pointer'
                          }}
                        >
                          <div style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '4px',
                            border: isChecked ? '2px solid #10B981' : '2px solid var(--ink-secondary)',
                            backgroundColor: isChecked ? '#10B981' : 'var(--surface-card)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}>
                            {isChecked && <Check size={12} color="#FFFFFF" />}
                          </div>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 800, color: 'var(--ink-secondary)', minWidth: '130px' }}>
                            [{km.type.toUpperCase()}]
                          </span>
                          <span style={{ fontSize: '0.8125rem', color: isChecked ? '#047857' : 'var(--ink-primary)', textDecoration: isChecked ? 'line-through' : 'none' }}>
                            {km.text}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

