import { app } from "./app";
import { env } from "./config/env";

app.listen(env.PORT, () => console.log(`DesignProof API listening on port ${env.PORT} (storage: ${env.STORAGE_DRIVER})`));
