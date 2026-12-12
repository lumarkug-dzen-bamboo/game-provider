# Builds one Go service: docker build -f services/Dockerfile --build-arg SERVICE=wallet services
FROM golang:1.24-alpine AS build
ARG SERVICE
WORKDIR /src
COPY . .
RUN cd ${SERVICE} && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/app ./cmd/${SERVICE}

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/app /app
USER nonroot
ENTRYPOINT ["/app"]
