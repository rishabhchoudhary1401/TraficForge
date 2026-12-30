import fs from "node:fs/promises";
import path from "node:path";

const ALLOWED_EXT = [".ts", ".js", ".json", ".prisma", ".yaml", ".yml", ".py"];
const SKIP_FILES = ["package-lock.json", "yarn.lock", "pnpm-lock.yaml"];



export async function repoToText(dir: string, root = dir): Promise<string> {
  let result = "";
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      result += await repoToText(fullPath, root);
    } else if (
      entry.isFile() &&
      !SKIP_FILES.includes(entry.name) &&
      ALLOWED_EXT.includes(path.extname(entry.name))
    ) {
      const content = await fs.readFile(fullPath, "utf8");

      const relPath = path.relative(root, fullPath);
      result += `\n--- FILE: ${relPath} ---\n${content}\n`;
    }
  }

  return result;
}