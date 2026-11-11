import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  clientPrefix: "VITE_",
  client: {
    VITE_SUPERTOKENS_APP_NAME: z.string().min(1),
    VITE_SUPERTOKENS_AUTHN_SERVICE_ORIGIN: z.string().url(),
    VITE_SUPERTOKENS_LEARN_AUTH_CLIENT_ORIGIN: z.string().url(),
    VITE_COOKIE_DOMAIN: z.string().min(1),
    VITE_NOTE_SERVICE_ORIGIN: z.string().url(),
  },
  runtimeEnv: import.meta.env,
  emptyStringAsUndefined: true,
});
