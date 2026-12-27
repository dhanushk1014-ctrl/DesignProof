import "dotenv/config";
import { z } from "zod";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: z.string().default("8h"),
    CORS_ORIGIN: z.string().default("http://localhost:5173"),
    MAX_FILE_MB: z.coerce.number().positive().default(10),
    STORAGE_DRIVER: z.enum(["local", "cloudinary", "supabase"]).default("local"),
    LOCAL_STORAGE_DIR: z.string().default("./uploads"),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    SUPABASE_URL: z.string().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
    SUPABASE_BUCKET: z.string().default("designs"),
  })
  .superRefine((e, ctx) => {
    const need = (keys: (keyof typeof e)[]) =>
      keys.filter((k) => !e[k]).forEach((k) => ctx.addIssue({ code: "custom", path: [k], message: "required for this STORAGE_DRIVER" }));
    if (e.STORAGE_DRIVER === "cloudinary") need(["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]);
    if (e.STORAGE_DRIVER === "supabase") need(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]);
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:");
  for (const i of parsed.error.issues) console.error(`  ${i.path.join(".")}: ${i.message}`);
  process.exit(1);
}
export const env = parsed.data;
