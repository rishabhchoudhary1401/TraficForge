# TrafficForge (AI-Powered Edge & QA Testing Platform)

## Overview

TrafficForge is an AI-assisted testing platform that automatically analyzes a GitHub repository or live website, discovers routes, fields, and validation rules, then generates a structured edge-case test matrix. The execution engine runs these edge cases against the target application and reports which inputs break it, return wrong status codes, or get silently accepted.

The goal is to combine **automated QA, boundary testing, input validation testing, and security-surface detection** into a single developer tool.

---

## Core Idea

Instead of manually writing test cases for every endpoint and field, the user provides:
- GitHub repository URL
- Live website URL (optional)

TrafficForge scans the application using AI and produces a structured edge-case matrix.

Example:
```json
{
  "route": "/api/v1/auth/signup",
  "method": "POST",
  "fields": {
    "email": {
      "type": "string",
      "constraints": ["required", "unique", "email format"],
      "edge_cases": [
        { "input": "", "category": "empty", "expected_status": 400 },
        { "input": "invalid@", "category": "malformed", "expected_status": 400 },
        { "input": "a@b.c", "category": "minimal_valid", "expected_status": 201 },
        { "input": "test@test.com", "category": "valid", "expected_status": 201 },
        { "input": "test@test.com", "category": "duplicate", "expected_status": 409 }
      ]
    },
    "password": {
      "type": "string",
      "constraints": ["required"],
      "edge_cases": [
        { "input": "", "category": "empty", "expected_status": 400 },
        { "input": " ", "category": "whitespace_only", "expected_status": 400 },
        { "input": "a".repeat(10000), "category": "oversized", "expected_status": 400 }
      ]
    }
  }
}
```

After AI generates the matrix, the execution engine runs entirely without AI.

---

## Workflow

### Phase 1 – AI Analysis (One-Time)

Input:
- GitHub repo URL
- Live URL (optional)

AI scans:
- Route definitions (Express, Fastify, Next.js, etc.)
- Input fields and their types
- Validation schemas (Zod, Joi, OpenAPI, Prisma constraints)
- Authentication middleware and JWT usage
- Database constraints (unique, not-null, foreign keys)
- File upload endpoints
- Error handling patterns

Output:
- Route catalog with fields, types, and constraints
- Edge-case matrix per route/field
- Auth flow description
- Identified gaps (routes without validation, missing error handling)

### Phase 2 – Edge Test Execution

Runs (one request at a time, no mass traffic):
- Missing required fields (every permutation)
- Invalid/malformed input values
- Boundary values (empty, min, max, overflow)
- Type mismatches (string where number expected)
- Extra/unknown fields
- Duplicate creation attempts
- Auth bypass attempts (missing token, expired token, wrong token)
- Wrong HTTP method on each route
- Wrong Content-Type headers
- SQL injection / XSS / NoSQL injection detection payloads

### Phase 3 – Reporting

Example report:
- `/api/v1/auth/signup`
  - **FAIL**: Empty email accepted (expected 400, got 201)
  - **FAIL**: Password field not validated (10,000-char string accepted)
  - **FAIL**: Duplicate email returns 500 instead of 409
  - **PASS**: Missing firstName returns 400
  - **WARN**: Error response includes stack trace (information leakage)
  - Severity breakdown: 2 critical, 1 medium, 1 info

---

## Architecture

```text
GitHub / Live URL
        │
        ▼
    Static Scanner
   (source analysis)
        │
        ▼
    AI Analyzer
 (Gemini API, one-time)
        │
        ▼
  Edge-Case Matrix
   (declarative JSON)
        │
        ▼
  Edge Test Executor
  (sequential requests)
        │
        ▼
 Dashboard & Reports
```

---

## Tech Stack

### Frontend
- React
- Tailwind CSS
- Recharts (for result visualization)

### Backend
- Node.js
- Express
- TypeScript

### Database
- PostgreSQL (via Prisma)

### AI
- Gemini API (one-time project scan and edge-case generation)

### Future Integrations
- GitHub Actions (CI/CD integration)
- Docker
- VS Code extension

---

## Major Features

### AI Test Generation
- Detect routes and fields automatically
- Infer field types and constraints from code
- Read validation schemas (Zod, Joi, OpenAPI, Prisma)
- Generate edge-case matrices per route
- Identify missing validation and error handling

### Edge / Boundary Testing
- Empty, null, undefined inputs
- Min/max length and numeric boundaries
- Type mismatches and format violations
- Oversized payloads
- Unicode and special character handling

### API Contract Testing
- Missing required fields (all permutations)
- Extra/unknown fields
- Wrong Content-Type
- Malformed request bodies
- Wrong HTTP methods

### Auth & Security Surface Testing
- Missing/expired/malformed JWT tokens
- Wrong signing secret
- Protected route access without auth
- Information leakage in error responses
- Basic injection detection (SQL, XSS, NoSQL)

### State & Sequence Testing
- Duplicate creation (unique constraint violations)
- Operations on non-existent resources
- Out-of-order operations
- Race conditions (optional)

### Dashboard
- Per-route pass/fail breakdown
- Severity classification (critical / medium / low / info)
- Field-level coverage view
- Historical comparison across runs

---

## Roadmap

### MVP (V1)
- GitHub repo static scan
- Route and field discovery
- Edge-case matrix generation via AI
- Sequential edge test executor
- Result storage and basic dashboard

### V2
- Live URL crawling (Playwright)
- Authentication flow discovery and testing
- Multi-step workflow testing (signup → login → protected route)
- CI/CD integration (GitHub Actions)

### V3
- Private repo support
- Team collaboration and shared projects
- VS Code extension
- Auto-fix suggestions via AI
- Webhook notifications on regressions

---

## Why This Project Matters

Unlike traditional testing tools that require manually writing test cases, TrafficForge automatically understands an application's API surface, generates intelligent edge-case scenarios, and validates that the application handles boundary conditions correctly.

This positions it as a **developer tool for QA automation, API validation, and security surface detection**, making it relevant for any team building backend APIs that need to ship with confidence.
