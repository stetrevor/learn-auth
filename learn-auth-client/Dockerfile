# Stage 1: Base
FROM dhi.io/node:24-alpine3.21-dev AS base

# Set the working directory inside the container
WORKDIR /app

# Copy package-related files first to leverage Docker's caching mechanism
COPY package.json package-lock.json ./

# Install project dependencies using npm ci (ensures a clean, reproducible install)
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

# Copy the rest of the application source code into the container
COPY . .

# Stage 2: Development (For dev server & watch)
FROM base AS dev

# Expose the port used by the Vite development server
EXPOSE 5173

# Use a default command, can be overridden in Docker compose.yml file
CMD ["npm", "run", "dev"]

# Stage 3: Production Builder
FROM base AS builder

ARG VITE_SUPERTOKENS_APP_NAME
ARG VITE_SUPERTOKENS_AUTHN_SERVICE_ORIGIN
ARG VITE_SUPERTOKENS_LEARN_AUTH_CLIENT_ORIGIN
ARG VITE_COOKIE_DOMAIN
ARG VITE_NOTE_SERVICE_ORIGIN

RUN : "${VITE_SUPERTOKENS_APP_NAME:?Build arg VITE_SUPERTOKENS_APP_NAME is required}" \
    "${VITE_SUPERTOKENS_AUTHN_SERVICE_ORIGIN:?Build arg VITE_SUPERTOKENS_AUTHN_SERVICE_ORIGIN is required}" \
    "${VITE_SUPERTOKENS_LEARN_AUTH_CLIENT_ORIGIN:?Build arg VITE_SUPERTOKENS_LEARN_AUTH_CLIENT_ORIGIN is required}" \
    "${VITE_COOKIE_DOMAIN:?Build arg VITE_COOKIE_DOMAIN is required}" \
    "${VITE_NOTE_SERVICE_ORIGIN:?Build arg VITE_NOTE_SERVICE_ORIGIN is required}" \
    && npm run build

# Stage 4: Production Runner (Nginx)
FROM dhi.io/nginx:1.28.0-alpine3.21 AS runner

# Copy custom Nginx config
COPY nginx.conf /etc/nginx/nginx.conf

# Copy the static build output from the build stage to Nginx's default HTML serving directory
COPY --chown=nginx:nginx --from=builder /app/dist /usr/share/nginx/html

# Use a non-root user for security best practices
USER nginx

# Expose port 8080 to allow HTTP traffic
# Note: The default NGINX container now listens on port 8080 instead of 80
EXPOSE 8080

# Start Nginx directly with custom config
ENTRYPOINT ["nginx", "-c", "/etc/nginx/nginx.conf"]
CMD ["-g", "daemon off;"]
