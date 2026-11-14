/**
 * API Service for CSE PathFinder Adaptive Assessment
 *
 * Execution Hierarchy:
 *   Supabase -> Java / Backend REST -> LocalStorage (Offline Independent)
 *
 * Features:
 * - Full evidence history (append-only, never overwrite)
 * - Question bank shipped frontend-side for 100% offline flow
 * - Endpoints:
 *     POST /api/assess/profile
 *     GET  /api/assess/next-question
 *     POST /api/assess/answer
 *     GET  /api/assess/mastery/{email}
 *     GET  /api/assess/interests/{email}
 *     POST /api/assess/feedback
 * - Mode selection: 'supabase' | 'java' | 'localstorage' | 'auto'
 */

import bundledItemBank from '../data/adaptive/item_bank.json' with { type: 'json' };
import bundledRulesConfig from '../data/adaptive/rules_version.json' with { type: 'json' };
import bundledMappingConfig from '../data/adaptive/domain_mapping_version.json' with { type: 'json' };

import {
  startingLevel,
  diagnosticScore,
  nextQuestion,
  updateMastery,
  interestScores,
  behaviorSignals,
  domainMapping,
  storeFeedback
} from '../data/adaptive/adaptiveEngine.js';

// Memory fallback for localStorage in Node or environments without window.localStorage
class MemoryStorage {
  constructor() {
    this.store = new Map();
  }
  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  }
  setItem(key, value) {
    this.store.set(key, String(value));
  }
  removeItem(key) {
    this.store.delete(key);
  }
  clear() {
    this.store.clear();
  }
}

const storageEngine = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : new MemoryStorage();

// Storage keys
const STORAGE_KEYS = {
  SESSIONS: 'cpath_assessment_sessions',
  ATTEMPTS: 'cpath_assessment_attempts',
  MASTERY: 'cpath_topic_mastery',
  INTERESTS: 'cpath_interest_scores',
  FEEDBACK: 'cpath_result_feedback',
  DOMAIN_ASSESSMENTS: 'cpath_domain_assessments',
  LATEST_RESULTS: 'cpath_latest_quiz_results'
};

function getStorageList(key) {
  try {
    const raw = storageEngine.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function appendStorageItem(key, item) {
  const list = getStorageList(key);
  list.push(item);
  storageEngine.setItem(key, JSON.stringify(list));
  return item;
}

let activeStorageMode = 'auto'; // 'supabase' | 'java' | 'localstorage' | 'auto'
let customBackendBaseUrl = null;
let customSupabaseClient = null;

export function setStorageMode(mode) {
  activeStorageMode = mode;
}

export function getStorageMode() {
  return activeStorageMode;
}

export function setBackendBaseUrl(url) {
  customBackendBaseUrl = url;
}

export function setMockSupabaseClient(client) {
  customSupabaseClient = client;
}

function getBackendUrl() {
  if (customBackendBaseUrl) return customBackendBaseUrl;
  if (typeof process !== 'undefined' && process.env?.VITE_API_URL) return process.env.VITE_API_URL;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.includes(':5173') ? 'http://localhost:5000' : window.location.origin;
  }
  return 'http://localhost:5000';
}

function getSupabaseConfig() {
  if (customSupabaseClient) return { client: customSupabaseClient, isMock: true };
  const url = (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_URL) ||
              (typeof window !== 'undefined' && window.__ENV__?.VITE_SUPABASE_URL);
  const key = (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_ANON_KEY) ||
              (typeof window !== 'undefined' && window.__ENV__?.VITE_SUPABASE_ANON_KEY);
  if (url && key) {
    return { url, key, isMock: false };
  }
  return null;
}

/**
 * Determine effective transport tier based on availability and configured mode.
 */
async function resolveTier(explicitMode = null) {
  const mode = explicitMode || activeStorageMode;
  if (mode !== 'auto') return mode;

  // 1. Supabase Tier
  const sb = getSupabaseConfig();
  if (sb) return 'supabase';

  // 2. Java / Backend Tier
  try {
    const res = await fetch(`${getBackendUrl()}/api/health`, { method: 'GET', signal: AbortSignal.timeout(1000) });
    if (res.ok) return 'java';
  } catch {
    // Backend unreachable
  }

  // 3. LocalStorage Tier (Offline)
  return 'localstorage';
}

// =========================================================================
// API HANDLERS IMPLEMENTATION
// =========================================================================

/**
 * POST /api/assess/profile
 */
export async function saveProfile(profileData, options = {}) {
  const tier = await resolveTier(options.mode);
  const studentEmail = (profileData.student_email || '').toLowerCase().trim();
  const sessionId = profileData.session_id || `sess_${Math.random().toString(36).substring(2, 10)}`;

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.saveProfile) {
      return sb.client.saveProfile(profileData);
    }
  }

  if (tier === 'java') {
    const response = await fetch(`${getBackendUrl()}/api/assess/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...profileData, session_id: sessionId, student_email: studentEmail })
    });
    if (response.ok) return await response.json();
  }

  // LocalStorage / Offline Flow
  const diag = diagnosticScore(profileData.starter_answers || [], bundledItemBank, bundledRulesConfig);
  const placements = startingLevel(profileData.intro_profile || {}, diag, bundledRulesConfig);

  const sessionRecord = {
    id: sessionId,
    student_email: studentEmail,
    intro_snapshot: profileData.intro_profile || {},
    routing_decision: {
      diagnostic: diag,
      placements,
      initial_topic: Object.keys(placements)[0] || 'python'
    },
    status: 'in_progress',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  appendStorageItem(STORAGE_KEYS.SESSIONS, sessionRecord);

  // Append initial topic_mastery records (never overwrite)
  for (const [topic, p] of Object.entries(placements)) {
    appendStorageItem(STORAGE_KEYS.MASTERY, {
      id: `mast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      session_id: sessionId,
      student_email: studentEmail,
      topic,
      level: p.level,
      confidence: 'low',
      evidence_count: 0,
      source: 'self_report',
      last_assessed_at: new Date().toISOString()
    });
  }

  return {
    status: 'success',
    tier: 'localstorage',
    session_id: sessionId,
    routing_decision: sessionRecord.routing_decision,
    topic_placements: placements
  };
}

/**
 * GET /api/assess/next-question
 */
export async function getNextQuestion(params, options = {}) {
  const tier = await resolveTier(options.mode);
  const studentEmail = (params.email || '').toLowerCase().trim();
  const topic = params.topic || 'python';

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.getNextQuestion) {
      return sb.client.getNextQuestion(params);
    }
  }

  if (tier === 'java') {
    try {
      const url = new URL(`${getBackendUrl()}/api/assess/next-question`);
      url.searchParams.set('email', studentEmail);
      url.searchParams.set('topic', topic);
      if (params.session_id) url.searchParams.set('session_id', params.session_id);
      if (params.level !== undefined) url.searchParams.set('level', params.level);

      const response = await fetch(url.toString());
      if (response.ok) return await response.json();
    } catch {
      // Fall through to offline if Java backend fails
    }
  }

  // LocalStorage / Offline Flow with bundled question bank
  const attempts = getStorageList(STORAGE_KEYS.ATTEMPTS).filter(a => a.student_email === studentEmail);
  const askedIds = attempts.map(a => a.question_id);

  const masteryHistory = getStorageList(STORAGE_KEYS.MASTERY).filter(m => m.student_email === studentEmail && m.topic === topic);
  const latestMastery = masteryHistory.length > 0 ? masteryHistory[masteryHistory.length - 1] : null;

  const currentLevel = params.level !== undefined ? params.level : (latestMastery ? latestMastery.level : 1);

  const state = {
    topic,
    level: currentLevel,
    askedQuestionIds: askedIds,
    history: attempts,
    previousMistakes: attempts.filter(a => !a.correct)
  };

  const question = nextQuestion(state, bundledItemBank, bundledRulesConfig);

  return {
    status: question ? 'success' : 'exhausted',
    tier: 'localstorage',
    question,
    level: currentLevel,
    explainer_first: currentLevel === 0,
    assigned_difficulty: currentLevel === 0 ? 1 : Math.min(3, currentLevel)
  };
}

/**
 * POST /api/assess/answer
 */
export async function submitAnswer(answerData, options = {}) {
  const tier = await resolveTier(options.mode);
  const studentEmail = (answerData.student_email || '').toLowerCase().trim();
  const topic = answerData.topic || 'python';
  const isDontKnow = Boolean(answerData.is_dont_know || String(answerData.answer).includes("I don't know"));
  const correct = Boolean(answerData.correct) && !isDontKnow;

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.submitAnswer) {
      return sb.client.submitAnswer(answerData);
    }
  }

  if (tier === 'java') {
    try {
      const response = await fetch(`${getBackendUrl()}/api/assess/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...answerData, student_email: studentEmail, correct, is_dont_know: isDontKnow })
      });
      if (response.ok) return await response.json();
    } catch {
      // Fall through to offline
    }
  }

  // LocalStorage / Offline Flow (Append attempt and append new mastery checkpoint)
  const attemptRecord = {
    id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    session_id: answerData.session_id || 'offline_sess',
    student_email: studentEmail,
    topic,
    question_id: answerData.question_id,
    category: answerData.category || 'knowledge',
    answer: answerData.answer,
    correct,
    time_taken: answerData.time_taken || 0.0,
    bank_version: answerData.bank_version || '1.0.0',
    rules_version: answerData.rules_version || '1.0.0',
    timestamp: new Date().toISOString()
  };
  appendStorageItem(STORAGE_KEYS.ATTEMPTS, attemptRecord);

  // Retrieve prior mastery
  const masteryHistory = getStorageList(STORAGE_KEYS.MASTERY).filter(m => m.student_email === studentEmail && m.topic === topic);
  const priorMastery = masteryHistory.length > 0 ? masteryHistory[masteryHistory.length - 1] : { level: 1, evidence_count: 0 };

  const recentAttempts = getStorageList(STORAGE_KEYS.ATTEMPTS)
    .filter(a => a.student_email === studentEmail && a.topic === topic)
    .slice(-2);

  let newLevel = priorMastery.level;
  let transitionEvent = 'maintain';
  let prerequisiteGuidance = false;

  if (correct && recentAttempts.length >= 2 && recentAttempts.every(a => a.correct)) {
    if (newLevel < 4) {
      newLevel += 1;
      transitionEvent = 'promote';
    }
  } else if (!correct && recentAttempts.length >= 2 && recentAttempts.every(a => !a.correct)) {
    if (newLevel > 0) {
      newLevel -= 1;
      transitionEvent = 'demote';
      prerequisiteGuidance = true;
    }
  } else if (isDontKnow && newLevel >= 2) {
    newLevel -= 1;
    transitionEvent = 'demote';
    prerequisiteGuidance = true;
  }

  const evidenceCount = priorMastery.evidence_count + 1;
  const confidence = evidenceCount >= 4 ? 'high' : (evidenceCount >= 2 ? 'medium' : 'low');

  const newMasteryRecord = {
    id: `mast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    session_id: answerData.session_id || 'offline_sess',
    student_email: studentEmail,
    topic,
    level: newLevel,
    confidence,
    evidence_count: evidenceCount,
    source: 'assessed',
    last_assessed_at: new Date().toISOString()
  };

  // NEVER OVERWRITE: append new row
  appendStorageItem(STORAGE_KEYS.MASTERY, newMasteryRecord);

  return {
    status: 'success',
    tier: 'localstorage',
    new_level: newLevel,
    confidence,
    evidence_count: evidenceCount,
    transition_event: transitionEvent,
    prerequisite_guidance: prerequisiteGuidance
  };
}

/**
 * GET /api/assess/mastery/{email}
 */
export async function getMastery(email, options = {}) {
  const tier = await resolveTier(options.mode);
  const studentEmail = (email || '').toLowerCase().trim();

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.getMastery) {
      return sb.client.getMastery(email);
    }
  }

  if (tier === 'java') {
    try {
      const response = await fetch(`${getBackendUrl()}/api/assess/mastery/${encodeURIComponent(studentEmail)}`);
      if (response.ok) return await response.json();
    } catch {
      // Fall through to offline
    }
  }

  // LocalStorage / Offline Flow
  const allMastery = getStorageList(STORAGE_KEYS.MASTERY).filter(m => m.student_email === studentEmail);
  const currentMastery = {};
  for (const rec of allMastery) {
    // Last entry per topic is the current latest
    currentMastery[rec.topic] = rec;
  }

  return {
    status: 'success',
    tier: 'localstorage',
    current_mastery: currentMastery,
    history: allMastery
  };
}

/**
 * GET /api/assess/interests/{email}
 */
export async function getInterests(email, options = {}) {
  const tier = await resolveTier(options.mode);
  const studentEmail = (email || '').toLowerCase().trim();

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.getInterests) {
      return sb.client.getInterests(email);
    }
  }

  if (tier === 'java') {
    try {
      const response = await fetch(`${getBackendUrl()}/api/assess/interests/${encodeURIComponent(studentEmail)}`);
      if (response.ok) return await response.json();
    } catch {
      // Fall through to offline
    }
  }

  // LocalStorage / Offline Flow
  const allInterests = getStorageList(STORAGE_KEYS.INTERESTS).filter(i => i.student_email === studentEmail);
  return {
    status: 'success',
    tier: 'localstorage',
    latest: allInterests.length > 0 ? allInterests[allInterests.length - 1] : null,
    history: allInterests
  };
}

/**
 * POST /api/assess/feedback
 */
export async function submitFeedback(feedbackData, options = {}) {
  const tier = await resolveTier(options.mode);
  const rating = Number(feedbackData.feels_right_rating);

  if (rating < 1 || rating > 5) {
    throw new Error('Rating must be between 1 and 5.');
  }

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.submitFeedback) {
      return sb.client.submitFeedback(feedbackData);
    }
  }

  if (tier === 'java') {
    try {
      const response = await fetch(`${getBackendUrl()}/api/assess/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedbackData)
      });
      if (response.ok) return await response.json();
    } catch {
      // Fall through to offline
    }
  }

  // LocalStorage / Offline Flow
  const feedbackRecord = {
    id: `fb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    result_id: feedbackData.result_id || 'unknown',
    student_email: (feedbackData.student_email || '').toLowerCase().trim(),
    feels_right_rating: rating,
    optional_comment: feedbackData.optional_comment || '',
    timestamp: new Date().toISOString()
  };
  appendStorageItem(STORAGE_KEYS.FEEDBACK, feedbackRecord);

  return {
    status: 'success',
    tier: 'localstorage',
    message: 'Feedback recorded successfully'
  };
}

/**
 * Save full session snapshot across Supabase, Java/Backend, or LocalStorage.
 */
export async function saveSession(sessionData, options = {}) {
  const tier = await resolveTier(options.mode);
  const sessionId = sessionData.id || `sess_${Math.random().toString(36).substring(2, 10)}`;
  const record = {
    id: sessionId,
    student_email: (sessionData.student_email || '').toLowerCase().trim(),
    intro_snapshot: sessionData.intro_snapshot || {},
    routing_decision: sessionData.routing_decision || {},
    status: sessionData.status || 'in_progress',
    created_at: sessionData.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.saveSession) {
      return sb.client.saveSession(record);
    }
  }

  if (tier === 'java') {
    const response = await fetch(`${getBackendUrl()}/api/assess/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record)
    });
    if (response.ok) return await response.json();
  }

  // LocalStorage (Upsert by ID without wiping prior sessions)
  const sessions = getStorageList(STORAGE_KEYS.SESSIONS);
  const existingIdx = sessions.findIndex(s => s.id === sessionId);
  if (existingIdx >= 0) {
    sessions[existingIdx] = record;
    storageEngine.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
  } else {
    appendStorageItem(STORAGE_KEYS.SESSIONS, record);
  }

  return {
    status: 'success',
    tier: 'localstorage',
    session_id: sessionId
  };
}

/**
 * Reload assessment session across Supabase, Java/Backend, or LocalStorage.
 */
export async function getSession(sessionId, email = null, options = {}) {
  const tier = await resolveTier(options.mode);
  const studentEmail = email ? email.toLowerCase().trim() : null;

  if (tier === 'supabase') {
    const sb = getSupabaseConfig();
    if (sb.isMock && sb.client.getSession) {
      return sb.client.getSession(sessionId, studentEmail);
    }
  }

  if (tier === 'java') {
    const response = await fetch(`${getBackendUrl()}/api/assess/session/${encodeURIComponent(sessionId)}`);
    if (response.ok) return await response.json();
  }

  // LocalStorage
  const sessions = getStorageList(STORAGE_KEYS.SESSIONS);
  const session = sessions.find(s => s.id === sessionId || (studentEmail && s.student_email === studentEmail));
  if (!session) {
    return { status: 'error', message: 'Session not found' };
  }

  const attempts = getStorageList(STORAGE_KEYS.ATTEMPTS).filter(a => a.session_id === session.id);
  const mastery = getStorageList(STORAGE_KEYS.MASTERY).filter(m => m.session_id === session.id);

  return {
    status: 'success',
    tier: 'localstorage',
    session,
    attempts,
    mastery
  };
}

/**
 * Clear test data from local storage engine.
 */
export function clearLocalStorage() {
  for (const k of Object.values(STORAGE_KEYS)) {
    storageEngine.removeItem(k);
  }
}



/**

 * Domain-Specific Assessment & Roadmap Persistence Methods

 */

export async function saveDomainAssessment(data, options = {}) {

  const tier = await resolveTier(options.mode);

  const email = (data.student_email || '').toLowerCase().trim();

  const domainId = data.domain_id;



  if (tier === 'java' || tier === 'auto') {

    try {

      const response = await fetch(getBackendUrl() + '/api/domain-assessment/save', {

        method: 'POST',

        headers: { 'Content-Type': 'application/json' },

        body: JSON.stringify(data)

      });

      if (response.ok) {

        const json = await response.json();

        appendOrUpdateDomainAssessmentLocal(data);

        return json;

      }

    } catch (e) {

      console.warn('Backend saveDomainAssessment failed, using LocalStorage:', e);

    }

  }



  appendOrUpdateDomainAssessmentLocal(data);

  return { status: 'success', tier: 'localstorage', domain_id: domainId };

}



function appendOrUpdateDomainAssessmentLocal(data) {

  const list = getStorageList(STORAGE_KEYS.DOMAIN_ASSESSMENTS);

  const email = (data.student_email || '').toLowerCase().trim();

  const domainId = data.domain_id;

  const filtered = list.filter(item => !(item.student_email === email && item.domain_id === domainId));

  filtered.push({

    ...data,

    created_at: new Date().toISOString()

  });

  storageEngine.setItem(STORAGE_KEYS.DOMAIN_ASSESSMENTS, JSON.stringify(filtered));

}



export async function getDomainAssessment(email, domainId, options = {}) {

  const tier = await resolveTier(options.mode);

  const cleanEmail = (email || '').toLowerCase().trim();



  if (tier === 'java' || tier === 'auto') {

    try {

      const response = await fetch(getBackendUrl() + '/api/domain-assessment/' + encodeURIComponent(cleanEmail) + '/' + encodeURIComponent(domainId));

      if (response.ok) return await response.json();

    } catch (e) {

      console.warn('Backend getDomainAssessment failed, using LocalStorage:', e);

    }

  }



  const list = getStorageList(STORAGE_KEYS.DOMAIN_ASSESSMENTS);

  const item = list.find(d => (d.student_email === cleanEmail || cleanEmail.includes('guest')) && d.domain_id === domainId);

  if (item) {

    return {

      status: 'success',

      tier: 'localstorage',

      assessment: item

    };

  }

  return { status: 'not_found', message: 'No assessment found for domain ' + domainId };

}



export async function getAllDomainAssessments(email, options = {}) {

  const tier = await resolveTier(options.mode);

  const cleanEmail = (email || '').toLowerCase().trim();



  if (tier === 'java' || tier === 'auto') {

    try {

      const response = await fetch(getBackendUrl() + '/api/domain-assessments/' + encodeURIComponent(cleanEmail));

      if (response.ok) return await response.json();

    } catch (e) {

      console.warn('Backend getAllDomainAssessments failed, using LocalStorage:', e);

    }

  }



  const list = getStorageList(STORAGE_KEYS.DOMAIN_ASSESSMENTS);

  const matches = list.filter(d => d.student_email === cleanEmail || cleanEmail.includes('guest'));

  return {

    status: 'success',

    tier: 'localstorage',

    assessments: matches

  };

}



export async function saveDomainSelection(email, primaryDomain, secondaryDomains = [], options = {}) {

  const tier = await resolveTier(options.mode);

  const cleanEmail = (email || '').toLowerCase().trim();

  const payload = {

    student_email: cleanEmail,

    primary_domain: primaryDomain,

    secondary_domains: secondaryDomains

  };



  if (tier === 'java' || tier === 'auto') {

    try {

      const response = await fetch(getBackendUrl() + '/api/domain-selection/save', {

        method: 'POST',

        headers: { 'Content-Type': 'application/json' },

        body: JSON.stringify(payload)

      });

      if (response.ok) {

        saveDomainSelectionLocal(payload);

        return await response.json();

      }

    } catch (e) {

      console.warn('Backend saveDomainSelection failed, using LocalStorage:', e);

    }

  }



  saveDomainSelectionLocal(payload);

  return { status: 'success', tier: 'localstorage', primary_domain: primaryDomain };

}



function saveDomainSelectionLocal(payload) {

  const list = getStorageList(STORAGE_KEYS.DOMAIN_SELECTIONS);

  const filtered = list.filter(s => s.student_email !== payload.student_email);

  filtered.push({

    ...payload,

    updated_at: new Date().toISOString()

  });

  storageEngine.setItem(STORAGE_KEYS.DOMAIN_SELECTIONS, JSON.stringify(filtered));

}



export async function getDomainSelection(email, options = {}) {

  const tier = await resolveTier(options.mode);

  const cleanEmail = (email || '').toLowerCase().trim();



  if (tier === 'java' || tier === 'auto') {

    try {

      const response = await fetch(getBackendUrl() + '/api/domain-selection/' + encodeURIComponent(cleanEmail));

      if (response.ok) return await response.json();

    } catch (e) {

      console.warn('Backend getDomainSelection failed, using LocalStorage:', e);

    }

  }



  const list = getStorageList(STORAGE_KEYS.DOMAIN_SELECTIONS);

  const match = list.find(s => s.student_email === cleanEmail || cleanEmail.includes('guest'));

  if (match) {

    return {

      status: 'success',

      tier: 'localstorage',

      selection: match

    };

  }

  return { status: 'not_found', message: 'No domain selection found' };

}

const OFFLINE_DOMAIN_FALLBACKS = {
  ai: {
    domain_label: 'AI/ML/DL',
    top_predictions: [
      { domain_label: 'AI/ML/DL', canonical_domain_id: 'ai', confidence_pct: 68.4 },
      { domain_label: 'Data Science', canonical_domain_id: 'data', confidence_pct: 19.2 },
      { domain_label: 'Robotics & Autonomous Systems', canonical_domain_id: 'robotics', confidence_pct: 8.1 }
    ],
    market_insights: {
      total_openings: 6591,
      fresher_friendly_count: 1536,
      fresher_friendly_ratio_pct: 23.3,
      median_salary_lpa: 15.0,
      salary_range_lpa: '₹10.0 – ₹25.0 LPA',
      top_hiring_hubs: [
        { city: 'Remote', count: 839 },
        { city: 'Noida', count: 802 },
        { city: 'Mumbai', count: 783 },
        { city: 'Bangalore', count: 772 },
        { city: 'Chennai', count: 747 }
      ]
    },
    benchmark_skills: ['Python', 'Machine Learning', 'Deep Learning', 'Artificial Intelligence', 'Generative AI', 'NLP', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Computer Vision', 'Pandas', 'SQL', 'Statistics', 'MLOps', 'Git'],
    job_listings: [
      { job_title: 'Applied ML Engineer (Fresher / Junior)', company_name: 'FinTech Labs India', primary_city: 'Bangalore', salary_display: '₹12.0 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Junior Machine Learning Engineer', company_name: 'Analytics India Corp', primary_city: 'Hyderabad', salary_display: '₹9.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' }
    ]
  },
  data: {
    domain_label: 'Data Science',
    top_predictions: [
      { domain_label: 'Data Science', canonical_domain_id: 'data', confidence_pct: 64.5 },
      { domain_label: 'AI/ML/DL', canonical_domain_id: 'ai', confidence_pct: 21.0 },
      { domain_label: 'Software Engineering', canonical_domain_id: 'web', confidence_pct: 10.4 }
    ],
    market_insights: {
      total_openings: 2936,
      fresher_friendly_count: 591,
      fresher_friendly_ratio_pct: 20.1,
      median_salary_lpa: 7.6,
      salary_range_lpa: '₹5.7 – ₹14.0 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 817 },
        { city: 'Mumbai', count: 793 },
        { city: 'Noida', count: 159 },
        { city: 'Hyderabad', count: 146 },
        { city: 'Chennai', count: 132 }
      ]
    },
    benchmark_skills: ['Python', 'SQL', 'Data Analysis', 'Pandas', 'NumPy', 'Power BI', 'Tableau', 'Excel', 'Statistics', 'Data Visualization', 'ETL', 'Spark', 'Machine Learning', 'Snowflake', 'DBMS'],
    job_listings: [
      { job_title: 'Junior Data Scientist', company_name: 'Decision Science Labs', primary_city: 'Bangalore', salary_display: '₹8.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Data Analyst (Entry Level)', company_name: 'FinServe Tech', primary_city: 'Mumbai', salary_display: '₹6.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' }
    ]
  },
  web: {
    domain_label: 'Software Engineering',
    top_predictions: [
      { domain_label: 'Software Engineering', canonical_domain_id: 'web', confidence_pct: 71.2 },
      { domain_label: 'Cloud & DevOps', canonical_domain_id: 'cloud', confidence_pct: 15.8 },
      { domain_label: 'Data Science', canonical_domain_id: 'data', confidence_pct: 8.5 }
    ],
    market_insights: {
      total_openings: 1646,
      fresher_friendly_count: 342,
      fresher_friendly_ratio_pct: 20.8,
      median_salary_lpa: 8.2,
      salary_range_lpa: '₹4.8 – ₹14.5 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 520 },
        { city: 'Hyderabad', count: 290 },
        { city: 'Pune', count: 245 },
        { city: 'Mumbai', count: 210 },
        { city: 'Gurgaon', count: 185 }
      ]
    },
    benchmark_skills: ['JavaScript', 'React', 'HTML/CSS', 'TypeScript', 'Node.js', 'REST API', 'SQL', 'Java', 'Git', 'Data Structures', 'Algorithms', 'OOP', 'DBMS', 'PostgreSQL', 'Microservices'],
    job_listings: [
      { job_title: 'Associate Software Engineer (React / Node)', company_name: 'CloudScale India', primary_city: 'Bangalore', salary_display: '₹8.0 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.glassdoor.co.in' },
      { job_title: 'Full Stack Developer - Fresher', company_name: 'ProductCraft Labs', primary_city: 'Pune', salary_display: '₹6.5 LPA', is_fresher_friendly: true, experience_raw: '0-1 Yrs', job_url: 'https://www.glassdoor.co.in' }
    ]
  },
  security: {
    domain_label: 'Cyber Security',
    top_predictions: [
      { domain_label: 'Cyber Security', canonical_domain_id: 'security', confidence_pct: 68.0 },
      { domain_label: 'Networking & Communication Systems', canonical_domain_id: 'networking', confidence_pct: 19.5 },
      { domain_label: 'Cloud & DevOps', canonical_domain_id: 'cloud', confidence_pct: 12.5 }
    ],
    market_insights: {
      total_openings: 849,
      fresher_friendly_count: 165,
      fresher_friendly_ratio_pct: 19.4,
      median_salary_lpa: 7.5,
      salary_range_lpa: '₹4.5 – ₹13.0 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 270 },
        { city: 'Mumbai', count: 155 },
        { city: 'Pune', count: 130 },
        { city: 'Hyderabad', count: 120 },
        { city: 'Chennai', count: 95 }
      ]
    },
    benchmark_skills: ['Cybersecurity', 'Network Security', 'SIEM', 'OWASP', 'Linux', 'Firewalls', 'IAM', 'Cryptography', 'TCP/IP', 'Computer Networks', 'Penetration Testing', 'SOC', 'Burp Suite', 'Nmap', 'Python'],
    job_listings: [
      { job_title: 'SOC Analyst (Entry Level)', company_name: 'SecOps Defense India', primary_city: 'Bangalore', salary_display: '₹6.2 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.glassdoor.co.in' },
      { job_title: 'Junior Cybersecurity Engineer', company_name: 'TrustShield Systems', primary_city: 'Hyderabad', salary_display: '₹7.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.glassdoor.co.in' }
    ]
  },
  cloud: {
    domain_label: 'Cloud & DevOps',
    top_predictions: [
      { domain_label: 'Cloud & DevOps', canonical_domain_id: 'cloud', confidence_pct: 66.5 },
      { domain_label: 'Networking & Communication Systems', canonical_domain_id: 'networking', confidence_pct: 19.5 },
      { domain_label: 'Cyber Security', canonical_domain_id: 'security', confidence_pct: 14.0 }
    ],
    market_insights: {
      total_openings: 2344,
      fresher_friendly_count: 410,
      fresher_friendly_ratio_pct: 17.5,
      median_salary_lpa: 11.0,
      salary_range_lpa: '₹6.5 – ₹18.0 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 640 },
        { city: 'Hyderabad', count: 380 },
        { city: 'Pune', count: 350 },
        { city: 'Mumbai', count: 320 },
        { city: 'Chennai', count: 290 }
      ]
    },
    benchmark_skills: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'Terraform', 'CI/CD', 'Computer Networks', 'Azure', 'GCP', 'Bash/Shell', 'Operating Systems', 'Prometheus', 'Nginx', 'Python', 'Git'],
    job_listings: [
      { job_title: 'Junior Cloud & DevOps Engineer', company_name: 'InfraGrid India', primary_city: 'Bangalore', salary_display: '₹8.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Associate Site Reliability Engineer', company_name: 'PlatformOps Solutions', primary_city: 'Pune', salary_display: '₹7.8 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' }
    ]
  },
  networking: {
    domain_label: 'Networking & Communication Systems',
    top_predictions: [
      { domain_label: 'Networking & Communication Systems', canonical_domain_id: 'networking', confidence_pct: 62.0 },
      { domain_label: 'Cloud & DevOps', canonical_domain_id: 'cloud', confidence_pct: 22.5 },
      { domain_label: 'Cyber Security', canonical_domain_id: 'security', confidence_pct: 15.5 }
    ],
    market_insights: {
      total_openings: 920,
      fresher_friendly_count: 215,
      fresher_friendly_ratio_pct: 23.4,
      median_salary_lpa: 7.4,
      salary_range_lpa: '₹4.5 – ₹12.5 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 310 },
        { city: 'Chennai', count: 165 },
        { city: 'Pune', count: 140 },
        { city: 'Hyderabad', count: 135 },
        { city: 'Gurgaon', count: 110 }
      ]
    },
    benchmark_skills: ['Computer Networks', 'TCP/IP', 'Routing & Switching', 'OSI Model', 'Linux', 'DNS', 'DHCP', 'Subnetting', 'BGP/OSPF', 'VLAN', 'Wireshark', 'Firewalls', 'Cisco Packet Tracer', 'Socket Programming', 'Python'],
    job_listings: [
      { job_title: 'Network Engineer (L1 / Campus Graduate)', company_name: 'Cisco Systems India', primary_city: 'Bangalore', salary_display: '₹9.0 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Junior Cloud Network Specialist', company_name: 'Airtel Digital', primary_city: 'Gurgaon', salary_display: '₹6.8 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Associate NOC & Routing Engineer', company_name: 'Juniper Networks India', primary_city: 'Bangalore', salary_display: '₹7.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.glassdoor.co.in' }
    ]
  },
  iot: {
    domain_label: 'IoT & Embedded Systems',
    top_predictions: [
      { domain_label: 'IoT & Embedded Systems', canonical_domain_id: 'iot', confidence_pct: 64.0 },
      { domain_label: 'Robotics & Autonomous Systems', canonical_domain_id: 'robotics', confidence_pct: 21.5 },
      { domain_label: 'Computer Architecture & VLSI', canonical_domain_id: 'vlsi', confidence_pct: 14.5 }
    ],
    market_insights: {
      total_openings: 780,
      fresher_friendly_count: 190,
      fresher_friendly_ratio_pct: 24.4,
      median_salary_lpa: 7.2,
      salary_range_lpa: '₹4.2 – ₹12.0 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 295 },
        { city: 'Pune', count: 155 },
        { city: 'Chennai', count: 130 },
        { city: 'Hyderabad', count: 115 },
        { city: 'Noida', count: 85 }
      ]
    },
    benchmark_skills: ['Embedded C/C++', 'Microcontrollers', 'Arduino', 'ESP32', 'Raspberry Pi', 'RTOS', 'MQTT', 'Sensors & Actuators', 'I2C/SPI/UART', 'Linux', 'Python', 'PCB Design', 'IoT Cloud', 'Edge Impulse', 'Computer Networks'],
    job_listings: [
      { job_title: 'Associate Embedded Firmware Engineer', company_name: 'Bosch Global Software', primary_city: 'Bangalore', salary_display: '₹7.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Junior IoT & Edge Engineer', company_name: 'Tata Elxsi', primary_city: 'Pune', salary_display: '₹6.4 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Embedded Systems Trainee', company_name: 'Texas Instruments India', primary_city: 'Bangalore', salary_display: '₹10.5 LPA', is_fresher_friendly: true, experience_raw: '0-1 Yrs', job_url: 'https://www.glassdoor.co.in' }
    ]
  },
  robotics: {
    domain_label: 'Robotics & Autonomous Systems',
    top_predictions: [
      { domain_label: 'Robotics & Autonomous Systems', canonical_domain_id: 'robotics', confidence_pct: 63.5 },
      { domain_label: 'IoT & Embedded Systems', canonical_domain_id: 'iot', confidence_pct: 20.5 },
      { domain_label: 'AI/ML/DL', canonical_domain_id: 'ai', confidence_pct: 16.0 }
    ],
    market_insights: {
      total_openings: 420,
      fresher_friendly_count: 98,
      fresher_friendly_ratio_pct: 23.3,
      median_salary_lpa: 9.5,
      salary_range_lpa: '₹5.5 – ₹16.0 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 165 },
        { city: 'Pune', count: 85 },
        { city: 'Noida', count: 70 },
        { city: 'Chennai', count: 55 },
        { city: 'Hyderabad', count: 45 }
      ]
    },
    benchmark_skills: ['ROS', 'C++', 'Python', 'Control Systems', 'Kinematics', 'SLAM', 'Computer Vision', 'OpenCV', 'Gazebo', 'Sensors & Actuators', 'Embedded C/C++', 'Linux', 'Linear Algebra', 'Motion Planning', 'PyTorch'],
    job_listings: [
      { job_title: 'Junior Robotics Software Engineer (ROS/C++)', company_name: 'Addverb Technologies', primary_city: 'Noida', salary_display: '₹9.2 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Autonomous Navigation Intern / Associate', company_name: 'GreyOrange', primary_city: 'Gurgaon', salary_display: '₹8.5 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.glassdoor.co.in' },
      { job_title: 'Control Systems & Perception Engineer', company_name: 'Ola Electric', primary_city: 'Bangalore', salary_display: '₹10.0 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' }
    ]
  },
  vlsi: {
    domain_label: 'Computer Architecture & VLSI',
    top_predictions: [
      { domain_label: 'Computer Architecture & VLSI', canonical_domain_id: 'vlsi', confidence_pct: 68.0 },
      { domain_label: 'IoT & Embedded Systems', canonical_domain_id: 'iot', confidence_pct: 19.5 },
      { domain_label: 'Robotics & Autonomous Systems', canonical_domain_id: 'robotics', confidence_pct: 12.5 }
    ],
    market_insights: {
      total_openings: 640,
      fresher_friendly_count: 145,
      fresher_friendly_ratio_pct: 22.7,
      median_salary_lpa: 12.5,
      salary_range_lpa: '₹7.5 – ₹22.0 LPA',
      top_hiring_hubs: [
        { city: 'Bangalore', count: 340 },
        { city: 'Hyderabad', count: 145 },
        { city: 'Noida', count: 75 },
        { city: 'Pune', count: 45 },
        { city: 'Chennai', count: 35 }
      ]
    },
    benchmark_skills: ['Verilog', 'SystemVerilog', 'VHDL', 'Digital Logic', 'Computer Architecture', 'FPGA', 'ASIC Design', 'Static Timing Analysis', 'CMOS', 'RISC-V', 'TCL/Perl', 'C++', 'Linux', 'Vivado', 'Cadence'],
    job_listings: [
      { job_title: 'Graduate RTL Design Engineer (Verilog)', company_name: 'Qualcomm India', primary_city: 'Bangalore', salary_display: '₹14.0 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' },
      { job_title: 'Associate VLSI Verification Engineer', company_name: 'Intel Technology India', primary_city: 'Bangalore', salary_display: '₹13.2 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.glassdoor.co.in' },
      { job_title: 'Junior FPGA Prototyping Engineer', company_name: 'Nvidia Graphics', primary_city: 'Hyderabad', salary_display: '₹15.0 LPA', is_fresher_friendly: true, experience_raw: '0-2 Yrs', job_url: 'https://www.naukri.com' }
    ]
  }
};

const SKILL_ALIAS_MAP = {
  python: 'Python',
  py: 'Python',
  sql: 'SQL',
  java: 'Java',
  javascript: 'JavaScript',
  js: 'JavaScript',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  react: 'React',
  'react.js': 'React',
  reactjs: 'React',
  'next.js': 'Next.js',
  nextjs: 'Next.js',
  'node.js': 'Node.js',
  nodejs: 'Node.js',
  node: 'Node.js',
  express: 'Express.js',
  expressjs: 'Express.js',
  'express.js': 'Express.js',
  tailwind: 'Tailwind CSS',
  tailwindcss: 'Tailwind CSS',
  angular: 'Angular',
  vue: 'Vue.js',
  'vue.js': 'Vue.js',
  flutter: 'Flutter',
  'react native': 'React Native',
  c: 'C',
  'c++': 'C++',
  cpp: 'C++',
  aws: 'AWS',
  'amazon web services': 'AWS',
  azure: 'Azure',
  gcp: 'GCP',
  'google cloud': 'GCP',
  cloud: 'Cloud Computing',
  'cloud computing': 'Cloud Computing',
  docker: 'Docker',
  containers: 'Docker',
  kubernetes: 'Kubernetes',
  k8s: 'Kubernetes',
  terraform: 'Terraform',
  iac: 'Terraform',
  ansible: 'Ansible',
  linux: 'Linux',
  unix: 'Linux',
  ubuntu: 'Linux',
  redhat: 'Linux',
  rhel: 'Linux',
  centos: 'Linux',
  bash: 'Bash/Shell',
  shell: 'Bash/Shell',
  'shell scripting': 'Bash/Shell',
  'bash scripting': 'Bash/Shell',
  os: 'Operating Systems',
  'operating system': 'Operating Systems',
  'operating systems': 'Operating Systems',
  git: 'Git',
  github: 'Git',
  'ci/cd': 'CI/CD',
  cicd: 'CI/CD',
  jenkins: 'CI/CD',
  'github actions': 'CI/CD',
  'gitlab ci': 'CI/CD',
  devops: 'CI/CD',
  prometheus: 'Prometheus',
  grafana: 'Prometheus',
  nginx: 'Nginx',
  serverless: 'Serverless',
  'rest api': 'REST API',
  'restful api': 'REST API',
  rest: 'REST API',
  graphql: 'GraphQL',
  microservices: 'Microservices',
  'system design': 'System Design',
  'machine learning': 'Machine Learning',
  ml: 'Machine Learning',
  'deep learning': 'Deep Learning',
  dl: 'Deep Learning',
  'artificial intelligence': 'Artificial Intelligence',
  ai: 'Artificial Intelligence',
  'neural networks': 'Neural Networks',
  'neural network': 'Neural Networks',
  ann: 'Neural Networks',
  cnn: 'Computer Vision',
  rnn: 'Deep Learning',
  'computer vision': 'Computer Vision',
  cv: 'Computer Vision',
  opencv: 'OpenCV',
  dsa: 'Data Structures',
  'data structures': 'Data Structures',
  'data structures and algorithms': 'Data Structures',
  algorithms: 'Algorithms',
  oop: 'OOP',
  oops: 'OOP',
  'object oriented programming': 'OOP',
  dbms: 'DBMS',
  database: 'DBMS',
  tensorflow: 'TensorFlow',
  tf: 'TensorFlow',
  pytorch: 'PyTorch',
  torch: 'PyTorch',
  keras: 'Keras',
  mlops: 'MLOps',
  'linear algebra': 'Linear Algebra',
  'generative ai': 'Generative AI',
  genai: 'Generative AI',
  llm: 'Generative AI',
  llms: 'Generative AI',
  rag: 'Generative AI',
  langchain: 'Generative AI',
  nlp: 'NLP',
  'natural language processing': 'NLP',
  'data analysis': 'Data Analysis',
  'data analytics': 'Data Analysis',
  'data science': 'Data Science',
  'data visualization': 'Data Visualization',
  'power bi': 'Power BI',
  powerbi: 'Power BI',
  tableau: 'Tableau',
  excel: 'Excel',
  statistics: 'Statistics',
  stats: 'Statistics',
  probability: 'Statistics',
  r: 'R',
  pandas: 'Pandas',
  numpy: 'NumPy',
  'scikit-learn': 'Scikit-learn',
  sklearn: 'Scikit-learn',
  spark: 'Spark',
  pyspark: 'Spark',
  'apache spark': 'Spark',
  hadoop: 'Hadoop',
  etl: 'ETL',
  snowflake: 'Snowflake',
  airflow: 'Airflow',
  mongodb: 'MongoDB',
  mongo: 'MongoDB',
  nosql: 'NoSQL',
  postgresql: 'PostgreSQL',
  postgres: 'PostgreSQL',
  mysql: 'MySQL',
  redis: 'Redis',
  cybersecurity: 'Cybersecurity',
  'cyber security': 'Cybersecurity',
  infosec: 'Cybersecurity',
  'information security': 'Cybersecurity',
  'network security': 'Network Security',
  'ethical hacking': 'Ethical Hacking',
  'penetration testing': 'Penetration Testing',
  pentesting: 'Penetration Testing',
  vapt: 'Penetration Testing',
  vulnerability: 'Penetration Testing',
  'vulnerability assessment': 'Penetration Testing',
  firewalls: 'Firewalls',
  firewall: 'Firewalls',
  siem: 'SIEM',
  soc: 'SOC',
  iam: 'IAM',
  'zero trust': 'Zero Trust',
  owasp: 'OWASP',
  'burp suite': 'Burp Suite',
  nmap: 'Nmap',
  kali: 'Kali Linux',
  'kali linux': 'Kali Linux',
  metasploit: 'Metasploit',
  cryptography: 'Cryptography',
  crypto: 'Cryptography',
  blockchain: 'Blockchain',
  solidity: 'Solidity',
  'computer networks': 'Computer Networks',
  'computer network': 'Computer Networks',
  cn: 'Computer Networks',
  networking: 'Computer Networks',
  network: 'Computer Networks',
  'data communication': 'Computer Networks',
  'data communications': 'Computer Networks',
  'tcp/ip': 'TCP/IP',
  tcp: 'TCP/IP',
  udp: 'TCP/IP',
  osi: 'OSI Model',
  'osi model': 'OSI Model',
  routing: 'Routing & Switching',
  switching: 'Routing & Switching',
  'routing & switching': 'Routing & Switching',
  'routing and switching': 'Routing & Switching',
  subnetting: 'Subnetting',
  dns: 'DNS',
  dhcp: 'DHCP',
  bgp: 'BGP/OSPF',
  ospf: 'BGP/OSPF',
  'bgp/ospf': 'BGP/OSPF',
  vlan: 'VLAN',
  ccna: 'Cisco Packet Tracer',
  cisco: 'Cisco Packet Tracer',
  'packet tracer': 'Cisco Packet Tracer',
  'cisco packet tracer': 'Cisco Packet Tracer',
  wireshark: 'Wireshark',
  'socket programming': 'Socket Programming',
  sockets: 'Socket Programming',
  iot: 'IoT Cloud',
  'internet of things': 'IoT Cloud',
  'iot cloud': 'IoT Cloud',
  embedded: 'Embedded C/C++',
  'embedded systems': 'Embedded C/C++',
  'embedded c': 'Embedded C/C++',
  'embedded c/c++': 'Embedded C/C++',
  arduino: 'Arduino',
  esp32: 'ESP32',
  esp8266: 'ESP32',
  'raspberry pi': 'Raspberry Pi',
  rpi: 'Raspberry Pi',
  microcontroller: 'Microcontrollers',
  microcontrollers: 'Microcontrollers',
  stm32: 'Microcontrollers',
  rtos: 'RTOS',
  freertos: 'RTOS',
  mqtt: 'MQTT',
  sensors: 'Sensors & Actuators',
  'sensors & actuators': 'Sensors & Actuators',
  actuators: 'Sensors & Actuators',
  i2c: 'I2C/SPI/UART',
  spi: 'I2C/SPI/UART',
  uart: 'I2C/SPI/UART',
  'i2c/spi/uart': 'I2C/SPI/UART',
  pcb: 'PCB Design',
  'pcb design': 'PCB Design',
  'edge impulse': 'Edge Impulse',
  robotics: 'ROS',
  ros: 'ROS',
  ros2: 'ROS',
  'robot operating system': 'ROS',
  'control systems': 'Control Systems',
  pid: 'Control Systems',
  kinematics: 'Kinematics',
  slam: 'SLAM',
  gazebo: 'Gazebo',
  'motion planning': 'Motion Planning',
  vlsi: 'ASIC Design',
  'vlsi design': 'ASIC Design',
  asic: 'ASIC Design',
  'asic design': 'ASIC Design',
  verilog: 'Verilog',
  systemverilog: 'SystemVerilog',
  'system verilog': 'SystemVerilog',
  vhdl: 'VHDL',
  fpga: 'FPGA',
  'digital logic': 'Digital Logic',
  'digital electronics': 'Digital Logic',
  'digital design': 'Digital Logic',
  coa: 'Computer Architecture',
  'computer architecture': 'Computer Architecture',
  'computer organization': 'Computer Architecture',
  sta: 'Static Timing Analysis',
  'static timing analysis': 'Static Timing Analysis',
  cmos: 'CMOS',
  'risc-v': 'RISC-V',
  riscv: 'RISC-V',
  vivado: 'Vivado',
  cadence: 'Cadence',
  synopsys: 'Cadence',
  tcl: 'TCL/Perl',
  'tcl/perl': 'TCL/Perl',
  agile: 'Agile',
  scrum: 'Scrum',
  jira: 'Jira',
  figma: 'Figma',
  roadmap: 'Product Roadmap',
  itil: 'ITIL',
  html: 'HTML/CSS',
  css: 'HTML/CSS',
  'html/css': 'HTML/CSS',
  django: 'Django',
  flask: 'Flask',
  fastapi: 'FastAPI',
  'spring boot': 'Spring Boot',
  springboot: 'Spring Boot',
};

// Calibrated domain affinity weights per canonical skill (reflects primary real-world CSE domain usage)
const DOMAIN_SKILL_AFFINITY = {
  // Networking & Communication Systems
  'Computer Networks': { networking: 4.5, cloud: 2.2, security: 1.9, iot: 0.9 },
  'TCP/IP': { networking: 4.5, security: 2.3, cloud: 2.1, iot: 1.0 },
  'OSI Model': { networking: 4.6, security: 2.0, cloud: 1.8 },
  'Routing & Switching': { networking: 4.8, cloud: 2.0, security: 1.6 },
  'Subnetting': { networking: 4.6, cloud: 2.1, security: 1.5 },
  'DNS': { networking: 4.0, cloud: 3.1, web: 1.6, security: 1.5 },
  'DHCP': { networking: 4.6, cloud: 2.1, security: 1.4 },
  'BGP/OSPF': { networking: 4.9, cloud: 2.0, security: 1.2 },
  'VLAN': { networking: 4.8, cloud: 1.8, security: 1.6 },
  'Cisco Packet Tracer': { networking: 4.9, security: 1.6, cloud: 1.4 },
  'Wireshark': { networking: 3.8, security: 3.4, cloud: 1.2 },
  'Socket Programming': { networking: 3.8, web: 2.2, iot: 1.8, security: 1.2 },

  // Linux, OS & Cloud / DevOps
  'Linux': { cloud: 3.8, networking: 2.3, security: 2.1, iot: 1.4, web: 1.0, vlsi: 0.8 },
  'Bash/Shell': { cloud: 4.0, networking: 2.2, security: 2.0, iot: 1.2 },
  'Operating Systems': { cloud: 3.4, networking: 2.5, iot: 2.3, security: 2.1, web: 1.6 },
  'AWS': { cloud: 4.6, web: 1.8, networking: 1.4, data: 1.2, security: 1.2 },
  'Azure': { cloud: 4.6, web: 1.6, data: 1.3, security: 1.2 },
  'GCP': { cloud: 4.6, data: 1.6, ai: 1.3, web: 1.2 },
  'Cloud Computing': { cloud: 4.6, networking: 1.8, security: 1.5, web: 1.4 },
  'Docker': { cloud: 4.5, web: 2.0, ai: 1.1, security: 1.0 },
  'Kubernetes': { cloud: 4.8, networking: 1.5, web: 1.3, security: 1.1 },
  'Terraform': { cloud: 4.8, networking: 1.4, security: 1.2 },
  'Ansible': { cloud: 4.6, networking: 2.0, security: 1.4 },
  'CI/CD': { cloud: 4.5, web: 2.2, security: 1.0 },
  'Prometheus': { cloud: 4.7, networking: 1.6, web: 1.2 },
  'Nginx': { cloud: 4.0, web: 2.5, networking: 2.0 },
  'Serverless': { cloud: 4.4, web: 2.2 },

  // Cyber Security
  'Cybersecurity': { security: 4.8, networking: 2.0, cloud: 1.5 },
  'Network Security': { security: 4.4, networking: 3.2, cloud: 1.6 },
  'Ethical Hacking': { security: 4.9, networking: 1.8, cloud: 1.1 },
  'Penetration Testing': { security: 4.9, networking: 1.7, cloud: 1.1 },
  'Cryptography': { security: 4.6, networking: 1.8, web: 1.0 },
  'SIEM': { security: 4.8, cloud: 1.8, networking: 1.4 },
  'SOC': { security: 4.8, networking: 1.6, cloud: 1.3 },
  'OWASP': { security: 4.6, web: 2.1, cloud: 1.2 },
  'Burp Suite': { security: 4.9, web: 1.5 },
  'Nmap': { security: 4.4, networking: 3.0, cloud: 1.1 },
  'Kali Linux': { security: 4.7, networking: 1.8, cloud: 1.2 },
  'Metasploit': { security: 4.9, networking: 1.5 },
  'Firewalls': { security: 4.1, networking: 3.3, cloud: 1.8 },
  'IAM': { security: 4.0, cloud: 3.2, networking: 1.0 },
  'Zero Trust': { security: 4.5, cloud: 2.6, networking: 1.8 },
  'Blockchain': { security: 3.0, web: 2.8, networking: 1.2 },
  'Solidity': { security: 2.8, web: 3.2 },

  // Software & Web Engineering
  'JavaScript': { web: 4.6, cloud: 1.1 },
  'TypeScript': { web: 4.6, cloud: 1.3 },
  'React': { web: 4.8 },
  'Next.js': { web: 4.8, cloud: 1.0 },
  'Node.js': { web: 4.5, cloud: 1.6 },
  'Express.js': { web: 4.7, cloud: 1.1 },
  'HTML/CSS': { web: 4.8 },
  'Tailwind CSS': { web: 4.8 },
  'Angular': { web: 4.8 },
  'Vue.js': { web: 4.8 },
  'Flutter': { web: 4.6, iot: 1.0 },
  'React Native': { web: 4.7 },
  'Java': { web: 4.0, data: 1.4, cloud: 1.4 },
  'Spring Boot': { web: 4.6, cloud: 1.8 },
  'Django': { web: 4.4, data: 1.2 },
  'Flask': { web: 3.8, ai: 2.2 },
  'FastAPI': { web: 3.5, ai: 2.8, cloud: 1.5 },
  'REST API': { web: 4.1, cloud: 2.2 },
  'GraphQL': { web: 4.5, cloud: 1.3 },
  'Microservices': { web: 3.6, cloud: 3.4 },
  'System Design': { web: 3.8, cloud: 3.0, data: 1.4 },
  'Data Structures': { web: 3.8, ai: 1.8, data: 1.5 },
  'Algorithms': { web: 3.6, ai: 2.2, robotics: 1.4 },
  'OOP': { web: 3.8, iot: 1.5, robotics: 1.5 },
  'DBMS': { web: 3.2, data: 3.0, cloud: 1.2 },
  'MongoDB': { web: 4.2, data: 1.8, cloud: 1.0 },
  'NoSQL': { web: 3.6, data: 2.6, cloud: 1.4 },
  'PostgreSQL': { web: 3.6, data: 2.8, cloud: 1.2 },
  'MySQL': { web: 3.6, data: 2.8 },
  'Redis': { web: 3.8, cloud: 2.6 },
  'Git': { web: 2.8, cloud: 2.4, ai: 1.4, data: 1.2 },
  'Figma': { web: 4.5 },

  // Data Science & Analytics
  'SQL': { data: 3.8, web: 2.5, ai: 1.3 },
  'Data Analysis': { data: 4.7, ai: 1.8 },
  'Data Science': { data: 4.6, ai: 2.5 },
  'Data Visualization': { data: 4.8, ai: 1.4 },
  'Pandas': { data: 4.0, ai: 3.2 },
  'NumPy': { data: 3.6, ai: 3.4, robotics: 1.2 },
  'Power BI': { data: 4.9 },
  'Tableau': { data: 4.9 },
  'Excel': { data: 4.6 },
  'Statistics': { data: 4.0, ai: 3.2 },
  'R': { data: 4.6, ai: 1.8 },
  'Spark': { data: 4.6, cloud: 2.0, ai: 1.3 },
  'Hadoop': { data: 4.5, cloud: 2.0 },
  'ETL': { data: 4.7, cloud: 1.8 },
  'Snowflake': { data: 4.7, cloud: 2.1 },
  'Airflow': { data: 4.4, cloud: 2.5 },

  // AI / ML / DL
  'Python': { ai: 3.2, data: 3.1, web: 2.2, cloud: 1.8, security: 1.5, robotics: 1.5, iot: 1.2 },
  'Machine Learning': { ai: 4.8, data: 2.6, robotics: 1.4 },
  'Deep Learning': { ai: 4.9, robotics: 1.9, data: 1.2 },
  'Artificial Intelligence': { ai: 4.9, robotics: 1.8, data: 1.4 },
  'Neural Networks': { ai: 4.9, robotics: 1.6 },
  'Computer Vision': { ai: 4.3, robotics: 3.1 },
  'OpenCV': { ai: 3.8, robotics: 3.4, iot: 1.4 },
  'NLP': { ai: 4.9, data: 1.5 },
  'Generative AI': { ai: 4.9, data: 1.2 },
  'TensorFlow': { ai: 4.8, data: 1.5, robotics: 1.3 },
  'PyTorch': { ai: 4.8, robotics: 1.7, data: 1.3 },
  'Scikit-learn': { ai: 4.4, data: 3.2 },
  'Keras': { ai: 4.8, data: 1.4 },
  'MLOps': { ai: 4.2, cloud: 3.0, data: 1.6 },
  'Linear Algebra': { ai: 4.1, robotics: 2.9, data: 2.0 },

  // IoT & Embedded Systems
  'C': { iot: 2.8, vlsi: 2.2, web: 2.2, networking: 1.4 },
  'C++': { robotics: 3.0, iot: 2.8, web: 2.6, vlsi: 1.8 },
  'Embedded C/C++': { iot: 4.7, robotics: 2.5, vlsi: 1.6 },
  'Microcontrollers': { iot: 4.8, robotics: 2.2, vlsi: 1.8 },
  'Arduino': { iot: 4.8, robotics: 2.4 },
  'ESP32': { iot: 4.9, networking: 1.2, robotics: 1.6 },
  'Raspberry Pi': { iot: 4.6, robotics: 2.3, cloud: 1.1 },
  'RTOS': { iot: 4.7, robotics: 2.3, vlsi: 1.4 },
  'MQTT': { iot: 4.7, cloud: 1.8, networking: 1.6 },
  'Sensors & Actuators': { iot: 4.4, robotics: 3.3 },
  'I2C/SPI/UART': { iot: 4.8, vlsi: 2.0, robotics: 1.6 },
  'PCB Design': { iot: 4.7, vlsi: 2.2, robotics: 1.4 },
  'IoT Cloud': { iot: 4.8, cloud: 2.0, networking: 1.2 },
  'Edge Impulse': { iot: 4.5, ai: 2.0 },

  // Robotics & Autonomous Systems
  'ROS': { robotics: 4.9, iot: 2.0, ai: 1.4 },
  'Control Systems': { robotics: 4.7, iot: 2.4 },
  'Kinematics': { robotics: 4.9 },
  'SLAM': { robotics: 4.9, ai: 1.8 },
  'Gazebo': { robotics: 4.9 },
  'Motion Planning': { robotics: 4.8, ai: 1.9 },

  // Computer Architecture & VLSI
  'Verilog': { vlsi: 4.9, iot: 1.5 },
  'SystemVerilog': { vlsi: 4.9 },
  'VHDL': { vlsi: 4.9, iot: 1.5 },
  'Digital Logic': { vlsi: 4.7, iot: 2.0 },
  'Computer Architecture': { vlsi: 4.7, iot: 1.8, cloud: 1.0 },
  'FPGA': { vlsi: 4.8, iot: 2.1, robotics: 1.2 },
  'ASIC Design': { vlsi: 4.9 },
  'Static Timing Analysis': { vlsi: 4.9 },
  'CMOS': { vlsi: 4.9 },
  'RISC-V': { vlsi: 4.8, iot: 2.0 },
  'Vivado': { vlsi: 4.9, iot: 1.6 },
  'Cadence': { vlsi: 4.9 },
  'TCL/Perl': { vlsi: 4.6, cloud: 1.2 },
};

const SKILL_BENCHMARK_EQUIVALENTS = {
  c: ['embedded c/c++'],
  'cloud computing': ['aws', 'azure', 'gcp'],
  'kali linux': ['linux', 'penetration testing'],
};

const SORTED_ALIAS_KEYS = Object.keys(SKILL_ALIAS_MAP).sort((a, b) => b.length - a.length);
const ESCAPED_ALIAS_PATTERN = SORTED_ALIAS_KEYS.map((k) =>
  k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
).join('|');
const SKILL_EXTRACT_REGEX = new RegExp(
  `(?<![A-Za-z0-9_+.#-])(${ESCAPED_ALIAS_PATTERN})(?![A-Za-z0-9_+.#-])`,
  'gi'
);

function extractCanonicalAndRawSkills(skillsText) {
  const chunks = String(skillsText || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const canonicalSkills = [];
  const rawTerms = [];
  const seenCanon = new Set();

  chunks.forEach((chunk) => {
    const low = chunk.toLowerCase();
    rawTerms.push(low);

    if (SKILL_ALIAS_MAP[low]) {
      const canon = SKILL_ALIAS_MAP[low];
      if (!seenCanon.has(canon)) {
        seenCanon.add(canon);
        canonicalSkills.push(canon);
      }
      return;
    }

    let matchedInsideChunk = false;
    SKILL_EXTRACT_REGEX.lastIndex = 0;
    let m;
    while ((m = SKILL_EXTRACT_REGEX.exec(low)) !== null) {
      const hitKey = m[1].toLowerCase();
      const canon = SKILL_ALIAS_MAP[hitKey];
      if (canon) {
        matchedInsideChunk = true;
        rawTerms.push(hitKey);
        if (!seenCanon.has(canon)) {
          seenCanon.add(canon);
          canonicalSkills.push(canon);
        }
      }
    }

    if (!matchedInsideChunk && !seenCanon.has(chunk)) {
      canonicalSkills.push(chunk);
      seenCanon.add(chunk);
    }
  });

  return { chunks, canonicalSkills, rawTerms };
}

function tokenizeSkillWords(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .split(/[\s,&-]+/)
    .filter(Boolean);
}

function matchSkillsAgainstBenchmarks(lowerInputs, benchmarkSkills) {
  const studentCanonSet = new Set();
  const studentEntryTokenSets = [];

  lowerInputs.forEach((rawInput) => {
    const low = String(rawInput || '').trim().toLowerCase();
    if (!low) return;
    studentCanonSet.add(low);
    const tokenSet = new Set(tokenizeSkillWords(low));
    const canon = SKILL_ALIAS_MAP[low]?.toLowerCase();
    if (canon) {
      studentCanonSet.add(canon);
      tokenizeSkillWords(canon).forEach((t) => tokenSet.add(t));
    }
    const equivalents = SKILL_BENCHMARK_EQUIVALENTS[low] || SKILL_BENCHMARK_EQUIVALENTS[canon];
    if (equivalents) {
      equivalents.forEach((eq) => {
        studentCanonSet.add(eq);
        tokenizeSkillWords(eq).forEach((t) => tokenSet.add(t));
      });
    }
    studentEntryTokenSets.push(tokenSet);
  });

  const matched = [];
  const missing = [];

  benchmarkSkills.forEach((sk) => {
    const req = String(sk || '').trim().toLowerCase();
    const reqCanon = SKILL_ALIAS_MAP[req]?.toLowerCase();

    let isMatch =
      studentCanonSet.has(req) || Boolean(reqCanon && studentCanonSet.has(reqCanon));

    if (!isMatch && req.includes('/')) {
      const parts = req
        .split('/')
        .map((p) => p.trim())
        .filter(Boolean);
      isMatch = parts.some(
        (part) =>
          studentCanonSet.has(part) ||
          studentEntryTokenSets.some((tSet) => tSet.has(part))
      );
    }

    if (!isMatch) {
      const reqTokens = tokenizeSkillWords(req);
      isMatch =
        reqTokens.length > 0 &&
        studentEntryTokenSets.some((tSet) => reqTokens.every((t) => tSet.has(t)));
    }

    if (isMatch) matched.push(sk);
    else missing.push(sk);
  });

  return { matched, missing };
}

function buildOfflinePrediction(skillsText, preferredDomain = '', options = {}) {
  const forcePreferredPrimary = Boolean(options.forcePreferredPrimary);
  const aliasedPreferred = preferredDomain === 'systems' ? 'iot' : preferredDomain;
  const fallbackKey = OFFLINE_DOMAIN_FALLBACKS[aliasedPreferred] ? aliasedPreferred : 'ai';
  const { chunks, canonicalSkills, rawTerms } = extractCanonicalAndRawSkills(skillsText);
  const lowerInputs = Array.from(
    new Set([
      ...chunks.map((s) => s.toLowerCase()),
      ...canonicalSkills.map((s) => s.toLowerCase()),
      ...rawTerms,
    ])
  );

  // Sum calibrated domain-skill affinity scores across extracted canonical skills
  const affinityTotals = {};
  Object.keys(OFFLINE_DOMAIN_FALLBACKS).forEach((k) => {
    affinityTotals[k] = 0;
  });
  let totalAffinityWeight = 0;

  canonicalSkills.forEach((canon) => {
    const weights = DOMAIN_SKILL_AFFINITY[canon];
    if (!weights) return;
    Object.entries(weights).forEach(([domKey, w]) => {
      if (affinityTotals[domKey] !== undefined) {
        affinityTotals[domKey] += w;
        totalAffinityWeight += w;
      }
    });
  });

  const scoredDomains = Object.entries(OFFLINE_DOMAIN_FALLBACKS).map(([key, entry]) => {
    const { matched, missing } = matchSkillsAgainstBenchmarks(lowerInputs, entry.benchmark_skills);
    let benchmarkScore = 0;
    matched.forEach((sk) => {
      const idx = entry.benchmark_skills.indexOf(sk);
      benchmarkScore += 0.15 + Math.max(0, 15 - idx) * 0.015;
    });
    const affinityScore = affinityTotals[key] || 0;
    const rawScore = affinityScore > 0 || benchmarkScore > 0
      ? affinityScore + benchmarkScore
      : 0;

    return {
      key,
      entry,
      matched,
      missing,
      affinityScore,
      rawScore,
      matchCount: matched.length,
    };
  });

  const hasAnySignal = scoredDomains.some((d) => d.rawScore > 0);
  const rankedDomains = [...scoredDomains].sort((a, b) => b.rawScore - a.rawScore);

  const primaryItem =
    forcePreferredPrimary || !hasAnySignal
      ? scoredDomains.find((d) => d.key === fallbackKey) || rankedDomains[0]
      : rankedDomains[0];

  // If fewer than 3 domains received non-zero scores, use primaryItem's related domains as tie-breakers
  const relatedOrder = (primaryItem.entry.top_predictions || []).map((p) => p.canonical_domain_id);
  const displayRanked = [...scoredDomains].sort((a, b) => {
    if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
    const idxA = relatedOrder.indexOf(a.key);
    const idxB = relatedOrder.indexOf(b.key);
    const rankA = idxA === -1 ? 99 : idxA;
    const rankB = idxB === -1 ? 99 : idxB;
    return rankA - rankB;
  });

  const topPredictions =
    !forcePreferredPrimary && hasAnySignal
      ? (() => {
          const top3 = displayRanked.slice(0, 3);
          const total = top3.reduce((acc, item) => acc + Math.max(item.rawScore, 0.45), 0);
          return top3.map((item) => ({
            domain_label: item.entry.domain_label,
            canonical_domain_id: item.key,
            confidence_pct: Number(((Math.max(item.rawScore, 0.45) / total) * 100).toFixed(1)),
          }));
        })()
      : primaryItem.entry.top_predictions;

  const base = primaryItem.entry;
  const { matched, missing } = primaryItem;
  let readiness = Math.round((matched.length / base.benchmark_skills.length) * 100);
  if (chunks.length > 0 && readiness === 0) readiness = 10;

  return {
    status: 'success',
    source: 'offline_fallback',
    input_skills: chunks,
    primary_domain: base.domain_label,
    domain_label: base.domain_label,
    canonical_domain_id: primaryItem.key,
    top_predictions: topPredictions,
    market_insights: base.market_insights,
    skill_gap: {
      readiness_score_pct: Math.min(100, readiness),
      matched_count: matched.length,
      total_benchmark_skills: base.benchmark_skills.length,
      matched_skills: matched,
      missing_skills_top3: missing.slice(0, 3),
      top_15_domain_skills: base.benchmark_skills.map((skill, i) => ({
        skill,
        mentions: 500 - i * 25,
        demand_pct: Math.max(10, 65 - i * 3),
      })),
    },
    job_listings: base.job_listings,
    _hasAffinitySignal: totalAffinityWeight > 0,
  };
}

/**
 * Run ML domain prediction and Indian tech job market analysis via /api/predict-domain.
 */
export async function predictDomainAndMarket({ skills = '', preferredDomain = '' } = {}) {
  const localPred = buildOfflinePrediction(skills, preferredDomain);
  try {
    const response = await fetch(getBackendUrl() + '/api/predict-domain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skills,
        preferred_domain: preferredDomain,
      }),
    });
    if (response.ok) {
      const data = await response.json();
      if (data && data.status === 'success') {
        const backendMatched = Number(data?.skill_gap?.matched_count || 0);
        const localMatched = Number(localPred?.skill_gap?.matched_count || 0);
        const backendTopId = data?.canonical_domain_id;
        // Prefer calibrated domain affinity whenever backend returns a mismatched domain or missed skills
        if (localPred._hasAffinitySignal && (localMatched > backendMatched || backendTopId !== localPred.canonical_domain_id)) {
          return {
            ...data,
            primary_domain: localPred.primary_domain,
            domain_label: localPred.domain_label,
            canonical_domain_id: localPred.canonical_domain_id,
            top_predictions: localPred.top_predictions,
            skill_gap:
              backendMatched > localMatched && backendTopId === localPred.canonical_domain_id
                ? data.skill_gap
                : localPred.skill_gap,
            market_insights:
              backendTopId === localPred.canonical_domain_id && data.market_insights
                ? data.market_insights
                : localPred.market_insights,
            job_listings:
              backendTopId === localPred.canonical_domain_id && data.job_listings?.length
                ? data.job_listings
                : localPred.job_listings,
            source: 'hybrid_calibrated',
          };
        }
        return { ...data, source: 'ml_backend' };
      }
    }
  } catch (e) {
    console.warn('Backend predict-domain unavailable, using offline market snapshot:', e);
  }
  return localPred;
}

/**
 * Fetch 2026 Indian job market insights and listings for a specific domain ID.
 */
export async function getDomainMarketInsights(domainId, skills = '') {
  const cleanId = String(domainId || 'ai').trim().toLowerCase();
  try {
    const url = new URL(`${getBackendUrl()}/api/market-insights/${encodeURIComponent(cleanId)}`);
    if (skills && String(skills).trim()) {
      url.searchParams.set('skills', String(skills).trim());
    }
    const response = await fetch(url.toString());
    if (response.ok) {
      const data = await response.json();
      if (data && data.status === 'success') {
        return { ...data, source: 'ml_backend' };
      }
    }
  } catch (e) {
    console.warn('Backend market-insights unavailable, using offline snapshot:', e);
  }
  return buildOfflinePrediction(skills, cleanId, { forcePreferredPrimary: true });
}


