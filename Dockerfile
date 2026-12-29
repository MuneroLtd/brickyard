# The staging image: what the staging host builds from the merged commit's `git archive` and serves
# (./ctl.sh deploy --target staging; the host's compose decides how it runs: read-only,
# tmpfs, cap_drop ALL, 64 MB). Production does not serve this image: on a pushed release tag, ./ctl.sh deploy --target
# live --tag sends the tag to the deploy receiver, which builds that tag's staged tree into a release folder and
# swaps the served symlink to it. The staged tree has one recipe, scripts/site-build.sh, so this file never copies its
# steps.
#
# Two stages: the build stage installs from package-lock.json (public registry only, no token, no install scripts) and
# runs the helper; the serving stage is nginx:alpine holding only the staged tree and deploy/nginx.conf, run as nginx's
# own unprivileged user. Images are pinned by version and digest so a rebuild of a commit builds the same thing; bump
# both together (node within package.json's engines.node; scripts/staging-image.test.mjs checks it).

FROM node:22.24.0-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS build
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false
USER node
RUN mkdir /home/node/src
WORKDIR /home/node/src
# The manifests first, so a commit that changes no dependency reuses the installed layer.
COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node apps/site/package.json apps/site/
COPY --chown=node:node apps/catalog/package.json apps/catalog/
RUN npm ci --ignore-scripts
COPY --chown=node:node . .
RUN bash scripts/site-build.sh /home/node/src /home/node/stage

FROM nginx:1.29.8-alpine@sha256:5616878291a2eed594aee8db4dade5878cf7edcb475e59193904b198d9b830de
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /home/node/stage /srv/site
USER 101:101
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --retries=3 --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
# nginx directly: the image's entrypoint scripts edit /etc/nginx at start, which a read-only root cannot do.
ENTRYPOINT []
CMD ["nginx", "-g", "daemon off;"]
