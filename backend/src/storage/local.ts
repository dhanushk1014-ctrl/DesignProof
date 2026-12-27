import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageDriver } from "./types";

export function localDriver(root: string): StorageDriver {
  const base = path.resolve(root);
  const full = (key: string) => {
    const p = path.resolve(base, key);
    if (!p.startsWith(base + path.sep)) throw new Error("Invalid storage key");
    return p;
  };
  return {
    name: "local",
    async put(key, data) {
      await mkdir(path.dirname(full(key)), { recursive: true });
      await writeFile(full(key), data, { flag: "wx" });
    },
    get: (key) => readFile(full(key)),
    remove: (key) => rm(full(key), { force: true }),
  };
}
