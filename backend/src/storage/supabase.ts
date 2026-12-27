import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";
import type { StorageDriver } from "./types";

/** Use a PRIVATE bucket. The service role key stays on the server. */
export function supabaseDriver(): StorageDriver {
  const bucket = createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  }).storage.from(env.SUPABASE_BUCKET);
  return {
    name: "supabase",
    async put(key, data, mime) {
      const { error } = await bucket.upload(key, data, { contentType: mime, upsert: false });
      if (error) throw error;
    },
    async get(key) {
      const { data, error } = await bucket.download(key);
      if (error) throw error;
      return Buffer.from(await data.arrayBuffer());
    },
    async remove(key) {
      const { error } = await bucket.remove([key]);
      if (error) throw error;
    },
  };
}
