FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV VITE_USE_FIREBASE_EMULATORS=true \
    VITE_FIREBASE_API_KEY=demo-api-key \
    VITE_FIREBASE_AUTH_DOMAIN=localhost \
    VITE_FIREBASE_PROJECT_ID=demo-vdvoem \
    VITE_FIREBASE_MESSAGING_SENDER_ID=000000000000 \
    VITE_FIREBASE_APP_ID=1:000000000000:web:demo \
    VITE_AUTH_EMAIL_DOMAIN=app.local \
    VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099 \
    VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1 \
    VITE_FIRESTORE_EMULATOR_PORT=8080 \
    VITE_BASE=./
RUN npx tsc --noEmit && npx vite build --mode emulator

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
