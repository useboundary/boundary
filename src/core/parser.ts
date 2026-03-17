import * as fs from "fs";
import * as path from "path";
import { DiffFile } from "./types";

export function parseDiff(diffText: string): DiffFile[] {
  const files: DiffFile[] = [];
  let currentFile: DiffFile | null = null;
  let newLineNumber = 0;

  const lines = diffText.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("diff --git ")) {
      if (currentFile) files.push(currentFile);
      currentFile = null;
      newLineNumber = 0;
      continue;
    }

    if (line.startsWith("+++ ")) {
      const rawPath = line.slice(4).trim();
      const filePath = rawPath.startsWith("b/") ? rawPath.slice(2) : rawPath;
      if (filePath === "/dev/null") {
        currentFile = null;
      } else {
        currentFile = { path: filePath, addedLines: [] };
      }
      continue;
    }

    if (line.startsWith("--- ")) continue;

    const hunkMatch = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunkMatch) {
      newLineNumber = parseInt(hunkMatch[1], 10) - 1;
      continue;
    }

    if (!currentFile) continue;

    if (line.startsWith("+") && !line.startsWith("+++")) {
      newLineNumber++;
      currentFile.addedLines.push({
        lineNumber: newLineNumber,
        content: line.slice(1),
      });
      continue;
    }

    if (!line.startsWith("-") && line.length > 0) {
      newLineNumber++;
    }
  }

  if (currentFile) files.push(currentFile);
  return files;
}

export function parseDiffFromFile(filePath: string): DiffFile[] {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Diff file not found: ${abs}`);
  }
  const raw = fs.readFileSync(abs, "utf-8");
  return parseDiff(raw);
}
