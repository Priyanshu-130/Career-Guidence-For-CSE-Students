/**
 * Phase 6 Single-Domain Recommendation Engine
 *
 * Computes a deterministic weighted sum across three factors:
 *   Final Score = w_riasec * RIASEC_Match + w_readiness * Knowledge_Readiness + w_demand * India_Market_Demand
 * Default weights and trend-to-score mappings live in ./recommendation_config.json.
 * Ties on final score are broken deterministically in favor of higher RIASEC match.
 */

import recommendationConfig from './recommendation_config.json' with { type: 'json' };
import domainMappingConfig from './domain_mapping_version.json' with { type: 'json' };
import phase4DemandData from '../../../../data/market_demand.json' with { type: 'json' };
import phase4DomainsData from '../../../../data/domains.json' with { type: 'json' };
import legacyDomainsData from '../domains.json' with { type: 'json' };

export const RECOMMENDATION_CONFIG = recommendationConfig;

export const LEGACY_TO_PHASE4_DOMAIN = {
  iot: 'systems',
  robotics: 'systems',
  vlsi: 'systems',
  networking: 'cloud',
};

const FALLBACK_RIASEC_WEIGHTS = {
  systems: { R: 88, I: 84, A: 20, S: 20, E: 35, C: 78 },
  mobile: { R: 75, I: 58, A: 85, S: 45, E: 60, C: 55 },
};

const RIASEC_BY_DOMAIN_ID = (() => {
  const map = { ...FALLBACK_RIASEC_WEIGHTS };
  (domainMappingConfig?.domains || []).forEach((d) => {
    const id = String(d.canonical_id || d.domain_id || d.id || '').toLowerCase();
    if (id && d.riasec_weights) {
      map[id] = d.riasec_weights;
    }
  });
  return map;
})();

const PHASE4_DEMAND_BY_ID = new Map(
  (phase4DemandData?.market_demand || []).map((entry) => [entry.domain_id, entry])
);

const PHASE4_DOMAIN_BY_ID = new Map(
  (phase4DomainsData?.domains || []).map((entry) => [entry.id, entry])
);

const LEGACY_DOMAIN_BY_ID = new Map(
  (Array.isArray(legacyDomainsData) ? legacyDomainsData : []).map((entry) => [entry.id, entry])
);

function clamp01(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1, num));
}

export function normalizeUnitScore(value, maxScale = 100) {
  if (value && typeof value === 'object' && value.level !== undefined) {
    const maxLvl = Number(value.maxLevel) || 4;
    return clamp01(Number(value.level) / maxLvl);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  if (num > 1) {
    return clamp01(num / maxScale);
  }
  return clamp01(num);
}

/**
 * Maps a demand trend string to its configured score in [0, 1].
 * Default config: Rising=1.0, Stable=0.7, Saturated=0.4, Declining=0.2.
 */
export function getDemandTrendScore(trend, config = recommendationConfig) {
  const mapping =
    config?.demand_trend_scores || recommendationConfig.demand_trend_scores || {};
  const raw = String(trend || '').trim();
  if (!raw) {
    return mapping.Stable ?? 0.7;
  }

  if (Object.prototype.hasOwnProperty.call(mapping, raw)) {
    return Number(mapping[raw]);
  }

  const lower = raw.toLowerCase();
  for (const [label, score] of Object.entries(mapping)) {
    if (label.toLowerCase() === lower) {
      return Number(score);
    }
  }

  if (lower.includes('saturated')) return Number(mapping.Saturated ?? 0.4);
  if (lower.includes('rising')) return Number(mapping.Rising ?? 1.0);
  if (lower.includes('declining')) return Number(mapping.Declining ?? 0.2);
  if (lower.includes('stable')) return Number(mapping.Stable ?? 0.7);

  return Number(mapping.Stable ?? 0.7);
}

export function getDomainRiasecWeights(domainId) {
  const key = String(domainId || '').trim().toLowerCase();
  return (
    RIASEC_BY_DOMAIN_ID[key] ||
    RIASEC_BY_DOMAIN_ID[LEGACY_TO_PHASE4_DOMAIN[key]] ||
    { R: 70, I: 75, A: 40, S: 35, E: 50, C: 70 }
  );
}

/**
 * Computes RIASEC similarity using the existing 6-dimensional Euclidean distance formula.
 * Returns normalized unit score in [0, 1], percentage in [0, 100], and Euclidean distance.
 */
export function computeRiasecEuclideanMatch(userRiasec = {}, domainRiasecWeights = {}) {
  const dims = ['R', 'I', 'A', 'S', 'E', 'C'];
  let sumSq = 0;

  for (const dim of dims) {
    const userVal =
      userRiasec && userRiasec[dim] !== undefined ? Number(userRiasec[dim]) : 50;
    const targetVal =
      domainRiasecWeights && domainRiasecWeights[dim] !== undefined
        ? Number(domainRiasecWeights[dim])
        : 50;
    sumSq += Math.pow(userVal - targetVal, 2);
  }

  const dist = Math.sqrt(sumSq);
  const maxDist = Math.sqrt(dims.length * Math.pow(100, 2)); // ~244.95
  const scorePct = Math.max(0, Math.min(100, 100 - (dist / maxDist) * 100));
  const score = scorePct / 100;

  return {
    score: Number(score.toFixed(6)),
    scorePct: Number(scorePct.toFixed(1)),
    distance: Number(dist.toFixed(2)),
  };
}

function getEffectiveWeights(config = recommendationConfig) {
  const raw = config?.weights || recommendationConfig.weights || {};
  const riasec = Number(raw.riasec ?? 0.4);
  const readiness = Number(raw.readiness ?? 0.3);
  const market_demand = Number(raw.market_demand ?? 0.3);
  return { riasec, readiness, market_demand };
}

function resolveCandidateMetadata(domainId, candidate) {
  const normId = String(domainId || candidate.id || '').trim().toLowerCase();
  const phase4Id = LEGACY_TO_PHASE4_DOMAIN[normId] || normId;
  const phase4Domain = PHASE4_DOMAIN_BY_ID.get(phase4Id);
  const phase4Demand = PHASE4_DEMAND_BY_ID.get(phase4Id);
  const legacyDomain = LEGACY_DOMAIN_BY_ID.get(normId);

  const title =
    candidate.title ||
    candidate.name ||
    legacyDomain?.title ||
    phase4Domain?.name ||
    normId.toUpperCase();

  const overview =
    candidate.summary ||
    candidate.overview ||
    candidate.description ||
    legacyDomain?.description ||
    phase4Domain?.overview ||
    '';

  const demandTrend =
    candidate.demandTrend ||
    candidate.demand_trend ||
    phase4Demand?.demand_trend ||
    'Stable';

  const fresherSalaryDisplay =
    candidate.fresherSalaryDisplay ||
    phase4Demand?.fresher_salary_range_inr?.display ||
    null;

  return {
    domainId: normId,
    phase4DomainId: phase4Id,
    title,
    overview,
    demandTrend,
    fresherSalaryDisplay,
  };
}

export function scoreDomainCandidate(candidate, config = recommendationConfig) {
  const weights = getEffectiveWeights(config);
  const meta = resolveCandidateMetadata(candidate.domainId || candidate.id, candidate);

  // 1. RIASEC match in [0, 1]
  let riasecScore;
  let riasecDistance = candidate.riasecDistance ?? null;
  if (candidate.riasecScore !== undefined) {
    riasecScore = normalizeUnitScore(candidate.riasecScore);
  } else if (candidate.riasecMatch !== undefined) {
    riasecScore = normalizeUnitScore(candidate.riasecMatch);
  } else if (candidate.riasecPct !== undefined) {
    riasecScore = clamp01(Number(candidate.riasecPct) / 100);
  } else {
    const targetWeights =
      candidate.riasecWeights || getDomainRiasecWeights(meta.domainId);
    const euclid = computeRiasecEuclideanMatch(candidate.userRiasec, targetWeights);
    riasecScore = euclid.score;
    riasecDistance = euclid.distance;
  }

  // 2. Knowledge-ladder readiness in [0, 1]
  let readinessScore;
  if (candidate.readinessScore !== undefined) {
    readinessScore = normalizeUnitScore(candidate.readinessScore);
  } else if (candidate.readinessPct !== undefined) {
    readinessScore = clamp01(Number(candidate.readinessPct) / 100);
  } else if (candidate.ladderLevel !== undefined) {
    readinessScore = clamp01(
      Number(candidate.ladderLevel) / (Number(candidate.maxLadderLevel) || 4)
    );
  } else if (candidate.knowledgeScore !== undefined) {
    readinessScore = normalizeUnitScore(candidate.knowledgeScore);
  } else {
    readinessScore = 0.25;
  }

  // 3. India market demand score in [0, 1]
  const marketDemandScore =
    candidate.marketDemandScore !== undefined
      ? normalizeUnitScore(candidate.marketDemandScore)
      : getDemandTrendScore(meta.demandTrend, config);

  const riasecContribution = Number((weights.riasec * riasecScore).toFixed(6));
  const readinessContribution = Number((weights.readiness * readinessScore).toFixed(6));
  const marketDemandContribution = Number(
    (weights.market_demand * marketDemandScore).toFixed(6)
  );
  const finalScore = Number(
    (riasecContribution + readinessContribution + marketDemandContribution).toFixed(6)
  );

  const riasecScorePct = Number((riasecScore * 100).toFixed(1));
  const readinessScorePct = Number((readinessScore * 100).toFixed(1));
  const marketDemandScorePct = Number((marketDemandScore * 100).toFixed(1));
  const finalScorePct = Number((finalScore * 100).toFixed(1));

  return {
    domainId: meta.domainId,
    phase4DomainId: meta.phase4DomainId,
    title: meta.title,
    overview: meta.overview,
    riasecScore: Number(riasecScore.toFixed(6)),
    riasecScorePct,
    riasecDistance,
    readinessScore: Number(readinessScore.toFixed(6)),
    readinessScorePct,
    readinessSource: candidate.readinessSource || 'Knowledge-Ladder Readiness',
    demandTrend: meta.demandTrend,
    fresherSalaryDisplay: meta.fresherSalaryDisplay,
    marketDemandScore: Number(marketDemandScore.toFixed(6)),
    marketDemandScorePct,
    weights,
    contributions: {
      riasec: riasecContribution,
      readiness: readinessContribution,
      market_demand: marketDemandContribution,
      riasecPct: Number((riasecContribution * 100).toFixed(1)),
      readinessPct: Number((readinessContribution * 100).toFixed(1)),
      marketDemandPct: Number((marketDemandContribution * 100).toFixed(1)),
    },
    finalScore,
    finalScorePct,
    formulaText: `(${weights.riasec} × ${riasecScorePct}%) + (${weights.readiness} × ${readinessScorePct}%) + (${weights.market_demand} × ${marketDemandScorePct}%) = ${finalScorePct}%`,
  };
}

const STUDENT_FRIENDLY_DOMAIN_PROFILES = {
  ai: {
    workFocus: 'teaching computers to spot patterns, make predictions, and solve tricky tasks on their own',
    dayToDay: 'building smart chatbots, recommendation tools, or image and voice recognition features',
    starterPath: 'basic Python, simple logic building blocks, and beginner-friendly data exercises',
    roles: 'Junior AI/ML Developer or Data Automation Engineer',
    fallbackThemes: [
      'making software act smart and automate repetitive tasks',
      'finding smart patterns in complex problems',
      'curiosity about chatbots, voice assistants, and smart predictions',
      'figuring out how machines can learn from real-world examples',
    ],
  },
  data: {
    workFocus: 'turning messy numbers, records, and tables into clear answers and visual insights',
    dayToDay: 'cleaning real datasets, finding hidden trends in charts, and helping teams make smart decisions',
    starterPath: 'basic tables, simple SQL queries, spreadsheets, and Python data tools',
    roles: 'Junior Data Analyst, BI Developer, or Data Engineer',
    fallbackThemes: [
      'noticing patterns in numbers, facts, and real-world records',
      'organizing scattered facts into clean tables and charts',
      'discovering why trends happen behind the scenes',
      'using logic and evidence to answer everyday questions',
    ],
  },
  web: {
    workFocus: 'creating websites and apps that look clean, feel smooth to use, and solve real user problems',
    dayToDay: 'designing interactive screens, buttons, layouts, and connecting user pages to live data',
    starterPath: 'simple HTML, CSS, JavaScript, and small screen components you can see work right away',
    roles: 'Frontend Developer, Full-Stack Developer, or UI Engineer',
    fallbackThemes: [
      'caring about how screens, layouts, and buttons feel for users',
      'building visual apps that people can click through and enjoy',
      'bringing creative ideas to life on web and mobile screens',
      'making technology simple, clean, and easy for anyone to use',
    ],
  },
  security: {
    workFocus: 'spotting hidden weak points, protecting user privacy and passwords, and stopping digital attacks',
    dayToDay: 'testing login systems, finding bugs or loopholes early, and keeping websites and servers safe',
    starterPath: 'how websites connect, basic Linux commands, and simple safety checks',
    roles: 'Junior Security Analyst, SOC Engineer, or App Security Tester',
    fallbackThemes: [
      'checking what could go wrong before others notice it',
      'keeping accounts, passwords, and private data locked down',
      'figuring out hidden loopholes, bugs, and security flaws',
      'protecting people online from scams and unwanted access',
    ],
  },
  cloud: {
    workFocus: 'keeping apps running fast and reliably online so thousands of people can use them together',
    dayToDay: 'setting up servers, automating app updates, and making sure systems stay online 24/7 without crashing',
    starterPath: 'basic Linux commands, simple server setups, and putting small websites online',
    roles: 'Junior Cloud Engineer, DevOps Associate, or Site Reliability Trainee',
    fallbackThemes: [
      'organizing systems so everything runs smoothly behind the scenes',
      'keeping apps online and fast even during heavy traffic',
      'automating setups so teams never have to fix things manually',
      'connecting servers, storage, and files cleanly across devices',
    ],
  },
  systems: {
    workFocus: 'understanding how computers actually work under the hood and making software super fast and reliable',
    dayToDay: 'writing efficient core code, tracking down memory or speed bottlenecks, and working close to the OS',
    starterPath: 'C/Python fundamentals, how files and memory work, and command-line tools',
    roles: 'Junior Systems Engineer, Backend Infrastructure Developer, or Platform Trainee',
    fallbackThemes: [
      'understanding what slows a machine down and fixing the root cause',
      'building rock-solid foundations under everyday software',
      'working closely with operating systems, files, and speed optimization',
      'solving deep technical puzzles cleanly from the ground up',
    ],
  },
  mobile: {
    workFocus: 'building smooth, handy phone apps that people keep in their pockets and use every single day',
    dayToDay: 'creating responsive mobile screens, offline storage, notifications, and device-friendly flows',
    starterPath: 'JavaScript or Kotlin/Dart basics and building simple multi-screen phone apps',
    roles: 'Junior Android / iOS Developer or Cross-Platform App Developer',
    fallbackThemes: [
      'designing fast, friendly screens specifically for phones',
      'connecting mobile gestures and device features into helpful tools',
      'making everyday tasks easier through clean mobile apps',
      'testing how apps look and feel in a user’s hand',
    ],
  },
  iot: {
    workFocus: 'connecting everyday physical gadgets, sensors, and tiny boards directly to helpful apps',
    dayToDay: 'wiring sensors like temperature or motion detectors to small controllers and sending live alerts',
    starterPath: 'simple circuits, Arduino/ESP32 basics, and tiny C/Python control scripts',
    roles: 'Junior Embedded Developer or IoT Systems Engineer',
    fallbackThemes: [
      'making normal everyday gadgets smart and connected',
      'hooking sensors and tiny boards up to live phone apps',
      'seeing code trigger real-world lights, alerts, and devices',
      'building smart-home or smart-campus hardware setups',
    ],
  },
  robotics: {
    workFocus: 'combining sensors, motors, and code so physical machines can balance, move, and act on their own',
    dayToDay: 'calibrating motors and wheels, testing obstacle-avoidance logic, and tuning robot movement',
    starterPath: 'basic physics & logic, simple motor controls, and Python/C++ movement scripts',
    roles: 'Junior Robotics Engineer or Automation Software Developer',
    fallbackThemes: [
      'making real machines move, steer, and react cleanly',
      'figuring out how gears, motors, and control code work together',
      'testing autonomous cars, drones, or mechanical arms',
      'turning math and sensors into real physical motion',
    ],
  },
  vlsi: {
    workFocus: 'designing how digital logic, circuits, and processors think at the chip level',
    dayToDay: 'building logic-gate circuits, testing hardware behavior in simulators, and optimizing chip speed',
    starterPath: 'binary numbers, AND/OR/NOT logic gates, and introductory hardware description exercises',
    roles: 'Junior RTL / VLSI Design Engineer or Verification Trainee',
    fallbackThemes: [
      'exploring how electricity becomes 1s and 0s inside a processor',
      'building clean logic-gate puzzles and hardware circuits',
      'figuring out how memory and computing cores work at chip scale',
      'making processors faster and more power-efficient',
    ],
  },
  networking: {
    workFocus: 'connecting computers, routers, and servers so data travels quickly and safely everywhere',
    dayToDay: 'setting up network routes, diagnosing connection drops, and optimizing data flow',
    starterPath: 'how IP addresses, Wi-Fi routers, and web connections pass messages',
    roles: 'Junior Network Engineer or Infrastructure Support Associate',
    fallbackThemes: [
      'tracing how signals and internet traffic travel from device to device',
      'fixing slow connections, Wi-Fi drops, and routing bottlenecks',
      'connecting teams and servers securely across large networks',
      'keeping data highways fast, stable, and well-organized',
    ],
  },
};

const DEFAULT_STUDENT_PROFILE = {
  workFocus: 'solving practical engineering problems and building reliable software tools',
  dayToDay: 'designing, testing, and improving real applications with your team',
  starterPath: 'core programming logic and small guided mini-projects',
  roles: 'Junior Software or Systems Engineer',
  fallbackThemes: [
    'solving tricky step-by-step challenges cleanly',
    'turning ideas into working technical tools',
    'understanding how software and systems connect together',
    'learning hands-on skills through real projects',
  ],
};

const SOFTWARE_KEY_TO_DOMAIN = { A: 'ai', B: 'data', C: 'web', D: 'security', E: 'cloud', F: 'systems' };
const HARDWARE_KEY_TO_DOMAIN = { A: 'iot', B: 'robotics', C: 'vlsi', D: 'networking' };

let _explanationSequence = 0;

function hashString32(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function cleanOptionQuote(rawText) {
  let text = String(rawText || '').replace(/\s+/g, ' ').trim();
  while (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("'") && text.endsWith("'")) ||
    (text.startsWith('“') && text.endsWith('”')) ||
    (text.startsWith('‘') && text.endsWith('’'))
  ) {
    text = text.slice(1, -1).trim();
  }
  text = text.replace(/[.]+$/, '').trim();
  if (text.length > 115) {
    const sliced = text.slice(0, 112);
    const lastSpace = sliced.lastIndexOf(' ');
    text = `${(lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim()}...`;
  }
  if (!text) return '';
  if (/^[A-Z][A-Z0-9-]/.test(text) || /^[A-Z][a-z]+\s+[A-Z]/.test(text)) {
    return text;
  }
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function isSkippedOrIdkEntry(entry) {
  if (!entry) return true;
  if (entry.isSkipped || entry.status === 'skipped' || entry.selectedKey === 'SKIP') return true;
  if (entry.isDontKnow || entry.status === 'dont_know' || entry.selectedKey === 'IDK') return true;
  const txt = String(entry.selectedText || '');
  if (!txt.trim()) return true;
  return /haven.t learned|haven.t explored|haven.t worked|haven.t built|don.t know/i.test(txt);
}

function extractQuizEvidence(topDomain, context = {}) {
  const domId = String(topDomain?.domainId || '').toLowerCase();
  const track = context.track === 'hardware' ? 'hardware' : 'software';
  const keyMap = track === 'hardware' ? HARDWARE_KEY_TO_DOMAIN : SOFTWARE_KEY_TO_DOMAIN;
  const history =
    (Array.isArray(context.history) && context.history.length > 0 && context.history) ||
    (Array.isArray(context.auditTrail) && context.auditTrail) ||
    [];

  const alignedQuotes = [];
  const otherQuotes = [];
  const correctLogicQuotes = [];
  const seenQuotes = new Set();
  let alignedCount = 0;

  history.forEach((entry) => {
    if (isSkippedOrIdkEntry(entry)) return;
    const isVerif =
      entry.tier === 'logic_bebras' ||
      entry.tier === 'guided_micro_codeorg' ||
      entry.tier === 'hardware_technical';
    const cleaned = cleanOptionQuote(entry.selectedText);
    if (!cleaned) return;

    if (isVerif) {
      if (entry.isCorrect === true) {
        correctLogicQuotes.push(cleaned);
      }
      return;
    }

    const inferredDom =
      entry.primaryDomain ||
      keyMap[String(entry.selectedKey || '').toUpperCase()] ||
      null;

    if (inferredDom === domId) {
      alignedCount += 1;
      if (!seenQuotes.has(cleaned)) {
        seenQuotes.add(cleaned);
        alignedQuotes.push(cleaned);
      }
    } else if (inferredDom && !seenQuotes.has(cleaned)) {
      seenQuotes.add(cleaned);
      otherQuotes.push({ domainId: inferredDom, quote: cleaned });
    }
  });

  const answerSignature = history
    .map((h) => `${h.step || ''}:${h.selectedKey || ''}`)
    .join(',');

  return {
    totalAnswered: history.filter((h) => !isSkippedOrIdkEntry(h)).length,
    alignedCount,
    alignedQuotes,
    otherQuotes,
    correctLogicQuotes,
    answerSignature,
  };
}

function parseSessionStepOffset(variationSeed) {
  if (typeof variationSeed === 'string') {
    const vMatch = /^v(\d+)_/.exec(variationSeed);
    if (vMatch) {
      return Number(vMatch[1]) || 0;
    }
    const midMatch = /^\d+_(\d+)_/.exec(variationSeed);
    if (midMatch) {
      return Number(midMatch[1]) || 0;
    }
  }
  return 0;
}

export function buildStudentFriendlyWhyThisOne(topDomain, context = {}) {
  if (!topDomain) return [];
  const domId = String(topDomain.domainId || '').toLowerCase();
  const domainTitle = topDomain.title || domId.toUpperCase();
  const profile = STUDENT_FRIENDLY_DOMAIN_PROFILES[domId] || DEFAULT_STUDENT_PROFILE;
  const evidence = extractQuizEvidence(topDomain, context);

  const hasExplicitSeed = Boolean(context.variationSeed);
  const seedStr = hasExplicitSeed
    ? String(context.variationSeed)
    : `auto_${++_explanationSequence}_${Date.now()}_${Math.random()}`;
  const seqOffset = hasExplicitSeed
    ? parseSessionStepOffset(seedStr) || hashString32(seedStr)
    : _explanationSequence;

  const seedEntropy = hashString32(seedStr);
  const baseHash = hashString32(`${domId}|${evidence.answerSignature}|${seedStr}`);
  const answerHash = hashString32(`${domId}|${evidence.answerSignature}`);
  const b1Offset = answerHash + seqOffset;
  const b2Offset =
    hashString32(`${domId}|${evidence.answerSignature}|b2`) +
    (seedEntropy & 3) +
    seqOffset +
    Math.floor(seqOffset / 4);
  const b3Offset =
    hashString32(`${domId}|${evidence.answerSignature}|b3`) +
    ((seedEntropy >>> 2) & 3) +
    seqOffset +
    Math.floor(seqOffset / 16);

  // Choose distinct quoted options for this student (only real verbatim quiz answers get quote marks)
  const quotes = evidence.alignedQuotes;
  const hasRealQuotes = quotes.length > 0;
  let quote1 = '';
  let quote2 = '';
  let quote3 = '';
  if (hasRealQuotes) {
    const idx1 = (answerHash + seqOffset + (seedEntropy >>> 4)) % quotes.length;
    quote1 = quotes[idx1];
    if (quotes.length > 1) {
      const span = 1 + ((Math.floor((baseHash + seqOffset) / 4) + (seedEntropy >>> 8)) % (quotes.length - 1));
      const idx2 = (idx1 + span) % quotes.length;
      quote2 = quotes[idx2];
    }
    if (quotes.length > 2) {
      const idx3 = (idx1 + 2) % quotes.length;
      if (idx3 !== idx1) quote3 = quotes[idx3];
    }
  } else {
    const themes = profile.fallbackThemes || DEFAULT_STUDENT_PROFILE.fallbackThemes;
    const tIdx1 = (baseHash + seqOffset) % themes.length;
    const tIdx2 = (tIdx1 + 1 + (Math.floor(seqOffset / 4) % Math.max(1, themes.length - 1))) % themes.length;
    quote1 = themes[tIdx1];
    quote2 = themes[tIdx2];
  }

  const otherPick =
    evidence.otherQuotes.length > 0
      ? evidence.otherQuotes[seqOffset % evidence.otherQuotes.length].quote
      : '';

  // Bullet 1: Why this fits based directly on the quiz answers the student chose
  const bullet1Templates = hasRealQuotes
    ? quote2
      ? [
          () =>
            `In the quiz, you leaned toward options like “${quote1}” and “${quote2}” — which fits ${domainTitle}, since it centers on ${profile.workFocus}.`,
          () =>
            `Your answers (such as picking “${quote1}” and “${quote2}”) clearly show you enjoy ${profile.workFocus}.`,
          () =>
            `Based on your quiz choices — like “${quote1}” alongside “${quote2}” — ${domainTitle} stands out as the most natural fit for how you like to work.`,
          () =>
            `You repeatedly chose answers centered on ${profile.workFocus}, including “${quote1}” and “${quote2}”.`,
        ]
      : [
          () =>
            `Your quiz choices — especially “${quote1}” — fit ${domainTitle}, because this field is all about ${profile.workFocus}.`,
          () =>
            `Picking “${quote1}” in the quiz shows a strong match for ${domainTitle}, where you focus on ${profile.workFocus}.`,
          () =>
            `From what you selected in the quiz (like “${quote1}”), ${domainTitle} matches what naturally grabs your curiosity.`,
          () =>
            `Your preferences in the quiz point toward ${profile.workFocus} — making ${domainTitle} a great fit for you.`,
        ]
    : [
        () =>
          otherPick
            ? `Across answers like “${otherPick}”, your overall quiz choices align closely with ${domainTitle} and ${quote1}.`
            : `Your overall quiz choices point strongly toward ${quote1}, which makes ${domainTitle} a natural match.`,
        () =>
          `Looking at the pattern of your answers, you connect well with ${quote1} and ${profile.workFocus}.`,
        () =>
          otherPick
            ? `Choosing options like “${otherPick}” along with your other answers matches how people think in ${domainTitle}, where the focus is ${profile.workFocus}.`
            : `Your answers consistently point toward ${profile.workFocus} — the core focus of ${domainTitle}.`,
        () =>
          `Based on the mix of options you picked, ${domainTitle} stands out because it brings together ${quote1} and ${quote2}.`,
      ];

  // Bullet 2: Day-to-day problem solving, logic checks, and starting level in plain words
  const correctCount = evidence.correctLogicQuotes.length;
  const logicSample = correctCount > 0 ? evidence.correctLogicQuotes[seqOffset % correctCount] : '';
  const declaredPrereqs = Array.isArray(context.declaredPrerequisites)
    ? context.declaredPrerequisites.filter(Boolean)
    : [];

  const bullet2Templates = [
    () =>
      correctCount > 0
        ? `You also solved ${correctCount} problem-solving ${correctCount === 1 ? 'question' : 'questions'} correctly (like “${logicSample}”), showing great instincts for ${profile.dayToDay}.`
        : declaredPrereqs.length > 0
          ? `Your existing background in ${declaredPrereqs.slice(0, 2).join(' and ')} gives you a head start toward ${profile.dayToDay}.`
          : `You don't need prior experience to begin — your 8-semester roadmap starts smoothly with ${profile.starterPath} before moving on to ${profile.dayToDay}.`,
    () =>
      quote3
        ? `Even down to choices like “${quote3}”, your thinking style matches what people actually work on here — ${profile.dayToDay}.`
        : correctCount > 0
          ? `Answering ${correctCount} reasoning ${correctCount === 1 ? 'check' : 'checks'} right shows you already think step by step, which helps a lot as you start ${profile.dayToDay}.`
          : `Day to day in ${domainTitle}, you'll spend time ${profile.dayToDay}, and our beginner track guides you through ${profile.starterPath}.`,
    () =>
      otherPick
        ? `While you also explored options like “${otherPick}”, ${domainTitle} lets you bring that same curiosity into ${profile.dayToDay}.`
        : `Working in ${domainTitle} revolves around ${profile.dayToDay}, which builds cleanly on ${profile.starterPath}.`,
    () =>
      declaredPrereqs.length > 0
        ? `Since you already have familiarity with ${declaredPrereqs.slice(0, 2).join(' and ')}, you can move faster into ${profile.dayToDay}.`
        : `Starting fresh is completely fine here: your roadmap introduces ${profile.starterPath} step by step so you can comfortably get into ${profile.dayToDay}.`,
  ];

  // Bullet 3: Real-world roles and Indian job opportunities in plain words
  const salaryInfo = topDomain.fresherSalaryDisplay
    ? `, with typical starting pay in India around ${topDomain.fresherSalaryDisplay}`
    : '';
  const demandWord =
    String(topDomain.demandTrend || '').toLowerCase().includes('rising')
      ? 'actively growing across Indian tech companies'
      : 'steadily hiring entry-level talent in India';

  const bullet3Templates = [
    () =>
      `Career-wise, this leads toward roles like ${profile.roles}, which are ${demandWord}${salaryInfo}.`,
    () =>
      `Real-world demand for ${domainTitle} is ${demandWord}${salaryInfo} — making experience in ${profile.dayToDay} very practical for placements.`,
    () =>
      hasRealQuotes && quote2
        ? `Turning interests like “${quote2}” into projects prepares you for jobs such as ${profile.roles}${salaryInfo}.`
        : `Following this track prepares you for fresher roles like ${profile.roles}${salaryInfo}, with plenty of beginner-friendly openings in India.`,
    () =>
      `Companies hiring for ${profile.roles} look for people who enjoy the exact kinds of tasks you picked in the quiz${salaryInfo}.`,
  ];

  const b1 = bullet1Templates[b1Offset % bullet1Templates.length]();
  const b2 = bullet2Templates[b2Offset % bullet2Templates.length]();
  const b3 = bullet3Templates[b3Offset % bullet3Templates.length]();

  return [b1, b2, b3].slice(0, 3);
}

function buildWhyThisOneBullets(top, context = {}) {
  return buildStudentFriendlyWhyThisOne(top, context);
}

function buildWhyRankedLowerReason(cand, top) {
  const eps = 1e-9;
  if (Math.abs(top.finalScore - cand.finalScore) <= eps) {
    if (Math.abs(top.riasecScore - cand.riasecScore) > eps) {
      return `Tied with ${top.title} on weighted final score (${cand.finalScorePct}%), so ${top.title} won the deterministic tie-breaker with a higher RIASEC match (${top.riasecScorePct}% vs ${cand.riasecScorePct}%).`;
    }
    if (Math.abs(top.readinessScore - cand.readinessScore) > eps) {
      return `Tied with ${top.title} on final score (${cand.finalScorePct}%) and RIASEC match (${cand.riasecScorePct}%), but ranked lower on knowledge-ladder readiness (${cand.readinessScorePct}% vs ${top.readinessScorePct}%).`;
    }
    return `Tied with ${top.title} across weighted components (${cand.finalScorePct}%), ordered deterministically after ${top.title}.`;
  }

  const gapPct = (top.finalScorePct - cand.finalScorePct).toFixed(1);
  const gaps = [];
  if (cand.riasecScorePct < top.riasecScorePct) {
    gaps.push(`lower RIASEC match (${cand.riasecScorePct}% vs ${top.riasecScorePct}%)`);
  }
  if (cand.readinessScorePct < top.readinessScorePct) {
    gaps.push(`lower readiness (${cand.readinessScorePct}% vs ${top.readinessScorePct}%)`);
  }
  if (cand.marketDemandScorePct < top.marketDemandScorePct) {
    gaps.push(
      `lower India market demand (${cand.demandTrend}: ${cand.marketDemandScorePct}% vs ${top.demandTrend}: ${top.marketDemandScorePct}%)`
    );
  }

  const reasonSuffix =
    gaps.length > 0
      ? `driven by ${gaps.join(', ')}`
      : `due to smaller combined weighted contribution`;
  return `Scored ${gapPct} pts below ${top.title} (${cand.finalScorePct}% vs ${top.finalScorePct}%), ${reasonSuffix}.`;
}

/**
 * Scores, ranks, breaks ties deterministically (higher RIASEC match wins),
 * and selects strictly ONE recommended domain plus audit explanations.
 */
export function recommendSingleDomain(candidates = [], config = recommendationConfig, explanationContext = {}) {
  const weights = getEffectiveWeights(config);
  const trendScores =
    config?.demand_trend_scores || recommendationConfig.demand_trend_scores;

  const list = Array.isArray(candidates) ? candidates : [];
  if (list.length === 0) {
    return {
      topDomain: null,
      whyThisOne: [],
      rankedDomains: [],
      lowerRankedDomains: [],
      weights,
      demandTrendScores: trendScores,
    };
  }

  const scored = list.map((cand) => scoreDomainCandidate(cand, config));

  const eps = 1e-9;
  scored.sort((a, b) => {
    if (Math.abs(b.finalScore - a.finalScore) > eps) {
      return b.finalScore - a.finalScore;
    }
    // Deterministic tie-breaker: higher RIASEC match wins
    if (Math.abs(b.riasecScore - a.riasecScore) > eps) {
      return b.riasecScore - a.riasecScore;
    }
    if (Math.abs(b.readinessScore - a.readinessScore) > eps) {
      return b.readinessScore - a.readinessScore;
    }
    if (Math.abs(b.marketDemandScore - a.marketDemandScore) > eps) {
      return b.marketDemandScore - a.marketDemandScore;
    }
    return String(a.domainId).localeCompare(String(b.domainId));
  });

  const rankedDomains = scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));

  const topDomain = rankedDomains[0];
  const whyThisOne = buildWhyThisOneBullets(topDomain, explanationContext);

  const lowerRankedDomains = rankedDomains.slice(1).map((cand) => ({
    ...cand,
    whyRankedLower: buildWhyRankedLowerReason(cand, topDomain),
  }));

  return {
    topDomain,
    whyThisOne,
    rankedDomains,
    lowerRankedDomains,
    weights,
    demandTrendScores: trendScores,
  };
}

const DOMAIN_TOPIC_MAP = {
  ai: ['python', 'bebras_logic', 'logic'],
  data: ['python', 'sql', 'bebras_logic'],
  web: ['javascript', 'html', 'python', 'sql', 'bebras_logic'],
  security: ['java', 'python', 'bebras_logic', 'linux'],
  cloud: ['java', 'python', 'sql', 'bebras_logic', 'linux'],
  mobile: ['java', 'javascript', 'python', 'bebras_logic'],
  systems: ['java', 'python', 'bebras_logic', 'c'],
  iot: ['java', 'python', 'bebras_logic', 'c'],
  robotics: ['python', 'java', 'bebras_logic'],
  vlsi: ['java', 'bebras_logic'],
  networking: ['java', 'python', 'bebras_logic'],
};

function deriveUserRiasecFromDomainInterests(interestWeightsByDomain, domainIds) {
  const dims = ['R', 'I', 'A', 'S', 'E', 'C'];
  const entries = domainIds.map((id) => ({
    id,
    raw: Math.max(0, Number(interestWeightsByDomain?.[id] ?? 0)),
  }));

  const minRaw = Math.min(...entries.map((e) => e.raw));
  const useExcess = entries.some((e) => e.raw > minRaw);
  const weightedEntries = entries.map((e) => ({
    id: e.id,
    weight: useExcess ? e.raw - minRaw : e.raw || 1,
  }));

  const totalWeight = weightedEntries.reduce((sum, e) => sum + e.weight, 0);
  if (totalWeight <= 0) {
    return { R: 65, I: 75, A: 40, S: 35, E: 45, C: 65 };
  }

  const vector = {};
  for (const dim of dims) {
    let acc = 0;
    for (const { id, weight } of weightedEntries) {
      if (weight <= 0) continue;
      const domWeights = getDomainRiasecWeights(id);
      acc += (domWeights[dim] ?? 50) * weight;
    }
    vector[dim] = Number((acc / totalWeight).toFixed(2));
  }
  return vector;
}

function normalizeTrackInterestInput(source, track) {
  const trackDomains =
    track === 'hardware'
      ? ['iot', 'robotics', 'vlsi', 'networking']
      : ['ai', 'data', 'web', 'security', 'cloud', 'systems'];

  const clusterToDomain =
    track === 'hardware'
      ? { A: 'iot', B: 'robotics', C: 'vlsi', D: 'networking' }
      : { A: 'ai', B: 'data', C: 'web', D: 'security', E: 'cloud', F: 'systems' };

  const out = {};
  trackDomains.forEach((id) => {
    out[id] = 0;
  });

  if (source && typeof source === 'object') {
    Object.entries(source).forEach(([k, v]) => {
      const lower = String(k).toLowerCase();
      if (trackDomains.includes(lower)) {
        out[lower] = Number(v) || 0;
      } else if (clusterToDomain[k]) {
        out[clusterToDomain[k]] = Number(v) || 0;
      }
    });
  }

  return { trackDomains, rawInterest: out };
}

function computeDomainReadiness({
  domId,
  sessionOrResults,
  mastery,
  fallbackKnowledgeScore,
}) {
  const topicKeys = DOMAIN_TOPIC_MAP[domId] || ['python', 'bebras_logic'];
  const matchedLevels = [];

  if (mastery && typeof mastery === 'object') {
    topicKeys.forEach((tKey) => {
      const entry = mastery[tKey];
      if (entry && typeof entry.level === 'number') {
        matchedLevels.push(clamp01(entry.level / 4));
      }
    });
  }

  const ladderLevel = sessionOrResults?.currentLadderLevel;
  const domainAttempts =
    sessionOrResults?.knowledgeScores?.domainAttempts?.[domId] ??
    sessionOrResults?.prerequisiteProfile?.verificationItemsAttempted ??
    0;

  if (matchedLevels.length > 0) {
    const avg = matchedLevels.reduce((s, v) => s + v, 0) / matchedLevels.length;
    return {
      readinessScore: Number(avg.toFixed(6)),
      readinessSource: 'Topic Mastery Ladder',
    };
  }

  if (typeof ladderLevel === 'number') {
    const ladderUnit = clamp01(ladderLevel / 4);
    if (domainAttempts > 0 && typeof fallbackKnowledgeScore === 'number') {
      const knowUnit = clamp01(fallbackKnowledgeScore / 100);
      const blended = 0.5 * ladderUnit + 0.5 * knowUnit;
      return {
        readinessScore: Number(blended.toFixed(6)),
        readinessSource: `Knowledge Ladder Level ${ladderLevel}/4 & Domain Probes`,
      };
    }
    return {
      readinessScore: Number(ladderUnit.toFixed(6)),
      readinessSource: `Knowledge Ladder Level ${ladderLevel}/4`,
    };
  }

  if (typeof fallbackKnowledgeScore === 'number') {
    return {
      readinessScore: clamp01(fallbackKnowledgeScore / 100),
      readinessSource: 'Verified Domain Knowledge',
    };
  }

  return {
    readinessScore: 0.25,
    readinessSource: 'Foundational Baseline (Level 1/4)',
  };
}

/**
 * Builds Phase 6 single-domain weighted recommendation from an advisor session or stored result.
 */
export function buildPhase6RecommendationFromSession(
  sessionOrResults = {},
  config = recommendationConfig
) {
  const historyList =
    (Array.isArray(sessionOrResults?.history) && sessionOrResults.history.length > 0 && sessionOrResults.history) ||
    (Array.isArray(sessionOrResults?.auditTrail) && sessionOrResults.auditTrail.length > 0 && sessionOrResults.auditTrail) ||
    [];

  const realAnsweredCount = historyList.filter((entry) => !isSkippedOrIdkEntry(entry)).length;
  const hasOnlySkippedOrIdk =
    historyList.length > 0 && realAnsweredCount === 0;
  const hasInsufficientAnswers =
    historyList.length > 0 && realAnsweredCount < 15;

  if (sessionOrResults?.noResult || hasOnlySkippedOrIdk || hasInsufficientAnswers) {
    return {
      noResult: true,
      noResultReason:
        sessionOrResults?.noResultReason ||
        (hasOnlySkippedOrIdk ? 'all_dont_know' : 'insufficient_answers'),
      topDomain: null,
      whyThisOne: [],
      rankedDomains: [],
      lowerRankedDomains: [],
      weights: getEffectiveWeights(config),
      demandTrendScores:
        config?.demand_trend_scores || recommendationConfig.demand_trend_scores,
    };
  }

  const track = sessionOrResults?.track === 'hardware' ? 'hardware' : 'software';
  const rawSource =
    sessionOrResults?.rawInterestScores ||
    sessionOrResults?.interestScores ||
    sessionOrResults?.domainInterestScores ||
    sessionOrResults?.all_scores ||
    {};

  const { trackDomains, rawInterest } = normalizeTrackInterestInput(rawSource, track);
  const profilesById = new Map(
    (sessionOrResults?.domainProfiles || []).map((p) => [p.domainId, p])
  );

  // If explicit domainProfiles exist without raw interest, fall back to profile interestScore
  if (
    trackDomains.every((id) => rawInterest[id] === 0) &&
    profilesById.size > 0
  ) {
    trackDomains.forEach((id) => {
      rawInterest[id] = profilesById.get(id)?.interestScore ?? 25;
    });
  }

  const userRiasec =
    sessionOrResults?.userRiasec ||
    deriveUserRiasecFromDomainInterests(rawInterest, trackDomains);

  const mastery =
    sessionOrResults?.adaptiveMastery || sessionOrResults?.mastery || null;

  const candidates = trackDomains.map((domId) => {
    const profile = profilesById.get(domId);
    const fallbackKnowledge =
      profile?.knowledgeScore ??
      sessionOrResults?.domainKnowledgeScores?.[domId];
    const { readinessScore, readinessSource } = computeDomainReadiness({
      domId,
      sessionOrResults,
      mastery,
      fallbackKnowledgeScore: fallbackKnowledge,
    });

    return {
      domainId: domId,
      title: profile?.title,
      overview: profile?.summary,
      userRiasec,
      riasecWeights: getDomainRiasecWeights(domId),
      readinessScore,
      readinessSource,
    };
  });

  return recommendSingleDomain(candidates, config, {
    history: sessionOrResults?.history || sessionOrResults?.auditTrail || [],
    track,
    declaredPrerequisites:
      sessionOrResults?.declaredPrerequisites ||
      sessionOrResults?.prerequisiteProfile?.declaredPrerequisites ||
      [],
    prerequisiteMode:
      sessionOrResults?.prerequisiteMode ||
      sessionOrResults?.prerequisiteProfile?.mode ||
      'zero',
    semester: sessionOrResults?.semester || '1-2',
    domainFactors: sessionOrResults?.domainFactors || {},
    variationSeed: sessionOrResults?.variationSeed || null,
  });
}
