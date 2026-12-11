# Arquitectura del Sistema AIDLC (AI-Driven Lifecycle) — v1.0

## 1. Visión General, Principios y Glosario

### 1.1. Filosofía: Separación Fábrica vs. Producto y Convención `${PROJECT}`

El sistema separa de forma estricta la **Fábrica** (andamiaje de agentes, *skills*, *playbooks*, scripts y servidores MCP) de los **Productos** (proyectos desarrollados). Cada producto se gestiona como un **Monorepo independiente** para garantizar *commits* atómicos entre contratos, backend, frontend, pruebas y memoria evolutiva.

> **Convención Canónica de Rutas:** Todas las configuraciones MCP, *playbooks* y definiciones de agentes usan la variable `${PROJECT}` resuelta como `.projects/<nombre-proyecto>`. Las pruebas transversales viven en `${PROJECT}/tests/api/` y `${PROJECT}/tests/e2e/`; las pruebas unitarias residen en `${PROJECT}/frontend/tests/unit/` y `${PROJECT}/backend/tests/unit/`.

### 1.2. Principios Transversales de Calidad

Estas reglas garantizan compatibilidad tanto en configuraciones multimodelo como de modelo único:

1. **Atomicidad estricta en `issue-planner`:** Cada `${PROJECT}/.backlog/issue-{hash}.md` se acota a un máximo de 1–2 *endpoints* o 1 vista funcional. Esto mantiene ligera la ventana de contexto de los agentes *Tier 2* y minimiza rebotes en QA.
2. **Checklists cerrados en *Tier 1*:** Las revisiones de `spec-auditor` (`architect`) y `owasp-security-auditor` (`qa_security`) operan sobre listas de verificación binarias (`[x]` / `[ ]`) punto por punto, nunca sobre instrucciones abiertas.
3. **Verificación determinista:** Ningún agente certifica código o seguridad leyendo solo texto. Toda entrega debe respaldarse con la salida real de ejecutables (compiladores, linters, suites `vitest`/`jest`/`playwright` y escáneres estáticos como `npm audit`, `pip-audit` o Semgrep).

### 1.3. Glosario Canónico

| Término | Definición |
| :--- | :--- |
| **Fábrica** | Repositorio `aidlc-root/` con la constitución, mapeo `tiers.yaml`, agentes, *skills*, *playbooks*, scripts y servidores MCP. |
| **Producto** | Monorepo aislado de un proyecto en `${PROJECT}` (`.projects/<nombre-proyecto>`). |
| **Fase 0 / Bootstrap** | Flujo previo al backlog (`project-kickoff` u `onboard-existing-project`) fuera de la máquina de estados de *issues*. |
| **Etapa** | Cada uno de los 7 pasos secuenciales del ciclo de vida de una *issue*. |
| **Gate** | Checkpoint de control (Gate 1, Gate 2 BE/FE, Gate 3) que autoriza el avance de una *issue*. |
| **Circuit Breaker de Calidad** | Estado `Blocked_Circuit_Breaker`, disparado tras `2/2` fallos en una etapa QA o por hallazgo crítico de `qa_security`. |
| **Circuit Breaker Técnico** | Estado `Paused_System_Error`, disparado al alcanzar `system_retries: 3/3` por fallos de API/infra o tope de *tool calls*. |
| **Tag de Certificación** | Etiqueta Git inmutable `certified/issue-{hash}` sobre el commit final de `scribe`, validada por `devops` antes del merge. |

---

## 2. Ciclo de Vida, Máquina de Estados y Gobernanza

### 2.1. Fase 0: Arranque de Proyectos (`project-bootstrap`)

Antes de crear *issues* atómicas en el backlog, `architect` ejecuta una **Fase 0** fuera de la máquina de estados:

* **Proyectos nuevos (*greenfield* — `project-kickoff`):** `architect` conduce la entrevista de descubrimiento, define el stack, crea `specs/db-schema.md` y `specs/api-contracts.md`, inicializa `memory/index.md` con el catálogo cerrado de dominios del proyecto y `.backlog/`, coordina con `ux_ui_designer` la creación de `specs/tokens.css` y delega a `devops` (`action_type: INIT_PROJECT_INFRA`) la inicialización del monorepo Git, carpetas base, `.gitignore`, `.aiignore` y `.env.example`.
* **Proyectos existentes (*brownfield* — `onboard-existing-project`):** `architect` analiza el repositorio con `repo-analyzer`, reconstruye `specs/api-contracts.md` y `specs/db-schema.md`, inicializa `.backlog/` y `memory/index.md`, y delega a `devops` (`INIT_PROJECT_INFRA`) el acomodo estructural bajo `${PROJECT}/backend/` (sin editar código fuente en `*/src/**`).
* **Boilerplates de código:** La creación del código inicial en `backend/src/` y `frontend/src/` no la ejecuta `devops`; se agenda como la primera *issue* atómica para `backend_dev` y `frontend_dev`.

### 2.2. Pipeline Secuencial de 7 Etapas y Atajos por `scope`

Para eliminar condiciones de carrera entre capas y evitar construir interfaces sobre APIs no verificadas, toda *issue* atraviesa un pipeline secuencial determinista de **7 etapas** protegido por **3 Gates**, culminando en `Deployed_Dev`:

```
┌───────────────────┐  GATE 1     ┌──────────────────┐  GATE 2 (BE)     ┌──────────────────┐
│ 1. Spec/Plan + UX │ ───(Plan)──>│ 2. Build Backend │ ────(Código)────>│ 3. QA Backend    │
│ (Plan + HTML/CSS) │             │ (BE_In_Progress) │  (Solo Guided)   │ (Auto+Sec+Regr)  │
└─────────▲─────────┘             └────────▲─────────┘                  └────────┬─────────┘
          │                                │ (Fallo QA BE: máx. 2)               │
          │                                └─────────────────────────────────────┤ (BE OK)
          │ (Circuit Breaker 2/2                                                 ▼
          │  o Cambio de Contrato)        ┌──────────────────┐  GATE 2 (FE)     ┌──────────────────┐
          ├───────────────────────────────┤ 4. Build Frontend│ ────(Código)────>│ 5. QA Frontend   │
          │                               │ (FE_In_Progress) │  (Solo Guided)   │(Auto+Man+Sec+Reg)│
          │                               └────────▲─────────┘                  └────────┬─────────┘
          │                                        │ (Fallo QA FE: máx. 2)               │
          └────────────────────────────────────────┴─────────────────────────────────────┤ (FE OK)
                                                                                         ▼
┌───────────────────┐  GATE 3     ┌────────────────────────────────────────────────────────┐
│ 7. Deploy a Dev   │ <──(Acta)───│ 6. Evidencias (Scribe: Buildlog + Limpieza Mockup)     │
│  (Deployed_Dev)   │             └────────────────────────────────────────────────────────┘
└─────────┬─────────┘
          │  Promoción / Upgrade Manual en Plataforma (ej. Vercel/Render/Railway)
          ▼
     [ PROD ]  (Fuera del alcance automático de los agentes IA)

     [Paused_System_Error] <-- Transversal desde cualquier estado si system_retries == 3/3
```
Referencia: [Organization Chart Tier](./aidlc_v1_section_4_1_organization_chart_tier_matrix.html)

**Atajos por alcance (`scope`):**
* `scope: fullstack`: Ejecuta el ciclo completo ($1 \rightarrow 2 \rightarrow 3 \rightarrow 4 \rightarrow 5 \rightarrow 6 \rightarrow 7$).
* `scope: backend_only`: Tras aprobar `BE_In_QA` (Etapa 3), salta directo a `scribe` (Etapa 6).
* `scope: frontend_only`: Tras aprobar Gate 1 (Etapa 1), salta directo a `FE_In_Progress` (Etapa 4). Ideal para añadir interfaz sobre una API ya certificada.

### 2.3. Modos de Gobernanza (`Turbo`, `Normal`, `Guided`) y Reglas de Gates

Cada *issue* registra su modo en el frontmatter YAML (`governance: Normal` por defecto):

| Modo | Gate 1: Plan + Mockup | Gate 2: Código (`BE_Gate2` / `FE_Gate2`) | Gate 3: Evidencias (Acta QA + Buildlog) | Uso ideal |
| :--- | :--- | :--- | :--- | :--- |
| **Turbo** | Auto *(Humano si `requires_human_gate1 == true`)* | Auto | Auto | Tareas triviales, estilos, ajustes menores. |
| **Normal (Default)** | **Humano (PO)** | Auto | **Humano (PO)** | *Features* estándar y lógica de negocio. |
| **Guided** | **Humano (PO)** | **Humano (PO)** *(Solo entrega inicial por capa)* | **Humano (PO)** | Migraciones de BD, seguridad, pagos o *core*. |

**Reglas operativas de ejecución:**

1. **Bloqueo por dependencias (`depends_on`):** Ninguna *issue* puede transicionar a `BE_In_Progress` ni a `FE_In_Progress` si alguna *issue* padre listada en `depends_on` no está en `Deployed_Dev`. `aidlc-state` bloquea el despacho programáticamente.
2. **Gate 1 (Planificación y Diseño):** Controlado por `architect`. Tras redactar el plan y contratos en `specs/`, delega a `ux_ui_designer` la actualización de `tokens.css` (si aplica) y el mockup `specs/mockups/issue-{hash}.html` para tareas `fullstack` o `frontend_only`. Luego cambia a `Gate1_Pending`.
3. **Etapas 2 y 3 (Backend):** Durante `BE_In_Progress`, `specs/` queda en solo lectura (`RO`). `backend_dev` implementa código, migraciones y pruebas unitarias base, commitea en `feat/issue-{hash}` acotado a `backend/**` y pasa a `BE_Gate2_Pending` (si `Guided` y `gate2_approved.be == false`) o a `BE_In_QA`. En `BE_In_QA`, `qa_lead` levanta el entorno con `qa-env-up.sh` y ejecuta el embudo Backend.
4. **Etapas 4 y 5 (Frontend):** Durante `FE_In_Progress`, `frontend_dev` consume `tokens.css`, el mockup de Gate 1 y la API real certificada en `BE_In_QA`. Si detecta un vacío o incompatibilidad en la API, deja su avance limpio o commiteado en `feat/issue-{hash}` y devuelve la *issue* a `Draft` con `REQUEST_CONTRACT_CHANGE`. Al terminar, commitea acotado a `frontend/**` y pasa a `FE_Gate2_Pending` (si `Guided` y `gate2_approved.fe == false`) o a `FE_In_QA`.
5. **Gate 3 (Evidencias, Memoria y Limpieza):** Al aprobarse la última etapa de QA (`BE_In_QA` en `backend_only`, o `FE_In_QA` en `fullstack`/`frontend_only`), `qa_lead` invoca a `scribe` (**siempre, incluso en `Turbo`**) para generar el *buildlog*, actualizar `memory/index.md`, sincronizar contratos y eliminar el mockup efímero. Después, la *issue* pasa a `Gate3_Pending` (`Normal`/`Guided`) o directo a `Ready_for_Dev` (`Turbo`).

### 2.4. Máquina de Estados, Transiciones Permitidas y Rechazos Humanos (CLI del PO)

Cada definición de rol en `aidlc-root/agents/<id>.yaml` declara su **Precondición** y **Postcondición**, respaldadas por `aidlc-root/AGENTS.md`. El servidor MCP `aidlc-state` es el único autorizado para mutar estados.

El `product_owner` humano no usa `agents/<id>.yaml`; ejecuta aprobaciones y rechazos mediante la interfaz CLI dedicada de `aidlc-state`:
* `aidlc-state approve <issue-id>`
* `aidlc-state reject <issue-id> --target <estado> --reason "<motivo>"`

| Estado Actual | Evento / Acción Disparadora | Estado Siguiente | Responsable Autorizado |
| :--- | :--- | :--- | :--- |
| `Draft` | Plan técnico, contratos, `scope`, `depends_on` y mockup listos | `Gate1_Pending` | `architect` |
| `Gate1_Pending` | Aprobación Gate 1 + `depends_on` en `Deployed_Dev` (`fullstack` / `backend_only`) | `BE_In_Progress` | `product_owner` *(o `architect` en `Turbo` si `requires_human_gate1 == false`)* |
| `Gate1_Pending` | Aprobación Gate 1 + `depends_on` en `Deployed_Dev` (`frontend_only`) | `FE_In_Progress` | `product_owner` *(o `architect` en `Turbo` si `requires_human_gate1 == false`)* |
| `Gate1_Pending` | Rechazo humano de plan, contratos o mockup | `Draft` | `product_owner` *(CLI `reject`)* |
| `BE_In_Progress` | `backend_dev` requiere cambiar contrato congelado (`REQUEST_CONTRACT_CHANGE`) | `Draft` | `backend_dev` *(marca `requires_human_gate1: true`)* |
| `BE_In_Progress` | Código y unit tests base listos (`Guided` y `gate2_approved.be == false`) | `BE_Gate2_Pending` | `backend_dev` |
| `BE_In_Progress` | Código y unit tests base listos (`Normal`/`Turbo`, o `gate2_approved.be == true`) | `BE_In_QA` | `backend_dev` |
| `BE_Gate2_Pending` | Aprobación humana de código BE (`gate2_approved.be = true`) | `BE_In_QA` | `product_owner` *(CLI `approve`)* |
| `BE_Gate2_Pending` | Rechazo humano de código BE | `BE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `BE_In_QA` | Fallo QA BE con `be_qa_attempts < 2/2` | `BE_In_Progress` | `qa_lead` |
| `BE_In_QA` | Fallo QA BE en `2/2`, o Riesgo Alto / parche de seguridad $> 10$ archivos o $> 200$ líneas | `Blocked_Circuit_Breaker` | `qa_lead` |
| `BE_In_QA` | Filtros QA BE aprobados (`scope: fullstack`) | `FE_In_Progress` | `qa_lead` |
| `BE_In_QA` | Filtros QA BE aprobados (`scope: backend_only`) + `scribe` + tag (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` |
| `BE_In_QA` | Filtros QA BE aprobados (`scope: backend_only`) + `scribe` + tag (`Turbo`) | `Ready_for_Dev` | `qa_lead` |
| `FE_In_Progress` | `frontend_dev` detecta vacío o incompatible en API (`REQUEST_CONTRACT_CHANGE`) | `Draft` | `frontend_dev` *(marca `requires_human_gate1: true`)* |
| `FE_In_Progress` | Código y unit tests base listos (`Guided` y `gate2_approved.fe == false`) | `FE_Gate2_Pending` | `frontend_dev` |
| `FE_In_Progress` | Código y unit tests base listos (`Normal`/`Turbo`, o `gate2_approved.fe == true`) | `FE_In_QA` | `frontend_dev` |
| `FE_Gate2_Pending` | Aprobación humana de código FE (`gate2_approved.fe = true`) | `FE_In_QA` | `product_owner` *(CLI `approve`)* |
| `FE_Gate2_Pending` | Rechazo humano de código FE | `FE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `FE_In_QA` | Fallo QA FE con `fe_qa_attempts < 2/2` | `FE_In_Progress` | `qa_lead` |
| `FE_In_QA` | Fallo QA FE en `2/2`, o Riesgo Alto / parche de seguridad $> 10$ archivos o $> 200$ líneas | `Blocked_Circuit_Breaker` | `qa_lead` |
| `FE_In_QA` | Filtros QA FE aprobados + `scribe` + tag (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` |
| `FE_In_QA` | Filtros QA FE aprobados + `scribe` + tag (`Turbo`) | `Ready_for_Dev` | `qa_lead` |
| `Blocked_Circuit_Breaker` | `architect` inicia rediseño (`requires_human_gate1: true`, contadores QA a `0/2`) | `Draft` | `architect` |
| `Gate3_Pending` | Aprobación humana de Acta QA y Buildlog | `Ready_for_Dev` | `product_owner` *(CLI `approve`)* |
| `Gate3_Pending` | Rechazo humano por defecto técnico en capa (invalida tag) | `BE_In_Progress` / `FE_In_Progress` | `product_owner` *(CLI `reject`)* |
| `Gate3_Pending` | Rechazo humano por defecto de diseño/contrato (`requires_human_gate1: true`) | `Draft` | `product_owner` *(CLI `reject`)* |
| `Ready_for_Dev` | Validación de tag `certified/issue-{hash}`, merge a `dev`, paridad `.env.example` y deploy a `Dev` | `Deployed_Dev` | `devops` |
| *Cualquier Estado Activo* | Fallo técnico de API/infra o tope de 15 *tool calls* alcanza `system_retries: 3/3` | `Paused_System_Error` | *Runtime / `aidlc-state`* |
| `Paused_System_Error` | Intervención humana (`system_retries` vuelve a `0/3`, restaura `previous_status`) | *`previous_status`* | `product_owner` *(CLI `approve`)* |

### 2.5. Circuit Breakers (Calidad vs. Técnico) y Certificación de Entrega

* **Circuit Breaker de Calidad (`Blocked_Circuit_Breaker`):** Se dispara cuando una etapa QA (`BE_In_QA` o `FE_In_QA`) acumula `2/2` fallos (sin importar qué subagente falló) o cuando `qa_security` reporta Riesgo Alto o un parche que excede $> 10$ archivos o $> 200$ líneas. `architect` transiciona la *issue* a `Draft` con `requires_human_gate1: true`, documenta la sección `Resolución de Bloqueo QA` en `issue-{hash}.md`, rediseña contratos/mockup (con `ux_ui_designer` si aplica) y envía a `Gate1_Pending` para aprobación humana obligatoria (anulando `Turbo`).
* **Circuit Breaker Técnico (`Paused_System_Error`):** Si un agente sufre errores repetidos de infraestructura, timeouts de API LLM, límites de ventana de contexto o alcanza el límite de 15 *tool calls* sin avanzar de estado, `aidlc-state` guarda `previous_status`, incrementa `system_retries` y, al llegar a `3/3`, pausa la *issue* y notifica al Product Owner.
* **Certificación de Entrega (`certified/issue-{hash}`):** Al aprobarse la fase final de QA y finalizar el commit documental de `scribe`, el hook de `aidlc-state`/`git-scoped` crea el tag Git inmutable `certified/issue-{hash}` sobre ese commit. En `Ready_for_Dev`, `devops` verifica que `certified/issue-{hash}` sea ancestro de `HEAD` y que `git diff --name-only certified/issue-{hash}..HEAD` no contenga ningún archivo fuera de `.backlog/`.

---

## 3. Estructura de Carpetas, Git y Artefactos del Sistema

### 3.1. Árbol de Directorios (Fábrica `aidlc-root/` y Producto `${PROJECT}/`)

```
aidlc-root/                             <-- [Git 1: La Fábrica AIDLC]
├── AGENTS.md                           <-- Constitución global: máquina de estados y reglas base
├── tiers.yaml                          <-- Mapeo centralizado de Tiers, modelos (primary/fallback) y thinking_level
├── .mcp.json                           <-- Catálogo técnico de servidores MCP disponibles
├── .gitignore                          <-- Ignora /.projects y archivos .env
├── .aiignore                           <-- Bloquea lectura/escritura de .env a los agentes
├── mcp-servers/                        <-- Servidores MCP locales de la Fábrica
│   ├── aidlc-state/                    <-- Control de estado, handoffs, CLI del PO y notificaciones
│   ├── filesystem-scoped/              <-- Acceso a archivos filtrado por rol y estado
│   ├── shell-runner/                   <-- Ejecución de comandos con saneamiento de entorno
│   ├── git-scoped/                     <-- Operaciones Git acotadas por rol y hooks de rama/tag
│   └── codegraph/                      <-- Análisis de impacto de dependencias para QA Regresión
├── scripts/                            <-- Herramientas deterministas auxiliares
│   ├── notify-po.sh                    <-- Hook de alertas al Product Owner
│   ├── qa-env-up.sh                    <-- Arranque encapsulado de Docker Compose para QA
│   └── qa-env-down.sh                  <-- Apagado encapsulado de Docker Compose para QA
├── agents/                             <-- Políticas por rol en formato <caller_agent_id>.yaml
├── skills/                             <-- Conocimiento técnico, plantillas y checklists embebidos
├── playbooks/                          <-- Procesos paso a paso y Gates de control
│
└── .projects/                          <-- Zona aislada de productos
    └── <nombre-proyecto>/              <-- ${PROJECT} [Git 2: Monorepo Unificado del Producto]
        ├── .gitignore                  <-- Ignora .env, node_modules, builds, etc.
        ├── .aiignore                   <-- Bloquea secretos locales a los agentes
        ├── docker-compose.yml          <-- Orquestación local para pruebas de integración y E2E
        ├── .backlog/                   <-- Fuente única de verdad de issues
        │   └── issue-{hash}.md         <-- Tareas atómicas, frontmatter YAML, actas y handoffs
        ├── specs/                      <-- Contratos vivos y maquetas temporales
        │   ├── tokens.css              <-- Variables visuales globales
        │   ├── db-schema.md            <-- Contrato vivo de tablas, índices y relaciones
        │   ├── api-contracts.md        <-- Contratos de entrada/salida entre capas
        │   └── mockups/                <-- Prototipos HTML+CSS de Gate 1 (efímeros, no listables)
        │       └── issue-{hash}.html
        ├── tests/                      <-- Pruebas transversales sobre Docker Compose
        │   ├── api/                    <-- ${PROJECT}/tests/api/ (integración HTTP)
        │   └── e2e/                    <-- ${PROJECT}/tests/e2e/ (flujos de navegador)
        ├── memory/                     <-- Memoria evolutiva (gestionada por Scribe)
        │   ├── index.md                <-- Índice global agrupado por dominio (3 líneas/tarea)
        │   └── buildlog-{hash}.md      <-- Memoria por tarea y capa (lectura bajo demanda)
        ├── frontend/                   <-- Aplicación Frontend (deploy selectivo ej. Vercel)
        │   ├── .env.example            <-- Plantilla visible para agentes
        │   ├── .env                    <-- Bloqueado (secretos locales)
        │   ├── src/
        │   └── tests/unit/             <-- ${PROJECT}/frontend/tests/unit/
        └── backend/                    <-- Aplicación Backend (deploy selectivo ej. Render/Railway)
            ├── .env.example            <-- Plantilla visible para agentes
            ├── .env                    <-- Bloqueado (secretos locales)
            ├── src/
            └── tests/unit/             <-- ${PROJECT}/backend/tests/unit/
```

### 3.2. Constitución (`AGENTS.md`), Monorepo y Ciclo de Vida de Ramas

* **Constitución (`aidlc-root/AGENTS.md`):** Cargada por todos los agentes al iniciar sesión. Define la máquina de estados oficial, reglas de seguridad y fronteras de rol para impedir estados inventados o saltos de etapa.
* **Ramas permanentes (`main` y `dev`):** Protegidas contra escritura directa por cualquier agente distinto de `devops`. Solo `devops` fusiona hacia `dev` en `release-deploy`.
* **Rama por tarea (`feat/issue-{hash}`) y hooks deterministas:** Al aprobar Gate 1, un hook interno de `aidlc-state`/`git-scoped` crea `feat/issue-{hash}` desde `dev` si no existe (o hace *checkout* si la *issue* fue reabierta por cambio de contrato o Circuit Breaker), commitea los artefactos iniciales de `.backlog/` y `specs/`, reinicia `be_qa_attempts`/`fe_qa_attempts` a `0/2` y limpia `requires_human_gate1` a `false`.
* **Commits de roles sin Git `RW`:** Los cambios en `.backlog/` y `specs/` producidos por `architect`, `ux_ui_designer` y `qa_lead` son commiteados automáticamente por los hooks de transición de `aidlc-state`/`git-scoped`, manteniendo el árbol limpio sin turnos extra de LLM.
* **Flujo secuencial sin colisiones:** Gracias al orden $\text{BE} \rightarrow \text{QA} \rightarrow \text{FE} \rightarrow \text{QA} \rightarrow \text{Scribe}$, todos los agentes trabajan por turnos sobre `feat/issue-{hash}` sin colisiones de `.git/index.lock` ni *worktrees* temporales.
* **Cierre y limpieza:** En `Ready_for_Dev`, `devops` valida el tag `certified/issue-{hash}`, fusiona `feat/issue-{hash}` en `dev`, elimina la rama `feat/issue-{hash}` y despliega a `Dev` las capas en `changed_layers`.

### 3.3. Gestión de Issues y Frontmatter YAML (`.backlog/issue-{hash}.md`)

Todos los archivos de backlog se nombran en minúsculas (`issue-{hash}.md`) y mantienen el siguiente frontmatter YAML obligatorio:

```yaml
---
id: issue-{hash}
domain: billing                  # Dominio principal (catálogo cerrado en memory/index.md)
scope: fullstack                 # fullstack | backend_only | frontend_only
status: Draft                    # Estado actual de la máquina de estados
previous_status: null            # Estado previo para reanudar tras Paused_System_Error
governance: Normal               # Turbo | Normal | Guided
requires_human_gate1: false      # true tras Blocked_Circuit_Breaker o REQUEST_CONTRACT_CHANGE
priority: Normal                 # Alta | Normal
depends_on: []                   # Lista de IDs padre requeridos en Deployed_Dev
current_owner: architect         # ID canónico del agente activo o product_owner
system_retries: 0/3              # Límite técnico de reintentos por turno (LLM/API/bucle)
be_qa_attempts: 0/2              # Rebotes acumulados en etapa BE_In_QA
fe_qa_attempts: 0/2              # Rebotes acumulados en etapa FE_In_QA
gate2_approved:
  be: false                      # true tras aprobar entrega inicial BE en modo Guided
  fe: false                      # true tras aprobar entrega inicial FE en modo Guided
changed_layers: []               # Capas modificadas (ej. ["backend", "frontend"])
---
```

### 3.4. Contratos, Pruebas y Memoria Evolutiva

#### 3.4.1. Contratos Vivos, Control de Cambios y Maquetas Efímeras (`specs/`)

* `ux_ui_designer` crea `specs/tokens.css` en Fase 0 (actualizándolo solo al añadir tokens globales) y genera maquetas autocontenidas `specs/mockups/issue-{hash}.html` en toda *issue* con impacto visual (`fullstack` o `frontend_only`). Ningún agente puede listar `specs/mockups/`; solo pueden abrir la ruta exacta vinculada a su *issue*.
* `architect` define `specs/db-schema.md` y `specs/api-contracts.md` en `Draft`. Durante `BE_In_Progress` y `FE_In_Progress`, `specs/` permanece en modo solo lectura (`RO`) para los desarrolladores.
* **Control de cambios y escalado de alcance:** Si `backend_dev` o `frontend_dev` detectan una incompatibilidad o campo faltante en `specs/`, pausan su trabajo, dejan sus cambios limpios o commiteados como avance parcial en `feat/issue-{hash}` y devuelven la *issue* a `Draft` con `REQUEST_CONTRACT_CHANGE` (`requires_human_gate1: true`) y el detalle en `blocking_notes`. Si la *issue* nació como `frontend_only`, `architect` muta `scope` a `fullstack` antes de volver a `Gate1_Pending`.

#### 3.4.2. Distribución Canónica de Suites de Prueba (`tests/`)

* `${PROJECT}/frontend/tests/unit/` y `${PROJECT}/backend/tests/unit/`: Pruebas unitarias aisladas por capa. Los desarrolladores escriben las pruebas unitarias base de su código; `qa_automation` las ejecuta y añade pruebas de casos borde/regresión sin sobrescribir las existentes.
* `${PROJECT}/tests/api/` y `${PROJECT}/tests/e2e/`: Pruebas de integración HTTP (`qa_automation`) y flujos de navegador (`qa_manual`) ejecutadas contra el stack levantado por `qa-env-up.sh`.

#### 3.4.3. Memoria Modular Evolutiva e Higiene (`memory/`)

* `architect` inicializa `memory/index.md` en Fase 0 con un catálogo cerrado de dominios funcionales y técnicos (ej. `auth`, `billing`, `design-system`, `infra`, `core`).
* `scribe` agrupa las entradas minimalistas (3 líneas por tarea) bajo encabezados `## <Dominio>` con un único dominio principal por *issue*.
* Los archivos `memory/buildlog-{hash}.md` se leen bajo demanda cuando una tarea futura modifica la misma pantalla, *endpoint* o tabla. Al cerrar Etapa 6, `scribe` elimina `specs/mockups/issue-{hash}.html` (conservándose el respaldo histórico en Git).

---

## 4. Roles, Tiers y Catálogo de Agentes

### 4.1. Organigrama y Matriz de Tiers (`tiers.yaml`)

La arquitectura desacopla los roles de nombres comerciales de modelos asignando a cada agente un **ID canónico** y un **Tier fijo** resuelto de forma centralizada en `aidlc-root/tiers.yaml` (donde se configuran el modelo `primary`, el `fallback` y el `thinking_level`):

```
                       PRODUCT OWNER (Humano)
                       │  [Notificado por Hook en *_Pending / Bloqueos]
                       ▼
            Architect & Tech Lead (`architect`) [Tier 1 | high]
       ┌───────────────┼───────────────┬───────────────┐
       ▼               │ (Secuencial)  │               ▼
UX/UI Designer         ▼               │         DevOps (`devops`)
(`ux_ui_designer`)  Backend Dev        │          [Tier 2 | medium]
 [Tier 2 | medium] (`backend_dev`)     │               ▲
                   [Tier 2 | medium]   │               │ (Ready_for_Dev)
                       │               │      Scribe (`scribe`) [Tier 3 | low]
                       ▼               │               ▲
                   [BE_In_QA]          │               │ (QA Final OK)
                       │               ▼               │
                       └──(BE OK)──> Frontend Dev ──> [FE_In_QA]
                                   (`frontend_dev`)
                                   [Tier 2 | medium]

                     QA Lead (`qa_lead`) [Tier 1 | high] (Gobierna BE_In_QA y FE_In_QA)
                     ┌───────┼───────┬───────┐
                     ▼       ▼       ▼       ▼
                   Auto    Manual   Sec    Regr
                 [T2|med] [T2M|med][T1|high][T2|med]
```
Referencia: [Sequential Pipeline](./aidlc_sequential_pipeline_2_2.html)

| Agente | ID Canónico | Tier | Thinking Level | Perfil de Capacidad | Responsabilidad Principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Architect & Tech Lead** | `architect` | `tier_1` | `high` | Razonamiento profundo y contexto amplio | Diseña planes, esquemas de BD, contratos en `specs/` y resuelve bloqueos QA. |
| **QA Lead** | `qa_lead` | `tier_1` | `high` | Razonamiento analítico y orquestación | Levanta el stack encapsulado, orquesta embudos BE y FE, gobierna el Circuit Breaker y cierra Gate 3. |
| **QA Security** | `qa_security` | `tier_1` | `high` | Análisis de seguridad y riesgo | Audita OWASP en `BE_In_QA` y seguridad cliente/XSS/dependencias en `FE_In_QA`. |
| **UX/UI Designer** | `ux_ui_designer` | `tier_2` | `medium` | Generación visual y prototipado | Mantiene `specs/tokens.css` y crea maquetas HTML+CSS puras para Gate 1. |
| **Backend & DB Dev** | `backend_dev` | `tier_2` | `medium` | Lógica de negocio y persistencia | Desarrolla servicios, APIs, migraciones deterministas y pruebas unitarias base BE. |
| **Frontend Dev** | `frontend_dev` | `tier_2` | `medium` | Código de interfaz y estado | Implementa UI con `tokens.css`, mockup Gate 1, API real certificada y pruebas unitarias base FE. |
| **QA Automation** | `qa_automation` | `tier_2` | `medium` | Código de pruebas automatizadas | Ejecuta y amplía unitarias (`*/tests/unit/`) y redacta integración HTTP (`tests/api/`). |
| **QA Manual** | `qa_manual` | `tier_2_multimodal` | `medium` | Comprensión visual y navegación | Audita capturas en `FE_In_QA` contra `tokens.css`/mockup y graba E2E en `tests/e2e/`. |
| **QA Regresión** | `qa_regression` | `tier_2` | `medium` | Análisis de dependencias y *diffs* | Cruza `git diff` con **CodeGraph** y ejecuta suites focalizadas o completas. |
| **DevOps** | `devops` | `tier_2` | `medium` | Infraestructura, Git y CI/CD | Gestiona monorepo, merge a `dev`, paridad `.env.example`, Docker Compose y deploy a `Dev`. |
| **Scribe** | `scribe` | `tier_3` | `low` | Síntesis y escritura documental | Escribe *buildlogs*, actualiza `memory/index.md`, sincroniza contratos y purga mockups. |

### 4.2. Leyenda de Origen de Skills y Estrategia (`architect`)

> **Leyenda de Origen de Skills:**
> * **`[Crear]`**: Skill a medida para las convenciones y rutas de AIDLC.
> * **`[Prefabricado]`**: Skill estándar de comunidad integrada al sistema.
> * **`[Prefabricado + Ajuste]`**: Base comunitaria adaptada a `${PROJECT}/specs/`.

#### Architect & Tech Lead (`architect`) `[tier_1]`
* **Skills:**
  * `[Crear]` `discovery-interviewer`: Conduce la entrevista inicial en proyectos *greenfield* para definir requisitos y stack.
  * `[Crear]` `repo-analyzer`: Inspección quirúrgica de proyectos *brownfield* (manifiestos, árbol, `docker-compose.yml`, `.env.example`, esquemas y `README.md`) sin saturar contexto.
  * `[Crear]` `issue-planner`: Descompone el trabajo en tareas atómicas en `.backlog/issue-{hash}.md` con frontmatter YAML completo. Etiqueta con `priority: Alta` refactors previos (CORS, auth) en proyectos adoptados.
  * `[Crear]` `spec-auditor`: Define `specs/api-contracts.md` y `specs/db-schema.md`, y gestiona `REQUEST_CONTRACT_CHANGE` (escalando `frontend_only` $\rightarrow$ `fullstack` si aplica).
* **Playbooks:**
  * `project-kickoff` *(Fase 0)*: Entrevista inicial, crea `db-schema.md` y `api-contracts.md`, inicializa `memory/index.md` y `.backlog/`, coordina `tokens.css` con `ux_ui_designer` y delega a `devops` (`INIT_PROJECT_INFRA`).
  * `onboard-existing-project` *(Fase 0)*: Ejecuta `repo-analyzer`, reconstruye contratos en `specs/`, coordina con `devops` (`INIT_PROJECT_INFRA`) el acomodo en `${PROJECT}/backend/`, inicializa `.backlog/` y `memory/index.md`, y planifica tareas previas (`backend_only`) y pantallas (`frontend_only`).
  * `dispatch-issue`: Ordena `.backlog/` por prioridad (`Alta` antes que `Normal`) verificando `depends_on` en `Deployed_Dev`, consulta `memory/index.md`, coordina mockup con `ux_ui_designer`, ejecuta Gate 1 (`Gate1_Pending`) y despacha hacia `BE_In_Progress` o `FE_In_Progress`. Gestiona rescates de Circuit Breaker pasando `Blocked_Circuit_Breaker` $\rightarrow$ `Draft`.

### 4.3. Especialistas de Ejecución

#### 4.3.1. UX/UI Designer (`ux_ui_designer`) `[tier_2]`
* **Rol:** Mantiene `specs/tokens.css` y construye maquetas HTML+CSS puras (`specs/mockups/issue-{hash}.html`) para Gate 1.
* **Skills:**
  * `[Prefabricado + Ajuste]` `design-system` *(Base: Anthropics Skills / Skills.sh)*: Crea y mantiene `specs/tokens.css`.
  * `[Crear]` `html-mockup-prototyper`: Genera `specs/mockups/issue-{hash}.html` enlazado a `../tokens.css` con *layout*, estados clave y jerarquía visual.
  * `[Prefabricado]` `wireframing-flow` *(Skills.sh)*: Estructura de navegación, arquitectura de información y flujos de usuario.
  * `[Prefabricado]` `aesthetic-guardrails` *(Skills.sh)*: Contraste, jerarquía visual y consistencia estética.
* **Playbooks:**
  * `gate1-mockup`: Invocado por `architect` en `Draft` para *issues* con UI (`fullstack`/`frontend_only`). Actualiza `tokens.css` (solo si hace falta), genera el mockup y devuelve el control sin mutar estados.

#### 4.3.2. Backend & DB Dev (`backend_dev`) `[tier_2]`
* **Rol:** Implementa lógica de negocio, migraciones deterministas y pruebas unitarias base en `feat/issue-{hash}` respetando `specs/`.
* **Skills:**
  * `[Prefabricado]` `onion-architecture` *(Skills.sh)*: Aísla lógica de negocio de BD y capa HTTP.
  * `[Prefabricado]` `safe-db-migrations` *(Skills.sh)*: Migraciones deterministas y reversibles según `specs/db-schema.md`.
  * `[Prefabricado]` `strapi-builder` *(Skills.sh)*: *Content-Types*, roles, permisos y *webhooks* para proyectos Strapi.
  * `[Crear]` `api-contracts-validator`: Valida contra `specs/api-contracts.md` congelado; ante incompatibilidad devuelve a `Draft` con `REQUEST_CONTRACT_CHANGE`.
* **Playbooks:**
  * `backend-build`: Valida `status: BE_In_Progress`, consulta `memory/index.md`, implementa código y pruebas unitarias base, registra avance vía `aidlc-state` (`log_progress`), commitea en `feat/issue-{hash}` (`backend/**`) y transiciona a `BE_Gate2_Pending` o `BE_In_QA`.

#### 4.3.3. Frontend Dev (`frontend_dev`) `[tier_2]`
* **Rol:** Construye la interfaz en `feat/issue-{hash}` tras certificarse `BE_In_QA` (o tras Gate 1 en `frontend_only`), usando `tokens.css`, el mockup y la API real.
* **Skills:**
  * *Transversales:* `[Prefabricado + Ajuste]` `design-system`, `[Prefabricado]` `web-design-guidelines`.
  * *Stack Angular:* `[Prefabricado]` `angular-developer`, `[Prefabricado]` `angular-new-app`.
  * *Stack Next.js / React:* `[Prefabricado]` `vercel-react-best-practices`, `[Prefabricado]` `vercel-composition-patterns`, `[Prefabricado]` `next-dev-loop`.
* **Playbooks:**
  * `frontend-build`: Valida `status: FE_In_Progress`, consulta `memory/index.md` y *buildlogs* relevantes, implementa componentes y pruebas unitarias base contra la API real. Ante incompatibilidad en API, deja su avance limpio/commiteado y devuelve a `Draft` con `REQUEST_CONTRACT_CHANGE`. Al finalizar, registra avance vía `aidlc-state`, commitea en `feat/issue-{hash}` (`frontend/**`) y pasa a `FE_Gate2_Pending` o `FE_In_QA`.

#### 4.3.4. DevOps (`devops`) `[tier_2]`
* **Rol:** Gestiona infraestructura local Docker, higiene Git del monorepo, merge hacia `dev`, paridad `.env.example` y despliegue selectivo hasta `Dev` (`Deployed_Dev`). **Nunca despliega a `Prod`.**
* **Skills:**
  * `[Prefabricado]` `docker-compose-orchestrator` *(Skills.sh)*: Crea `Dockerfile` y `${PROJECT}/docker-compose.yml`.
  * `[Prefabricado]` `ci-cd-pipelines` *(Skills.sh)*: Despliegues selectivos por directorio (`frontend/`, `backend/`) hacia `Dev`.
  * `[Prefabricado]` `backup-and-recovery` *(Skills.sh)*: Respaldos automáticos de BD de desarrollo/staging.
  * `[Crear]` `git-hygiene`: Inicializa el monorepo `${PROJECT}/`, administra ramas protegidas y ejecuta el merge limpio al cerrar la *issue*.
* **Playbooks:**
  * `init-project-infra` *(Fase 0)*: Prepara estructura de carpetas, repo Git único con `.gitignore`/`.aiignore`, `.env.example` por capa y reubicación estructural en *onboarding* sin editar `*/src/**`.
  * `setup-local-e2e`: Verifica paridad de `.env.example` y deja `docker-compose.yml` listo para `scripts/qa-env-up.sh`.
  * `release-deploy`: Valida `status: Ready_for_Dev`, verifica el tag `certified/issue-{hash}` y que no haya cambios fuera de `.backlog/` tras el tag, valida paridad `.env.example`, ejecuta `git merge feat/issue-{hash}` hacia `dev`, elimina `feat/issue-{hash}`, despliega a `Dev` las capas en `changed_layers` y actualiza a `Deployed_Dev`.

#### 4.3.5. Scribe (`scribe`) `[tier_3]`
* **Rol:** Mantiene la memoria evolutiva, sincroniza contratos post-QA y purga mockups efímeros. Solo documenta; no cambia estados de *issues*. Se ejecuta al cierre de `qa_lead` en todos los modos (`Turbo`, `Normal`, `Guided`).
* **Skills:**
  * `[Crear]` `buildlog-memory-writer`: Analiza `git diff` de `feat/issue-{hash}` y el reporte de `qa_lead` para:
    1. Generar `${PROJECT}/memory/buildlog-{hash}.md` (encabezado de 3 líneas, secciones por capa, parches QA y contrato verificado).
    2. Añadir el resumen de 3 líneas en `${PROJECT}/memory/index.md` bajo `## <Dominio>`.
    3. Sincronizar *endpoints* verificados en `specs/api-contracts.md` y el esquema vigente en `specs/db-schema.md`.
    4. Eliminar `${PROJECT}/specs/mockups/issue-{hash}.html` (si existe) y realizar el commit documental final en `feat/issue-{hash}`.

### 4.4. Célula de Calidad (QA)

#### 4.4.1. QA Lead (`qa_lead`) `[tier_1]` y Embudos Especializados
* **Rol:** Levanta y apaga el entorno Docker Compose, orquesta los embudos `BE_In_QA` y `FE_In_QA`, coordina a `scribe` al aprobarse la última capa, consolida evidencias en `.backlog/issue-{hash}.md` y gobierna el Gate 3.
* **Skills:**
  * `[Crear]` `backlog-gate-certifier`: Valida precondición (`BE_In_QA` o `FE_In_QA`), lee `scope` y `governance`, invoca a `scribe` al cerrar la última capa, actualiza `changed_layers`, escribe el bloque **Certificación de Calidad (QA Gate Passed)** y transiciona a `FE_In_Progress`, `Gate3_Pending` o `Ready_for_Dev` (disparando el hook del tag `certified/issue-{hash}`).
* **Playbook (`qa-gate-pipeline`):**
  1. **Paso 0 (Entorno Encapsulado):** Ejecuta `aidlc-root/scripts/qa-env-up.sh ${PROJECT}` (levanta Docker Compose validando paridad con `.env.example` sin exponer secretos) antes de los subagentes, y `aidlc-root/scripts/qa-env-down.sh ${PROJECT}` al cerrar la etapa.
  2. **Embudo Backend (`BE_In_QA`):** `0. qa-env-up.sh` $\rightarrow$ `1. qa_automation` *(unitarias BE + `tests/api/`)* $\rightarrow$ `2. qa_security` *(OWASP + contratos)* $\rightarrow$ `3. qa_regression` *(impacto BE)*. Si `scope == backend_only`, continúa con `4. scribe`.
  3. **Embudo Frontend (`FE_In_QA`):** `0. qa-env-up.sh` $\rightarrow$ `1. qa_automation` *(unitarias FE)* $\rightarrow$ `2. qa_manual` *(auditoría visual `tokens.css`/mockup + E2E `tests/e2e/`)* $\rightarrow$ `3. qa_security` *(XSS, dependencias, secretos en cliente)* $\rightarrow$ `4. qa_regression` *(impacto transversal)* $\rightarrow$ `5. scribe`.
  4. **Separación de código y devolución:** Ningún agente de QA modifica `*/src/**`. Si falla con intentos disponibles (`< 2/2`), `qa_lead` documenta el reporte y devuelve a `BE_In_Progress` o `FE_In_Progress`.
  5. **Circuit Breaker:** Al llegar a `2/2` fallos en la etapa (o ante bloqueo inmediato de `qa_security`), `qa_lead` pasa la *issue* a `Blocked_Circuit_Breaker`.
  6. **Reinicio completo tras parches:** Cualquier corrección de código reinicia la etapa desde el **Paso 0 (`qa-env-up.sh`)** y **Paso 1 (`qa_automation`)**.

#### 4.4.2. Subagentes QA
* **QA Automation (`qa_automation`) `[tier_2]`:**
  * *Skills:* `[Prefabricado]` `vitest-testing` / `jest-testing` (`*/tests/unit/`), `[Prefabricado]` `playwright-api-testing` (`${PROJECT}/tests/api/`).
* **QA Manual (`qa_manual`) `[tier_2_multimodal]`:**
  * *Skills:* `[Prefabricado]` `browser-use` / `playwright-browser` (`${PROJECT}/tests/e2e/`).
  * *Playbooks:* `e2e-exploration-loop` (solo en `FE_In_QA`).
* **QA Security (`qa_security`) `[tier_1]`:**
  * *Skills:* `[Prefabricado + Ajuste]` `owasp-security-auditor`.
  * *Playbooks:* `security-triage-protocol` (en `BE_In_QA` verifica tests `401`, OWASP y contratos; en `FE_In_QA` audita XSS, dependencias y exposición de secretos en cliente; dispara `Blocked_Circuit_Breaker` inmediato vía `qa_lead` ante Riesgo Alto o parche que supere $> 10$ archivos o $> 200$ líneas).
* **QA Regresión (`qa_regression`) `[tier_2]`:**
  * *Skills:* `[Prefabricado + Ajuste]` `codegraph-impact-analyzer`, `[Crear]` `targeted-regression-runner`, `[Crear]` `full-regression-runner`.

---

## 5. Protocolo de Comunicaciones y Handoffs

Para no saturar la ventana de contexto con historiales completos de conversación, toda transferencia de turno se realiza mediante un **Paquete de Handoff Estructurado** escrito por `aidlc-state` (`append_handoff`) en la sección `## Registro de Handoffs` de `${PROJECT}/.backlog/issue-{hash}.md` y enviado al receptor.

### 5.1. Estructura Obligatoria del Handoff (9 Campos)

```yaml
handoff:
  timestamp: "2026-12-11T10:30:00Z"     # Marca de tiempo ISO-8601 (inyectada por aidlc-state)
  issue_id: "issue-{hash}"
  from_agent: "architect"               # ID canónico del emisor
  to_agent: "backend_dev"               # ID canónico del receptor (o "product_owner")
  action_type: "DISPATCH_BACKEND"       # Catálogo cerrado de acciones
  state_transition: "Gate1_Pending -> BE_In_Progress"
  context_refs:                         # Únicos archivos que el receptor debe leer
    - "${PROJECT}/.backlog/issue-{hash}.md"
    - "${PROJECT}/specs/db-schema.md"
    - "${PROJECT}/specs/api-contracts.md"
  summary: |
    Plan y contratos aprobados en Gate 1. Rama feat/issue-{hash} lista desde dev.
    Implementar endpoint POST /api/v1/invoices según api-contracts.md.
  blocking_notes: "Ninguna"             # Obligatorio en rebote QA o cambio de contrato
```

### 5.2. Catálogo Cerrado de `action_type`

| `action_type` | Emisor $\rightarrow$ Receptor | Propósito |
| :--- | :--- | :--- |
| `INIT_PROJECT_INFRA` | `architect` $\rightarrow$ `devops` | Inicializar monorepo, carpetas, `.env.example` o reubicación *brownfield* en Fase 0. |
| `REQUEST_MOCKUP` | `architect` $\rightarrow$ `ux_ui_designer` | Solicitar prototipo HTML+CSS en `Draft`. |
| `REQUEST_GATE_APPROVAL` | `architect` / *Devs* / `qa_lead` $\rightarrow$ `product_owner` | Solicitar aprobación humana en Gate 1, Gate 2 (BE/FE) o Gate 3. |
| `DISPATCH_BACKEND` | `architect` $\rightarrow$ `backend_dev` | Iniciar implementación backend tras aprobar Gate 1 (`fullstack` / `backend_only`). |
| `DISPATCH_FRONTEND` | `architect` / `qa_lead` $\rightarrow$ `frontend_dev` | Iniciar implementación frontend tras Gate 1 (`frontend_only`) o tras `BE_In_QA` (`fullstack`). |
| `REQUEST_CONTRACT_CHANGE` | `backend_dev` / `frontend_dev` $\rightarrow$ `architect` | Pausar construcción y volver a `Draft` por ajuste en `specs/` (`requires_human_gate1: true`). |
| `NOTIFY_QA_READY` | `backend_dev` / `frontend_dev` $\rightarrow$ `qa_lead` | Capa terminada; iniciar embudo QA (`BE_In_QA` o `FE_In_QA`). |
| `RUN_QA_STAGE` | `qa_lead` $\rightarrow$ *Subagente QA* / `scribe` | Ejecutar filtro específico (`automation`, `manual`, `security`, `regression`, `scribe`). |
| `RETURN_QA_DEFECT` | `qa_lead` $\rightarrow$ `backend_dev` / `frontend_dev` | Devolver fallo puntual (`< 2/2`) con stacktrace y ruta del test fallido. |
| `ESCALATE_CIRCUIT_BREAKER` | `qa_lead` $\rightarrow$ `architect` | Escalar bloqueo (`2/2` fallos o Riesgo Alto de seguridad) para rediseño obligatorio. |
| `TRIGGER_DEV_DEPLOY` | `qa_lead` / `product_owner` $\rightarrow$ `devops` | Liberar `Ready_for_Dev` para merge `feat/issue-{hash} -> dev` y deploy a `Deployed_Dev`. |

### 5.3. Higiene de Contexto, Trazabilidad y Límite de *Tool Calls*

1. **Lectura acotada por `context_refs`:** El agente receptor no puede escanear todo el repositorio; solo abre los archivos de `context_refs` y la sección de su dominio en `${PROJECT}/memory/index.md`.
2. **Límite de 15 *tool calls* por turno:** El harness de Antigravity / runtime del orquestador contabiliza las invocaciones consecutivas de herramientas (`shell`/`filesystem`) por turno. Al superar **15 llamadas** sin lograr que pasen los tests ni avanzar de estado, corta el turno e invoca `aidlc-state` para incrementar `system_retries` (activando `Paused_System_Error` al llegar a `3/3`).
3. **Trazabilidad en Gate 3:** Todo handoff queda anexado en `.backlog/issue-{hash}.md` con marca de tiempo ISO-8601 para auditoría completa.

---

## 6. Infraestructura MCP, Permisos y Seguridad

### 6.1. Adaptación al Harness de Antigravity, `tiers.yaml` y Catálogo `.mcp.json`

* **Soporte nativo:** Antigravity carga directamente `AGENTS.md`, los servidores MCP declarados en `.mcp.json`, las *skills* y los subagentes.
* **Validación de identidad en *wrappers* MCP:** Todos los *wrappers* propios (`filesystem-scoped`, `shell-runner`, `git-scoped`, `aidlc-state`) exigen el parámetro obligatorio `caller_agent_id` en cada invocación y validan permisos contra `aidlc-root/agents/<caller_agent_id>.yaml` y el estado vivo de `issue-{hash}.md`.
* **Resolución de modelos y `thinking_level` (`tiers.yaml`):** Cada archivo `agents/<caller_agent_id>.yaml` referencia su clave de Tier (`tier_1`, `tier_2`, `tier_2_multimodal`, `tier_3`), y el orquestador resuelve desde `aidlc-root/tiers.yaml` el modelo `primary`, su `fallback` y el `thinking_level` (`high`, `medium`, `low`).

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "node",
      "args": ["mcp-servers/filesystem-scoped/index.js"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}",
        "AGENTS_POLICY_DIR": "agents/",
        "MCP_FS_DENY_GLOBS": "**/.env,**/.env.*,!**/.env.example,**/.git/**",
        "MCP_FS_NO_LIST_DIRS": "specs/mockups"
      }
    },
    "shell": {
      "command": "node",
      "args": ["mcp-servers/shell-runner/index.js"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}",
        "AGENTS_POLICY_DIR": "agents/",
        "STRIP_ENV_VARS": "true",
        "SHELL_ENV_ALLOWLIST": "PATH,HOME,DOCKER_HOST",
        "REDACT_SECRET_PATTERNS": "true"
      }
    },
    "git": {
      "command": "node",
      "args": ["mcp-servers/git-scoped/index.js"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}",
        "AGENTS_POLICY_DIR": "agents/",
        "PROTECTED_BRANCHES": "main,dev"
      }
    },
    "aidlc-state": {
      "command": "python",
      "args": ["mcp-servers/aidlc-state/server.py"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}",
        "AGENTS_POLICY_DIR": "agents/",
        "NOTIFY_HOOK_SCRIPT": "scripts/notify-po.sh"
      }
    },
    "browser": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--headless", "--isolated"]
    },
    "codegraph": {
      "command": "node",
      "args": ["mcp-servers/codegraph/index.js"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}"
      }
    }
  }
}
```

### 6.2. Matriz Consolidada de Permisos por Rol y MCP

> **Nota común:** `**/.env` y `**/.env.*` (excepto `**/.env.example`) están bloqueados para **todos** los roles. Todos los roles pueden invocar `get_issue_state`, `append_handoff` y `log_progress` en `aidlc-state` durante su turno activo.

| Rol / Subagente (`ID`) | Filesystem (`RW` / `RO` / `Bloqueado`) | Shell | Git (Monorepo `${PROJECT}`) | `aidlc-state` (`set_issue_status`) | Herramientas Especiales |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Architect** (`architect`) | **RW:** `.backlog/**`, `specs/**` *(en `Draft`)*, `memory/index.md`<br>**RO:** `frontend/**`, `backend/**`, `tests/**`, `memory/buildlog-*`, `**/.env.example`<br>**Bloq:** `frontend/src/**` (W), `backend/src/**` (W) | Deshabilitado | Read-Only (`status`, `log`, `diff`, `show`) *(commits vía hook)* | Sí (Plan / Gate 1 / Rescate CB $\rightarrow$ `Draft`) | Ninguna |
| **UX/UI Designer** (`ux_ui_designer`) | **RW:** `specs/tokens.css`, `specs/mockups/issue-{hash}.html` *(en `Draft`)*<br>**RO:** Resto de `specs/**`, `memory/**`, `.backlog/**`<br>**Bloq:** `frontend/**`, `backend/**`, `tests/**`, listado de `specs/mockups/` | Deshabilitado | Deshabilitado *(commits vía hook)* | Bloqueado *(solo `get`/`handoff`/`progress`)* | Ninguna |
| **Backend Dev** (`backend_dev`) | **RW:** `backend/**` (incl. `backend/tests/unit/**`)<br>**RO:** `specs/**` *(congelado)*, `memory/**`, `.backlog/**`, `backend/.env.example`<br>**Bloq:** `frontend/**`, `specs/**` (W) | Restringido (`build`, `lint`, migraciones, unit tests en `backend/`; sin `docker`) | RW en `feat/issue-{hash}` acotado a `backend/**` *(sin `dev`/`main`)* | Sí (`BE_In_Progress` $\rightarrow$ `BE_In_QA` / `BE_Gate2_Pending` / `Draft`) | Ninguna |
| **Frontend Dev** (`frontend_dev`) | **RW:** `frontend/**` (incl. `frontend/tests/unit/**`)<br>**RO:** `specs/**` *(congelado)*, `memory/**`, `.backlog/**`, `frontend/.env.example`<br>**Bloq:** `backend/**`, `specs/**` (W) | Restringido (`npm/pnpm/ng/next` en `frontend/`; sin `docker`) | RW en `feat/issue-{hash}` acotado a `frontend/**` *(sin `dev`/`main`)* | Sí (`FE_In_Progress` $\rightarrow$ `FE_In_QA` / `FE_Gate2_Pending` / `Draft`) | Ninguna |
| **QA Lead** (`qa_lead`) | **RW:** `.backlog/issue-{hash}.md`<br>**RO:** `specs/**`, `memory/**`, `frontend/**`, `backend/**`, `tests/**`<br>**Bloq:** `frontend/src/**`, `backend/src/**` | Encapsulado (`scripts/qa-env-up.sh`, `scripts/qa-env-down.sh`) | Read-Only (`rev-parse`, `status`, `log`, `diff`) *(commits y tag vía hook)* | Sí (Rechazo QA / CB / `FE_In_Progress` / Gate 3 / `Ready_for_Dev`) | Orquestador de subagentes QA y `scribe` |
| **QA Automation** (`qa_automation`) | **RW:** `frontend/tests/unit/**`, `backend/tests/unit/**`, `tests/api/**`<br>**RO:** `.backlog/**`, `specs/**`, `frontend/**`, `backend/**`, `**/.env.example`<br>**Bloq:** `frontend/src/**`, `backend/src/**`, `tests/e2e/**` | Restringido (`vitest`, `jest`, `playwright` API; sin `docker`) | RW en `feat/issue-{hash}` acotado a `frontend/tests/unit/**`, `backend/tests/unit/**`, `tests/api/**` | Bloqueado *(solo `get`/`handoff`/`progress`)* | Runners unitarios y HTTP API (`playwright`) |
| **QA Manual** (`qa_manual`) | **RW:** `tests/e2e/**`<br>**RO:** `specs/**`, `.backlog/**`, `frontend/**`<br>**Bloq:** `frontend/src/**`, `backend/**` | Restringido (runner E2E local; sin `docker`) | RW en `feat/issue-{hash}` acotado a `tests/e2e/**` | Bloqueado *(solo `get`/`handoff`/`progress`)* | Navegador (`browser` + visión multimodal) |
| **QA Security** (`qa_security`) | **RW:** Ninguno<br>**RO:** `frontend/**`, `backend/**`, manifiestos, `specs/api-contracts.md`, `**/.env.example`<br>**Bloq:** Escritura en `${PROJECT}/**` | Restringido (SAST, Semgrep, `npm audit`, `pip-audit`) | Read-Only (`diff`, `log`, `show`) | Bloqueado *(solo `get`/`handoff`/`progress`)* | Escáneres SAST / Auditoría OWASP |
| **QA Regresión** (`qa_regression`) | **RW:** Ninguno<br>**RO:** `frontend/**`, `backend/**`, `specs/**`, `tests/**`, `**/.env.example`<br>**Bloq:** Escritura en `${PROJECT}/**` | Restringido (`targeted-regression-runner`, `full-regression-runner`) | Read-Only (`diff`, `log`, `rev-parse`, `status`) | Bloqueado *(solo `get`/`handoff`/`progress`)* | **CodeGraph** (`codegraph-impact-analyzer`) |
| **DevOps** (`devops`) | **RW:** `docker-compose*.yml`, `Dockerfile*`, `.github/**`, `.gitignore`, `.aiignore`, `**/.env.example`<br>**RO:** `specs/**`, `memory/**`, `frontend/**`, `backend/**`, `tests/**`, `.backlog/**`<br>**Bloq:** `frontend/src/**`, `backend/src/**` | Restringido (`docker compose`, paridad `.env.example`, deploy a `Dev`) | RW completo (merge `feat/issue-{hash}` a `dev`, validación de tag) | Sí (`Ready_for_Dev` $\rightarrow$ `Deployed_Dev`) | Docker Compose y CLI/CI de despliegue a `Dev` |
| **Scribe** (`scribe`) | **RW:** `memory/buildlog-{hash}.md`, `memory/index.md`, `specs/api-contracts.md`, `specs/db-schema.md`, purga `specs/mockups/issue-{hash}.html`<br>**RO:** Resto de `specs/**`, `.backlog/**`, `frontend/**`, `backend/**`, `tests/**`<br>**Bloq:** `frontend/src/**`, `backend/src/**`, `tests/**` | Deshabilitado | RW en `feat/issue-{hash}` acotado a `memory/**` y `specs/**` | Bloqueado *(solo `get`/`handoff`/`progress`)* | Ninguna |

### 6.3. Manejo de Secretos, Garantías en Ejecución y Contrato de Variables de Entorno

Los agentes tienen **prohibido** leer, escribir o imprimir credenciales reales. Los secretos se separan en tres capas:

1. **Plantilla (`.env.example`):** Editable solo por `devops`; visible en lectura para el resto. Documenta claves con valores ficticios para validar paridad.
2. **Local (`.env`):** Bloqueado por `.gitignore`, `.aiignore`, `filesystem-scoped` y `shell-runner`.
3. **Nube (`Dev` vs. `Prod`):** Inyectados desde la bóveda del proveedor cloud (Vercel, Railway, Render, GitHub Secrets).

**Garantías técnicas en tiempo de ejecución:**
* **`filesystem-scoped`:** Rechaza lectura/escritura sobre `**/.env*` (salvo `**/.env.example`), bloquea escritura en `specs/**` fuera de `Draft` (excepto cierre de `scribe`) y prohíbe listar `specs/mockups/`.
* **`git-scoped`:** Bloquea *commits*, *merges* o *pushes* sobre `main`/`dev` a todo agente distinto de `devops`, valida que el *staging* coincida con el *glob* del rol y ejecuta los hooks deterministas de rama y tag.
* **`shell-runner`:** Limpia `process.env` manteniendo solo `SHELL_ENV_ALLOWLIST` (`PATH,HOME,DOCKER_HOST`), inyecta valores *mock* desde `.env.example` y redacta cualquier patrón de secreto en `stdout`/`stderr` como `[REDACTED_SECRET]`.

**Contrato de variables de entorno en nuevas features:**
* `architect` documenta en `.backlog/issue-{hash}.md` o `specs/` el **nombre exacto** de la variable, **dónde se consume** (`frontend`/`backend`), obligatoriedad y comportamiento esperado ante ausencia/error (incluyendo *mock*/stub).
* `backend_dev` y `frontend_dev` validan su código con *mocks*/stubs locales sin editar `.env.example`. Si el contrato es ambiguo, no se adivina: se aclara antes de avanzar.
* `devops` registra la variable en `.env.example`, asegura valores de prueba en Docker local para QA y verifica paridad antes de promover a `Deployed_Dev`.

### 6.4. Frontera `Dev` / `Prod` y Hooks de Notificación (`notify-po.sh`)

* **Frontera automática en `Deployed_Dev`:** El alcance de `devops` y de toda la Fábrica AIDLC termina al publicar y verificar la entrega en `Dev` (`Deployed_Dev`). **El pase a `Prod` queda fuera de toda automatización de agentes** y se realiza exclusivamente mediante promoción o *upgrade* manual humano en la plataforma de despliegue (Vercel, Render, Railway).
* **Hook de notificación (`scripts/notify-po.sh`):** Invocado por `aidlc-state` únicamente cuando se requiere acción humana: `Gate1_Pending` (en `Normal`/`Guided` o si `requires_human_gate1 == true`), `BE_Gate2_Pending`, `FE_Gate2_Pending`, `Gate3_Pending` (en `Normal`/`Guided`), `Blocked_Circuit_Breaker` y `Paused_System_Error`. En modo `Turbo`, omite notificaciones en los gates automáticos.