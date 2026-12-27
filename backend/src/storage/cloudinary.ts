import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env";
import type { StorageDriver } from "./types";

/** Assets are "authenticated": they can only be fetched with a URL signed by the server. */
export function cloudinaryDriver(): StorageDriver {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  const options = { resource_type: "raw" as const, type: "authenticated" as const };
  return {
    name: "cloudinary",
    put: (key, data) =>
      new Promise((resolve, reject) => {
        cloudinary.uploader
          .upload_stream({ ...options, public_id: key, overwrite: false }, (err) => (err ? reject(err) : resolve()))
          .end(data);
      }),
    async get(key) {
      const res = await fetch(cloudinary.url(key, { ...options, sign_url: true }));
      if (!res.ok) throw new Error(`Cloudinary download failed: ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    },
    async remove(key) {
      await cloudinary.uploader.destroy(key, options);
    },
  };
}
