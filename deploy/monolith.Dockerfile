# Optimized for layer cache hits to speed up builds

FROM node:26-alpine3.24 AS dep-install-stage

WORKDIR /app
<<<<<<< HEAD
# yarn is the copy this repository carries (.yarn/releases, named by
# .yarnrc.yml's yarnPath), never one corepack downloads: `corepack enable`
# fetched yarn from repo.yarnpkg.com in every stage and again when the
# container started, and one timed-out download failed the whole build
# (2026-12-14). A new yarn version changes the file name here four times.
RUN rm -f /usr/local/bin/yarn /usr/local/bin/yarnpkg && printf '#!/bin/sh\nexec node /app/.yarn/releases/yarn-4.1.0.cjs "$@"\n' > /usr/local/bin/yarn && chmod +x /usr/local/bin/yarn
=======
RUN npm install -g corepack && corepack enable
>>>>>>> upstream/master
RUN apk update -q && apk --no-cache add libc6-compat python3 make g++ autoconf automake libtool -q
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn .yarn
COPY common/package.json common/
COPY client/package.json client/
COPY server/package.json server/
RUN yarn workspaces focus ott-common ott-client ott-server

FROM node:26-alpine3.24 AS build-stage
ARG GIT_COMMIT
ENV GIT_COMMIT=$GIT_COMMIT

WORKDIR /app
RUN apk update -q && apk --no-cache add libc6-compat python3 make g++ autoconf automake libtool -q
<<<<<<< HEAD
RUN rm -f /usr/local/bin/yarn /usr/local/bin/yarnpkg && printf '#!/bin/sh\nexec node /app/.yarn/releases/yarn-4.1.0.cjs "$@"\n' > /usr/local/bin/yarn && chmod +x /usr/local/bin/yarn
=======
RUN npm install -g corepack && corepack enable
>>>>>>> upstream/master
COPY tsconfig.json ./
COPY common common
COPY client client
COPY server server
COPY --from=dep-install-stage /app /app
COPY --from=dep-install-stage /root/.yarn /root/.yarn
RUN yarn workspace ott-common run build && yarn workspace ott-client run build && yarn workspace ott-server run build
RUN rm -rf packages/ott-vis*
RUN rm -rf node_modules && yarn workspaces focus ott-server --production

FROM node:26-alpine3.24 AS production-stage

WORKDIR /app
<<<<<<< HEAD
RUN rm -f /usr/local/bin/yarn /usr/local/bin/yarnpkg && printf '#!/bin/sh\nexec node /app/.yarn/releases/yarn-4.1.0.cjs "$@"\n' > /usr/local/bin/yarn && chmod +x /usr/local/bin/yarn
=======
RUN npm install -g corepack && corepack enable
>>>>>>> upstream/master
COPY --from=build-stage /app /app
RUN rm -rf client/public client/src client/.browserslistrc .eslintrc.js .gitignore client/vite.config.js client/babel.config.js docker-compose.yml /root/.npm tools crates

FROM node:26-alpine3.24 AS docker-stage
# For use in docker-compose

WORKDIR /app
ENV NODE_ENV production
ENV FFPROBE_PATH /usr/bin/ffprobe
RUN apk update -q && apk --no-cache add curl ffmpeg -q
<<<<<<< HEAD
RUN rm -f /usr/local/bin/yarn /usr/local/bin/yarnpkg && printf '#!/bin/sh\nexec node /app/.yarn/releases/yarn-4.1.0.cjs "$@"\n' > /usr/local/bin/yarn && chmod +x /usr/local/bin/yarn
=======
RUN npm install -g corepack && corepack enable
>>>>>>> upstream/master
COPY docker/scripts/wait_for_db.sh /app/wait_for_db.sh
COPY --from=production-stage /app /app
HEALTHCHECK --interval=30s --timeout=3s CMD ( curl -f http://localhost:8080/api/status || exit 1 )

# THC fork: stamp the source commit ONTO THE IMAGE so the box can answer "which
# commit is this container running?" without trusting the checkout beside it.
# `thc-ctl update` reads this label off the image the container is using and
# skips the rebuild only when it equals the checkout's HEAD; an absent label
# means UNKNOWN, so it rebuilds.
#
# Build args are per-stage and must be re-declared -- the existing ARG/ENV at
# build-stage does not reach here, which is why the image carried no provenance
# despite compose already passing GIT_COMMIT.
#
# Deliberately the LAST layer: its value changes on every commit, so anything
# placed after it would be rebuilt every time.
ARG GIT_COMMIT
LABEL com.thunderhillcinema.git-commit=$GIT_COMMIT

CMD ["/bin/sh", "wait_for_db.sh", "--", "yarn", "run", "start"]

FROM node:26-alpine3.24 AS deploy-stage
# For deployment on Fly
ARG DEPLOY_TARGET

WORKDIR /app
ENV NODE_ENV production
ENV FFPROBE_PATH /usr/bin/ffprobe
RUN apk update -q && apk --no-cache add curl ffmpeg gcompat -q
RUN npm install -g corepack && corepack enable
COPY --from=production-stage /app /app
COPY deploy/base.toml /app/env/
COPY deploy/$DEPLOY_TARGET.toml /app/env/production.toml
HEALTHCHECK --interval=30s --timeout=3s CMD ( curl -f http://localhost:8080/api/status || exit 1 )

CMD ["yarn", "workspace", "ott-server", "run", "start-lean"]
