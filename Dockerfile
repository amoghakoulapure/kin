FROM node:22-alpine
WORKDIR /app
COPY lib lib
COPY services services
COPY web web
RUN mkdir /data && chown node /data
USER node
ENV DATA_DIR=/data HOST=0.0.0.0
