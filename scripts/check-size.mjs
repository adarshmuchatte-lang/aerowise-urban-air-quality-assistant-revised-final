import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ignoredDirectories = new Set([".git", "node_modules"]);

async function sourceBytes(directory) {
  let bytes = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) bytes += await sourceBytes(fullPath);
    else if (entry.isFile()) bytes += (await stat(fullPath)).size;
  }
  return bytes;
}

const bytes = await sourceBytes(root);
const limit = 10 * 1024 * 1024;
console.log(`Submission source size: ${bytes.toLocaleString()} bytes / ${limit.toLocaleString()} bytes`);
if (bytes > limit) {
  console.error("Submission exceeds the 10 MB source limit.");
  process.exitCode = 1;
}
