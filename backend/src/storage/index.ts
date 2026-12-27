import { env } from "../config/env";
import { cloudinaryDriver } from "./cloudinary";
import { localDriver } from "./local";
import { supabaseDriver } from "./supabase";
import type { StorageDriver } from "./types";

const drivers: Record<StorageDriver["name"], () => StorageDriver> = {
  local: () => localDriver(env.LOCAL_STORAGE_DIR),
  cloudinary: cloudinaryDriver,
  supabase: supabaseDriver,
};

const cache = new Map<string, StorageDriver>();

/** Each version remembers its driver, so changing STORAGE_DRIVER does not orphan older files. */
export function storage(name: string = env.STORAGE_DRIVER): StorageDriver {
  let driver = cache.get(name);
  if (!driver) {
    const make = drivers[name as StorageDriver["name"]];
    if (!make) throw new Error(`Unknown storage driver: ${name}`);
    cache.set(name, (driver = make()));
  }
  return driver;
}
