# Tavern Royale croupier (house orchestrator).
# Build from the orchestrator/ directory:  docker build -t tavern-croupier .
FROM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/croupier ./cmd/croupier

FROM gcr.io/distroless/static-debian12
COPY --from=build /out/croupier /croupier
# Secrets and keys are mounted at run time (see deploy/docker-compose.yml).
ENTRYPOINT ["/croupier"]
CMD ["run"]
