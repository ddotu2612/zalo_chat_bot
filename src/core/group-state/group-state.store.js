import fs from "fs";
import path from "path";
import { GROUP_STATE_DEFAULT } from "./group-state.constants.js";

const STORE_PATH = path.join(process.cwd(), "data", "group-state.json");

function ensureFile() {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(STORE_PATH)) fs.writeFileSync(STORE_PATH, "{}");
}

export function readGroupStateAll() {
  ensureFile();
  return JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
}

export function writeGroupStateAll(data) {
  ensureFile();
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2));
}

export function getGroupState(groupId) {
  const all = readGroupStateAll();
  return all[groupId] || { ...GROUP_STATE_DEFAULT };
}

export function updateGroupState(groupId, patch) {
  const all = readGroupStateAll();
  all[groupId] = {
    ...(all[groupId] || GROUP_STATE_DEFAULT),
    ...patch,
    lastCheckedAt: Date.now()
  };
  writeGroupStateAll(all);
  return all[groupId];
}

export function removeGroupState(groupId) {
  const all = readGroupStateAll();
  delete all[groupId];
  writeGroupStateAll(all);
}
