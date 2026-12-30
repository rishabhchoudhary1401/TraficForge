# Pending Tasks and Deferred Decisions

This file tracks work intentionally deferred beyond the first TrafficForge edge-testing vertical slice.

## Later Product Milestones

- [ ] Support private repositories through a least-privilege Git integration and define source-code retention/privacy behavior for AI scans.
- [ ] Add live URL crawling via Playwright to discover routes from a running application (complementing static repo scanning).
- [ ] Add multi-step workflow testing: signup → login → access protected route → verify response.
- [ ] Add broader framework route discovery beyond Express and OpenAPI (Fastify, Next.js API routes, NestJS, Hono, etc.).
- [ ] Add broader validation schema extraction beyond Zod, Joi, and Prisma (class-validator, Yup, Superstruct, etc.).
- [ ] Add CI/CD integration (GitHub Actions) to run edge tests on every PR.
- [ ] Add report export (PDF, JSON) and webhook notifications on regressions.
- [ ] Add team collaboration: shared projects, role-based access, test history.
- [ ] Add VS Code extension for in-editor edge-test results.
- [ ] Add AI-suggested fixes for discovered edge-case failures.
- [ ] Add Docker-based isolated test environment provisioning.

## Safety and Security to Resolve Before Broad External Use

- [ ] Define how injection-detection payloads are bounded (marker-based detection only, no exploitation).
- [ ] Define authentication-secret handling, redaction, and encrypted storage for user-provided API keys and tokens.
- [ ] Define server-side ceilings for concurrent runs and total test cases per run.
- [ ] Define how the executor handles externally visible effects (emails, SMS, webhooks) triggered by edge-case inputs.
- [ ] Review sandboxing before any server-side execution of customer repository code; initial scans must be static only.
- [ ] Define rate limiting for the executor to avoid triggering target app rate limits during testing.

## Data and Cleanup

TrafficForge stores its own scan, matrix, run, and result records separately from the tested app. Edge testing sends a small number of requests, but state-changing tests (signup, create) may leave data in the target. Prefer a disposable local/staging database and discard it after the run. If a user chooses production, clearly warn that state changes may persist.
