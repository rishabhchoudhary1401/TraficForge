import fs from "fs/promises";

export async function deleteRepo(repoPath: string): Promise<void> {
    await fs.rm(repoPath, {
        recursive: true,
        force: true
    });
}