export interface StorageDriver {
  name: "local" | "cloudinary" | "supabase";
  put(key: string, data: Buffer, mime: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}
