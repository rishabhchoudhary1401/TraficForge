import fs from "fs/promises";

export async function cleanRepo(repoPath: string): Promise<void> {
    const ignoredDirs = [
        "node_modules",
        "dist",
        "build",
        ".next",
        ".git",
        "coverage",
        ".cache"
    ];

    const ignoredFiles = [
        ".DS_Store",
        "Thumbs.db"
    ];

    const files = await fs.readdir(repoPath, { withFileTypes: true });

    for(const file of files){
        if(file.isDirectory() && ignoredDirs.includes(file.name)) {
            await fs.rm(`${repoPath}/${file.name}`, { recursive: true, force: true });
        } else if(file.isFile() && ignoredFiles.includes(file.name)) {
            await fs.rm(`${repoPath}/${file.name}`, { force: true });
        } else if(file.isDirectory()) {
            await cleanRepo(`${repoPath}/${file.name}`);
        }
    }
    return;
}