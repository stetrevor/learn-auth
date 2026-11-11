// src/config/supertokens.ts
import Session from 'supertokens-auth-react/recipe/session'
import EmailPassword from 'supertokens-auth-react/recipe/emailpassword'
import { env } from './env'

export const stConfig = {
  appInfo: {
    // Defines the header and branding in the pre-built UI
    appName: env.VITE_SUPERTOKENS_APP_NAME,
    // The base URL of your backend API Gateway (e.g., Traefik locally or AWS API Gateway in production)
    apiDomain: env.VITE_SUPERTOKENS_AUTHN_SERVICE_ORIGIN,
    // The URL where your React app is hosted (e.g., Vite dev server)
    websiteDomain: env.VITE_SUPERTOKENS_LEARN_AUTH_CLIENT_ORIGIN,
    // The path on your backend where SuperTokens APIs are exposed
    apiBasePath: "/auth",
    // The path on your frontend where the login/signup UI renders
    websiteBasePath: "/auth",
  },
  recipeList: [
    // Initializes the specific authentication methods you want
    EmailPassword.init(),
    // Session management is mandatory and must be included
    Session.init({
      sessionTokenBackendDomain: env.VITE_COOKIE_DOMAIN,
    }),
  ],
}
