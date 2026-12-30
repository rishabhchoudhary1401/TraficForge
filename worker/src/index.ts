
import { connectDB } from "./config/db";
import { GitUrl, IApiRoute, IGitUrl } from "./models/gitUrl.model";
import { TestMatrix } from "./models/testMatrix.model";
import { scan } from "./helpers/scan";
import { generateTestCases } from "./helpers/generateTestCases";
import { cleanRepo } from "./helpers/cleanRepo";
import { deleteRepo } from "./helpers/deleteRepo";

import { exec } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";

const execAsync = promisify(exec);

const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

interface ClaimedJob {
    job: IGitUrl;
    resumeSecondAi: boolean;
}

/**
 * Claims the next job in priority order: queued -> failed-2nd-Ai -> failed.
 */
async function acquireNextJob(): Promise<ClaimedJob | null> {
    const queuedJob = await GitUrl.findOneAndUpdate(
        { status: "queued" },
        { status: "running" },
        { returnDocument: "after" }
    );
    if (queuedJob) {
        return { job: queuedJob, resumeSecondAi: false };
    }

    console.log("No queued jobs found. trying failed ones...");
    await sleep(3000);

    const secondAiJob = await GitUrl.findOneAndUpdate(
        { status: "failed-2nd-Ai" },
        { status: "running" },
        { returnDocument: "after" }
    );
    if (secondAiJob) {
        return { job: secondAiJob, resumeSecondAi: true };
    }

    const failedJob = await GitUrl.findOneAndUpdate(
        { status: "failed" },
        { status: "running" },
        { returnDocument: "after" }
    );
    if (failedJob) {
        return { job: failedJob, resumeSecondAi: false };
    }

    console.log("No failed jobs found. Waiting for new jobs...");
    await sleep(3000);
    return null;
}

/**
 * Runs both AI stages for a fresh/failed job, or resumes at the 2nd AI stage using saved routes.
 */
async function processJob({ job, resumeSecondAi }: ClaimedJob): Promise<void> {
    console.log(`Processing job: ${job.url}`);

    let repoPath: string | null = null;
    let hasSavedApiTable = false;

    try {
        let apiTable: IApiRoute[];

        if (resumeSecondAi && Array.isArray(job.apiTable) && job.apiTable.length > 0) {
            apiTable = job.apiTable;
            hasSavedApiTable = true;
            console.log(`Resuming 2nd AI step from DB (${apiTable.length} saved routes)...`);
        } else {
            repoPath = path.join(process.cwd(), "temp", crypto.randomUUID());
            await fs.mkdir(path.dirname(repoPath), { recursive: true });

            await execAsync(
                `git clone --depth 1 "${job.url}" "${repoPath}"`,
                { timeout: 180000 }
            );
            console.log("Cloned successfully:");

            await cleanRepo(repoPath); //remove node_modules and etc
            console.log("Cleaned repo");

            apiTable = await scan(job, repoPath); //this is a json obj
            console.log("API Table extracted:", Array.isArray(apiTable) ? `${apiTable.length} routes` : typeof apiTable);

            // Persist discovered routes right after the 1st AI call succeeds
            await GitUrl.findByIdAndUpdate(job._id, { apiTable });
            hasSavedApiTable = true;
        }

        console.log("Starting test case generation...");
        const testCases = await generateTestCases(apiTable, job.url);
        console.log(`Generated ${testCases.length} edge-case tests`);

        console.log("Saving TestMatrix to MongoDB...");
        await TestMatrix.findOneAndUpdate(
            { gitUrl: job._id },
            {
                gitUrl: job._id,
                user: job.user,
                status: "draft",
                testCases,
            },
            { upsert: true, returnDocument: "after" }
        );
        console.log("TestMatrix saved!");

        await GitUrl.findByIdAndUpdate(job._id, {
            status: "completed",
            apiTable,
        });
        console.log(`Job completed for ${job.url}`);
    } catch (error) {
        const nextStatus = hasSavedApiTable ? "failed-2nd-Ai" : "failed";
        console.error(`Job failed (marking ${nextStatus}):`, error);

        await GitUrl.findByIdAndUpdate(job._id, {
            status: nextStatus,
        });
    } finally {
        if (repoPath) {
            console.log(`Cleaning up temp directory: ${repoPath}`);
            await deleteRepo(repoPath); //cleanup
        }
    }
}

async function startWorker(): Promise<void> {
    await connectDB();

    while (true) {
        const claimed = await acquireNextJob();
        if (!claimed) {
            continue;
        }
        await processJob(claimed);
    }
}

startWorker();
