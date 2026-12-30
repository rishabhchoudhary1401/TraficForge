import { ai } from "../config/gemini";
import { IApiRoute } from "../models/gitUrl.model";
import { ITestCase, TestCaseSeverity } from "../models/testMatrix.model";

const BATCH_SIZE = 5;

// Helper: checks if a value is a plain object like { a: 1 }, and not null or an array
function isPlainObject(value: unknown): value is { [key: string]: unknown } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Helper: converts any object's values into strings (used for HTTP headers and captures)
function toStringMap(value: unknown): { [key: string]: string } {
  const result: { [key: string]: string } = {};
  if (!isPlainObject(value)) {
    return result;
  }

  for (const [key, val] of Object.entries(value)) {
    result[key] = String(val);
  }
  return result;
}

// Helper: cleans expectedStatus into a valid array of HTTP status numbers (e.g. [400, 422])
function toStatusArray(value: unknown): number[] {
  if (typeof value === "number" && Number.isInteger(value)) {
    return [value];
  }

  if (Array.isArray(value)) {
    const numbers: number[] = [];
    for (const item of value) {
      if (typeof item === "number" && Number.isInteger(item)) {
        numbers.push(item);
      }
    }
    if (numbers.length > 0) {
      return numbers;
    }
  }

  return [400];
}

// Helper: ensures severity is always one of the 4 allowed values
function toSeverity(value: unknown): TestCaseSeverity {
  if (
    value === "critical" ||
    value === "high" ||
    value === "medium" ||
    value === "low"
  ) {
    return value;
  }
  return "medium";
}

// Cleans one test case returned by Gemini so broken AI fields don't crash MongoDB
function cleanTestCase(raw: unknown, orderNumber: number): ITestCase | null {
  if (!isPlainObject(raw)) {
    return null;
  }

  // Every test case must at least have an HTTP method and a path
  if (typeof raw.method !== "string" || typeof raw.path !== "string") {
    return null;
  }

  const method = raw.method.toUpperCase().trim();
  const path = raw.path.trim();
  if (!method || !path) {
    return null;
  }

  let caseId = `tc_${orderNumber}`;
  if (typeof raw.caseId === "string" && raw.caseId.trim() !== "") {
    caseId = raw.caseId.trim();
  }

  let category = "boundary";
  if (typeof raw.category === "string" && raw.category.trim() !== "") {
    category = raw.category.trim();
  }

  let description = `${method} ${path} edge case`;
  if (typeof raw.description === "string" && raw.description.trim() !== "") {
    description = raw.description.trim();
  }

  const query = isPlainObject(raw.query) ? raw.query : {};
  const captures = isPlainObject(raw.captures) ? toStringMap(raw.captures) : undefined;
  const body = raw.body !== undefined ? raw.body : null;

  return {
    caseId,
    order: orderNumber,
    method,
    path,
    category,
    description,
    headers: toStringMap(raw.headers),
    query,
    body,
    expectedStatus: toStatusArray(raw.expectedStatus),
    severity: toSeverity(raw.severity),
    captures,
    enabled: true,
  };
}

function buildPrompt(
  routes: IApiRoute[],
  gitUrl: string,
  authRoutes: IApiRoute[]
): string {
  let authContext = "";
  if (authRoutes.length > 0) {
    authContext = `\nAvailable Auth Endpoints (use these if a protected route needs a "{{token}}" setup step):\n${JSON.stringify(authRoutes, null, 2)}\n`;
  }

  return `You are a senior API security and QA engineer.
Given these discovered API routes and field schemas for the repository (${gitUrl}), generate a high-signal, adversarial edge-case test matrix.

Return ONLY a valid JSON array where each element matches this exact shape:
[
  {
    "caseId": "auth_signup_nosql_email",
    "order": 1,
    "method": "POST",
    "path": "/api/v1/auth/signup",
    "category": "injection",
    "description": "NoSQL operator injection object in email field should be rejected with 400, not trigger 500 or bypass lookup",
    "headers": { "Content-Type": "application/json" },
    "query": {},
    "body": { "firstName": "Test", "lastName": "User", "email": { "$ne": null }, "password": "Password123!" },
    "expectedStatus": [400, 422],
    "severity": "critical",
    "captures": {}
  }
]

Rules — prioritize REAL failure modes over trivial dummy strings:
1. Do NOT only emit trivial strings like "", "m", or "mmmm...". Include real adversarial and protocol edge cases tailored to each route's fields and auth:
   - "auth_bypass": Protected routes (auth: true) with no Authorization header, "Bearer null", malformed JWT ("Bearer invalid.token.here"), or expired/tampered JWT -> expect [401, 403].
   - "injection": NoSQL operator objects ({"$ne": null}, {"$gt": ""}) in string/email/password fields, SQL injection markers ("' OR '1'='1") where applicable -> expect [400, 422].
   - "ssrf_or_shell": For any URL/webhook/git-repo field, test internal SSRF URLs ("http://127.0.0.1:27017", "http://169.254.169.254/latest/meta-data/"), non-http schemes ("javascript:alert(1)", "file:///etc/passwd"), and shell metacharacters ("https://github.com/a/b$(whoami)") -> expect [400, 422].
   - "invalid_id": For routes with path params like :id, test malformed IDs ("not-an-id", "000000000000000000000000") -> expect [400, 404] (catches unhandled 500 CastError).
   - "duplicate_state": For create/signup routes, include a valid creation step first (with realistic test data) followed by a duplicate submission using the same unique field -> expect [409, 400].
   - "missing_field" & "type_mismatch": Omit required fields one by one, send empty body {}, send wrong JSON types (number for string, array for object), and send extra unexpected fields (e.g. role: "admin").
   - "boundary": Test concrete constraint violations implied by the schema (e.g. password shorter than min length, oversized string, negative/zero/NaN numbers).
   - "protocol": Wrong HTTP method or missing/invalid Content-Type on write routes -> expect [404, 405, 415, 400].
2. If a protected route needs an auth token, reference "{{token}}" in Authorization header ("Bearer {{token}}") and include an earlier login/signup step with "captures": { "token": "token" } so the sequential runner can authenticate.
3. Allowed "severity" values: "critical", "high", "medium", "low".
4. "expectedStatus" must be a non-empty array of HTTP status codes that a properly hardened server should return (never include 500).
5. Only generate cases for the routes provided below.

Discovered Routes Schema (generate test cases for these routes):
${JSON.stringify(routes, null, 2)}
${authContext}`;
}

// Sends discovered routes to Gemini in small batches and returns cleaned test cases
export async function generateTestCases(
  apiTable: IApiRoute[],
  gitUrl: string
): Promise<ITestCase[]> {
  if (!Array.isArray(apiTable) || apiTable.length === 0) {
    console.log("[testCases] No routes in apiTable, skipping test case generation.");
    return [];
  }

  const totalBatches = Math.ceil(apiTable.length / BATCH_SIZE);
  console.log(
    `[testCases] Starting generation for ${apiTable.length} routes (${totalBatches} batches, batch size ${BATCH_SIZE})...`
  );

  // Keep auth routes handy so later batches know how to log in and grab a {{token}}
  const authRoutes = apiTable.filter((route) =>
    /auth|login|signin|signup/i.test(route.path)
  );
  console.log(`[testCases] Found ${authRoutes.length} auth routes for context.`);

  const allCases: ITestCase[] = [];

  for (let i = 0; i < apiTable.length; i += BATCH_SIZE) {
    const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
    const batch = apiTable.slice(i, i + BATCH_SIZE);
    const routeList = batch.map((r) => `${r.method} ${r.path}`).join(", ");
    console.log(
      `[testCases] Batch ${batchNumber}/${totalBatches}: calling Gemini for [${routeList}]...`
    );

    const prompt = buildPrompt(batch, gitUrl, authRoutes);
    const startTime = Date.now();

    let response;
    try {
      response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: prompt,
        config: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      });
    } catch (err) {
      console.error(`[testCases] Batch ${batchNumber}/${totalBatches}: Gemini API error:`, err);
      throw err;
    }

    const elapsedMs = Date.now() - startTime;
    const rawText = response.text || "[]";
    console.log(
      `[testCases] Batch ${batchNumber}/${totalBatches}: Gemini responded in ${elapsedMs}ms (${rawText.length} chars).`
    );

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      console.error(
        `[testCases] Batch ${batchNumber}/${totalBatches}: JSON parse failed. Response preview:`,
        rawText.slice(0, 500)
      );
      throw err;
    }

    if (!Array.isArray(parsed)) {
      console.warn(
        `[testCases] Batch ${batchNumber}/${totalBatches}: Expected array from Gemini, got ${typeof parsed}. Skipping batch.`
      );
      continue;
    }

    let keptCount = 0;
    for (const rawCase of parsed) {
      const cleaned = cleanTestCase(rawCase, allCases.length + 1);
      if (cleaned) {
        allCases.push(cleaned);
        keptCount++;
      } else {
        console.warn(`[testCases] Dropped invalid test case object:`, rawCase);
      }
    }

    console.log(
      `[testCases] Batch ${batchNumber}/${totalBatches}: kept ${keptCount}/${parsed.length} cases.`
    );
  }

  console.log(`[testCases] Finished all batches. Total test cases: ${allCases.length}.`);
  return allCases;
}