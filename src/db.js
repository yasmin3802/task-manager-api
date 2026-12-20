import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const file = process.env.DATA_FILE || "data/db.json";

export const db = {
  nextProjectId: 1,
  nextTaskId: 1,
  projects: [],
  tasks: [],
};

export async function load() {
  try {
    const text = await readFile(file, "utf8");
    // Object.assign keeps the SAME db object, which every other file has imported
    Object.assign(db, JSON.parse(text));
  } catch (err) {
    if (err.code !== "ENOENT") throw err; // a missing file is fine, anything else is not
  }
}

async function write() {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file + ".tmp", JSON.stringify(db, null, 2));
  await rename(file + ".tmp", file); // swap in the new file in one step
}

// Saves run one after another, so two requests can never write the .tmp file at once
let queue = Promise.resolve();

export function save() {
  queue = queue.then(write, write);
  return queue;
}
