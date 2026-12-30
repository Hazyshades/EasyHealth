import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { DemoData } from "./demo";

// EH-185 #315: pin the entire pack, including the registry version and source links.
const sha256 = "1b909911173667b67088826c35ffe1abc5572769bb61e2fed8e538e4419505d4";

export function parseDemo(bytes: Buffer): DemoData | null {
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) return null;
  return JSON.parse(bytes.toString("utf8"));
}

export async function loadDemo() {
  try {
    return parseDemo(await readFile(path.join(process.cwd(), "data/interactive-demo.json")));
  } catch (error) {
    if (error instanceof Error && "code" in error &&
      (error.code === "ENOENT" || error.code === "EACCES")) return null;
    throw error;
  }
}
