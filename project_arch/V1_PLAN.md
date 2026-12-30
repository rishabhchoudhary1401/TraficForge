# TrafficForge V1 Plan — Edge Testing

## V1 Goal

TrafficForge provides a web UI and AI-assisted repository analysis. It scans a GitHub repository to discover API routes, fields, validation rules, and auth patterns, then generates a structured edge-case test matrix. The user reviews and approves the matrix, selects a target URL (localhost or staging), and TrafficForge executes the edge cases sequentially, reporting which inputs break the application.

V1 focuses on a complete, bounded vertical slice: scan a repository, review discovered APIs and their fields, generate edge-case test inputs, run them against a target, and view results. It does not promise to discover every route or find every bug.

## User Workflow

1. User submits a public Git repository URL to TrafficForge.
2. TrafficForge scans supported source files statically (without executing repo code).
3. TrafficForge displays a **route catalog**: method, path, fields, types, validation constraints, auth requirements, and confidence level.
4. User selects routes to test and chooses a target: an app already running locally (e.g. `http://localhost:3000`) or a staging URL.
5. For selected routes, AI generates an **edge-case matrix**: boundary values, missing fields, type mismatches, invalid formats, auth edge cases, and duplicate/state tests. User reviews and approves.
6. TrafficForge executes the approved edge cases sequentially against the target. Each test case sends one request and records the response.
7. Results are displayed per-route, per-field: expected vs. actual status codes, response analysis, severity classification, and actionable findings.

## System Architecture

### TrafficForge Server

- Web UI, user/project management, route catalog, edge-case matrix review, run coordination, and result storage.
- Repository fetch and static analysis for supported public repositories.
- AI analysis of extracted code/schema evidence; AI proposes route details, field constraints, and edge-case inputs.
- Edge-case matrix validation, approval state, and run coordination.
- Edge test execution runs server-side (no separate client-installed runner needed in V1).

### Edge Test Executor

- Lightweight, sequential HTTP executor (not a load generator).
- Sends one request per test case, records status code, response body, headers, and timing.
- No concurrency needed; no worker threads or distributed execution.
- Runs on the TrafficForge server or as a simple local CLI.
- For localhost targets: V1 requires the user to run a simple proxy/tunnel, or the executor is a downloadable script that runs locally.

## Route Discovery and Edge-Case Matrix

The route catalog includes:
- HTTP method and path
- Request fields with types and constraints (from Zod, Joi, OpenAPI, Prisma, or source inference)
- Auth requirements (middleware, JWT, API key)
- Database constraints (unique, not-null, foreign keys)
- Side-effect classification (read-only vs. state-changing)
- Source evidence and confidence level

The edge-case matrix is a declarative JSON format. Each test case records:
- Target route (method + path)
- Request headers, auth config, and Content-Type
- Request body (the specific edge-case input)
- Edge-case category (empty, boundary, type_mismatch, malformed, duplicate, injection, auth_bypass, etc.)
- Expected HTTP status code
- Expected response pattern (optional)
- Severity if the test fails

Generated test cases are reproducible from a saved matrix version. For state-changing routes, test ordering matters (e.g., create before duplicate test).

## Edge-Case Categories

### Input boundaries
- Empty / null / undefined / whitespace-only
- Min and max length strings
- Numeric boundaries: 0, -1, MAX_SAFE_INTEGER, NaN, Infinity
- Format violations: invalid email, malformed URL, bad date

### Missing and extra fields
- Omit each required field one at a time
- Omit all optional fields
- Send extra unknown fields
- Send empty object `{}`
- Send no body at all

### Type mismatches
- String where number expected
- Number where string expected
- Array where object expected
- Boolean where string expected
- Nested object where flat field expected

### Auth edge cases
- No Authorization header
- Malformed JWT (`Bearer invalid`)
- Expired JWT
- JWT signed with wrong secret
- Valid JWT for a different user (if applicable)

### State and sequence
- Duplicate creation (e.g., signup same email twice)
- Operation on non-existent resource
- Delete then read (or update then delete)

### Security surface
- SQL injection markers in string fields
- XSS payloads in string fields
- NoSQL injection patterns
- Path traversal in file/path fields

### Protocol
- Wrong HTTP method (GET instead of POST, etc.)
- Wrong Content-Type header
- Malformed JSON body
- Oversized payload

## Environment Rules

- The user chooses the target URL and confirms it before execution.
- TrafficForge's own database stores projects, scans, matrices, and results. It is never the target application's database.
- Edge testing sends a small number of meaningful requests (not mass traffic), so spam/abuse risk is minimal.
- For state-changing tests (e.g., signup), the user should use a disposable/test database. TrafficForge warns about state changes before execution.
- Injection-detection tests send marker payloads to check if the app rejects them; they do not attempt actual exploitation.
- Real payment actions are excluded from V1.

## Build Sequence

### 0. Define contracts and formats

- Specify the route catalog JSON schema.
- Specify the edge-case matrix JSON schema.
- Specify the result/report JSON schema.
- Define severity levels and pass/fail criteria.

### 1. Build the edge test executor

- Create a manually authored sample edge-case matrix.
- Run it against a sample Express app (the existing TrafficForge auth routes work as a test target).
- Record per-case results: input, expected status, actual status, response body, pass/fail, timing.
- Support sequential execution with optional ordering for stateful tests.

### 2. Build repository scanning and route catalog

- Support OpenAPI/Swagger specs first.
- Then Express route patterns, Prisma schema constraints, and Zod/Joi validation extraction.
- Scan source statically; do not execute repository code.
- Show evidence, constraints, and confidence; allow user correction.

### 3. Add AI edge-case generation and user approval

- Given discovered routes, fields, types, and constraints, generate the edge-case matrix via Gemini API.
- Include boundary values, type mismatches, missing-field permutations, and injection markers.
- Exclude real payment actions and uncontrolled destructive operations by default.
- User reviews, edits, and approves the matrix before execution.

### 4. Connect UI, server, and executor

- Project creation, scan status, route catalog browser, matrix review/approval.
- Run lifecycle: target selection, confirmation, execution progress, results.
- Per-route and per-field result visualization with severity.
- Historical run comparison.

## V1 Completion Criteria

- A public repo can be scanned into a useful, evidence-backed route catalog for supported patterns (Express, OpenAPI, Prisma).
- User can select routes, review AI-generated edge-case matrix, choose a target, and start a run.
- Edge test executor sends sequential requests and records per-case results.
- Results show per-route pass/fail with severity classification and actionable findings.
- State-changing edge cases run against a user-confirmed target with appropriate warnings.
- AI output is reviewable and versioned; no unreviewed AI-generated executable code is run.
