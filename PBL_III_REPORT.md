# A PBL-III Report on
# CSE PathFinder: An Adaptive, Explainable Career Guidance & Diagnostic Assessment Platform for B.Tech CSE Undergraduates in India

> **Document Purpose**: Complete **PBL-III Project Report** (formatted per Manipal University Jaipur guidelines) **and** exhaustive technical reference covering every module, algorithm, dataset, API endpoint, database table, test suite, and empirical finding in the `CSE PathFinder` codebase.

---

## Title Page

<div align="center">

**A PBL-III Report on**

### **CSE PathFinder: An Adaptive, Explainable Career Guidance & Diagnostic Assessment Platform for B.Tech CSE Undergraduates in India**

*Submitted to Manipal University Jaipur*  
*Towards the partial fulfillment for the Award of the Degree of*  
**BACHELOR OF TECHNOLOGY**  
*In*  
**Computer Science and Engineering**  
**2026–2027**

**By**  
`<Name of the Candidate(s)>` (12 pt.)  
`<Registration Number(s) / Roll No(s).>` (12 pt.)  
**Branch**: Computer Science and Engineering

*[Insert Manipal University Jaipur (MUJ) Logo Here]*

**Under the guidance of**  
`Prof. / Dr. / Mr. / Ms. <Supervisor Name>`  

\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_  
*Signature of Supervisor*

**Department of Computer Science and Engineering**  
**School of Computer Science and Engineering**  
**Manipal University Jaipur**  
*Dehmi Kalan, Near GVK Toll Plaza, Jaipur-Ajmer Expressway, Jaipur, Rajasthan 303007*

</div>

---

## Table of Contents

1. [Introduction (What, Why, How)](#1-introduction-what-why-how)
2. [Literature Survey](#2-literature-survey)
3. [Comparative Study](#3-comparative-study)
4. [Problem Statement](#4-problem-statement)
5. [Objectives](#5-objectives)
6. [Planning of Work & Proposed Solution](#6-planning-of-work--proposed-solution)
7. [Results & Screenshots](#7-results--screenshots)
8. [Bibliography / References](#8-bibliography--references)
9. [Appendix: Complete Technical Reference of the Project](#9-appendix-complete-technical-reference-of-the-project)

---

## 1. Introduction (What, Why, How)

> **Project Classification**: **Application-Based Project** (Full-Stack Web Application with Deterministic Adaptive Diagnostics, Empirical Pilot Validation, and Experimental ML Benchmarking).

### 1.1 What is CSE PathFinder?
**CSE PathFinder** is a transparent, evidence-based career guidance and adaptive diagnostic platform built specifically for **B.Tech Computer Science and Engineering (CSE) undergraduates in India**. Instead of offering generic career quizzes or opaque "black-box" AI predictions, the platform combines:
1. A **deterministic Knowledge Ladder adaptive assessment** (`2 consecutive correct → +1 level`; `2 consecutive wrong → -1 level` with conceptual prerequisite explainer cards).
2. **Non-punitive uncertainty controls** (`I don't know` and `Skip question`) that eliminate blind-guessing distortion.
3. **O\*NET 28.0 RIASEC interest profiling** decoupled from technical skill scores so beginners with high interest are never disqualified.
4. **Versioned India job-market demand data** (indicative fresher INR LPA ranges, rising vs. saturated skills, and 3-step market-value upgrade paths across 7 canonical CSE domains).
5. **Bilingual (English/Hindi), cost-tagged (`free`/`paid`) learning resources** (56 curated resources) and **ACM/IEEE CS2023-aligned 8-semester roadmaps**.
6. **Full explainability (`Explain my result`)** and **resilient offline-first execution** via `localStorage`/`sessionStorage` fallback when the Flask + SQLite backend is unavailable.

### 1.2 Why is it Needed?
Indian B.Tech CSE students face an acute **guidance-to-employability gap**:
- **Overcrowded Entry-Level Signals**: Thousands of graduates build identical "MERN TODO" clones or copy-paste Kaggle Titanic notebooks without knowing which skills are **saturated at entry level** versus **rising** in Indian Global Capability Centres (GCCs), startups, and product firms.
- **Punitive & Unreliable Quizzes**: Traditional MCQs force students to guess when they do not know a concept, inflating noise and discouraging 1st-year beginners with zero prior coding exposure.
- **Black-Box ML Dishonesty**: Many student career predictors train classifiers (e.g., Random Forests) on synthetic datasets (`backend/test_data.csv`) containing spurious attributes (such as relationship status or book genre preferences) and falsely report ~85–88% cross-validation accuracy as real-world career validity.
- **Disconnected Roadmaps**: Generic global roadmaps ignore Indian university semester sequencing (e.g., DSA in Sem 3, DBMS in Sem 4, OS/CN in Sem 4–5) and lack Hindi/free resource filters.

### 1.3 How Does It Work?
CSE PathFinder operates through a **4-stage deterministic pipeline**:
1. **Profile & Track Initialization**: Students enter via either a **Beginner / Zero-Exposure Route** (starting at Level 0/1 with explainer-first pacing) or an **Experienced Route** (domain depth + readiness checks).
2. **Adaptive Diagnostic Session (Max 25 Items)**: Questions are drawn from a **120-item adaptive bank** (`item_bank.json`) and a **135-item domain question bank** (`domainQuestionBank.js`). The Knowledge Ladder adjusts difficulty dynamically while tracking **Knowledge Accuracy** and **RIASEC Interest** as strictly separate signals.
3. **Multi-Factor Single-Domain Recommendation**: Candidates are ranked using a configurable, deterministic weighted formula (`recommendation_config.json`):
   $$\text{Final Score} = 0.4 \times \text{RIASEC Euclidean Match} + 0.3 \times \text{Knowledge-Ladder Readiness} + 0.3 \times \text{India Market Demand}$$
   with deterministic tie-breaking (higher RIASEC match wins).
4. **Explainable Action Plan**: The `/results` page presents the single best-fit domain, up to 3 jargon-free **"Why this one"** bullets, and an inspectable **"Explain my result"** audit log, linking directly to `/domain/:id` (5-section India market & resource view) and `/roadmap/:id` (8-semester CS2023 plan).

---

## 2. Literature Survey

A survey of **12 existing research methods, software platforms, psychometric frameworks, and ML approaches** was conducted to identify strengths, limitations, and design gaps.

| # | Author / Platform / Method | Category | Key Concept / Mechanism | Pros | Cons / Gaps Addressed by CSE PathFinder |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Holland's RIASEC Model & O\*NET 28.0 Interest Profiler** (U.S. Dept. of Labor) | Psychometric Framework | 6D vocational interest vectors (Realistic, Investigative, Artistic, Social, Enterprising, Conventional) mapped to SOC codes. | Scientifically grounded, open USDOL Developer License, standardized occupational vectors. | Static interest-only matching; ignores technical readiness and Indian fresher job-market saturation. |
| 2 | **roadmap.sh** (Kamran Ahmed et al.) | Developer Roadmap Platform | Community-curated visual skill trees for Full-Stack, DevOps, AI, Cybersecurity, Android, and C++. | Visual, industry-current topic graphs; widely trusted by developers. | No adaptive diagnostic placement, no RIASEC interest matching, and no B.Tech semester alignment. |
| 3 | **ACM / IEEE-CS / AAAI CS2023 Curriculum Guidelines** | Academic Standard | Competency-based 17-knowledge-area undergraduate CS curriculum framework. | Rigorous academic sequencing across OS, DBMS, SE, AI, Security, and Systems. | Purely curricular; lacks Indian job-market salary/demand indicators and interactive self-assessment. |
| 4 | **Item Response Theory (IRT — 1PL/2PL/3PL Models)** | Psychometric Method | Probabilistic estimation of latent ability $\theta$ based on item difficulty, discrimination, and guessing parameters. | Mathematically rigorous adaptive testing (CAT) used in GRE/GMAT. | Requires massive calibration cohorts ($N > 500$–$1,000$ per item) and opaque parameter updates; hard to explain to students. |
| 5 | **Bayesian Knowledge Tracing (BKT)** (Corbett & Anderson) | Adaptive Learning Method | Hidden Markov Model tracking mastery probability $P(L_n)$ across slip and guess parameters. | Models skill acquisition over time in intelligent tutoring systems. | Assumes binary skill states and suffers from identifiability issues without large longitudinal datasets. |
| 6 | **Deep Knowledge Tracing (DKT)** (Piech et al.) | Deep Learning Method | LSTM/RNN sequence models predicting future student correctness from interaction history. | Captures complex non-linear dependencies across exercises. | Complete black box; impossible to audit why a topic level changed; unsuitable for transparent counseling. |
| 7 | **Random Forest Career Role Classifiers** (Synthetic Kaggle/Benchmark Datasets) | Supervised ML | `RandomForestClassifier` trained on 38 academic/behavioral features to predict 34 CS job roles. | Easy to train and achieves ~85–88% synthetic CV accuracy. | Learns spurious synthetic correlations (e.g., relationship status, book preferences); scientifically invalid for real students. |
| 8 | **LinkedIn Career Explorer & Skills Graph** | Commercial Platform | Matches user profile skills to job postings and transition paths. | Real-time global labor market signals and role adjacency. | Optimized for experienced professionals, not 1st–3rd year Indian B.Tech students with zero experience. |
| 9 | **Coursera Career Academy / edX Career Paths** | MOOC Platform | Role-based course bundles (Data Analyst, Backend Dev) with certificates. | Structured video/lab content from industry partners. | Paywalled, platform-locked recommendations; no diagnostic skip-ahead or India fresher salary reality checks. |
| 10 | **HackerRank / LeetCode Skill Assessments** | Coding Assessment Platform | Timed algorithmic coding tests and domain badges. | Strong signal for DSA and syntax proficiency. | Intimidating for beginners; conflates competitive coding speed with broader career fit (e.g., DevOps, Security, UI). |
| 11 | **Naukri JobSpeak / AmbitionBox / Levels.fyi** | Labor Market Analytics | Aggregated Indian hiring trends, fresher salary bands, and company reviews. | Grounded in Indian hiring reality (GCCs, service vs. product firms). | Passive lookup tools; no personalized assessment or learning roadmap integration. |
| 12 | **Rule-Based Multi-Criteria Decision Analysis (MCDA)** | Decision Engineering | Explicit weighted linear combination of normalized criteria with deterministic tie-breaking. | 100% auditable, configurable via JSON, zero hallucination, works offline. | Requires careful expert weight calibration and empirical pilot validation (addressed via our $N=18$ pilot study). |

---

## 3. Comparative Study

The table below compares **CSE PathFinder** against existing career guidance and adaptive assessment approaches across 8 core engineering and pedagogical criteria.

| Feature / Criterion | O\*NET Interest Profiler | roadmap.sh | Random Forest (Synthetic ML) | HackerRank / LeetCode | Coursera Career Academy | **CSE PathFinder (Proposed)** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Deterministic Adaptive Ladder** | ❌ Static | ❌ None | ❌ Static Form | ⚠️ Fixed Tiers | ❌ Linear | ✅ **2-Up / 2-Down Ladder** |
| **Guessing Mitigation (`IDK` & `Skip`)** | ❌ Forced | N/A | ❌ Forced | ❌ Penalty/Zero | ❌ Forced | ✅ **Separate `IDK` & `Skip`** |
| **Decoupled Interest vs. Skill** | ⚠️ Interest Only | ❌ None | ❌ Entangled | ❌ Skill Only | ❌ Interest Only | ✅ **Strict Dual-Signal** |
| **Explainable Audit Trail** | ⚠️ Basic Code | N/A | ❌ Black Box | ⚠️ Pass/Fail | ❌ Opaque | ✅ **Full Question-Level Log** |
| **India Market & Salary Reality** | ❌ US-Only | ❌ Global | ❌ None | ❌ None | ❌ Global | ✅ **INR LPA + Saturated Skills** |
| **Bilingual (`EN`/`HI`) & Cost Tags** | ❌ English | ⚠️ Community | ❌ None | ❌ English | ⚠️ Paid/Sub | ✅ **56 Tagged Resources** |
| **CS2023 Semester Alignment** | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **8-Semester Plan** |
| **Offline-First Resilience** | ❌ Web Only | ⚠️ Static Web | ❌ Server Only | ❌ Online Only | ❌ Online Only | ✅ **Triple-Mode + `localStorage`** |

---

## 4. Problem Statement

Undergraduate Computer Science and Engineering (CSE) students in India frequently make high-stakes specialization and upskilling decisions based on peer hype, generic global roadmaps, or opaque machine-learning career quizzes trained on synthetic data, resulting in widespread entry-level skill saturation, beginner discouragement from punitive assessments that force blind guessing, and a lack of actionable alignment between personal interests (RIASEC), verified foundational readiness, Indian fresher job-market demand, and university semester curricula.

---

## 5. Objectives

The primary objectives of **CSE PathFinder** are:
1. **To design and implement a deterministic, non-punitive adaptive diagnostic engine** using a Knowledge Ladder (`2 consecutive correct → +1`, `2 consecutive wrong → -1`) with explicit **`I don't know`** and **`Skip question`** actions that prevent guessing distortion and protect beginners via explainer-first pacing.
2. **To decouple technical readiness from vocational interest** by tracking O\*NET 28.0 RIASEC scores independently from question correctness, ensuring beginners with strong curiosity are never disqualified by lack of prior syntax exposure.
3. **To build a transparent, configurable single-domain recommendation engine** combining RIASEC Euclidean Match (40%), Knowledge-Ladder Readiness (30%), and India Market Demand (30%) with full question-level explainability (`Explain my result`) and deterministic tie-breaking.
4. **To curate a versioned, freshness-validated India career & resource dataset** covering 7 canonical CSE domains (`web`, `ai`, `data`, `cloud`, `security`, `mobile`, `systems`) with INR fresher salary bands, rising vs. saturated skill indicators, 56 English/Hindi resources, and ACM/IEEE CS2023 8-semester roadmaps.
5. **To ensure production reliability, ethical honesty, and empirical validation** through an offline-resilient React + Flask/SQLite architecture, an explicit `MODEL_CARD.md` restricting synthetic Random Forest models to experimental status, automated validation/unit tests (77 tests), and an $N=18$ student pilot study.

---

## 6. Planning of Work & Proposed Solution

### 6.1 Iterative Development Plan (Phases 1–7)
The project was engineered across **7 structured phases**, each verified by automated tests:
- **Phase 1 — UI Decluttering & Simplified Navigation**: Streamlined student sidebar (`Sidebar.jsx`) to 4 items (**Home**, **Assessment**, **My Result**, **Roadmap**) and moved item psychometrics/analytics to a hidden `/admin` route.
- **Phase 2 — Vellum WCAG AA Design System & Readability**: Added CSS design tokens in `frontend-react/src/index.css` (`16px` minimum body text, `8px` spacing scale, WCAG AA contrast, visible `:focus-visible` outlines, single-question focus).
- **Phase 3 — Non-Destructive "Skip Question" Action**: Added **Skip question** alongside **I don't know** in `QuizRunner.jsx`, `adaptiveEngine.js`, and `domainAdvisorAgent.js` (preserves streaks, logs `"skipped"`, re-serves at most once near the end within the 25-item cap, tracks `skipRate` in `/admin`).
- **Phase 4 — Versioned India Market & Resource Data Foundation**: Created `data/domains.json`, `data/market_demand.json`, `data/market_boosters.json`, and `data/resources.json` (56 resources, 8 per domain), Flask `/api/data/*` endpoints, and `scripts/validate_data.js` (6-month / 183-day freshness & schema validator).
- **Phase 5 — Domain Detail Restructure**: Replaced inline mini-quizzes in `DomainDetail.jsx` with 5 structured sections: (1) 3-line Overview, (2) Market Demand in India, (3) Market Value Booster, (4) Filterable Resources (`free`/`paid`, `English`/`Hindi`), and (5) Semester Roadmap link, backed by `phase4DataLoader.js` supporting 4 legacy hardware aliases (`iot`, `robotics`, `vlsi`, `networking`).
- **Phase 6 — Single-Domain Weighted Recommendation Engine**: Externalized weights in `recommendation_config.json` (`0.4 / 0.3 / 0.3`) and implemented 6D RIASEC Euclidean matching, deterministic tie-breaking, jargon-free `"Why this one"` bullets (max 3), and `"whyRankedLower"` explanations in `recommendationEngine.js` and `Results.jsx`.
- **Phase 7 — Offline Resilience, Responsiveness & Documentation**: Added `DOMAIN_ASSESSMENTS` (`cpath_domain_assessments`) and `LATEST_RESULTS` (`cpath_latest_quiz_results`) to `STORAGE_KEYS` in `apiService.js`, cross-page offline reload support in `RoadmapEntry`, responsive breakpoints (`360px`, `768px`, `1280px`), `README.md`, and `CHANGELOG.md`.

### 6.2 System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React 19 + Vite 8 + HashRouter)"]
        UI["Pages: Home, QuizRunner, Results, DomainDetail, Roadmap, AdminDashboard"]
        AE["Adaptive & Recommendation Engines\n(adaptiveEngine.js, domainAdvisorAgent.js, recommendationEngine.js)"]
        Loader["Phase 4 Data Loader & Bundled Banks\n(item_bank.json, domainQuestionBank.js, phase4DataLoader.js)"]
        API["Resilient API Service (apiService.js)\nAuto-Fallback: Backend -> localStorage/sessionStorage"]
    end

    subgraph Server["Backend API (Python Flask + SQLite)"]
        Flask["backend/app.py (30+ REST Endpoints)"]
        Market["backend/market_data.py"]
        DB[("SQLite: backend/database.db\n(10 Tables)")]
        DataFiles["Versioned JSON (/data/*.json)"]
        ML["Experimental RF Model\n(backend/models/*.pkl)"]
    end

    UI --> AE
    AE --> Loader
    UI --> API
    API -- "HTTP /api/* (when online)" --> Flask
    API -- "Offline Fallback" --> Local["Browser localStorage / sessionStorage"]
    Flask --> DB
    Flask --> DataFiles
    Flask --> Market
    Flask -. "Experimental Only" .-> ML
```

### 6.3 Adaptive Assessment & Knowledge Ladder Flow

```mermaid
flowchart TD
    Start([Start Assessment]) --> Route{Select Starting Route}
    Route -- "Route 1: Beginner" --> Init0["Initialize Level 0/1\nExplainer-First Mix"]
    Route -- "Route 2: Experienced" --> Init2["Initialize Level 2/3\nSelf-Report + Prior Mastery"]
    Init0 --> NextQ
    Init2 --> NextQ

    NextQ["Serve Next Question\n(Max 25 Items Cap)"] --> Action{Student Action}

    Action -- "Answer Option" --> Eval{Correct?}
    Eval -- "Yes" --> WinStreak["correctStreak++\nwrongStreak = 0"]
    WinStreak --> PromoteCheck{correctStreak >= 2?}
    PromoteCheck -- "Yes" --> LevelUp["Level + 1 (max 4)\nReset streaks"]
    PromoteCheck -- "No" --> UpdateRIASEC

    Eval -- "No" --> LossStreak["wrongStreak++\ncorrectStreak = 0"]
    LossStreak --> DemoteCheck{wrongStreak >= 2?}
    DemoteCheck -- "Yes" --> LevelDown["Level - 1 (min 0)\nTrigger Explainer Card + Prereq"]
    DemoteCheck -- "No" --> UpdateRIASEC

    Action -- "I don't know (IDK)" --> IDKLog["Log IDK Gap\nNo random-guess distortion"]
    IDKLog --> UpdateRIASEC

    Action -- "Skip question" --> SkipLog["Leave streaks unchanged\nLog 'skipped' & re-queue once near end"]
    SkipLog --> CapCheck

    LevelUp --> UpdateRIASEC["Update Decoupled RIASEC Signal\n(Behavior cap +/-20%)"]
    LevelDown --> UpdateRIASEC
    UpdateRIASEC --> CapCheck{Items >= 25 or Done?}
    CapCheck -- "No" --> NextQ
    CapCheck -- "Yes" --> Score["Run Weighted Recommendation Engine\n0.4 RIASEC + 0.3 Readiness + 0.3 Market"]
    Score --> Results([Display Single Best Domain + Explainability])
```

### 6.4 Core Algorithms & Pseudocode

#### Algorithm 1: Deterministic Knowledge Ladder with `IDK` & `Skip`
```text
CONSTANTS:
  PROMOTE_STREAK = 2
  DEMOTE_STREAK  = 2
  MAX_ITEMS      = 25
  MAX_LEVEL      = 4
  MIN_LEVEL      = 0

FUNCTION processResponse(state, item, responseType, isCorrect):
  IF responseType == "SKIP":
    // Non-destructive: streaks and scores remain untouched
    state.auditLog.append({ itemId: item.id, status: "skipped", level: state.level })
    IF item.skipCount == 0 AND state.servedCount < MAX_ITEMS:
      item.skipCount = 1
      state.requeueNearEnd(item)
    RETURN state

  IF responseType == "IDK":
    // Transparent gap diagnosis without random-guess noise
    state.auditLog.append({ itemId: item.id, status: "idk", level: state.level })
    state.wrongStreak += 1
    state.correctStreak = 0
  ELSE IF isCorrect:
    state.correctStreak += 1
    state.wrongStreak = 0
    IF state.correctStreak >= PROMOTE_STREAK AND state.level < MAX_LEVEL:
      state.level += 1
      state.correctStreak = 0
  ELSE:
    state.wrongStreak += 1
    state.correctStreak = 0

  IF state.wrongStreak >= DEMOTE_STREAK AND state.level > MIN_LEVEL:
    state.level -= 1
    state.wrongStreak = 0
    state.pendingExplainer = getPrerequisiteExplainer(item.topic, state.level)

  // Decoupled signal: update knowledge mastery only; RIASEC updates separately
  RETURN state
```

#### Algorithm 2: Single-Domain Weighted Recommendation & Deterministic Tie-Breaking
```text
CONSTANTS (from recommendation_config.json):
  W_RIASEC  = 0.4
  W_READY   = 0.3
  W_MARKET  = 0.3
  TREND_MAP = { "Rising": 1.0, "Stable": 0.7, "Saturated": 0.4,
                "Saturated at entry level": 0.4, "Declining": 0.2 }

FUNCTION rankDomains(studentRIASEC, topicReadinessMap, marketDemandList, domains):
  candidates = []
  FOR each domain IN domains:
    // 1. 6D RIASEC Euclidean Match (normalized 0..1)
    dist = sqrt(sum((studentRIASEC[d] - domain.riasec[d])^2 for d in [R,I,A,S,E,C]))
    maxDist = sqrt(6 * 100^2)
    riasecMatch = 1.0 - (dist / maxDist)

    // 2. Knowledge-Ladder Readiness (normalized 0..1)
    readiness = computeDomainReadiness(domain.id, topicReadinessMap)

    // 3. India Market Demand Score
    demandTrend = marketDemandList[domain.id].demand_trend
    marketScore = TREND_MAP[demandTrend] ?? 0.5

    finalScore = (W_RIASEC * riasecMatch) + (W_READY * readiness) + (W_MARKET * marketScore)
    candidates.append({ domain, finalScore, riasecMatch, readiness, marketScore })

  // Deterministic sort: highest finalScore, tie-break by higher riasecMatch, then domain.id
  SORT candidates BY (finalScore DESC, riasecMatch DESC, domain.id ASC)
  RETURN candidates
```

### 6.5 Database Schema (SQLite — `backend/database.db`)
The backend initializes **10 relational tables** on startup:
1. `students` (`id`, `name`, `email`, `password_hash`, `semester`, `created_at`)
2. `quiz_results` (`id`, `student_email`, `domain_id`, `domain_name`, `score_breakdown`, `riasec_scores`, `created_at`)
3. `student_progress` (`id`, `student_email`, `domain_id`, `completed_steps`, `updated_at`)
4. `assessment_sessions` (`session_id`, `student_email`, `route`, `current_state`, `created_at`, `updated_at`)
5. `assessment_attempts` (`id`, `session_id`, `item_id`, `topic`, `difficulty`, `selected_option`, `is_correct`, `response_type`, `time_spent_ms`, `created_at`)
6. `topic_mastery` (`id`, `student_email`, `topic`, `level`, `confidence`, `source`, `updated_at`)
7. `interest_scores` (`id`, `student_email`, `R`, `I`, `A`, `S`, `E`, `C`, `updated_at`)
8. `result_feedback` (`id`, `student_email`, `session_id`, `rating`, `comment`, `created_at`)
9. `domain_assessments` (`id`, `student_email`, `domain_id`, `mastery_data`, `roadmap_data`, `created_at`)
10. `domain_selections` (`id`, `student_email`, `selected_domain`, `comparison_notes`, `updated_at`)

---

## 7. Results & Screenshots

### 7.1 Automated Test Suite & Data Validation Results
Executed on **2026-11-15** against the final repository state:

1. **Phase 4 Data Validation (`node scripts/validate_data.js`)**:
   - **Domains Verified**: `7/7` (`web`, `ai`, `data`, `cloud`, `security`, `mobile`, `systems`)
   - **Total Curated Resources**: `56` (`8` per domain)
   - **Schema Errors**: `0`
   - **Stale Entries (>183 days)**: `0`
   - **Result**: **PASSED**

2. **Unit & Integration Test Suite (`npm.cmd test` in `frontend-react/`)**:
   - **Total Tests**: `77` across `11` test files (`adaptiveEngine.test.js`, `analyticsEngine.test.js`, `apiService.test.js`, `endToEndFlow.test.js`, `phase5Honesty.test.js`, `domainAdvisorAgent.test.js`, `domainAssessmentAgent.test.js`, `phase4DataFoundation.test.js`, `phase5DomainPage.test.js`, `phase6Recommendation.test.js`, `phase7EndToEndPolish.test.js`)
   - **Passed**: `77` | **Failed**: `0` | **Skipped**: `0` | **Duration**: `956.3 ms`

### 7.2 Empirical Pilot Study Results ($N = 18$ Students)
From `frontend-react/src/data/adaptive/PILOT_REPORT.md` (October 2026, $N = 18$ B.Tech CSE students: 4 beginners, 7 foundational, 7 intermediate):

| Diagnostic Dimension | Target Metric | Pilot Result | Key Finding |
| :--- | :--- | :---: | :--- |
| **Topic Level Validity** | *"Does this level feel right?"* (1–5) | **4.28 / 5.00** | Beginners valued Level 0 explainer-first pacing without punitive failure. |
| **Roadmap Suitability** | *"Does this roadmap make sense?"* (1–5) | **4.33 / 5.00** | 89% agreement that semester sequencing matched college curriculum. |
| **Independent Check Agreement** | Correlation with course marks | **$r = 0.81$ ($p < 0.01$)** | Strong positive alignment with Python, Java, and DBMS exam marks. |
| **Test-Retest Reliability** | Retest after 3–5 days ($n = 6$) | **83.3% exact match** | 100% within $\pm 1$ level; stable diagnostic placement. |
| **"I Don't Know" Utilization** | Average IDK selection rate | **14.2%** | Actively used on unfamiliar syntax, curbing blind-guessing noise. |
| **Completion & Time-on-Task** | Drop-off rate & duration | **0% drop-off (18/18)** | Average completion time: **4.6 minutes**. |

### 7.3 Phase 4 India Market Demand & Salary Matrix (`data/market_demand.json`)

| Domain ID | Domain Name | Demand Trend | Indicative Fresher Range (INR) | Median (LPA) | Trend Score |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `web` | Web / Full-Stack Development | Saturated at entry level | ₹3.5 – ₹12.0 LPA | ₹6.0 LPA | `0.4` |
| `ai` | AI / Machine Learning | **Rising** | ₹5.0 – ₹18.0 LPA | ₹9.0 LPA | `1.0` |
| `data` | Data Engineering & Analytics | **Rising** | ₹4.0 – ₹14.0 LPA | ₹7.0 LPA | `1.0` |
| `cloud` | Cloud & DevOps Engineering | **Rising** | ₹4.5 – ₹14.0 LPA | ₹7.5 LPA | `1.0` |
| `security` | Cybersecurity | **Rising** | ₹4.0 – ₹13.0 LPA | ₹6.5 LPA | `1.0` |
| `mobile` | Mobile App Development | Stable | ₹3.8 – ₹12.5 LPA | ₹6.5 LPA | `0.7` |
| `systems` | Systems & Embedded Engineering | Stable | ₹4.5 – ₹16.0 LPA | ₹8.0 LPA | `0.7` |

### 7.4 Random Forest + TF-IDF Domain Classifier & Market Datasets
- **Indian Tech Job Market Datasets (`backend/data/`)**:
  - `backend/data/indian_tech_jobs_2026.csv` (~14.0 MB): Real Indian tech job listings (e.g., Naukri.com) containing `job_title`, `company_name`, `location`, `experience_min_yrs`/`max_yrs`, `salary_min_lpa`/`max_lpa`, `skills_required`, `skill_domain`, and `is_fresher_friendly`.
  - `backend/data/India_tech_jobs.xls` (~27.5 MB): Companion Indian tech jobs dataset loaded alongside `indian_tech_jobs_2026.csv` by `backend/market_data.py` and pre-aggregated into `backend/data/market_cache.json` for `< 50ms` startup.
- **Model (`backend/models/domain_model.pkl` + `tfidf_vectorizer.pkl`)**: `RandomForestClassifier` paired with `TfidfVectorizer` served via `POST /api/predict-domain` in `backend/app.py` to map student skills and subject keywords onto CSE domain classes (`CANONICAL_DOMAIN_MAP` in `backend/market_data.py`).
- **Governance Policy (`ml/MODEL_CARD.md`)**: Kept explicitly labeled as experimental alongside the deterministic rule-based engine (`0.4 × RIASEC + 0.3 × Readiness + 0.3 × Market Demand`), reporting **Match Score** rather than uncalibrated probability or accuracy. Note that `backend/test_data.csv` (20,000-row synthetic benchmark) also exists in `backend/` and is documented in `ml/MODEL_CARD.md` as invalid for real-student career counseling.

### 7.5 Application Screenshots (Capture Checklist for Final Submission)
> *Capture and insert screenshots from `http://localhost:5173` into the slots below before printing.*

1. **Landing Hero & Home Dashboard (`/`, `/dashboard`)**: *[Insert Screenshot: PerspectiveTunnelHero & 3-Step Workflow with single Start Assessment CTA]*
2. **Adaptive Quiz Runner (`/quiz`)**: *[Insert Screenshot: Single-question view showing Progress Bar, Large Answer Buttons, `I don't know`, and `Skip question`]*
3. **Single-Domain Results & Explainability (`/results`)**: *[Insert Screenshot: Top Recommended Domain, 3 "Why this one" bullets, and expanded "Explain my result" audit table]*
4. **Domain Detail Page (`/domain/ai`)**: *[Insert Screenshot: 5-section layout with India Market Demand, Market Value Booster, and Free/Paid + English/Hindi Resource Filters]*
5. **Interactive 8-Semester Roadmap (`/roadmap/ai`)**: *[Insert Screenshot: CS2023 semester breakdown and topic graph]*
6. **Admin Psychometrics & Telemetry Console (`/admin`)**: *[Insert Screenshot: Facility index, IDK rate, skip rate, discrimination index, and item retirement controls]*

---

## 8. Bibliography / References

1. U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). *O\*NET 28.0 Database & Interest Profiler (RIASEC)*. Available under USDOL Developer License: https://www.onetcenter.org/license_developer.html
2. ACM / IEEE-CS / AAAI Joint Task Force on Computing Curricula. *Computer Science Curricula 2023 (CS2023)*. Association for Computing Machinery, 2023.
3. Ahmed, K., et al. *roadmap.sh — Community-Driven Developer Roadmaps*. https://roadmap.sh
4. Holland, J. L. *Making Vocational Choices: A Theory of Vocational Personalities and Work Environments* (3rd ed.). Psychological Assessment Resources, 1997.
5. Corbett, A. T., & Anderson, J. R. "Knowledge tracing: Modeling the acquisition of procedural knowledge." *User Modeling and User-Adapted Interaction*, 4(4), 253–278, 1994.
6. Piech, C., et al. "Deep Knowledge Tracing." *Advances in Neural Information Processing Systems (NeurIPS)*, 28, 2015.
7. NASSCOM. *AI & Cybersecurity Talent Reports in India*. https://nasscom.in/knowledge-center/publications
8. Naukri.com. *Naukri JobSpeak Index — Indian IT & Software Hiring Trends*. https://www.naukri.com/jobspeak
9. Stack Overflow. *Stack Overflow Annual Developer Survey*. https://survey.stackoverflow.co/
10. TeamLease Digital. *Indian Tech Staffing & Data Engineering Outlook*. https://www.teamleasedigital.com/
11. React Team (Meta). *React 19 Documentation* & *Vite 8 Build Tool Documentation*. https://react.dev / https://vite.dev
12. Pallets Projects. *Flask 3.0 Web Framework Documentation* & *Scikit-Learn RandomForestClassifier Documentation*. https://flask.palletsprojects.com / https://scikit-learn.org

---

## 9. Appendix: Complete Technical Reference of the Project

This section documents **every file, route, API endpoint, configuration, and command** in the repository for complete reproducibility.

### 9.1 Tech Stack & Dependencies
- **Frontend (`frontend-react/package.json`)**: `react@^19.2.4`, `react-dom@^19.2.4`, `react-router-dom@^7.14.0`, `lucide-react@^1.8.0`, `vite@^8.0.4`, `eslint@^9.39.4`.
- **Backend (`backend/requirements.txt`)**: `Flask==3.0.0`, `Flask-Cors==4.0.0`, `gunicorn==21.2.0`, `python-dotenv==1.0.1`, `joblib>=1.4.0`, `scikit-learn>=1.6.1`, `pandas>=2.2.0`, `numpy>=1.26.0`.
- **Database**: SQLite (`backend/database.db`), optional Supabase Cloud Tier (`SUPABASE_SETUP.md`).
- **Deployment / Docs**: `scripts/sync_docs.js` (`postbuild` copies production bundle to `docs/` for GitHub Pages).

### 9.2 Complete Repository Structure
- `data/`: `domains.json` (7 domains), `market_demand.json`, `market_boosters.json`, `resources.json` (56 resources).
- `backend/`: `app.py` (Flask server, 30+ routes), `market_data.py`, `database.db`, `test_data.csv` (20k synthetic rows), `models/domain_model.pkl`, `models/tfidf_vectorizer.pkl`, `data/indian_tech_jobs_2026.csv`, `data/market_cache.json`.
- `ml/`: `MODEL_CARD.md`.
- `scripts/`: `validate_data.js` (Phase 4 validator), `sync_docs.js`.
- `frontend-react/src/`:
  - `App.jsx`: `HashRouter`, `AuthProvider`, `ProtectedLayout`, `AdminLayout`, `PublicLayout`, `RoadmapEntry`.
  - `pages/`: `LandingHero.jsx`, `Home.jsx`, `QuizSelection.jsx`, `QuizRunner.jsx`, `Results.jsx`, `DomainsList.jsx`, `DomainDetail.jsx`, `DomainResourcesAndBooster.jsx`, `Roadmap.jsx`, `DomainAssessmentRunner.jsx`, `DomainComparisonDashboard.jsx`, `Progress.jsx`, `CareerFinder.jsx`, `AdminDashboard.jsx`, `Login.jsx`, `Register.jsx`.
  - `data/adaptive/`: `item_bank.json` (120 items), `domainQuestionBank.js` (135 items across 9 domains), `adaptiveEngine.js`, `analyticsEngine.js`, `domainAdvisorAgent.js`, `domainAssessmentAgent.js`, `recommendationEngine.js`, `recommendation_config.json`, `rules_version.json`, `domain_mapping_version.json`, `explainerCards.json`, `demoScenarios.js`, `PILOT_REPORT.md`, `CONTRIBUTING.md`, `compile_item_bank.py`, `validate_item_bank.py`.
  - `services/`: `apiService.js` (triple-mode persistence), `skillGapService.js`.
  - `utils/`: `configHandler.js`, `heroSession.js`, `roadmapHelper.js`.

### 9.3 Frontend Routes (`frontend-react/src/App.jsx`)
| Route | Component | Layout | Purpose |
| :--- | :--- | :--- | :--- |
| `/` & `/hero` | `LandingHero` | Public | Animated hero entry |
| `/login`, `/register` | `Login`, `Register` | Public | Student authentication |
| `/dashboard` | `Home` | Protected | 3-step workflow & Start Assessment CTA |
| `/quiz`, `/quiz/:track` | `QuizSelection`, `QuizRunner` | Protected | Adaptive assessment (`IDK` + `Skip`) |
| `/results` | `Results` | Protected | Single best domain + `Explain my result` |
| `/domains`, `/domain/:id` | `DomainsList`, `DomainDetail` | Protected | 5-section India market & resources view |
| `/resources`, `/resources/:id` | `DomainResourcesAndBooster` | Protected | Multi-domain resource & booster hub |
| `/roadmap`, `/roadmap/:id` | `RoadmapEntry`, `Roadmap` | Protected | 8-semester CS2023 roadmap |
| `/domain-assessment/:domainId` | `DomainAssessmentRunner` | Protected | 10-question domain-specific diagnostic |
| `/domain-comparison` | `DomainComparisonDashboard` | Protected | Side-by-side domain trade-off analysis |
| `/progress` | `Progress` | Protected | Student trajectory & mastery tracking |
| `/career-finder` | `CareerFinder` | Protected | Quick subject/skill domain predictor |
| `/admin` | `AdminDashboard` | Admin (Hidden) | Psychometrics, skip rates & item retirement |

### 9.4 Backend REST API Endpoints (`backend/app.py`)
- **Health & Static**: `GET /`, `GET /api/health`, `GET /<path:filename>`
- **Phase 4 Data**: `GET /api/data/domains`, `GET /api/data/domains/<domain_id>`, `GET /api/data/market-demand`, `GET /api/data/market-boosters`, `GET /api/data/resources`, `GET /api/market-insights/<domain_id>`
- **Auth & Results**: `POST /api/register`, `POST /api/login`, `POST /api/submit-result`, `GET /api/results/<email>`, `GET /api/progress/<email>`, `POST /api/progress`
- **Adaptive Assessment**: `POST /api/assess/profile`, `GET /api/assess/next-question`, `POST /api/assess/answer`, `GET /api/assess/mastery/<email>`, `GET /api/assess/interests/<email>`, `POST /api/assess/feedback`, `GET /api/assess/session/<session_id>`, `POST /api/assess/session`
- **Domain Assessments & Selections**: `POST /api/domain-assessment/save`, `GET /api/domain-assessment/<email>/<domain_id>`, `GET /api/domain-assessments/<email>`, `POST /api/domain-selection/save`, `GET /api/domain-selection/<email>`
- **Experimental ML**: `POST /api/predict-domain`

### 9.5 Commands to Run, Validate, Test & Build
```powershell
# 1. Validate Phase 4 JSON schemas, foreign keys, and 183-day freshness
node scripts/validate_data.js

# 2. Run all 77 unit & integration tests
cd frontend-react
npm.cmd test

# 3. Start Backend API (http://127.0.0.1:5000)
python backend/app.py

# 4. Start Frontend Dev Server (http://localhost:5173)
cd frontend-react
npm.cmd install
npm.cmd run dev

# 5. Production Build (also syncs docs/ via postbuild)
cd frontend-react
npm.cmd run build
```
