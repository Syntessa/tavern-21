# Tavern Royale

Casino de demostración verificable sobre Gno.land (hackatón Gnome Tavern). Fichas sin valor.
Plan completo: [tavern-royale-plan.md](tavern-royale-plan.md).

## Estructura

| Carpeta | Qué hay |
|---|---|
| `realm/` | Paquetes y realms de Gno (workspace con `gnowork.toml`) |
| `orchestrator/` | Orquestador de la casa en Go (`gnoclient`) |
| `web/` | Frontend estático (Adena + RPC) |
| `scripts/` | Despliegue |

Ahora mismo solo existe la **prueba de punta a punta** (`tavern_ping`).

## Requisitos

- Go ≥ 1.25.9.
- Toolchain de Gno compilada desde el tag `v1.8.0` (el que ejecuta la testnet Onyx): `gno`, `gnokey`, `gnodev`.
- Clave `tavern-21-house` en `gnokey` (la casa).

## Desarrollo local

```bash
cd realm && gno test -v ./... && gno lint ./...
```

```bash
cd realm && gnodev local -add-account g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje=1000000000000ugnot
```

gnoweb: http://127.0.0.1:8888/r/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/tavern_ping

```bash
cd web && python3 -m http.server 5173 --bind 127.0.0.1
```

Web: http://127.0.0.1:5173/ping/

## Testnet (Onyx, `onyx-1`)

```bash
scripts/deploy.sh realm/tavern_ping
```

```bash
cd orchestrator && go run ./cmd/pingtick
```
