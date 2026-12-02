# Tavern Royale — Plan para Gnome Tavern (Gno.land)

> **Nombre provisional.** No puede empezar por "Gno" ni sugerir relación oficial con Gno.land (motivo de descalificación). "Tavern Royale" o "Tavern 21" encajan con la temática del hackatón sin ese riesgo.

Casino de demostración con **ruleta** (y blackjack si da tiempo) cuya lógica, apuestas y pagos corren en un realm de Gno, con aleatoriedad verificable (*provably fair*). Se juega desde un **frontend web con la wallet Adena**: la blockchain hace de backend. Un **orquestador en un VPS** hace girar la mesa. Se juega con fichas sin valor monetario.

> **Cambios en esta versión (2 dic):**
> - Rondas compartidas con un **número independiente por jugador** (antes era una cadena de hashes por jugador).
> - **Frontend web con Adena** como interfaz principal (pasa de P2 a P0).
> - **Orquestador en VPS** que abre y cierra rondas y revela semillas.
> - Blackjack baja a P2.
> - Nueva sección de requisitos previos (§2).

---

## Índice

1. [Requisitos del hackatón](#1-requisitos-del-hackatón)
2. [Requisitos previos para arrancar](#2-requisitos-previos-para-arrancar)
3. [Qué presentamos de forma realista](#3-qué-presentamos-de-forma-realista)
4. [Arquitectura](#4-arquitectura)
5. [Aleatoriedad: el problema y la solución](#5-aleatoriedad-el-problema-y-la-solución)
6. [Ruleta](#6-ruleta)
7. [Orquestador (VPS)](#7-orquestador-vps)
8. [Frontend web](#8-frontend-web)
9. [Blackjack (P2)](#9-blackjack-p2)
10. [Tests y verificación](#10-tests-y-verificación)
11. [Entregables: README, vídeo y descripción](#11-entregables-readme-vídeo-y-descripción)
12. [Calendario](#12-calendario)
13. [Riesgos](#13-riesgos)
14. [Después del hackatón: Builder Retention Prize](#14-después-del-hackatón-builder-retention-prize)
15. [Pendiente de verificar en la documentación de Gno](#15-pendiente-de-verificar-en-la-documentación-de-gno)

---

## 1. Requisitos del hackatón

### 1.1 Fechas clave

| Evento | UTC | Hora de Madrid (UTC+1) |
|---|---|---|
| Apertura de envíos | 23 nov 2026, 01:00 | 23 nov, 02:00 |
| **Cierre de envíos** | **18 dic 2026, 01:00** | **18 dic, 02:00** |
| Evaluación | 18–21 dic | |
| Anuncio de ganadores y petición de KYC | 21 dic | |
| Plazo de KYC | 22 dic | (si no se completa, el pago se retrasa) |
| Pago de premios en GNOT (o USDC si hace falta) | 23–24 dic | |

Hoy es 2 de diciembre: quedan **unos 16 días**. Conviene enviar el **16 o 17 de diciembre** como tarde y no apurar la última noche.

### 1.2 Requisitos obligatorios del envío

| Requisito | Cómo lo cumplimos |
|---|---|
| Despliegue funcionando en la **testnet** de Gno.land, con enlace | Realm desplegado en testnet; enlaces a gnoweb, GnoScan y al frontend |
| Repositorio de código **público** | GitHub público con licencia open source |
| Componente Gno real (realm o package) | 1 package + 1 realm (ver §4) |
| README que explique qué hace y cómo se usa | README con arquitectura, cómo jugar y cómo verificar una ronda |
| Vídeo demo del proyecto funcionando | 2–3 min: apuesta, giro, pago, verificación |
| Descripción corta | Ver §11.3 |

**No son elegibles:** mockups, slides o conceptos; código no desplegado; proyectos sin componente Gno real; entradas duplicadas, copiadas o generadas en masa.

**Descalificación directa:** no tener despliegue funcionando en Gno.land, no tener repo público o no usar Gno de verdad.

### 1.3 Criterios de evaluación

| Criterio | Peso | Qué significa para nosotros |
|---|---|---|
| Calidad técnica | **40%** | Código correcto y claro que funcione tal y como se describe. Aquí pesa el *provably fair* bien hecho y con tests. |
| Atractivo para el usuario | 20% | Algo que la gente quiera usar o compartir. Frontend con mesa en vivo y flujo de juego sencillo. |
| Creatividad | 20% | Idea original o enfoque nuevo. El ángulo es "casino verificable 100% on-chain en Gno". |
| Docs y demo | 20% | README claro y vídeo que muestre bien el producto. |

### 1.4 Premios

| Puesto | Proyectos | Premio inicial | Retención mes 3 (máx.) | Retención mes 6 (máx.) | Total máximo |
|---|---|---|---|---|---|
| 1.º | 1 | 2.000 $ | 2.000 $ | 4.000 $ | 8.000 $ |
| 2.º | 1 | 1.000 $ | 1.000 $ | 2.000 $ | 4.000 $ |
| Builder Awards | 14 | 500 $ | 500 $ | 1.000 $ | 2.000 $ |

- Se paga en GNOT al precio de mercado del momento del pago (o en USDC si lo exigen motivos legales).
- Cada proyecto solo puede ganar un premio inicial.
- El bono de retención llega a **3×** el premio inicial; con el premio inicial, el total es **4×**.
- Con 16 premios en total, un proyecto sólido y bien documentado tiene opciones reales de llevarse al menos un Builder Award.

### 1.5 Reglas que nos afectan directamente

- **Nombre:** nada de prefijo "Gno" ni marca que sugiera relación oficial.
- **Proyectos previos:** se aceptan si cumplen los requisitos. No es nuestro caso; empezamos de cero.
- **Seudónimo:** se permite. La verificación de identidad (KYC) solo se pide a los ganadores.
- **Edad:** 18 años o la mayoría de edad local. Hay exclusiones por sanciones.
- **Propiedad intelectual:** el código sigue siendo nuestro. Se concede licencia para mostrar nombre, descripción, capturas, demo y enlace al repo. El código desplegado en Gno.land queda sujeto a sus *Network Interaction Terms* y su *Contributor License Agreement*.
- **Originalidad:** se pueden usar librerías de terceros si la licencia lo permite y se citan.
- **Conducta:** manipular métricas de uso o enviar código malicioso supone descalificación. Las wallets financiadas por el equipo o recién creadas no cuentan como uso.
- **Testnet:** puede reiniciarse o caerse en cualquier momento. Hay que tener scripts para volver a desplegar rápido.
- **Equipos:** el premio se paga a una sola wallet y el reparto lo hace el equipo.

### 1.6 Recursos oficiales

- Docs: https://docs.gno.land
- Getting started: https://docs.gno.land/builders/getting-started
- Redes (chain IDs y RPC): https://docs.gno.land/resources/gnoland-networks
- Faucet de testnet: https://faucet.gno.land
- Desarrollo local con gnodev: https://docs.gno.land/resources/gnodev
- gnomcp (IA): https://mcp.gno.dev
- Wallet Adena: https://adena.app
- Explorador GnoScan: https://gnoscan.io
- Repo de Gno: https://github.com/gnolang/gno
- Awesome Gno: https://github.com/gnoverse/awesome-gno
- Discord (canal `#gnome-tavern-hackathon`): https://discord.gg/gnoland

---

## 2. Requisitos previos para arrancar

### 2.1 Personas y decisiones

- [ ] Equipo y roles: quién lleva el realm, quién el orquestador y quién el frontend.
- [ ] Wallet que cobra el premio (solo se paga a una). Su titular debe ser mayor de edad y no estar en un país sancionado, porque el KYC se pide al ganador.
- [ ] Quién vigila el orquestador durante la evaluación (18–21 dic).
- [ ] Nombre definitivo ("Tavern Royale" o "Tavern 21") y namespace.
- [ ] Licencia del repo (MIT o Apache-2.0), comprobando que es compatible con los packages de Gno que importemos.

### 2.2 Herramientas

| Herramienta | Estado en la máquina de desarrollo | Notas |
|---|---|---|
| git, gh, docker | ✅ Instalados | |
| Go | ❌ Falta | La versión que pida el `go.mod` de `gnolang/gno` |
| `gno`, `gnokey`, `gnodev` | ❌ Faltan | Se compilan desde el repo de Gno (confirmar el procedimiento en la doc de getting started) |
| Node.js + pnpm/npm | Por comprobar | Para el frontend |
| Extensión Adena | Por instalar | En el navegador de pruebas |
| OBS o similar | Por instalar | Para grabar el vídeo |

### 2.3 Cuentas y servicios

- [ ] Repo público en GitHub y CI (GitHub Actions) con `gno test` y los tests en Go.
- [ ] **VPS** pequeño (1 vCPU, 1 GB) para el orquestador, con Docker.
- [ ] Hosting estático para el frontend (GitHub Pages, Vercel o el propio VPS).
- [ ] Claves con `gnokey`: una cuenta **casa** (solo para el orquestador) y dos o tres cuentas de jugador de prueba.
- [ ] GNOT de testnet del faucet para todas ellas.

---

## 3. Qué presentamos de forma realista

### 3.1 Alcance por prioridad

| Prioridad | Pieza | Estado objetivo el día de envío |
|---|---|---|
| **P0 (imprescindible)** | Package `fairness` (compromisos, derivación de números, vectores de prueba) | Terminado y con tests |
| **P0** | **Realm `tavern`**: saldo de fichas + faucet, rondas de ruleta, apuestas, revelado, pagos, timeout, banca y `Render` | Terminado, desplegado y con tests |
| **P0** | **Orquestador** en VPS: abre y cierra rondas y revela semillas | Funcionando 24/7 contra la testnet |
| **P0** | **Frontend web** con Adena: mesa en vivo, apostar, historial, verificación en el navegador | Desplegado y enlazado |
| **P0** | README + vídeo + descripción | Terminado |
| **P1** | Página `/stats` (uniformidad de resultados) y script `verify` en Go | Terminado |
| **P2 (si sobra tiempo)** | Blackjack, más tipos de apuesta (caballo, transversal…), fichas como GRC20, el orquestador reparte GNOT para el gas | Opcional |
| **Fuera de alcance** | Mazo finito con compromiso Merkle, dinero real, mainnet | Ideas para después |

**Regla de decisión:** si el **12 de diciembre** la ruleta no es jugable de principio a fin desde el frontend en testnet, el blackjack queda descartado y todo el tiempo restante va a pulir, documentar y grabar. Una ruleta impecable puntúa más que dos juegos a medias.

### 3.2 Por qué este alcance encaja con la evaluación

- **Calidad técnica (40%):** el diseño de aleatoriedad y los tests son el núcleo del proyecto, no un añadido.
- **Atractivo (20%):** una mesa en vivo con cuenta atrás, varios jugadores y la "bola" girando, todo firmado con Adena.
- **Creatividad (20%):** un casino donde cualquiera puede auditar cada tirada, incluso desde el propio navegador.
- **Docs y demo (20%):** la verificación de una ronda se presta muy bien al vídeo.

### 3.3 Posicionamiento: demo técnica, no casa de apuestas

- Fichas **sin valor**: se obtienen gratis del faucet y no se pueden canjear por nada.
- Se dice de forma explícita en el README, en el frontend, en el `Render` y en el vídeo.
- Llevar esto a mainnet con dinero real implicaría regulación de juego en muchas jurisdicciones. No es asesoramiento legal: si algún día se plantea, hay que consultarlo con un abogado.

---

## 4. Arquitectura

La blockchain es el backend: guarda el estado, valida las apuestas, calcula los resultados y paga. **No hay un servidor de API.** El VPS solo aporta dos cosas que la cadena no puede tener: **un reloj** (una blockchain no hace nada si nadie le envía una transacción) y **un secreto** (todo el estado de un realm es público).

```
┌──────────────────────────────────────────────────────────────────┐
│                       Gno.land (testnet)                         │
│                                                                  │
│   p/<ns>/fairness   ← package puro: compromisos, derivar         │
│          ▲            números. Sin estado. Reutilizable.         │
│          │                                                       │
│   r/<ns>/tavern     ← fichas + faucet, rondas, apuestas,         │
│                       pagos, banca, timeouts, Render             │
└──────────────────────────────────────────────────────────────────┘
      ▲            ▲                              ▲
      │ txs        │ consultas RPC                │ txs: Advance(seed, commit)
      │ (Adena)    │ (solo lectura, sin gas)      │
┌─────┴────────────┴─────┐                 ┌──────┴───────────────┐
│  Frontend web estático │                 │  Orquestador (VPS)   │
│  (navegador + Adena)   │                 │  Go, Docker, alertas │
└────────────────────────┘                 └──────────────────────┘
      gnoweb también muestra el realm a través de Render()
```

| Componente | Tipo | Responsabilidad |
|---|---|---|
| `p/<ns>/fairness` | Package | Verificar un compromiso `sha256(seed) == commit` y derivar enteros uniformes. Sin estado. **Puede importarlo otro proyecto**, lo que suma para el criterio de "Adopción" del premio de retención. |
| `r/<ns>/tavern` | Realm | Saldo interno de fichas TAV y faucet con límite; rondas, apuestas, revelado, pagos, timeouts, banca y `Render`. |
| Orquestador | Programa Go en el VPS | Guarda el secreto, abre y cierra rondas, revela semillas, vigila la banca y deja alertas en el log. |
| Frontend | Web estática (TS) | Conectar Adena, mostrar la mesa en vivo, preparar y firmar apuestas, historial y verificación en el navegador. |

**Por qué un solo realm con saldo interno:** cobrar fichas GRC20 desde otro realm implica llamadas entre realms (approve + transferFrom), y es donde más tiempo se suele perder con la sintaxis actual de Gno. Con el saldo dentro del mismo realm, eso desaparece. Las fichas como GRC20 quedan como P2. **Se confirma el día 1** tras probar las llamadas entre realms (§15).

`<ns>` es la dirección de la cuenta de la casa (`g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje`): Gno solo admite, por ahora, namespaces por dirección (ver §15).

---

## 5. Aleatoriedad: el problema y la solución

> Esta sección es el corazón técnico del proyecto y lo que más se debe explicar en el README y el vídeo.

### 5.1 El problema

Una blockchain es **determinista**: todos los validadores ejecutan el mismo código y deben llegar al mismo resultado. Eso implica que:

- **No existe un `random()` seguro on-chain.** Cualquier generador con semilla fija es predecible.
- **Un realm no tiene acceso a internet.** No puede llamar a random.org ni a ninguna API: cada validador obtendría un resultado distinto. Un dato externo solo entra si alguien lo mete en una transacción (patrón oráculo).
- **Todo el estado de un realm es público.** No se puede guardar un secreto en el contrato.
- **Lo que depende solo de datos públicos se puede simular.** Si el resultado sale de datos que el jugador conoce al apostar (bloque, hora, hashes de las apuestas), puede probar variantes de su apuesta fuera de la cadena hasta dar con una ganadora.

### 5.2 Opciones consideradas

| Opción | Idea | Veredicto |
|---|---|---|
| A. Datos del bloque | `hash(altura, hora, jugador)` | ❌ Predecible y manipulable. |
| B. Hash de todas las apuestas | `seed = hash(apuesta_1 ‖ … ‖ apuesta_n)` | ❌ El último en apostar ve las demás y prueba variantes de la suya hasta ganar (~37 intentos para un pleno). |
| C. Commit-reveal entre jugadores | Cada uno envía `hash(semilla)` y la revela tras el cierre | ❌ Dos transacciones por tirada, y el último en revelar puede no hacerlo si pierde. Con varias cuentas, peor. |
| D. drand (faro público con firma BLS) | La apuesta se ata a una ronda futura de drand; cualquiera la trae y el realm verifica la firma | ⏸️ Ideal y sin casa de confianza, pero Gno **no tiene BLS12-381** (comprobado, §15). Vía futura: la red de drand sobre BN254 con `crypto/bn254`. |
| E. Ronda compartida con un único número para todos | `n = hash(semilla_casa ‖ hash(apuestas))` | ❌ La casa conoce su semilla; puede meter una apuesta con otra cuenta y probar variantes hasta que la bola caiga donde menos paga. |
| **F. Compromiso de la casa por ronda + número independiente por jugador** | La casa se compromete con `hash(S_r)` antes de abrir la ronda; cada jugador obtiene su propio número a partir de `S_r` y de su `clientSeed` | ✅ **Elegida.** Una sola transacción de la casa por ronda, solo necesita sha256 y ninguna apuesta afecta al número de otro jugador. |

### 5.3 Diseño elegido

**Antes de abrir la ronda `r` (en el orquestador):**

1. Deriva la semilla secreta de la ronda: `S_r = HMAC-SHA256(secreto_maestro, r)`.
2. Publica on-chain el compromiso `C_r = sha256(S_r)` al abrir la ronda, junto con la altura de cierre de apuestas.

**Durante la ronda:**

3. Cada jugador apuesta y envía su `clientSeed`, que **genera su navegador** (`crypto.getRandomValues`), se puede editar y la casa no conoce de antemano.

**Tras el cierre:**

4. El orquestador revela `S_r`. El realm comprueba `sha256(S_r) == C_r`.
5. Para cada jugador `p` de la ronda:

   ```
   h   = sha256( S_r ‖ uint64_be(r) ‖ address(p) ‖ clientSeed_p )   // clientSeed al final: codificación sin ambigüedad
   n_p = uint64_be(h[0:8]) mod 37
   ```

6. El realm paga a cada jugador según su `n_p`, y la ronda queda guardada con todos los datos para verificarla.

**Experiencia de usuario:** la mesa es compartida (cuenta atrás común, todos apuestan a la vez y todos ven girar la ruleta), pero cada jugador tiene **su propia bola**. En la interfaz se presenta como "tu tirada".

### 5.4 Por qué es justo

| Quién | Ataque | Por qué no funciona |
|---|---|---|
| **Casa** | Cambiar el resultado tras ver las apuestas | `S_r` quedó fijado con `C_r` antes de abrir la ronda. Otro valor no pasa la comprobación del hash. |
| **Casa** | Elegir `S_r` para que un jugador pierda | Cuando elige `S_r` no conoce la `clientSeed`, que el navegador del jugador genera después. |
| **Casa** | Meter apuestas propias para manipular a los demás | No sirve: el número de cada jugador depende solo de `S_r` y de **sus** datos. |
| **Casa** | No revelar si le va mal | Timeout (§5.5): cada jugador cobra su pago máximo. No revelar siempre le sale peor. |
| **Jugador** | Predecir su número | No conoce `S_r`; desde `C_r` no se puede obtener (sha256 no se invierte). |
| **Jugador** | Probar `clientSeed` hasta ganar | Sin `S_r`, todas las semillas son igual de buenas. |
| **Validadores** | Manipular el resultado | Pueden retrasar o censurar transacciones, pero no cambiar ningún número. |
| **Cualquiera** | Auditar | Con `C_r`, `S_r`, la dirección y la `clientSeed` se recalcula todo, también en el navegador. |

**Supuesto importante:** la `clientSeed` debe ser impredecible para la casa. Como el frontend lo servimos nosotros, el código es abierto, la semilla se muestra antes de firmar y el usuario puede cambiarla. Se explica en el README.

### 5.5 Reglas de seguridad del realm

1. **Compromiso antes de las apuestas.** No se puede apostar en una ronda sin `C_r` publicado.
2. **Cierre por altura de bloque, fijado por la primera apuesta.** La ronda espera abierta hasta que alguien apuesta. Esa apuesta fija `ClosesAt = altura + B`. Las apuestas posteriores al cierre se rechazan, y el revelado solo se acepta después del cierre. Así, una mesa vacía no cuesta nada a la casa: no cierra ninguna ronda y no hace falta ninguna transacción. La seguridad no cambia, porque la casa se comprometió antes de cualquier apuesta.
3. **Una apuesta por jugador y ronda.** Puede contener varias jugadas (por ejemplo, pleno al 17 y rojo), y todas se resuelven con el mismo `n_p`.
4. **Timeout con penalización para la casa.** Si `S_r` no se revela en `T` bloques tras el cierre, cada jugador puede llamar a `ClaimTimeout(r)` y cobra el **pago máximo** de su apuesta.
5. **Banca y exposición.** Antes de aceptar una apuesta, el realm comprueba que la banca cubre la suma de los pagos máximos pendientes. Si no, la rechaza. Hay límites mínimo y máximo por apuesta.
6. **Máximo de apuestas por ronda** (por ejemplo, 30), para que el revelado y el pago quepan en el gas de una transacción. Si hiciera falta más, se paga por lotes (§13).
7. **Sesgo del módulo.** Con 64 bits, `mod 37` tiene un sesgo del orden de 10⁻¹⁸, que es despreciable. Se documenta. Si se quiere sesgo exactamente cero, se puede usar muestreo por rechazo.

### 5.6 Verificación

- **En el frontend:** la página de cada ronda recalcula `sha256(S_r)` y el `n_p` de cada jugador con WebCrypto, en el navegador, sin fiarse del realm.
- **En gnoweb:** `/r/<ns>/tavern:round/123` muestra compromiso, semilla, jugadores, `clientSeed`, números y pagos.
- **Script `verify` en Go** en el repo, que reproduce cualquier ronda a partir de datos públicos.

### 5.7 Limitación honesta: depende del orquestador

- Si el VPS se cae, la mesa se para: no se abren rondas y las pendientes acaban en timeout. Eso es justo para los jugadores, pero cuesta banca. El orquestador es un punto único de **disponibilidad**, no de **honestidad**.
- La alternativa sin casa de confianza (drand verificado on-chain) queda como mejora futura si Gno soporta BLS12-381.

---

## 6. Ruleta

### 6.1 Reglas

- **Ruleta americana (decidido el 2 dic):** 38 casillas, 0 y **00**. Ventaja de la casa: 2/38 ≈ **5,26 %** en todas las apuestas. Internamente el 00 es el número 37 y el resultado es `n mod 38`.
- Si sale 0 o 00, se pierden todas las apuestas externas.
- **Toda la interfaz va en inglés** (web, `Render` y vídeo). Dirección visual elegida: **B · Salon Privé** (Art Déco nocturno: laca negra, oro champán, paño jade).

### 6.2 Tipos de apuesta

| Apuesta | Cubre | Pago | Prioridad |
|---|---|---|---|
| Pleno (*straight*), incluidos `0` y `00` (`straight:00:5`) | 1 número | 35:1 | P0 |
| Rojo / Negro | 18 números | 1:1 | P0 |
| Par / Impar | 18 números | 1:1 | P0 |
| Falta (1–18) / Pasa (19–36) | 18 números | 1:1 | P0 |
| Docena (1–12, 13–24, 25–36) | 12 números | 2:1 | P0 |
| Columna | 12 números | 2:1 | P0 |
| Caballo (*split*), incluidos 0-00, 0-1, 0-2, 00-2 y 00-3 (`split:17-20:5`) | 2 números | 17:1 | P0 ✅ |
| Cuadro (*corner*), por su número más bajo (`corner:16:5` = 16, 17, 19, 20) | 4 números | 8:1 | P0 ✅ |
| Transversal (*street*), por su primer número (`street:13:5` = 13, 14, 15) | 3 números | 11:1 | P0 ✅ |
| Seisena (*six line*), dos transversales (`line:13:5` = 13…18) | 6 números | 5:1 | P0 ✅ |

Las jugadas de una apuesta se codifican en un string sencillo, fácil de construir desde el frontend, desde `gnokey` y desde enlaces de gnoweb:

```
"straight:17:100,red:50,dozen:2:25"
```

**Pago máximo de una apuesta** = el máximo, sobre los 37 números posibles, del pago total. Se usa para la comprobación de exposición y para el pago por timeout.

### 6.3 Ciclo de una ronda

```
   altura h0              h0 + B                h0 + B + (pocos bloques)
      │  ── apuestas ──►  │  ── cierre ──►         │
  OpenRound(C_r)       ClosesAt              Advance(S_r, C_{r+1})
                                             = revela r y abre r+1
                                             en una sola transacción
```

- `B` = duración de la ventana de apuestas en bloques, contada desde la primera apuesta (`B = 12`, ~45 s).
- El orquestador encadena las rondas con `Advance`: revela la anterior y abre la siguiente. Así hay **una transacción de la casa por ronda**.

### 6.4 Estado (orientativo)

```go
// Pseudocódigo: la sintaxis exacta de Gno se ajusta al implementar (§15).

type Round struct {
    ID        uint64
    Commit    [32]byte          // C_r = sha256(S_r)
    OpenedAt  int64             // altura
    ClosesAt  int64             // altura
    Seed      []byte            // S_r, vacío hasta revelar
    Status    RoundStatus       // Open | Revealed | TimedOut
    Bets      []*Bet            // máx. MaxBetsPerRound
    Exposure  int64             // suma de MaxPayout
}

type Bet struct {
    Round       uint64
    Player      address
    ClientSeed  string
    Wagers      []Wager   // tipo, objetivo, cantidad
    Stake       int64
    MaxPayout   int64
    Result      int       // n_p, 0..36
    Payout      int64
    Status      BetStatus // Pending | Settled | TimedOut
}
```

Los saldos de fichas se guardan en un `avl.Tree` de dirección → saldo, en el mismo realm.

### 6.5 Funciones públicas

| Función | Quién | Qué hace |
|---|---|---|
| `Faucet()` | Jugador | Da fichas TAV, con límite por dirección y tiempo. |
| `PlaceBet(roundID, clientSeed, wagers)` | Jugador | Valida, descuenta fichas, comprueba exposición y registra la apuesta. |
| `Advance(seed, nextCommit)` | Solo la casa | Revela la ronda cerrada, verifica, calcula y paga; abre la siguiente. |
| `OpenRound(commit)` / `Reveal(roundID, seed)` | Solo la casa | Versiones sueltas de `Advance`, para arrancar o recuperar. |
| `ClaimTimeout(roundID)` | Jugador | Si pasaron `T` bloques sin revelar, cobra su `MaxPayout`. |
| `FundBank(amount)` / `WithdrawBank(amount)` | Solo la casa | Gestiona la banca, respetando la exposición pendiente. |
| Consultas (`GetRound`, `GetBalance`, `GetPlayerBets`…) | Frontend | Devuelven JSON y se leen por RPC sin gas. |
| `Render(path)` | gnoweb | Mesa, ronda actual, historial, estadísticas y verificación en Markdown. |

### 6.6 Render en gnoweb (interfaz secundaria)

- **`/`**: ronda actual con cuenta atrás en bloques, banca, últimas rondas y enlace al frontend.
- **`/player/<addr>`**: saldo e historial del jugador.
- **`/round/<id>`**: detalle y verificación paso a paso.
- **`/stats`**: frecuencia de cada número, con contadores que se actualizan al pagar (no se recorre el historial en `Render`).

---

## 7. Orquestador (VPS)

### 7.1 Qué hace

1. **Reloj de la mesa:** cuando una ronda llega a `ClosesAt`, envía `Advance(S_r, C_{r+1})`.
2. **Custodia del secreto:** `secreto_maestro` solo existe en el VPS (y en una copia de seguridad cifrada fuera de él).
3. **Banca:** si la banca baja de un umbral, la recarga con `FundBank`.
4. **Alertas:** escribe líneas `ALERT` en el log si no consigue revelar, si se queda sin GNOT para gas o si una ronda caduca. Sin servicios externos de mensajería.
5. **Opcional (P2):** WebSocket para que el frontend se actualice al instante, y reparto de un poco de GNOT para gas a jugadores nuevos (con límites, para que no se abuse).

### 7.2 Semillas deterministas

`S_r = HMAC-SHA256(secreto_maestro, r)`. Con esto **no hace falta guardar una semilla por ronda**: si el VPS se reinicia a mitad de una ronda, vuelve a calcular `S_r` y puede revelarla. Solo hay que proteger y respaldar `secreto_maestro`.

### 7.3 Arranque y recuperación

Al arrancar, el orquestador lee el estado del realm por RPC y continúa donde lo dejó:

- Si hay una ronda cerrada sin revelar → la revela.
- Si no hay ronda abierta → abre una.
- Todas las operaciones son idempotentes: repetir una transacción ya aplicada falla sin efecto.

### 7.4 Despliegue

- Programa Go en un contenedor Docker con `restart: always` (o servicio `systemd`).
- La clave de la casa está en el keybase de `gnokey` del VPS, **nunca en el repo**. La cuenta se usa solo para esto.
- Un endpoint RPC configurable para poder cambiar de nodo si la testnet tiene problemas.
- Logs con cada ronda: compromiso, revelado, número de apuestas y gas usado.

---

## 8. Frontend web

### 8.1 Stack

- Web estática en TypeScript (Vite + React o Svelte), alojada en GitHub Pages, Vercel o el propio VPS.
- **Adena** para conectar la wallet y firmar transacciones (`MsgCall` a las funciones del realm).
- **Cliente JS de Gno** para las consultas de solo lectura por RPC (estado de la ronda, saldo, historial).
- **WebCrypto** para generar la `clientSeed` y verificar rondas en el navegador.

Los nombres exactos de las APIs de Adena y del cliente JS se confirman el día 1 (§15).

### 8.2 Pantallas

| Pantalla | Contenido |
|---|---|
| **Mesa** | Tapete interactivo, cuenta atrás de la ronda, fichas, botón "Apostar" (firma con Adena), `clientSeed` visible y editable, animación de la bola con *tu* número al revelar. |
| **Mis apuestas** | Historial del jugador con el resultado y el enlace a la verificación. |
| **Verificar ronda** | Compromiso, semilla y comprobación de cada número calculados en el navegador, con ✅ o ❌. |
| **Estadísticas** | Distribución de números y RTP observado. |
| **Cómo empezar** | Instalar Adena, conseguir GNOT de testnet en el faucet oficial (para el gas) y pedir fichas TAV. |

### 8.3 Fricción para el usuario

Para jugar hacen falta Adena y GNOT de testnet para el gas. La pantalla "Cómo empezar" lo guía paso a paso y detecta qué le falta (no tiene Adena, no tiene GNOT, no tiene fichas).

---

## 9. Blackjack (P2)

Solo si el 12 de diciembre la ruleta está completa (§3.1).

### 9.1 Por qué necesita otro diseño de aleatoriedad

En la ruleta basta con revelar `S_r` al final. En el blackjack, el jugador decide (pedir o plantarse) **viendo cartas**. Si la casa revelara una sola semilla para la mano, el jugador podría calcular todas las cartas futuras y sabría si la siguiente le pasa de 21. Hace falta revelar **carta a carta**.

### 9.2 Diseño

- **Cadena de hashes por mano:** el orquestador genera `s_N`, calcula `s_{k-1} = sha256(s_k)` y se compromete con `s_0` antes de que empiece la mano. Cada carta revela el siguiente eslabón, y el realm comprueba `sha256(s_k) == s_{k-1}`.
- `carta_k = uint64(sha256(s_k ‖ clientSeed ‖ handID ‖ k)[0:8]) mod 52` (mazo infinito, con reemplazo).
- **Sin carta oculta (European No Hole Card):** el crupier recibe su segunda carta cuando el jugador se planta. Se planta en 17 suave (S17).
- Blackjack natural paga 3:2. Victoria normal 1:1. Empate devuelve la apuesta. Solo pedir y plantarse.
- La casa conoce las cartas futuras, pero no le sirve: el crupier sigue reglas fijas y no puede cambiar ni el orden ni los valores.
- **Timeouts:** si la casa no revela, el jugador cobra el máximo (2,5× o 2×). Si el jugador no decide, cualquiera puede llamar a `ForceStand`.
- El package `fairness` incluye la verificación de cadenas de hashes para reutilizarla aquí.

---

## 10. Tests y verificación

### 10.1 On-chain (Gno)

- **Tests unitarios** (`*_test.gno`, ejecutados con `gno test`):
  - `fairness`: verificar un compromiso, rechazar semillas falsas, derivación determinista, cadena de hashes (para el blackjack).
  - Ruleta: tabla de pagos para los 37 números y cada tipo de apuesta, cálculo de `MaxPayout`, exposición, cierre por altura, una apuesta por jugador, timeout, permisos (solo la casa revela y fondea), faucet.
- **Filetests** con escenarios completos: abrir ronda → varias apuestas → cierre → revelado → pagos; y ronda sin revelar → timeout.
- **Vectores de prueba compartidos:** el mismo fichero JSON de `(S_r, r, address, clientSeed) → n` se comprueba en Gno, en el orquestador (Go) y en el frontend (TS). Así se garantiza que los tres derivan exactamente lo mismo.

### 10.2 Off-chain

- Simulación de 1.000.000 de tiradas con la función de derivación para comprobar que la distribución es uniforme (prueba chi-cuadrado) y que el RTP coincide con el teórico (36/38 ≈ 94,7 %).
- Tests del orquestador: recuperación tras reinicio, idempotencia y derivación de semillas.
- Script `verify` en Go que reproduce cualquier ronda a partir de datos públicos.

### 10.3 Local con `gnodev`

- Entorno local con recarga en caliente para iterar sobre el realm, el `Render` y el frontend (apuntando al nodo local) antes de desplegar en testnet.

### 10.4 CI

- GitHub Actions: `gno test`, `go test` del orquestador y tests del frontend en cada push.

---

## 11. Entregables: README, vídeo y descripción

### 11.1 Estructura del README

1. Qué es (2 líneas) y aviso de fichas sin valor.
2. Enlaces: frontend, realm en gnoweb, GnoScan, vídeo.
3. Cómo jugar: Adena, GNOT de testnet del faucet, fichas TAV, apostar.
4. **Cómo funciona la aleatoriedad** (versión corta de §5 con diagrama y la tabla de ataques).
5. Cómo verificar una ronda (frontend, gnoweb y script).
6. Arquitectura y paths del package y del realm.
7. Desarrollo local: `gnodev`, tests y despliegue.
8. Cómo ejecutar el orquestador.
9. Limitaciones conocidas (dependencia del orquestador) y hoja de ruta (drand, blackjack, GRC20).
10. Licencia y créditos.

### 11.2 Guion del vídeo (2–3 min)

| Tiempo | Contenido |
|---|---|
| 0:00–0:15 | Qué es: un casino on-chain verificable en Gno.land, con fichas de demo. |
| 0:15–0:45 | El problema: no hay aleatoriedad ni internet en la cadena. La solución en un diagrama: compromiso de la casa + semilla del jugador. |
| 0:45–1:40 | Ruleta en vivo: conectar Adena, pedir fichas, apostar, cuenta atrás, revelado y pago. Dos jugadores en la misma ronda. |
| 1:40–2:10 | Verificación en el navegador y con el script. |
| 2:10–2:30 | Timeout: qué pasa si la casa no revela. |
| 2:30–3:00 | `Render` en gnoweb, tests, repo y próximos pasos. |

### 11.3 Descripción corta (borrador)

> **Tavern Royale** es un casino de demostración 100% on-chain en Gno.land. La ruleta europea corre en un realm de Gno y se juega desde una web con la wallet Adena. La aleatoriedad es verificable: la casa se compromete con su semilla antes de cada ronda y cada jugador aporta la suya, así que nadie puede predecir ni cambiar un resultado, y cualquiera puede auditar cada tirada desde el navegador. Se juega con fichas sin valor.

---

## 12. Calendario

Supone dedicación parcial diaria. El envío objetivo es el **16 de diciembre**, con el 17 como margen.

| Días | Fechas | Trabajo | Hito |
|---|---|---|---|
| 1 | 2–3 dic | Requisitos de §2. Toolchain de Gno, Adena, claves, faucet, namespace. Resolver §15. VPS preparado | Entorno listo, dudas resueltas |
| 2 | 4 dic | **Prueba de punta a punta:** realm de juguete en testnet + programa Go que le envía una tx desde el VPS + página mínima que conecta Adena, llama a una función y lee el estado | **Las tres piezas hablan entre sí** |
| 3 | 5–6 dic | Package `fairness` + vectores de prueba. Realm `tavern`: saldo, faucet, rondas, apuestas, `Advance`, pagos, timeout, exposición. Tests | Ruleta completa en local (`gnodev`) |
| 4 | 7–8 dic | Orquestador: bucle de rondas, semillas HMAC, recuperación, alertas. Despliegue en testnet + VPS | **Ruleta girando sola en testnet** |
| 5 | 9–11 dic | Frontend: conexión, mesa, apuestas, cuenta atrás, resultado, historial, verificación en el navegador | **Ruleta jugable desde la web** |
| — | **12 dic** | **Punto de decisión:** ¿blackjack sí o no? (por defecto, no) | |
| 6 | 12–13 dic | `Render` pulido, `/stats`, script `verify`, pulido del frontend y de "Cómo empezar" (o blackjack si va sobrado) | |
| 7 | 14–15 dic | README, grabación del vídeo y descripción. Pruebas con gente de fuera del equipo | |
| 8 | 16 dic | Desplegar la versión final **inmutable** en `r/<ns>/tavern/v1` (sin `private`), apuntar web y croupier a ella, revisión final y **envío** | ✅ Enviado |
| — | 17 dic | Margen para imprevistos (testnet caída, reinicio, etc.) | Cierre: 18 dic 02:00 (Madrid) |
| — | 18–21 dic | Orquestador activo, banca con fondos y alertas vigiladas durante la evaluación | |

---

## 13. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La API de Gno ha cambiado respecto a lo que conocemos | Retraso al empezar | Verificar todo lo de §15 el primer día y hacer la prueba de punta a punta el día 2. |
| Integración con Adena o el cliente JS más difícil de lo previsto | Frontend retrasado | Probarla el día 2. Como plan B, el `Render` de gnoweb ya permite jugar. |
| La testnet se reinicia o cae | Despliegue perdido justo antes de la evaluación | Scripts de despliegue reproducibles; el orquestador recupera el estado solo; enviar con margen. |
| El VPS o el orquestador se caen durante la evaluación | Mesa parada y pagos por timeout | Docker con reinicio, alertas, `T` generoso, banca con fondos de sobra y alguien de guardia. |
| Se filtra la clave de la casa o `secreto_maestro` | Se pueden predecir resultados | Cuenta dedicada, secreto fuera del repo, permisos 600, copia cifrada. Si se filtra, se rota y se redespliega. |
| Límite de gas al pagar muchas apuestas en `Advance` | Transacciones fallidas | Medir el gas pronto, limitar las apuestas por ronda y, si hace falta, pagar por lotes (`Settle(r, desde, hasta)`). |
| El orquestador se queda sin GNOT para gas | Mesa parada | Alerta por saldo bajo y reserva de GNOT de testnet. |
| Fricción para los nuevos usuarios (Adena + GNOT) | Peor atractivo | Pantalla "Cómo empezar" guiada; reparto de GNOT para gas como P2. |
| Que el jurado vea el proyecto como "juego de apuestas" | Peor impresión | Posicionarlo como demo de aleatoriedad verificable, con fichas sin valor y bien explicado. |
| Nombre con "Gno" | Descalificación | Ya resuelto: "Tavern Royale". |

---

## 14. Después del hackatón: Builder Retention Prize

Si ganamos, el bono de retención exige desplegar en **mainnet** y cumplir métricas a los 3 y 6 meses:

| Criterio | Mes 3 | Mes 6 |
|---|---|---|
| Sigue activo en mainnet | Sí | Sí |
| Desarrollo activo | ≥1 release o despliegue en mainnet al mes | Igual |
| Formulario de control | Enlace, demo y métricas de uso | Igual |
| Direcciones únicas | 50 | 100 |
| Transacciones a nuestros realms | 500 | 1.500 |
| Direcciones activas al mes | 20 | 50 |
| Adopción | Al menos otro proyecto lo importa o usa | Igual |
| Comunidad (X / Telegram / Discord) | 200 | 500 |
| Actualizaciones públicas | ≥2 al mes | Igual |

**Cómo encaja este proyecto:**

- **Adopción:** el package `fairness` sirve a cualquier juego o sorteo en Gno. Hay que documentarlo bien para que otros lo importen.
- **Uso:** los juegos generan muchas transacciones por usuario de forma natural, y el frontend baja la barrera de entrada.
- **Coste continuo:** el VPS y el gas del orquestador en mainnet.
- **Mainnet sin apuestas reales:** las fichas deberían seguir sin valor ni canje (torneos, rankings y logros). Mover el proyecto a GNOT real lo convertiría en juego con dinero, con la regulación que eso implica. No es asesoramiento legal.
- No sirven wallets del equipo ni recién creadas para inflar métricas.

---

## 15. Pendiente de verificar en la documentación de Gno

No lo doy por hecho de memoria. Hay que comprobarlo el primer día en https://docs.gno.land y con `gnodev`:

> Verificado el 2 dic con la doc y el código del tag `v1.8.0` (commit `fc79041f4`, el mismo que ejecuta Onyx).

**Realm y lenguaje**
- [x] **Sintaxis de realms (interrealm v2):** las funciones invocables por `MsgCall` deben ser *crossing*: `func PlaceBet(cur realm, ...)`. Las que no lo son no se pueden llamar desde una transacción. Para llamar a otro realm: `otro.Fn(cross(cur), ...)`. `cur.Previous()` da quién llama. En `init()`, `unsafe.PreviousRealm()` es quien despliega: hay que guardarlo ahí si queremos usarlo como admin. Doc: `docs/resources/gno-interrealm-v2.md`. → Refuerza la decisión del saldo interno en un único realm (§4).
- [x] **Paquetes de entorno:** `chain/runtime` → `ChainHeight()`, `ChainID()`, `AssertOriginCall()`. `chain/runtime/unsafe` → `OriginCaller()`, `CurrentRealm()`, `PreviousRealm()`, `OriginSend()`. `chain` → `Emit()`, `Coins`. `chain/banker` para mover GNOT. `time.Now()` existe. Ya no se usa `std`.
- [x] **`crypto/sha256`**: `sha256.Sum256(data []byte) [32]byte`.
- [x] **`avl.Tree`**: en `gno.land/p/nt/avl`.
- [x] **Eventos:** `chain.Emit(tipo, k1, v1, ...)` los guarda en los resultados del bloque, pero **el RPC no tiene suscripción a eventos**: el orquestador y el frontend tendrán que **consultar el estado periódicamente** (o montar un indexador). Funciones de consulta + `vm/qeval_json` es lo más sencillo.
- [x] **Enlaces de transacción desde `Render`:** package `gno.land/p/moul/txlink`, que genera enlaces `$help&func=PlaceBet&arg=...` según el estándar **GnoConnect** (que Adena y gnoweb entienden). Pendiente: qué extensiones de Markdown soporta gnoweb.
- [x] **Hash de bloque y BLS12-381:** **no existen** en la stdlib. La opción drand tal cual (§5.2 D) no es viable. Sí hay `crypto/bn254` (`PairingCheck`); drand tiene una red sobre BN254 pensada para EVM, así que podría ser una vía futura (sin comprobar).
- [x] **Medido en local (`tavern_ping`):** un `Ping` (guardar dirección + mensaje corto) gasta ~2,45M de gas y 130 bytes de almacenamiento: 5.000 ugnot de gas + 13.000 ugnot de depósito ≈ **0,018 GNOT por transacción**. El precio de gas en Onyx es 1 ugnot por cada 1.000 de gas.
- [x] **Medido en local (`tavern`):** el primer `Faucet` de un jugador gasta ~4,7M de gas y crea ~2 KB de estado (≈ **0,2 GNOT** de depósito, porque crea el `Player` y el nodo del árbol). Derivar un número con `fairness.Derive` cuesta ~70k de gas, así que revelar 30 apuestas añade ~2M. Para probar rondas en gnodev hace falta `-empty-blocks`; si no, la altura solo avanza con cada transacción.
- [x] **Medido en local con el orquestador (2 dic):**
  - `Advance` cuesta ~10M de gas sin apuestas y ~14M con una (≈ 0,015–0,02 GNOT de comisión).
  - Cada ronda nueva bloquea ~3,3 KB (≈ 0,33 GNOT) de depósito, y cada apuesta ~1,7 KB (≈ 0,17 GNOT, que paga el jugador).
  - Al podar rondas antiguas (`MaxStoredRounds = 100`) el depósito vuelve a la casa: en régimen estable, la casa recupera ~0,16 GNOT netos por ronda. El coste inicial es de ~33 GNOT bloqueados en las primeras 100 rondas.
  - Con la mesa vacía, el coste es **cero**, porque las rondas solo cierran tras la primera apuesta.
  - Guardar hashes como `string` en vez de `[32]byte` apenas ahorra: casi todo el coste es la sobrecarga por objeto persistido.
  - El keybase de `gnokey` no admite dos procesos a la vez. Si se usa `gnokey` con la misma carpeta mientras corre el orquestador, alguna transacción falla con `resource temporarily unavailable`, y el orquestador la reintenta.
- [x] **Depósito de almacenamiento (nuevo, importante):** guardar datos en un realm bloquea GNOT de quien firma la transacción, a **100 ugnot por byte** (borrar datos lo devuelve). Cada apuesta cuesta al jugador un pequeño depósito, y las rondas al orquestador. → Diseño: guardar lo mínimo por apuesta y **podar rondas antiguas** (dejando un resumen o los últimos N). Por defecto, el tope de depósito por mensaje es de 1 MB de estado; se sube con `-max-deposit`.

**Red**
- [x] **Redespliegues:** un package publicado no se puede cambiar. Un realm marcado `private = true` en `gnomod.toml` sí se puede volver a subir encima (no se puede importar, pero nadie importa `tavern`). Plan: `r/<ns>/tavern` privado durante el desarrollo, y la versión final inmutable en `r/<ns>/tavern/v1`, para que la casa no pueda cambiar el código a mitad de partida. Como cada despliegue reinicia los IDs de ronda, el croupier deriva las semillas de `(ruta del realm, epoch = altura de despliegue, ronda)` y nunca repite una semilla ya revelada.
- [x] **Namespace:** solo hay namespaces por dirección; los de nombre de usuario aún no existen. No hace falta registrar nada. Paths: `gno.land/p/<dirección>/fairness` y `gno.land/r/<dirección>/tavern`, desplegados con la cuenta de la casa (`g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje`).
- [x] **Chain ID y RPC** de la testnet actual: **Onyx / Test17**, chain ID `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443` (o `https://rpc.latest.testnets.gno.land:443`, que siempre apunta a la testnet vigente). Tiene faucet. Ejecuta el código de mainnet, ahora la versión **`v1.8.0-rc.1`**: la toolchain local debe compilarse desde ese tag, no desde `master`. (Mainnet `gnoland-1` existe desde el 12 sep 2026, sin faucet.)
- [x] **Tiempo de bloque** de la testnet: unos **3,6 s** (449.400 bloques entre el 29 oct y el 17 nov según `UPGRADES.md` de Onyx). Ventana de apuestas de ~45 s ≈ `B = 12` bloques. Hay que confirmarlo midiendo.
- [ ] **Límites de gas** por transacción y coste de sha256 y de los bucles de pago (fija el máximo de apuestas por ronda).

**Clientes**
- [x] **Orquestador:** `gnoclient` (cliente Go oficial, en `gno.land/pkg/gnoclient` del repo de Gno) para firmar y enviar `MsgCall`.
- [x] **Frontend:** no hace falta ninguna librería. Las consultas son `fetch` a JSON-RPC `abci_query` con `vm/qeval` (el RPC de Onyx permite CORS). Para firmar, `window.adena`: `AddEstablish`, `SwitchNetwork`/`AddNetwork`, `GetAccount` y `DoContract` con un mensaje `/vm.m_call`, sin indicar gas (lo estima Adena). **Probado en Onyx el 2 dic** (`web/ping`). `DoContract` no siempre devuelve la altura del bloque, y el hash llega en hexadecimal.

> ✅ **Blackjack (Twenty-One) implementado el 2 dic** en el mismo realm `tavern`: pool de cadenas pre-comprometidas (`CommitChains`), reparto de 3 cartas en una transacción, pedir/plantarse/doblar, crupier que se planta en todos los 17, natural 3:2, timeouts para la casa (pago máximo) y para el jugador (`ForceStand`). El croupier rellena el pool hasta 8 cadenas y revela con una sola consulta por ciclo (`CroupierJSON`). Probado de punta a punta en gnodev; desplegar el realm cuesta ~78,5M de gas.
>
> ✅ **Hito del día 4 cumplido el 2 dic:** `fairness` y `tavern` (privado, epoch 1576146) desplegados en Onyx; el croupier corre como servicio systemd y reveló la ronda 1 (apuesta `red:20`, número 33, verificado también de forma independiente en Python).
>
> ✅ **Hito del día 2 cumplido el 2 dic:** `tavern_ping` desplegado en Onyx; el orquestador Go firma `HouseTick`, la web firma `Ping` con Adena y lee el estado, y gnoweb lo muestra.
