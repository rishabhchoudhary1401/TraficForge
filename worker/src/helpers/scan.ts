import { IGitUrl } from "../models/gitUrl.model";
import { ai } from "../config/gemini";
import { repoToText } from "./repoToText";

//here we need to return api table
export async function scan( job: IGitUrl, repoPath: string){

    const gitUrl = job.url;
    console.log("[scan] Reading repository files...");
    const repoTeext = await repoToText(repoPath);
    console.log(`[scan] Repo text ready (${repoTeext.length} chars). Calling Gemini...`);
    const prompt = `Read the code below and list all HTTP API endpoints.
Return ONLY a valid JSON array matching this exact shape:

[
  {
    "method": "POST",
    "path": "/api/v1/auth/signup",
    "auth": false,
    "fields": {
      "email": "string, required, email format",
      "password": "string, required, min 8 chars"
    }
  }
]

Rules:
- Only list endpoints you actually see in the code.
- Combine router prefixes (e.g. app.use("/api/v1/auth", authRouter) + "/signup" => "/api/v1/auth/signup").
- If a route has no body/query fields, set "fields": {}.

Code:
${repoTeext}
note: this is a git repo, which is publicly available at ${gitUrl}. when done, please verify that the endpoints you listed are actually present in the code, and that they match the correct HTTP method and path. If you find any discrepancies, please correct them before returning the final JSON array.
`;

    const startTime = Date.now();
    const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: prompt,
    config: {
        temperature: 0.1,
        responseMimeType: "application/json",
    },
    });
    const elapsedMs = Date.now() - startTime;
    const rawText = response.text || "[]";
    console.log(`[scan] Gemini responded in ${elapsedMs}ms (${rawText.length} chars).`);

    try {
        const parsed = JSON.parse(rawText);
        console.log(`[scan] Parsed ${Array.isArray(parsed) ? parsed.length : "non-array"} routes.`);
        return parsed;
    } catch (err) {
        console.error("[scan] Failed to parse Gemini JSON response:", rawText.slice(0, 500));
        throw err;
    }
}