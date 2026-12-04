# Nexora AI

[![React](https://img.shields.io/badge/React-19.0-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Firebase](https://img.shields.io/badge/Firebase-12.16-DD2C00?logo=firebase&logoColor=white)](https://firebase.google.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-%40google%2Fgenai-4285F4?logo=google&logoColor=white)](https://ai.google.dev/)

**Nexora AI** is a full-stack, AI-powered career intelligence and IT interview preparation platform built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Express.js**, **Firebase (Auth + Firestore)**, and **Google Gemini (`@google/genai`)**. It brings together an adaptive live mock interviewer, an ATS resume analyzer and sequence-aware resume builder, a career roadmap generator, a skill gap auditor, multi-persona AI career coaching, curated learning paths, job search builders, and an enterprise admin console.

---

## Table of Contents

1. [Project Title – Nexora AI](#nexora-ai)
2. [Project Overview](#2-project-overview)
3. [About the Project](#3-about-the-project)
4. [Key Features](#4-key-features)
5. [Technology Stack](#5-technology-stack)
6. [Programming Languages Used](#6-programming-languages-used)
7. [Frontend Architecture](#7-frontend-architecture)
8. [Backend Architecture](#8-backend-architecture)
9. [AI Integrations](#9-ai-integrations)
10. [Project Folder Structure](#10-project-folder-structure)
11. [Installation Requirements](#11-installation-requirements)
12. [Installation and Setup Guide](#12-installation-and-setup-guide)
13. [Environment Variables Configuration](#13-environment-variables-configuration)
14. [How to Run Locally](#14-how-to-run-locally)
15. [Application Usage Guide](#15-application-usage-guide)
16. [API Documentation](#16-api-documentation)
17. [Screenshots / Preview Section](#17-screenshots--preview-section)
18. [Security Considerations](#18-security-considerations)
19. [Known Limitations](#19-known-limitations)
20. [Future Improvements](#20-future-improvements)
21. [Contribution Guidelines](#21-contribution-guidelines)
22. [License](#22-license)
23. [Author / Developer Information](#23-author--developer-information)
24. [Acknowledgements](#24-acknowledgements)

---

## 2. Project Overview

Preparing for software engineering, web development, cloud, and AI/ML roles typically requires juggling disconnected tools for resume formatting, keyword audits, skill planning, behavioral practice, and technical mock interviews. **Nexora AI** consolidates these workflows into a single browser-based workspace backed by server-proxied Google Gemini models and optional Firebase cloud synchronization.

Users can explore all AI tools immediately in **Guest Mode** (with browser `localStorage` caching for recent outputs) or sign in with a **verified Firebase account** (Google Sign-In or Email/Password with verification) to sync chat histories, resume evaluations, generated resumes, skill gap audits, career roadmaps, and mock interview scorecards to Cloud Firestore.

---

## 3. About the Project

Nexora AI is structured as a single-origin full-stack TypeScript application:

- **Unified Express + Vite Runtime**: `server.ts` serves both the `/api/*` backend routes and Vite's dev middleware in development (or the compiled `dist/` SPA bundle in production) on port `3000`.
- **Server-Side AI Proxy**: All `@google/genai` calls run strictly on the Express backend using `process.env.GEMINI_API_KEY`, keeping API keys out of browser bundles.
- **Dual-Theme Glassmorphic UI**: Supports both **Dark Mode** and **White Mode (Light)** with instant toggling persisted in `localStorage` (`nexora_theme`) and dynamic light/dark brand favicons.
- **Fresher-First Career Support**: Includes dedicated support for students and freshers (`0–2 years` experience), including a curated **Fresher** resume sequence that prioritizes Education, Technical Skills, and Academic/Capstone Projects before corporate work history.

---

## 4. Key Features

### Implemented Features

#### 1. Multi-Persona AI Career Counselor (`src/components/CareerChat.tsx`)
- **What it does**: Provides multi-turn career mentoring, technical coaching, resume bullet rewrites, STAR behavioral drills, and concept explanations.
- **How it works**: Sends up to 50 recent turns plus optional user profile context to `POST /api/chat`. Supports 5 specialized personas (`career_coach`, `tech_interviewer`, `resume_specialist`, `behavioral_coach`, `concept_explainer`) and 4 selectable Gemini model/thinking profiles (`gemini-3.1-flash-lite` Minimal, `gemini-4-hydrogen` Medium, `gemini-4-hydrogen-high` High, `gemini-4-hydrogen-xhigh` XHigh) with automatic fallback.
- **User interaction**: Switch personas or model reasoning depths at any time, trigger starter prompts, copy responses, export full Markdown transcripts, or clear cloud/local chat history.

#### 2. ATS Resume Analyzer & Resume Sequence Guides (`src/components/ResumeAnalyzer.tsx`)
- **What it does**: Evaluates resumes against a target role and sequence profile (`fresher`, `experienced`, or `switcher`), producing an ATS score (`0–100`), section-by-section critique, missing keywords, recommended IT/AI roles, and extracted text.
- **How it works**: Accepts PDF/binary uploads (up to 8 MB in client UI, base64-encoded for native Gemini multimodal ingestion), `.docx` files (text extracted server-side via `mammoth`), or pasted text via `POST /api/analyze-resume`. Includes built-in step-by-step sequence guides and copyable Markdown templates.
- **User interaction**: Upload a resume or paste text, pick a sequence profile, inspect color-coded diagnostics, copy extracted text, or export an ATS report PDF via `jspdf`.

#### 3. AI Resume Maker & Generator (`src/components/ResumeBuilder.tsx`)
- **What it does**: Generates structured, ATS-compliant resumes tailored to a target role, sequence (`fresher`, `experienced`, `switcher`), and template style (`modern`, `classic`, `minimal`).
- **How it works**: Multi-step form collects contact links, education, categorized skills, capstone projects, internships/experience, certifications, and achievements, then calls `POST /api/generate-resume` to return both clean Markdown and structured JSON (`structuredData`) with Google XYZ-style bullet points.
- **User interaction**: Load built-in sample profiles (`fresher_cs` or `data_analyst`), preview the rendered resume, switch to raw Markdown or ATS tips, download `.md` or formatted A4 `.pdf` (`jsPDF`), or send the generated resume directly into the ATS Analyzer.

#### 4. Live IT Company-Style Interview Simulator (`src/components/InterviewAssistant.tsx`)
- **What it does**: Conducts realistic, one-question-at-a-time mock interviews across 6 phases: Introduction, Resume/Projects, Technical Round, Coding/Problem Solving, Scenario-Based Questions, and HR/Behavioral Round.
- **How it works**:
  - `POST /api/interview/start` opens Phase 1 professionally based on role, difficulty (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXPERT`), duration (`15`, `30`, `45`, or `60` minutes -> 5, 8, 12, or 15 questions), skills, and optional resume excerpt.
  - `POST /api/interview/answer` evaluates each response with an adaptive follow-up signal (`Strong`, `Average`, `Weak`, `Incorrect`, `Short`, `Excellent`) to dynamically steer the next single question and transition phases.
  - `POST /api/interview/report` computes a 100-point rubric (`Technical /30`, `Problem Solving /20`, `Communication /15`, `Programming /15`, `Project Knowledge /10`, `Behavioral /10`), hiring readiness, technologies to revise, and a personalized 7-day preparation plan.
- **User interaction**: Toggle optional browser webcam preview (`getUserMedia`), Text-to-Speech question playback (`speechSynthesis`), and Speech-to-Text dictation (`SpeechRecognition` / `webkitSpeechRecognition`), track session time, review per-question STAR exemplars, and export reports.

#### 5. Milestone Career Roadmap Generator (`src/components/RoadmapGenerator.tsx`)
- **What it does**: Builds phased learning roadmaps with duration, milestones, recommended topics, capstone projects, salary range estimates, required certifications, and free learning links.
- **How it works**: Posts target career, proficiency level (`Beginner`, `Intermediate`, `Advanced`), and timeline in weeks (`1–104`) to `POST /api/generate-roadmap`. Interactive milestone checkboxes persist completion progress per roadmap in `localStorage` and roll up into the Dashboard progress bar.
- **User interaction**: Choose a popular career preset or type any custom role, inspect phase details, check off completed milestones, and open resource links.

#### 6. Skill Gap Analyzer (`src/components/SkillGapAnalyzer.tsx`)
- **What it does**: Audits current skills and educational background against a target career to calculate a Readiness Score (`0–100`) and pinpoint missing competencies.
- **How it works**: Sends career target, education, and skill tags to `POST /api/analyze-skills`, returning prioritized gaps (`High`, `Medium`, `Low`), a step-by-step learning path, complexity-graded projects, and recommended certifications.
- **User interaction**: Apply career presets or add custom skill chips, then explore tabbed views for Missing Skills, Learning Path, Projects, and Certifications.

#### 7. Workspace Dashboard, Profile & Authentication (`src/components/Dashboard.tsx`, `Profile.tsx`, `AuthModal.tsx`)
- **What it does**: Provides a centralized candidate overview (latest ATS score, average interview competency, active roadmap milestone progress, and quick-launch cards), Firebase Auth (Google SSO, Email/Password sign-up/sign-in, password reset, email verification), and career profile configuration.
- **How it works**: Synchronizes parent `users/{uid}` documents via `src/lib/userSync.ts` and reads/writes user subcollections under verified Firebase Auth rules. Supports Guest Mode fallback via `localStorage`.

#### 8. Vetted Free Learning Hub & Dynamic Job Finder (`src/components/LearningHub.tsx`, `JobFinder.tsx`)
- **What it does**:
  - **Learning Hub**: Searchable, category-filtered catalog of free external training tracks (Google AI, Microsoft Learn, FreeCodeCamp, Coursera, LinkedIn Learning).
  - **Job Finder**: Constructs sanitized, deep-linked job search URLs for **LinkedIn Jobs**, **Wellfound**, **Naukri**, and **Internshala** with role, location, and Remote-Only filtering.

#### 9. Super Admin Operations Console (`src/components/AdminDashboard.tsx`)
- **What it does**: Provides a protected admin panel for monitoring real Firestore activity telemetry, viewing analytics charts (7-day user/traffic trends, tool breakdown, device/browser/OS pies via `recharts`), inspecting a candidate directory derived from activity logs, managing contact form tickets, and configuring **Microsoft Excel Online** or **Google Sheets** contact sync.
- **How it works**: Protected by server-verified authentication (`/api/admin/status`, `/api/admin/claim` first-run setup, `/api/admin/login`, or verified Firebase Admin ID token for `rajthakare0826@gmail.com`). Supports CSV and escaped SpreadsheetML XML exports and real Firebase Auth password reset dispatch.

### Planned / Partially Client-Scoped Features

- **Real-Time Multi-Tab User Directory Mutations**: In `AdminDashboard.tsx`, suspending or hiding a candidate in the Admin directory updates local state and `localStorage` (`nexora_admin_user_overrides`) rather than disabling Firebase Auth accounts on a server Admin SDK.
- **Live Job Board API Fetching**: `JobFinder.tsx` constructs pre-filtered external portal links rather than querying a live third-party jobs API directly inside the app.
- **Static Curated Learning Catalog**: `LearningHub.tsx` displays a curated in-code catalog of free courses rather than a dynamically synced CMS database.

---

## 5. Technology Stack

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Frontend Framework** | React `19.0.1`, React DOM `19.0.1`, TypeScript `~5.8.2` |
| **Build Tool & Dev Server** | Vite `6.4.6`, `@vitejs/plugin-react` `5.0.4`, `tsx` `4.21.0`, `esbuild` `0.25.0` |
| **Styling & UI** | Tailwind CSS `4.1.14` (`@tailwindcss/vite`), Lucide React `0.546.0`, Motion `12.23.24` |
| **Data Visualization & Docs** | Recharts `3.9.2`, `react-markdown` `10.1.0`, `jspdf` `4.2.1` |
| **Backend Runtime** | Node.js, Express `4.21.2`, `dotenv` `17.2.3`, `mammoth` `1.12.0` |
| **AI SDK** | `@google/genai` `3.7.0` |
| **Database & Auth** | Firebase SDK `12.16.0` (Firebase Authentication + Cloud Firestore) |
| **External Spreadsheet Sync** | Microsoft Graph API (`Excel Online` / OneDrive), Google Sheets & Drive REST APIs (OAuth 2.0 via `fetch`) |
| **Linting & Security Rules** | ESLint `10.16.0`, `@firebase/eslint-plugin-security-rules` `0.0.2` |

---

## 6. Programming Languages Used

- **TypeScript (`.ts`, `.tsx`)** — Primary language across frontend React components, shared type definitions (`src/types.ts`), Firebase helpers, Express backend (`server.ts`), and server modules (`server/*.ts`).
- **CSS (`src/index.css`)** — Tailwind CSS v4 imports, custom `@theme` font variables, dark variant selector, glassmorphic utilities, and keyframe animations.
- **HTML (`index.html`)** — SPA entry point, SEO/OpenGraph metadata, PWA manifest/icon links, and pre-hydration theme script.
- **Firebase Rules DSL (`firestore.rules`)** — Cloud Firestore security rules governing zero-trust ownership isolation and schema validation.
- **JSON (`package.json`, `tsconfig.json`, `firebase-blueprint.json`, `firebase-applet-config.json`, `public/manifest.json`, `metadata.json`)** — Configuration, schemas, and PWA metadata.

---

## 7. Frontend Architecture

The frontend is a client-side React 19 Single-Page Application bundled by Vite (`src/main.tsx` -> `ErrorBoundary` -> `App.tsx`):

- **View Switching (`src/App.tsx`)**: Manages active page state (`home`, `dashboard`, `chat`, `resume`, `roadmap`, `skillgap`, `interview`, `learning`, `jobs`, `profile`, `admin`, `about`), Firebase Auth state (`onAuthStateChanged` + `ensureUserDocument`), guest banner visibility, sidebar collapse/drawer state, and White/Dark mode (`theme` synced to `html.dark` and `localStorage`).
- **Layout Shell**:
  - **Landing Layout (`home`)**: Sticky `Header.tsx` + `Home.tsx` sections (Hero, Features Grid, 3-Step Workflow, Why Choose Us, Testimonials, FAQ, Free Explorer Plan card, Inquiry Contact Form, Footer + Security/Terms modal).
  - **Workspace Layout (all other views)**: Collapsible/responsive `Sidebar.tsx` + `DashboardHeader.tsx` (breadcrumbs, shortcut search bar, theme switch, notifications dropdown, account menu) + animated `motion` viewport container.
- **Client Persistence & Telemetry**:
  - Authenticated & email-verified users store documents under `users/{uid}/*` subcollections validated by `firestore.rules`.
  - Unauthenticated/guest users fall back to `localStorage` keys (`nexora_user_profile`, `nexora_latest_interview`, `nexora_latest_skillgap`, `careerpilot_latest_analysis`, `careerpilot_last_generated_resume`, `careerpilot_latest_roadmap`, `nexora_roadmap_done_*`).
  - `src/lib/activityLogger.ts` logs user interactions to Firestore's `activities` collection with user-agent parsed `device`, `browser`, and `os` metadata.

---

## 8. Backend Architecture

The backend (`server.ts`) is an Express 4 server listening on `0.0.0.0:3000`:

- **Middleware & Runtime**:
  - `express.json({ limit: "15mb" })` to support base64-encoded PDF/DOCX resume uploads.
  - Mounts Vite in middleware mode when `NODE_ENV !== "production"`, or serves compiled static assets from `dist/` with an SPA fallback in production.
- **Server Modules**:
  - `server/store.ts`: File-backed JSON store under `server/.data/` (with `0700` directory and `0600` file permissions) for OAuth integration settings, contact ticket fallbacks (`contacts.json`), and salted `scrypt` admin passcode hashes (`admin.json`). Also implements one-time OAuth CSRF state tokens (`createOAuthState`, `consumeOAuthState`), HMAC-SHA256 admin session tokens (`nxa.*`), and RS256 Google x509 Firebase ID token verification (`verifyFirebaseAdminIdToken`) + `requireAdmin` middleware.
  - `server/microsoftExcel.ts`: Implements Microsoft Graph OAuth 2.0 token exchange/refresh, OneDrive `.xlsx` creation/header initialization, row appending, reading, bulk sync, and single-cell status `PATCH` updates. Falls back to `server/.data/contacts.json` when Microsoft is not connected.
  - `server/googleSheets.ts`: Implements Google OAuth 2.0 token exchange/refresh, Spreadsheet creation (`CareerPilot_Inquiries`), row appending, bulk sync, and status updates.

---

## 9. AI Integrations

All AI capabilities are powered by the official **`@google/genai`** TypeScript SDK initialized lazily on the server (`getGeminiAI()` in `server.ts`):

- **Structured JSON Outputs**: Resume analysis, resume generation, roadmap creation, interview evaluation, interview final reports, and skill gap audits configure `responseMimeType: "application/json"` with `ThinkingLevel.MEDIUM` on **`gemini-4-hydrogen`**, parsed safely via `safeParseJson()`.
- **Multi-Turn Chat (`ai.chats.create`)**: `/api/chat` normalizes alternating `user`/`model` conversation turns, injects role-specific system instructions and user profile context, and supports selectable reasoning depth:
  - `gemini-3.1-flash-lite` (`ThinkingLevel.MINIMAL`)
  - `gemini-4-hydrogen` (`ThinkingLevel.MEDIUM`)
  - `gemini-4-hydrogen-high` (`ThinkingLevel.HIGH`)
  - `gemini-4-hydrogen-xhigh` (`ThinkingLevel.XHIGH`)
  - Automatically falls back to `gemini-4-hydrogen` (`ThinkingLevel.MEDIUM`) if a selected profile request fails.
- **Multimodal & Document Parsing**: Uploaded PDF resumes are sent to Gemini as inline base64 data (`inlineData`), while `.docx` resumes are parsed into raw text via `mammoth.extractRawText()` before prompt injection.

---

## 10. Project Folder Structure

```text
.
├── .env.example                    # Template for required and optional environment variables
├── .gitignore                      # Ignores node_modules, dist, .env*, coverage, server/.data/
├── DRAFT_firestore.rules           # Draft Firestore rules reference file
├── eslint.config.js                # ESLint config using @firebase/eslint-plugin-security-rules
├── firebase-applet-config.json     # Firebase client app & multi-tenant Firestore database config
├── firebase-blueprint.json         # Data schema definitions for Firestore collections
├── firestore.rules                 # Production Cloud Firestore security rules
├── firestore.rules.test.ts         # Firestore security rules test suite file
├── index.html                      # Root HTML entry point with theme bootstrap & PWA/OG meta
├── metadata.json                   # App metadata (name, description, camera/mic permissions)
├── package.json                    # Dependencies and npm scripts (dev, build, start, lint)
├── package-lock.json               # npm lockfile
├── bun.lock                        # Bun lockfile
├── security_spec.md                # Security design and architecture notes
├── server.ts                       # Main Express server, AI routes, Admin & OAuth endpoints
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite + React + Tailwind v4 configuration
├── walkthrough.md                  # Security summary and endpoint verification walkthrough
├── public/
│   ├── manifest.json               # Web App Manifest (Nexora AI PWA metadata)
│   └── images/
│       ├── favicon_dark.jpg        # Brand icon for dark theme
│       └── favicon_light.jpg       # Brand icon for light theme
├── server/
│   ├── googleSheets.ts             # Google OAuth2 + Google Sheets REST integration
│   ├── microsoftExcel.ts           # Microsoft Graph OAuth2 + OneDrive Excel Online integration
│   └── store.ts                    # Local JSON storage, OAuth state, and Admin auth helpers
└── src/
    ├── App.tsx                     # Root SPA router, auth listener, and theme manager
    ├── index.css                   # Tailwind CSS v4 theme tokens & glassmorphic utilities
    ├── main.tsx                    # React 19 entry point wrapped in ErrorBoundary
    ├── types.ts                    # Shared TypeScript interfaces across all features
    ├── assets/
    │   └── images/
    │       ├── favicon_dark.jpg    # Legacy/source dark icon asset
    │       └── favicon_light.jpg   # Legacy/source light icon asset
    ├── lib/
    │   ├── activityLogger.ts       # Client UA detection & Firestore activity logger
    │   ├── firebase.ts             # Firebase App, Auth, GoogleAuthProvider & Firestore init
    │   ├── firestoreErrors.ts      # Structured Firestore error serializer
    │   └── userSync.ts             # Ensures parent users/{uid} document exists before writes
    └── components/
        ├── About.tsx               # Platform architecture & technology overview page
        ├── AdminDashboard.tsx      # Protected Super Admin console, charts & OAuth sync UI
        ├── AuthModal.tsx           # Google Sign-In, Email/Password auth & password reset modal
        ├── CareerChat.tsx          # Multi-persona AI career counselor chat interface
        ├── Dashboard.tsx           # Candidate KPI overview & saved Cloud history hub
        ├── DashboardHeader.tsx     # Workspace top bar with breadcrumbs, search & theme switch
        ├── ErrorBoundary.tsx       # React error boundary for runtime & Firestore permission errors
        ├── Header.tsx              # Public landing page header & mobile navigation
        ├── Home.tsx                # Public landing page, FAQ, pricing tier & contact form
        ├── InterviewAssistant.tsx  # 6-phase adaptive mock interviewer with voice & camera
        ├── JobFinder.tsx           # Dynamic job URL builder for LinkedIn, Wellfound, Naukri, Internshala
        ├── LearningHub.tsx         # Searchable & filterable catalog of free learning tracks
        ├── MarkdownRenderer.tsx    # Custom styled React Markdown renderer
        ├── Profile.tsx             # Candidate career profile & Firebase password/verification settings
        ├── ResumeAnalyzer.tsx      # ATS resume scanner, sequence guides & template viewer
        ├── ResumeBuilder.tsx       # Multi-step AI resume maker with Markdown & jsPDF export
        ├── RoadmapGenerator.tsx    # Phased career roadmap generator & milestone tracker
        ├── Sidebar.tsx             # Responsive collapsible workspace navigation sidebar
        ├── SkillGapAnalyzer.tsx    # Skill gap audit, readiness gauge & project recommendations
        └── Tooltip.tsx             # Accessible hover/focus tooltip component
```

---

## 11. Installation Requirements

- **Node.js**: `v18+` or `v20+` recommended (for native `fetch`, `crypto`, and ES module / `tsx` compatibility).
- **npm**: `v9+` (or compatible Node package manager).
- **Google Gemini API Key**: Required for all AI endpoints (`/api/chat`, resume analysis/generation, roadmaps, skill gaps, and mock interviews).
- **Firebase Project** *(pre-configured in `firebase-applet-config.json`)*: Required for Google/Email Sign-In, user subcollections, and Firestore activity/contact logging.
- **Optional OAuth Credentials**: Microsoft Azure App credentials and/or Google Cloud OAuth credentials if syncing contact submissions to Excel Online or Google Sheets.

---

## 12. Installation and Setup Guide

1. **Clone the repository**

   ```bash
   git clone https://github.com/rajthakare0826/<your-repo-name>.git
   cd <your-repo-name>
   ```

   *(Replace `<your-repo-name>` with the actual repository slug if cloned from GitHub.)*

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Create your environment configuration**

   Copy `.env.example` to `.env` and fill in your credentials:

   ```bash
   cp .env.example .env
   ```

4. **Verify TypeScript types (optional)**

   ```bash
   npm run lint
   ```

5. **Start the application**

   ```bash
   npm run dev
   ```

6. **Open in browser**

   Navigate to `http://localhost:3000`.

---

## 13. Environment Variables Configuration

Refer to `.env.example` for all supported variables:

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | **Yes** (for AI features) | Server-side Google Gemini API key used by `@google/genai`. Never exposed to the client. |
| `APP_URL` | Recommended in deployed environments | Canonical base origin (e.g. `https://your-domain.example`) used when building OAuth redirect/origin targets. Defaults to request host/protocol locally. |
| `ADMIN_PASSCODE` | Optional | Static administrator passcode for unlocking the Admin Console. If omitted, the Admin Console provides a one-time first-run setup flow (`>= 8` chars) stored hashed in `server/.data/admin.json`. |
| `ADMIN_SESSION_SECRET` | Optional (checked in `server/store.ts`) | Secret used to sign `nxa.*` admin session tokens. Defaults to a random 32-byte secret per process restart if unset. |
| `MICROSOFT_CLIENT_ID` | Optional | Microsoft Azure AD OAuth client ID for Excel Online / OneDrive sync (can also be configured in the Admin UI). |
| `MICROSOFT_CLIENT_SECRET` | Optional | Microsoft Azure AD OAuth client secret. |
| `MICROSOFT_REDIRECT_URI` | Optional | Registered callback URL (`<origin>/api/microsoft/callback`). |
| `GOOGLE_CLIENT_ID` | Optional | Google Cloud OAuth client ID for Google Sheets sync (can also be configured in the Admin UI). |
| `GOOGLE_CLIENT_SECRET` | Optional | Google Cloud OAuth client secret. |
| `GOOGLE_REDIRECT_URI` | Optional | Registered callback URL (`<origin>/api/google/callback`). |

> **Firebase Configuration**: Client Firebase settings are stored in `firebase-applet-config.json` (project ID, public web API key, auth domain, and Firestore database ID `ai-studio-careerpilotai-59c4ee05-4166-4815-aaa4-b8fc7644a2f9`).

---

## 14. How to Run Locally

Available `package.json` scripts:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts `tsx server.ts` on `http://localhost:3000` with Express API routes and Vite middleware mounted. |
| `npm run build` | Builds the React SPA into `dist/` via `vite build` and bundles `server.ts` to `dist/server.cjs` via `esbuild`. |
| `npm run start` | Runs the compiled production bundle (`node dist/server.cjs`). Ensure `NODE_ENV=production` is set when serving static `dist/` assets. |
| `npm run lint` | Runs `tsc --noEmit` across the TypeScript codebase. |
| `npx eslint firestore.rules` | Validates Cloud Firestore security rules using `@firebase/eslint-plugin-security-rules`. |
| `npm run clean` | Removes `dist` and `server.js` build artifacts. |

Example local production run:

```bash
npm run build
NODE_ENV=production npm run start
```

---

## 15. Application Usage Guide

1. **Landing & Guest Mode**: Start on the Home page to explore features, switch between **White Mode** and **Dark Mode** in the top bar, or click **Start AI Mock Interview** / **Explore Features** without signing in.
2. **Sign In for Cloud Sync**: Click **Sign In** to authenticate with Google SSO or register with Email/Password. Verify your email address to unlock Firestore subcollection persistence (`Profile`, `Dashboard`, `Career Chat`, `Resume Maker & ATS`, `Roadmaps`, `Skill Gap`, and `Interview Prep`).
3. **Build or Scan Your Resume**: Open **Resume Maker & ATS** from the sidebar:
   - Use **AI Resume Maker** to generate a **Fresher**, **Experienced**, or **Career Switcher** resume and export it as `.md` or `.pdf`.
   - Switch to **ATS Evaluator** to upload a `.pdf`, `.docx`, or pasted resume and inspect missing keywords and section feedback.
4. **Simulate an Interview**: Open **Interview Prep**, configure your role, experience level, difficulty, duration, optional company, and resume context, then enable mic/camera if desired and answer one question at a time until your 100-point report and 7-day study plan generate.
5. **Plan Learning & Search Jobs**: Use **Skill Gap Analyzer** and **Career Roadmaps** to generate structured weekly milestones (checking them off updates Dashboard progress), then discover courses in **Learning Hub** and open role searches in **Job Finder**.
6. **Super Admin Console**: Navigate to **Super Admin** in the sidebar. Authenticate using either a verified Firebase Admin account (`rajthakare0826@gmail.com`) or the server-side Admin Passcode (completing first-run setup if `ADMIN_PASSCODE` is not set in `.env`).

---

## 16. API Documentation

All API routes are served by `server.ts` on the same origin (`http://localhost:3000`).

### Public AI & Contact Endpoints

| Method | Endpoint | Request Body | Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/chat` | `{ messages: [{ role, content }], userProfile?, model?, role? }` | `{ role: "assistant", content, modelUsed }` |
| `POST` | `/api/analyze-resume` | `{ resumeText?, fileBase64?, fileName?, mimeType?, targetRole?, sequence? }` | JSON ATS report (`atsScore`, `summary`, `sequenceFeedback`, `strengths`, `weaknesses`, `improvements`, `missingKeywords`, `recommendedRoles`, `extractedText`, `sectionAnalysis`, `suggestedFormatting`) |
| `POST` | `/api/generate-resume` | `{ formData, sequence?, targetRole?, templateStyle? }` | JSON generated resume (`markdownResume`, `atsScoreEstimate`, `atsHighlights`, `proTips`, `structuredData`, etc.) |
| `POST` | `/api/generate-roadmap` | `{ career, currentLevel?, timelineWeeks? }` | JSON roadmap (`title`, `description`, `phases`, `estimatedSalaryRange`, `requiredCertifications`, `nextStepsAdvice`) |
| `POST` | `/api/analyze-skills` | `{ targetCareer, currentEducation?, currentSkills? }` | JSON gap report (`careerReadinessScore`, `missingSkills`, `learningPath`, `recommendedProjects`, `recommendedCertifications`, `estimatedLearningTime`, `overallSummary`) |
| `POST` | `/api/interview/start` | `{ candidateName?, role, experienceLevel?, yearsOfExperience?, technicalSkills?, resumeText?, difficulty?, durationMinutes?, company? }` | `{ question, phase, interviewerGreeting, durationMinutes, estimatedQuestions }` |
| `POST` | `/api/interview/answer` | `{ role, question, userAnswer?, history?, questionIndex, totalQuestions, currentPhase?, ...profile }` | Adaptive evaluation JSON (`score`, `categoryScores`, `adaptiveSignal`, `strengths`, `weaknesses`, `modelAnswer`, `spokenFeedback`, `nextQuestion`, `nextPhase`) |
| `POST` | `/api/interview/report` | `{ role, history, candidateName?, experienceLevel?, difficulty?, durationMinutes?, integritySignals? }` | 100-point final report (`overallScore`, `breakdown`, `top3Strengths`, `top3ImprovementAreas`, `technologiesToRevise`, `questionsToPractice`, `personalized7DayPlan`, `hiringReadiness`, `justification`) |
| `POST` | `/api/interview-feedback` | `{ role, question, userAnswer?, history? }` | `{ rating, strengths, gaps, modelAnswer, nextQuestion }` |
| `POST` | `/api/contact` | `{ name, email, message, subject? }` | `{ success: true, excelSynced, googleSynced }` (`400` on invalid input) |

### Admin Authentication Endpoints

| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/status` | No | Returns `{ envConfigured, hasClaimedPasscode, needsFirstRunSetup }`. |
| `GET` | `/api/admin/session` | Optional Bearer / `x-firebase-token` | Verifies token and returns `{ authenticated, actor }`. |
| `POST` | `/api/admin/claim` | No (First-run only) | Claims initial admin passcode (`>= 8` chars) when `ADMIN_PASSCODE` is unset and no passcode has been claimed; returns `{ success: true, token }`. |
| `POST` | `/api/admin/login` | No | Verifies passcode against `ADMIN_PASSCODE` or salted scrypt hash; returns `{ success: true, token }` (`409` if unconfigured, `401` if invalid). |

### Protected Admin & Spreadsheet OAuth Endpoints

> All routes below require `Authorization: Bearer <adminSessionToken | firebaseAdminIdToken>` (or `x-firebase-token`) via `requireAdmin`, except OAuth callbacks which verify a one-time cryptographic `state` token.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/microsoft/config` | Admin | Returns Microsoft OAuth configuration with masked `clientSecret`. |
| `POST` | `/api/microsoft/config` | Admin | Saves `clientId`, `clientSecret`, `redirectUri`, `excelFilePath`. |
| `GET` | `/api/microsoft/auth` | Admin | Generates Microsoft OAuth authorization URL with 24-byte CSRF `state`. |
| `GET` | `/api/microsoft/callback` | CSRF `state` | Exchanges code for tokens, fetches Microsoft profile, and posts `MICROSOFT_AUTH_SUCCESS` to opener origin. |
| `POST` | `/api/microsoft/disconnect` | Admin | Clears stored Microsoft OAuth config and tokens. |
| `POST` | `/api/microsoft/sync-all` | Admin | Bulk syncs server-stored contact tickets to Excel Online. |
| `GET` | `/api/google/config` | Admin | Returns Google OAuth configuration with masked `clientSecret`. |
| `POST` | `/api/google/config` | Admin | Saves `clientId`, `clientSecret`, `redirectUri`, `spreadsheetName`. |
| `GET` | `/api/google/auth` | Admin | Generates Google OAuth authorization URL with 24-byte CSRF `state`. |
| `GET` | `/api/google/callback` | CSRF `state` | Exchanges code for tokens, fetches Google userinfo, and posts `GOOGLE_AUTH_SUCCESS` to opener origin. |
| `POST` | `/api/google/disconnect` | Admin | Clears stored Google OAuth config and tokens. |
| `POST` | `/api/google/sync-all` | Admin | Bulk syncs server-stored contact tickets to Google Sheets. |
| `GET` | `/api/contact/submissions` | Admin | Returns tickets from Excel Online or fallback `server/.data/contacts.json`. |
| `PATCH` | `/api/contact/update-status` | Admin | Updates ticket status (`New`, `In Progress`, `Answered`, `Resolved`, `Closed`) across spreadsheets and local fallback store. |

---

## 17. Screenshots / Preview Section

> **Note**: No rendered UI screenshot image files are currently committed inside the repository (only brand icons exist under `public/images/favicon_light.jpg` and `public/images/favicon_dark.jpg`). Once you capture desktop and mobile screenshots, place them in `public/images/` or `docs/` and embed them below.

| Brand Assets in Repo | Light Mode Icon | Dark Mode Icon |
| :--- | :---: | :---: |
| File Path | `public/images/favicon_light.jpg` | `public/images/favicon_dark.jpg` |
| Preview | <img src="public/images/favicon_light.jpg" alt="Nexora AI Light Icon" width="64" /> | <img src="public/images/favicon_dark.jpg" alt="Nexora AI Dark Icon" width="64" /> |

**Key Interface Views Available in the Running App**:
- **Landing Page (`Home`)**: Hero simulator showcase, Core Modules grid, 3-step blueprint, FAQ accordion, `$0` Explorer tier card, inquiry form, and Security/Terms modals in both White Mode and Dark Mode.
- **Candidate Workspace (`Dashboard`, `CareerChat`, `ResumeAnalyzer`, `ResumeBuilder`, `InterviewAssistant`, `RoadmapGenerator`, `SkillGapAnalyzer`)**: Collapsible sidebar, quick-jump header search, and interactive glassmorphic cards.
- **Super Admin Console (`AdminDashboard`)**: Live KPI cards, Recharts area/bar/pie analytics, activity stream, candidate directory, and OAuth Excel/Sheets sync manager.

---

## 18. Security Considerations

- **Zero Client-Side AI Keys**: `GEMINI_API_KEY` is used exclusively on the Express backend (`server.ts`).
- **Firestore Ownership & Schema Enforcement**: `firestore.rules` enforces default-deny access, requires `request.auth.token.email_verified == true` for personal `users/{uid}` subcollections, validates field types/lengths/enums, and blocks all client access to `microsoft_integration` and `google_integration`.
- **Server-Verified Admin Gate**: Admin routes enforce either HMAC-SHA256-signed session tokens (backed by `ADMIN_PASSCODE` or salted `scrypt` hashes in `server/.data/admin.json`) or RS256-verified Firebase ID tokens restricted to `rajthakare0826@gmail.com`.
- **OAuth CSRF & Cross-Window Origin Hardening**: OAuth flows bind 24-byte random `state` tokens (10-minute TTL, single-use) to the requesting origin and validate `event.origin === window.location.origin` on popup callbacks.
- **Output Escaping**: Server-side HTML error responses escape dynamic text (`escapeHtml`), SpreadsheetML XML exports escape cell values (`escapeXml`), and external anchor tags use `rel="noopener noreferrer"`.
- **Secret Isolation**: `.gitignore` excludes `.env*` (except `.env.example`) and `server/.data/` so local OAuth tokens, contact records, and admin hashes are never committed.

---

## 19. Known Limitations

- **API Key Dependency**: All AI endpoints require a valid `GEMINI_API_KEY`; without it, AI generation/evaluation routes return HTTP `500`.
- **Speech & Camera Browser Support**: Live interview dictation relies on browser `SpeechRecognition` / `webkitSpeechRecognition` (best supported in Chromium-based browsers), and webcam preview requires user permission over HTTPS or `localhost`.
- **Guest Mode Persistence**: Unauthenticated sessions store only the latest single output per module in browser `localStorage`; full multi-item cloud history requires a verified Firebase login.
- **Local Server File Storage**: OAuth tokens, fallback contact tickets, and first-run admin passcode hashes are persisted on disk under `server/.data/`, which is ephemeral on stateless/containerized deployments unless backed by persistent storage or environment variables.
- **Admin User Directory Actions**: Directory suspend/remove actions in `AdminDashboard.tsx` operate on client-side display overrides (`localStorage`) rather than server-side Firebase Admin SDK account management.
- **Test Coverage**: No automated unit/browser test suite script is currently wired into `package.json` (`firestore.rules.test.ts` exists as a standalone rules test file without a dedicated test runner script in `package.json`).

---

## 20. Future Improvements

- Add a `firebase-admin` backend service for authoritative user management and server-side contact/ticket persistence in Firestore.
- Integrate live job board APIs in `JobFinder.tsx` alongside the existing deep-link search builders.
- Persist roadmap milestone completion states directly inside Firestore `users/{uid}/roadmaps` documents so progress syncs across devices.
- Add automated end-to-end tests (Playwright/Vitest) and CI checks for frontend flows, Express routes, and Firestore security rules.
- Add a `LICENSE` file and bundled UI preview screenshots for public repository releases.

---

## 21. Contribution Guidelines

Contributions are welcome! To contribute cleanly:

1. Fork the repository and create a descriptive feature or bugfix branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Keep changes modular and strictly typed in TypeScript.
3. Never commit secrets, `.env` files, or contents of `server/.data/`.
4. Verify your changes before opening a Pull Request:
   ```bash
   npm run lint
   npm run build
   npx eslint firestore.rules
   ```
5. Open a Pull Request describing what changed, why it was needed, and how you tested it.

---

## 22. License

No `LICENSE` file is currently present in the root of this repository. If you plan to distribute or accept public contributions to Nexora AI, consider adding an explicit license file (such as `MIT` or `Apache-2.0`) to the repository root.

---

## 23. Author / Developer Information

- **Developer**: Thakare Raj Janardhan
- **GitHub**: [https://github.com/rajthakare0826](https://github.com/rajthakare0826)
- **Project Name**: Nexora AI

---

## 24. Acknowledgements

- [Google Gemini (`@google/genai`)](https://ai.google.dev/) for powering conversational coaching, ATS resume evaluation, resume generation, roadmaps, skill audits, and adaptive interview simulation.
- [Firebase Authentication & Cloud Firestore](https://firebase.google.com/) for identity verification and isolated user data persistence.
- [React](https://react.dev/), [Vite](https://vite.dev/), [Tailwind CSS](https://tailwindcss.com/), [Lucide Icons](https://lucide.dev/), [Recharts](https://recharts.org/), [Motion](https://motion.dev/), [jsPDF](https://github.com/parallax/jsPDF), and [Mammoth](https://github.com/mwilliamson/mammoth.js).
- Free technical learning providers featured in the Learning Hub, including Google Cloud / Google AI, Microsoft Learn, FreeCodeCamp, and Coursera.
