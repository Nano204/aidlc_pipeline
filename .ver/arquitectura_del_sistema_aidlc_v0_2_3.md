# 🏗️ Arquitectura del Sistema AIDLC (AI-Driven Lifecycle) — v0.2.3

## 1. Filosofía y Estructura de Carpetas

El sistema separa estrictamente la **Fábrica** (el andamiaje de agentes, habilidades y procesos) de los **Productos** (los proyectos desarrollados), gestionando cada producto como un **Monorepo independiente** para garantizar *commits* atómicos entre contratos, backend, frontend, pruebas y memoria evolutiva.

> **📐 Convención Canónica de Rutas:** En todas las configuraciones MCP, *playbooks* y definiciones de agentes se utiliza la variable `${PROJECT}` resuelta como `.projects/<nombre-proyecto>`. Por consiguiente, la ubicación canónica de las pruebas transversales es `${PROJECT}/tests/api/` y `${PROJECT}/tests/e2e/`, mientras que las pruebas unitarias residen en `${PROJECT}/frontend/tests/unit/` y `${PROJECT}/backend/tests/unit/`.

```
📁 aidlc-root/                        <-- [Git 1: La Fábrica AIDLC]
├── 📄 AGENTS.md                      <-- Constitución global: máquina de estados y reglas base
├── 📄 .mcp.json                      <-- Catálogo técnico de servidores MCP disponibles
├── 📄 .gitignore                     <-- Ignora /.projects y archivos .env
├── 📄 .aiignore                      <-- Bloquea lectura/escritura de .env a los agentes
├── 📁 mcp-servers/                   <-- Servidores MCP locales de la Fábrica
│   └── 📁 aidlc-state/               <-- Servidor local de control de estado y notificaciones
├── 📁 scripts/                       <-- Herramientas deterministas auxiliares (ej. notify-po.sh)
├── 📁 agents/                        <-- Definición de roles, Tiers, permisos MCP y estados
├── 📁 skills/                        <-- Conocimiento técnico y criterios
├── 📁 playbooks/                     <-- Procesos paso a paso y Gates de control
│
└── 📁 .projects/                     <-- Zona aislada de productos
    └── 📁 <nombre-proyecto>/         <-- ${PROJECT} [Git 2: Monorepo Unificado del Producto]
        ├── 📄 .gitignore             <-- Ignora archivos .env, node_modules, builds, etc.
        ├── 📄 .aiignore              <-- Bloquea secretos locales a los agentes
        ├── 🐳 docker-compose.yml     <-- Orquestación local para pruebas de integración y E2E
        ├── 📁 .backlog/              <-- Fuente única de verdad de issues
        │   └── 📄 issue-{hash}.md    <-- Tareas atómicas, frontmatter YAML y actas
        ├── 📁 specs/                 <-- Contratos vivos y maquetas temporales
        │   ├── 📄 tokens.css         <-- Variables visuales globales
        │   ├── 📄 db-schema.md       <-- Contrato vivo de tablas, índices y relaciones
        │   ├── 📄 api-contracts.md   <-- Contratos de entrada/salida entre capas
        │   └── 📁 mockups/           <-- Prototipos HTML+CSS de Gate 1 (efímeros)
        │       └── 📄 issue-{hash}.html
        ├── 📁 tests/                 <-- Pruebas transversales sobre Docker Compose
        │   ├── 📁 api/               <-- ${PROJECT}/tests/api/ (integración HTTP)
        │   └── 📁 e2e/               <-- ${PROJECT}/tests/e2e/ (flujos de navegador)
        ├── 📁 memory/                <-- Memoria evolutiva (gestionada por Scribe)
        │   ├── 📄 index.md           <-- Índice global ligero agrupado por dominio (3 líneas/tarea)
        │   └── 📄 buildlog-{hash}.md <-- Memoria por tarea y capa (bajo demanda)
        │
        ├── 📁 frontend/              <-- Aplicación Frontend (deploy selectivo ej. Vercel)
        │   ├── 📄 .env.example       <-- Plantilla visible para agentes
        │   ├── 🔒 .env               <-- Bloqueado (secretos locales)
        │   ├── 📁 src/
        │   └── 📁 tests/unit/        <-- ${PROJECT}/frontend/tests/unit/
        │
        └── 📁 backend/               <-- Aplicación Backend (deploy selectivo ej. Render/Railway)
            ├── 📄 .env.example       <-- Plantilla visible para agentes
            ├── 🔒 .env               <-- Bloqueado (secretos locales)
            ├── 📁 src/
            └── 📁 tests/unit/        <-- ${PROJECT}/backend/tests/unit/
```

### Reglas de Gobierno de Archivos y Estrategia de Branching

* **Constitución de la Fábrica (`aidlc-root/AGENTS.md`):** Archivo maestro cargado por todos los agentes al iniciar sesión. Define la máquina de estados oficial, las reglas globales de seguridad y las fronteras de responsabilidad entre roles para garantizar que ningún agente invente estados ni salte etapas.

* **Monorepo Unificado y Ciclo de Vida de Ramas (`${PROJECT}/`):** Cada proyecto cuenta con un único repositorio Git en su raíz administrado por `devops` (`git-hygiene`), versionando de forma conjunta `.backlog/`, `specs/`, `backend/`, `frontend/`, `tests/`, `memory/` y `docker-compose.yml`:
  1. **Ramas permanentes (`main` y `dev`):** Protegidas contra escritura directa por cualquier especialista o agente de QA. Únicamente `devops` puede fusionar hacia `dev` durante `release-deploy`.
  2. **Rama de trabajo por tarea (`feat/issue-{hash}`):** Al aprobarse Gate 1, se crea `feat/issue-{hash}` desde `dev`. Gracias al flujo secuencial ($\text{BE} \rightarrow \text{QA} \rightarrow \text{FE} \rightarrow \text{QA}$), `backend_dev`, `frontend_dev`, la célula de QA y `scribe` trabajan por turnos sobre **esa misma rama** sin colisiones en `.git/index.lock` ni necesidad de *worktrees* temporales.
  3. **Cierre y limpieza:** Tras aprobar Gate 3 (`Ready_for_Dev`), `devops` fusiona `feat/issue-{hash}` en `dev`, elimina la rama `feat/issue-{hash}` y despliega las capas modificadas a `Dev`.

* **Gestión de Issues y Frontmatter YAML (`${PROJECT}/.backlog/issue-{hash}.md`):** Vive en la raíz del proyecto como fuente transversal de verdad. Todos los archivos se nombran en minúsculas usando el identificador corto de la tarea (`issue-{hash}.md`) e incluyen un bloque YAML obligatorio para controlar alcance, dependencias, reintentos y estado en vivo:

  ```yaml
  ---
  id: issue-{hash}
  domain: billing                # Dominio principal (catálogo cerrado en memory/index.md)
  scope: fullstack               # fullstack | backend_only | frontend_only
  status: Draft                  # Estado actual de la máquina de estados
  governance: Normal             # Turbo | Normal | Guided
  priority: Normal               # Alta | Normal
  depends_on: []                 # Lista de IDs padre (ej. ["issue-a1b2"]). Deben estar en Deployed_Dev
  current_owner: architect       # ID canónico del agente activo o product_owner
  system_retries: 0/3            # Límite técnico de reintentos por turno (LLM/API/bucle)
  qa_attempts:
    be_automation: 0/2
    be_security: 0/2
    be_regression: 0/2
    fe_automation: 0/2
    fe_manual: 0/2
    fe_regression: 0/2
  ---
  ```

* **Contratos Vivos, Control de Cambios y Maquetas Efímeras (`${PROJECT}/specs/`):** Fuente de verdad compartida entre capas:

  * `UX/UI Designer` (`ux_ui_designer`) crea `specs/tokens.css` en el *kickoff* (actualizándolo únicamente cuando se introducen variables globales nuevas) y genera prototipos autocontenidos `specs/mockups/issue-{hash}.html` en toda *issue* con impacto visual (`fullstack` o `frontend_only`) para validación en Gate 1. Ningún agente tiene permitido listar `specs/mockups/`; solo pueden abrir la ruta exacta vinculada a su *issue*.

  * **Control de Cambios en `specs/` y Escalado de Alcance:** `architect` define los esquemas de datos (`specs/db-schema.md`) y contratos iniciales (`specs/api-contracts.md`) en Fase 1 (`Draft`). Durante las fases de construcción (`BE_In_Progress` y `FE_In_Progress`), `specs/` permanece en modo solo lectura (`RO`) para los desarrolladores. Si `backend_dev` o `frontend_dev` detectan una incompatibilidad o campo faltante en la API, deben pausar su trabajo, dejar sus cambios limpios o commiteados como avance parcial en `feat/issue-{hash}` y devolver la *issue* a `Draft` notificando a `architect` mediante `REQUEST_CONTRACT_CHANGE` con el detalle exacto en `blocking_notes`. Si la *issue* nació como `scope: frontend_only` (ej. al construir interfaz sobre una API heredada), `architect` debe mutar su frontmatter a `scope: fullstack` antes de volver a `Gate1_Pending` para garantizar que el ajuste pase por `BE_In_Progress` y `BE_In_QA` antes de retomar `FE_In_Progress`.

* **Distribución Canónica de Suites de Prueba:**

  * `${PROJECT}/frontend/tests/unit/` y `${PROJECT}/backend/tests/unit/`: Pruebas unitarias aisladas por capa.

  * `${PROJECT}/tests/api/` y `${PROJECT}/tests/e2e/`: Pruebas de integración HTTP y de navegador ejecutadas contra el stack levantado mediante `docker-compose.yml`.

* **Memoria Modular Evolutiva e Higiene (`${PROJECT}/memory/`):** Gestionada por `scribe`. `memory/index.md` es inicializado por `architect` con un catálogo cerrado de dominios funcionales y técnicos del proyecto (ej. `auth`, `billing`, `design-system`, `infra`, `core`), y `scribe` agrupa las entradas minimalistas (3 líneas por tarea) bajo encabezados `## <Dominio>` asignando un único dominio principal por *issue* para evitar duplicados y acelerar la búsqueda de agentes *Tier 2*. Los archivos `memory/buildlog-{hash}.md` se leen bajo demanda cuando un agente futuro modifica esa misma pantalla, *endpoint* o tabla. Al cerrar la Fase 6, `scribe` elimina `specs/mockups/issue-{hash}.html` para conservar en `specs/` únicamente contratos vivos (manteniéndose el respaldo histórico en Git).

> **📌 Principios Transversales de Calidad (Compatibilidad Multimodelo y Modelo Único):**
>
> 1. **Atomicidad Estricta en `issue-planner`:** Cada `${PROJECT}/.backlog/issue-{hash}.md` debe acotarse a un máximo de 1–2 *endpoints* o 1 vista funcional para mantener ligera la ventana de contexto de los agentes *Tier 2* y minimizar rebotes en QA.
>
> 2. **Checklists Cerrados en *Tier 1*:** Las revisiones de `spec-auditor` (`architect`) y `owasp-security-auditor` (`qa_security`) operarán sobre listas de verificación binarias (`[x]` / `[ ]`) punto por punto en lugar de instrucciones abiertas.
>
> 3. **Verificación Determinista:** Ningún agente puede certificar código o seguridad leyendo únicamente texto; toda entrega debe respaldarse con la salida real de ejecutables (compiladores, linters, suites `vitest`/`playwright` y escáneres estáticos como `npm audit` o Semgrep).

## 2. Flujo del Ciclo de Vida Secuencial y Modos de Gobernanza

Para eliminar condiciones de carrera entre capas y evitar construir interfaces sobre APIs no verificadas, todo requerimiento atraviesa un pipeline secuencial determinista de **7 etapas** protegido por **3 Gates de control**, culminando en el entorno de desarrollo (`Deployed_Dev`):

```
┌───────────────────┐  🚦 GATE 1  ┌──────────────────┐  🚦 GATE 2 (BE)  ┌──────────────────┐
│ 1. Spec/Plan + UX │ ───(Plan)──▶│ 2. Build Backend │ ────(Código)────▶│ 3. QA Backend    │
│ (Plan + HTML/CSS) │             │  (BE_In_Progress)│   (Solo Guided)  │ (Auto+Sec+Regr)  │
└─────────▲─────────┘             └────────▲─────────┘                  └────────┬─────────┘
          │                                │ (Fallo QA BE: máx. 2)               │
          │                                └─────────────────────────────────────┤ (BE OK)
          │ (Circuit Breaker 2/2                                                 ▼
          │  o Cambio de Contrato)        ┌──────────────────┐  🚦 GATE 2 (FE)  ┌──────────────────┐
          ├───────────────────────────────┤ 4. Build Frontend│ ────(Código)────▶│ 5. QA Frontend   │
          │                               │  (FE_In_Progress)│   (Solo Guided)  │(Auto+Manual+Regr)│
          │                               └────────▲─────────┘                  └────────┬─────────┘
          │                                        │ (Fallo QA FE: máx. 2)               │
          └────────────────────────────────────────┴─────────────────────────────────────┤ (FE OK)
                                                                                         ▼
┌───────────────────┐  🚦 GATE 3  ┌────────────────────────────────────────────────────────┐
│ 7. Deploy a Dev   │ ◀──(Acta)───│ 6. Evidencias (Scribe: Buildlog + Limpieza Mockup)     │
│  (Deployed_Dev)   │             └────────────────────────────────────────────────────────┘
└─────────┬─────────┘
          │  👤 Promoción / Upgrade Manual en Plataforma (ej. Vercel/Render)
          ▼
    [ 🚀 PROD ]  (Fuera del alcance automático de los agentes IA)

     ⚠️ [Paused_System_Error] <-- Transversal desde cualquier estado si system_retries == 3/3
```

> **⚡ Atajos por Alcance (`scope`):**
>
> * `scope: fullstack`: Ejecuta el ciclo completo ($1 \rightarrow 2 \rightarrow 3 \rightarrow 4 \rightarrow 5 \rightarrow 6 \rightarrow 7$).
>
> * `scope: backend_only`: Tras aprobar `BE_In_QA` (Etapa 3), salta directamente a `scribe` (Etapa 6).
>
> * `scope: frontend_only`: Tras aprobar `Gate 1` (Etapa 1), salta directamente a `FE_In_Progress` (Etapa 4). Ideal para añadir interfaz sobre una API existente ya certificada.

### Máquina de Estados y Transiciones Permitidas

Para que todos los agentes conozcan los estados válidos y el orden de ejecución sin ambigüedades, cada definición de rol en `aidlc-root/agents/` declara explícitamente su **Precondición** (estado de entrada permitido) y su **Postcondición** (estado de salida al completar), respaldadas por la tabla maestra en `aidlc-root/AGENTS.md`:

| Estado Actual | Evento / Acción Disparadora | Estado Siguiente | Responsable Autorizado | 
| ----- | ----- | ----- | ----- | 
| `Draft` | Plan técnico, contratos, `scope`, `depends_on` y mockup listos | `Gate1_Pending` | `architect` | 
| `Gate1_Pending` | Aprobación Gate 1 + `depends_on` en `Deployed_Dev` (`fullstack` / `backend_only`) | `BE_In_Progress` | `product_owner` *(o `architect` en `Turbo`)* | 
| `Gate1_Pending` | Aprobación Gate 1 + `depends_on` en `Deployed_Dev` (`frontend_only`) | `FE_In_Progress` | `product_owner` *(o `architect` en `Turbo`)* | 
| `BE_In_Progress` | `backend_dev` requiere cambiar contrato congelado en `specs/` | `Draft` | `backend_dev` *(notifica a `architect`)* | 
| `BE_In_Progress` | Código y tests unitarios BE listos (entrega inicial en modo `Guided`) | `BE_Gate2_Pending` | `backend_dev` | 
| `BE_In_Progress` | Código y tests unitarios BE listos (`Normal`/`Turbo`, o parche QA en `Guided`) | `BE_In_QA` | `backend_dev` | 
| `BE_Gate2_Pending` | Aprobación humana de código Backend (modo `Guided`) | `BE_In_QA` | `product_owner` | 
| `BE_In_QA` | Fallo en filtro QA BE con intento `< 2/2` | `BE_In_Progress` | `qa_lead` | 
| `BE_In_QA` | Fallo en filtro QA BE tras `2/2` intentos | `Blocked_Circuit_Breaker` | `qa_lead` | 
| `BE_In_QA` | Filtros QA BE aprobados (`scope: fullstack`) | `FE_In_Progress` | `qa_lead` | 
| `BE_In_QA` | Filtros QA BE aprobados (`scope: backend_only`) + `scribe` (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` | 
| `BE_In_QA` | Filtros QA BE aprobados (`scope: backend_only`) + `scribe` (modo `Turbo`) | `Ready_for_Dev` | `qa_lead` | 
| `FE_In_Progress` | `frontend_dev` detecta vacío o incompatible en API/contrato | `Draft` | `frontend_dev` *(notifica a `architect`)* | 
| `FE_In_Progress` | Código y tests unitarios FE listos (entrega inicial en modo `Guided`) | `FE_Gate2_Pending` | `frontend_dev` | 
| `FE_In_Progress` | Código y tests unitarios FE listos (`Normal`/`Turbo`, o parche QA en `Guided`) | `FE_In_QA` | `frontend_dev` | 
| `FE_Gate2_Pending` | Aprobación humana de código Frontend (modo `Guided`) | `FE_In_QA` | `product_owner` | 
| `FE_In_QA` | Fallo en filtro QA FE con intento `< 2/2` | `FE_In_Progress` | `qa_lead` | 
| `FE_In_QA` | Fallo en filtro QA FE tras `2/2` intentos | `Blocked_Circuit_Breaker` | `qa_lead` | 
| `FE_In_QA` | Filtros QA FE aprobados + `scribe` ejecutado (`Normal`/`Guided`) | `Gate3_Pending` | `qa_lead` | 
| `FE_In_QA` | Filtros QA FE aprobados + `scribe` ejecutado (modo `Turbo`) | `Ready_for_Dev` | `qa_lead` | 
| `Blocked_Circuit_Breaker` | Rediseño completo + sección de bloqueo documentada | `Gate1_Pending` | `architect` | 
| `Gate3_Pending` | Aprobación humana de Acta QA y Buildlog | `Ready_for_Dev` | `product_owner` | 
| `Ready_for_Dev` | Merge a `dev`, paridad `.env.example` verificada y despliegue a `Dev` | `Deployed_Dev` | `devops` | 
| *Cualquier Estado Activo* | Fallo técnico de ejecución/API/bucle alcanza `system_retries: 3/3` | `Paused_System_Error` | *Runtime / `aidlc-state`* | 
| `Paused_System_Error` | Intervención humana o reinicio de cuota (`system_retries` vuelve a `0/3`) | *Estado previo* | `product_owner` | 

> **📌 Nota Arquitectónica (Capa de MCPs, Hooks y Handoffs):** El servidor MCP local `aidlc-state` (`aidlc-root/mcp-servers/aidlc-state/`) expone `get_issue_state` y `set_issue_status` como único mecanismo autorizado para mutar el YAML de `${PROJECT}/.backlog/issue-{hash}.md`. Además, ejecuta un **hook de notificación** (`scripts/notify-po.sh`) cada vez que una *issue* entra en `Gate1_Pending`, `BE_Gate2_Pending`, `FE_Gate2_Pending`, `Gate3_Pending`, `Blocked_Circuit_Breaker` o `Paused_System_Error`.

### Matriz de Autorización por Modo

Para equilibrar velocidad y control sin obligarte a revisar código en tareas rutinarias, cada *issue* opera bajo un **Modo de Gobernanza** registrado en el frontmatter de `${PROJECT}/.backlog/issue-{hash}.md` (ej. `governance: Normal`).

| Modo | Gate 1: Plan + Mockup | Gate 2: Código (`BE_Gate2` / `FE_Gate2`) | Gate 3: Evidencias (Acta QA + Buildlog) | Uso ideal | 
| ----- | ----- | ----- | ----- | ----- | 
| ⚡ **Turbo** | 🤖 Auto *(🛑 si hay Circuit Breaker)* | 🤖 Auto | 🤖 Auto | Tareas triviales, estilos, ajustes menores. | 
| ⚖️ **Normal (Default)** | 🛑 **TÚ** | 🤖 Auto | 🛑 **TÚ** | *Features* estándar y lógica de negocio. | 
| 🛡️ **Guided** | 🛑 **TÚ** | 🛑 **TÚ** *(Entrega inicial de cada capa)* | 🛑 **TÚ** | Migraciones de BD, seguridad, pagos o *core*. | 

### Reglas de Lectura y Ejecución de Gates

1. **Asignación por Defecto y Bloqueo por Dependencias (`depends_on`):**

   * Toda *issue* creada por `architect` nace con `status: Draft`, `governance: Normal`, `scope: fullstack | backend_only | frontend_only` y `depends_on: [...]`.

   * **Regla de Despacho:** Ninguna *issue* puede transicionar a `BE_In_Progress` ni a `FE_In_Progress` si cualquiera de las *issues* listadas en `depends_on` no tiene `status: Deployed_Dev`. `aidlc-state` bloquea programáticamente el inicio de la fase de construcción hasta que todas las dependencias padre estén desplegadas en `Dev`.

2. **Control en los Checkpoints y Flujo Secuencial Certificado:**

   * **Gate 1 (Barrera Única de Planificación y Diseño):** Es controlado exclusivamente por `architect`. Tras redactar el plan, `specs/db-schema.md` (si aplica) y `specs/api-contracts.md`, si la *issue* tiene impacto visual (`fullstack` o `frontend_only`), delega a `ux_ui_designer` la actualización de `specs/tokens.css` (si aplica) y la creación de `specs/mockups/issue-{hash}.html`. Una vez reunidos plan, contratos y maqueta HTML+CSS, `architect` cambia el estado a `Gate1_Pending` (disparando notificación al Product Owner en `Normal` y `Guided`). Tras aprobarse Gate 1, se crea la rama `feat/issue-{hash}` desde `dev`.

   * **Etapas 2 y 3 (Construcción y Certificación de Backend):**

     * Durante `BE_In_Progress`, `specs/` permanece en modo solo lectura (`RO`). `backend_dev` implementa la lógica, migraciones y pruebas unitarias, realiza su *commit* en `feat/issue-{hash}` acotado a `backend/**` y transiciona la *issue* a `BE_Gate2_Pending` (en `Guided` inicial) o directamente a `BE_In_QA`.

     * En `BE_In_QA`, `qa_lead` levanta el entorno local y ejecuta el embudo especializado de Backend (`qa_automation` \[unitarias BE + integración HTTP en `tests/api/`\] $\rightarrow$ `qa_security` $\rightarrow$ `qa_regression`). Al aprobarse, si `scope` es `fullstack`, la *issue* pasa directamente a `FE_In_Progress` con un backend ya real y certificado.

   * **Etapas 4 y 5 (Construcción y Certificación de Frontend):**

     * Durante `FE_In_Progress`, `frontend_dev` implementa la interfaz sobre `feat/issue-{hash}` consumiendo `tokens.css`, el mockup de Gate 1 y la API real del backend ya aprobada por QA. Si detecta que falta algún dato o parámetro en la API, commitea o limpia su avance parcial, detiene la implementación y devuelve la *issue* a `Draft` notificando a `architect` (quien escalará el `scope` a `fullstack` si era `frontend_only`). Al finalizar, realiza su *commit* acotado a `frontend/**` y pasa a `FE_Gate2_Pending` (`Guided` inicial) o `FE_In_QA`.

     * En `FE_In_QA`, `qa_lead` ejecuta el embudo especializado de Frontend (`qa_automation` \[unitarias FE\] $\rightarrow$ `qa_manual` \[auditoría visual contra `tokens.css`/mockup y grabación E2E en `tests/e2e/`\] $\rightarrow$ `qa_regression`).

   * **Gate 3 (Evidencias, Memoria y Limpieza):** Al aprobarse la última fase de QA (`BE_In_QA` en `backend_only`, o `FE_In_QA` en `fullstack`/`frontend_only`), `qa_lead` entrega el testigo a `scribe` para generar `memory/buildlog-{hash}.md`, actualizar `memory/index.md` bajo su dominio correspondiente, sincronizar `specs/api-contracts.md` y `specs/db-schema.md`, y **eliminar el mockup efímero `specs/mockups/issue-{hash}.html`** (**siempre se ejecuta, incluso en modo `Turbo`**). Acto seguido:

     * En `Normal` y `Guided`: la *issue* pasa a `Gate3_Pending` (notificándote) para que revises el **Acta de Calidad** y el **Buildlog** antes de pasar a `Ready_for_Dev`.

     * En `Turbo`: pasa directamente a `Ready_for_Dev`.

3. **Protocolo de Rescate por Circuit Breaker (Calidad vs. Error Técnico):**

   * **Circuit Breaker de Calidad (`Blocked_Circuit_Breaker`):** Si cualquier etapa de QA (`BE_In_QA` o `FE_In_QA`) falla `2/2` veces, `qa_lead` congela la *issue* y la escala a `architect`. `architect` debe revisar el fallo, rediseñar el plan/contratos/mockup, agregar en `${PROJECT}/.backlog/issue-{hash}.md` una sección obligatoria (`⚠️ Resolución de Bloqueo QA`), reiniciar contadores a `0/2` y devolver la *issue* a `Gate1_Pending` para **Gate 1 humano obligatorio** (anulando temporalmente `Turbo`).

   * **Circuit Breaker Técnico (`Paused_System_Error`):** Si un agente sufre errores repetidos de infraestructura, timeouts de API LLM, límites de ventana de contexto o bucles sin progreso de estado durante un mismo turno, el orquestador incrementa `system_retries`. Al alcanzar `3/3`, la *issue* pasa automáticamente a `Paused_System_Error`, detiene la ejecución para evitar consumo infinito de tokens y dispara una alerta al Product Owner.

4. **Candado de Integridad en DevOps y Frontera con Producción:**

   * Al aprobarse la fase final de QA, `qa_lead` registra en el acta el hash único del commit certificado en `feat/issue-{hash}` (`certified_commit: <sha>`) junto con las capas modificadas (`changed_layers: ["backend", "frontend"]`). Al detectar una *issue* en `Ready_for_Dev`, `devops` valida que el HEAD de `feat/issue-{hash}` coincida con `certified_commit`, comprueba la paridad de variables en `.env.example`, ejecuta `git merge feat/issue-{hash}` hacia `dev`, elimina la rama `feat/issue-{hash}` y dispara el despliegue selectivo hacia `Dev` únicamente de las capas presentes en `changed_layers`.

   * **Límite de Automatización en `Deployed_Dev`:** El alcance automático de `devops` (y de toda la Fábrica AIDLC) concluye al publicar y verificar la entrega en `Dev` (`status: Deployed_Dev`). **El pase a `Prod` queda fuera de las acciones automáticas de los agentes** y se ejecuta exclusivamente como una promoción o *upgrade* manual humano directamente en la plataforma que gestiona los despliegues o imágenes (ej. Vercel, Render, Railway).

## 3. Seguridad, Manejo de Secretos y Frontera Dev/Prod

Los agentes tienen **prohibido** leer, escribir o imprimir credenciales reales. Los secretos y entornos se gestionan en capas estrictamente separadas:

1. **Plantilla (`.env.example`):** Visible y editable por los agentes autorizados (`devops` en escritura; resto de roles técnicos en lectura). Documenta las variables necesarias con valores ficticios para que todo el equipo conozca las dependencias y `devops` valide paridad antes de levantar entornos o desplegar a `Dev`.

2. **Local (`.env`):** Bloqueado por `.gitignore`, `.aiignore` y los filtros de ruta del servidor MCP `filesystem` y `shell`. Utilizado únicamente en la máquina local del desarrollador o mediante valores *mock*/stub en Docker Compose.

3. **Nube (`Dev` vs. `Prod`):** Inyectados directamente desde la bóveda del proveedor cloud (Vercel, Railway, Render, GitHub Secrets):

   * **Ambiente `Dev`:** Gestionado por `devops` mediante `release-deploy` una vez que la *issue* alcanza `Ready_for_Dev`, validando precondiciones, `certified_commit` y paridad de claves contra `.env.example`, cerrando el ciclo de la IA en `Deployed_Dev`.

   * **Ambiente `Prod`:** Completamente fuera de la ejecución automática de los agentes. El pase a producción se realiza de forma manual y humana mediante promoción de *release*, *alias* o *upgrade* de imagen directamente en la plataforma de despliegue correspondiente.

### Contrato de Variables de Entorno en Nuevas Features (Sin Depender de Secretos Reales)

Cuando una *feature* nueva requiere una variable de entorno y `architect` delega `.env.example` a `devops`:

* **Declaración de contrato por `architect`:** `architect` documenta en `${PROJECT}/.backlog/issue-{hash}.md` y/o `${PROJECT}/specs/` el **nombre exacto** de la variable, **dónde se consume** (`frontend` o `backend`), si es obligatoria y el **comportamiento esperado** (incluyendo manejo de ausencia o error y qué *mock*/stub usar en pruebas).

* **Validación de código por `backend_dev` y `frontend_dev`:** Ambos especialistas prueban su lógica usando el nombre de variable acordado junto con *mocks*/stubs o valores de prueba locales y verificando estados de éxito, error y manejo de faltantes según `${PROJECT}/specs/api-contracts.md`, sin necesitar valores reales de producción ni modificar `.env.example`.

* **Paridad de entorno y validación integrada:** Si el contrato de variable no está claro o es ambiguo, no se adivina: se aclara en el contrato antes de avanzar. `devops` asegura que la variable quede declarada en `.env.example` y disponible con valores de prueba en el entorno local (`setup-local-e2e` / Docker) para que la célula de QA valide el comportamiento integrado, y verifica dicha paridad antes de promover a `Deployed_Dev`.

## 4. Organigrama y Matriz de Tiers

Para optimizar costos y latencia sin sacrificar precisión arquitectónica, la arquitectura desacopla los roles de nombres comerciales de modelos y asigna a cada agente un **Tier fijo de Capacidad** y un **ID canónico** para *Handoffs* y permisos MCP:

```
                       👤 PRODUCT OWNER (Humano)
                       │  [Notificado por Hook en *_Pending / Bloqueos]
                       ▼
            🧠 Architect & Tech Lead (`architect`) [Tier 1]
       ┌───────────────┼───────────────┬───────────────┐
       ▼               │ (Secuencial)  │               ▼
🎨 UX/UI Designer      ▼               │         🐳 DevOps (`devops`)
(`ux_ui_designer`) ⚙️ Backend          │              [Tier 2]
    [Tier 2]       (`backend_dev`)     │               ▲
                      [Tier 2]         │               │ (Ready_for_Dev)
                       │               │      📝 Scribe (`scribe`) [Tier 3]
                       ▼               │               ▲
                   [BE_In_QA]          │               │ (QA Final OK)
                       │               ▼               │
                       └──(BE OK)──▶ 💻 Frontend ──▶ [FE_In_QA]
                                     (`frontend_dev`)
                                        [Tier 2]

                     🎯 QA Lead (`qa_lead`) [Tier 1] (Gobierna BE_In_QA y FE_In_QA)
                     ┌───────┼───────┬───────┐
                     ▼       ▼       ▼       ▼
                 🤖 Auto 🕵️ Man  🔒 Sec  🔄 Regr
                 [Tier 2] [Tier 2] [Tier 1] [Tier 2]
```

### Tabla Resumen de Agentes, IDs y Tiers

| Agente | ID Canónico | Tier | Perfil de Capacidad | Justificación | 
| ----- | ----- | ----- | ----- | ----- | 
| 🧠 **Architect & Tech Lead** | `architect` | **Tier 1** | Razonamiento profundo y contexto amplio | Diseña planes, esquemas críticos de BD, contratos en `specs/` y resuelve bloqueos de QA. | 
| 🎯 **QA Lead** | `qa_lead` | **Tier 1** | Razonamiento analítico y orquestación | Levanta el stack encapsulado, orquesta embudos BE y FE, gobierna el *Circuit Breaker* y certifica el commit único. | 
| 🔒 **QA Security** | `qa_security` | **Tier 1** | Análisis de seguridad y evaluación de riesgo | Audita vulnerabilidades OWASP en `BE_In_QA` frente a contratos y clasifica el impacto arquitectónico. | 
| 🎨 **UX/UI Designer** | `ux_ui_designer` | **Tier 2** | Generación visual y prototipado | Mantiene `specs/tokens.css` y crea maquetas HTML+CSS puras para validar en Gate 1. | 
| ⚙️ **Backend & DB Dev** | `backend_dev` | **Tier 2** | Lógica de negocio y persistencia | Desarrolla servicios, APIs y ejecuta migraciones deterministas respetando `specs/db-schema.md`. | 
| 💻 **Frontend Dev** | `frontend_dev` | **Tier 2** | Generación de código de interfaz y estado | Implementa componentes consumiendo `tokens.css`, el mockup de Gate 1 y la API real certificada en `BE_In_QA`. | 
| 🤖 **QA Automation** | `qa_automation` | **Tier 2** | Generación de código de pruebas | Redacta suites unitarias (`*/tests/unit/`) y de integración HTTP (`${PROJECT}/tests/api/`). | 
| 🕵️ **QA Manual** | `qa_manual` | **Tier 2 (Multimodal)** | Comprensión visual y navegación | Audita capturas en `FE_In_QA` frente a `tokens.css` y el mockup HTML, grabando scripts E2E en `${PROJECT}/tests/e2e/`. | 
| 🔄 **QA Regresión** | `qa_regression` | **Tier 2** | Análisis de dependencias y *diffs* | Cruza `git diff` del monorepo con **CodeGraph** y detecta impactos implícitos antes de ejecutar suites. | 
| 🐳 **DevOps** | `devops` | **Tier 2** | Infraestructura, Git y CI/CD | Gestiona el monorepo del proyecto, merge a `dev`, paridad `.env.example`, Docker Compose y despliegues selectivos hasta `Dev`. | 
| 📝 **Scribe** | `scribe` | **Tier 3** | Síntesis y escritura documental | Escribe *buildlogs*, actualiza `memory/index.md` por dominio, sincroniza contratos post-QA y purga mockups. | 

## 5. Jerarquía de Agentes y Catálogo

> **Leyenda de Origen de Skills:**
>
> * 🛠️ **`[Crear]`**: Skill diseñada a medida para las convenciones y rutas de este ecosistema AIDLC.
>
> * 🌐 **`[Prefabricado]`**: Skill estándar obtenida de repositorios públicos/comunidad e integrada al sistema.
>
> * 🔧 **`[Prefabricado + Ajuste]`**: Base comunitaria adaptada para leer los contratos y rutas de `${PROJECT}/specs/`.

### 🧠 Estrategia y Liderazgo

* **Architect & Tech Lead (`architect`) `[Tier 1]`**

  * **Skills:**

    * 🛠️ `[Crear]` `discovery-interviewer`: Conduce la entrevista inicial para traducir la idea en requisitos claros y decidir el stack tecnológico en proyectos nuevos (*greenfield*).

    * 🛠️ `[Crear]` `repo-analyzer`: Realiza una lectura quirúrgica de proyectos ya iniciados (*brownfield*, como una API existente a la que se le añadirá frontend) inspeccionando manifiestos (`package.json`, `pyproject.toml`, etc.), árbol de carpetas, infraestructura (`docker-compose.yml`, `.env.example`), esquemas de datos y `README.md` sin saturar la ventana de contexto.

    * 🛠️ `[Crear]` `issue-planner`: Descompone el trabajo en tareas atómicas dentro de `${PROJECT}/.backlog/issue-{hash}.md` con frontmatter YAML inicial (`domain`, `scope`, `status: Draft`, `priority`, `governance: Normal`, `depends_on: []`, `system_retries: 0/3`, `current_owner: architect`) y listas por especialista. Etiqueta con `priority: Alta` los refactors o ajustes de CORS/auth indispensables al adoptar proyectos existentes.

    * 🛠️ `[Crear]` `spec-auditor`: Define los contratos iniciales en `${PROJECT}/specs/api-contracts.md` y el modelo lógico de datos en `${PROJECT}/specs/db-schema.md` durante la planificación, y gestiona cualquier solicitud de cambio de contrato (`REQUEST_CONTRACT_CHANGE`) si `backend_dev` o `frontend_dev` devuelven la tarea a `Draft`, escalando `scope: frontend_only` $\rightarrow$ `fullstack` cuando se requiera modificar la API.

  * **Playbooks:**

    * `project-kickoff`: Ejecuta la entrevista inicial en proyectos nuevos, crea los archivos base en `${PROJECT}/specs/` (`tokens.css`, `db-schema.md`, `api-contracts.md`), inicializa `${PROJECT}/memory/index.md` definiendo el catálogo cerrado de dominios funcionales/técnicos del proyecto y `${PROJECT}/.backlog/`, coordina `tokens.css` y maqueta inicial con `ux_ui_designer`, solicita aprobación del plan (`Gate1_Pending`) y ordena a `devops` y especialistas iniciar los *boilerplates*.

    * `onboard-existing-project`: Orquesta `repo-analyzer` sobre un repositorio existente (ej. solo API), reconstruye los contratos base en `${PROJECT}/specs/` (`api-contracts.md` y `db-schema.md`), coordina con `devops` el acomodo bajo `${PROJECT}/backend/`, inicializa `.backlog/` y `memory/index.md` con el catálogo cerrado de dominios del proyecto, y envía las brechas estructurales al `issue-planner` para agendar las tareas previas (`backend_only`) y las pantallas (`frontend_only`).

    * `dispatch-issue`: Ordena la cola de `${PROJECT}/.backlog/` según prioridad (`Alta` antes que `Normal`) verificando que las tareas en `depends_on` estén en `Deployed_Dev`, consulta en `${PROJECT}/memory/index.md` la sección del dominio de la tarea, coordina el subpaso visual con `ux_ui_designer` si aplica, ejecuta el **Gate 1 consolidado** (`Gate1_Pending`) y despacha secuencialmente hacia `BE_In_Progress` (o `FE_In_Progress` si `scope == frontend_only`). Ante un escalamiento de *Circuit Breaker* o solicitud de cambio de contrato, rediseña la solución, ajusta `scope` si es necesario y fuerza un nuevo `Gate1_Pending`.

### 🛠️ Especialistas de Ejecución

#### 🎨 UX/UI Designer (`ux_ui_designer`) `[Tier 2]`

* **Rol:** Mantiene el sistema visual global (`${PROJECT}/specs/tokens.css`) y construye prototipos funcionales en HTML + CSS puro (`${PROJECT}/specs/mockups/issue-{hash}.html`) para validación en Gate 1.

* **Skills:**

  * 🔧 `[Prefabricado + Ajuste]` `design-system` *(Base: [Anthropics Skills](https://github.com/anthropics/skills) / [Skills.sh](https://skills.sh))*: Crea `${PROJECT}/specs/tokens.css` en el inicio del proyecto y lo actualiza únicamente cuando una *issue* requiere nuevos tokens globales.

  * 🛠️ `[Crear]` `html-mockup-prototyper`: Construye una maqueta autocontenida en `${PROJECT}/specs/mockups/issue-{hash}.html` enlazada a `../tokens.css` que representa el *layout*, estados clave y jerarquía de la pantalla para revisión visual del Product Owner en Gate 1.

  * 🌐 `[Prefabricado]` `wireframing-flow` *([Skills.sh](https://skills.sh))*: Diseña la estructura de navegación, arquitectura de información y flujos de usuario.

  * 🌐 `[Prefabricado]` `aesthetic-guardrails` *([Skills.sh](https://skills.sh))*: Reglas de jerarquía visual, contraste y consistencia estética para evitar interfaces genéricas.

* **Playbooks:**

  * `gate1-mockup`: Invocado por `architect` durante Fase 1 (`status: Draft`) cuando la *issue* afecta interfaz (`fullstack` o `frontend_only`). Actualiza `${PROJECT}/specs/tokens.css` (solo si es necesario), genera `${PROJECT}/specs/mockups/issue-{hash}.html` y devuelve el control a `architect` sin mutar el estado por su cuenta.

#### ⚙️ Backend & DB Dev (`backend_dev`) `[Tier 2]`

* **Rol:** Desarrolla la lógica de negocio como primera capa de ejecución en `feat/issue-{hash}` cumpliendo `${PROJECT}/specs/api-contracts.md` y `${PROJECT}/specs/db-schema.md`, y ejecuta scripts deterministas de base de datos.

* **Skills:**

  * 🌐 `[Prefabricado]` `onion-architecture` *([Skills.sh](https://skills.sh))*: Mantiene la lógica de negocio aislada de la base de datos y las rutas HTTP.

  * 🌐 `[Prefabricado]` `safe-db-migrations` *([Skills.sh](https://skills.sh))*: Ejecuta scripts deterministas y reversibles de migración de esquemas definidos en `${PROJECT}/specs/db-schema.md`.

  * 🌐 `[Prefabricado]` `strapi-builder` *([Skills.sh](https://skills.sh))*: Configura *Content-Types*, roles, permisos y *webhooks* cuando el proyecto usa Strapi.

  * 🛠️ `[Crear]` `api-contracts-validator`: Valida contra los contratos congelados en `${PROJECT}/specs/api-contracts.md`. Si detecta una incompatibilidad o cambio necesario en `specs/`, detiene la ejecución y devuelve la *issue* a `Draft` notificando a `architect`.

* **Playbooks:**

  * `backend-build`: Valida precondición `status: BE_In_Progress`, consulta `${PROJECT}/memory/index.md`, orquesta las skills según el tipo de proyecto (`Custom` vs `Strapi`), actualiza `${PROJECT}/.backlog/issue-{hash}.md`, ejecuta su *commit* en `feat/issue-{hash}` acotado a `backend/**` y transiciona la *issue* a `BE_Gate2_Pending` (`Guided` inicial) o `BE_In_QA`.

#### 💻 Frontend Dev (`frontend_dev`) `[Tier 2]`

* **Rol:** Construye la interfaz en `feat/issue-{hash}` **únicamente después de que el backend haya sido certificado en `BE_In_QA`** (o directamente tras Gate 1 si `scope == frontend_only`), consumiendo `${PROJECT}/specs/tokens.css`, el mockup aprobado en `${PROJECT}/specs/mockups/issue-{hash}.html` y los *endpoints* reales del backend.

* **Skills:**

  * *Transversales:* `design-system`, `web-design-guidelines`.

  * *Stack Angular:* `angular-developer`, `angular-new-app`.

  * *Stack Next.js / React:* `vercel-react-best-practices`, `vercel-composition-patterns`, `next-dev-loop`.

* **Playbooks:**

  * `frontend-build`: Valida precondición `status: FE_In_Progress`, consulta la sección del dominio correspondiente en `${PROJECT}/memory/index.md` (y los `buildlog-{hash}.md` específicos si modifica vistas existentes), implementa componentes leyendo `${PROJECT}/specs/` y conectando contra la API real. Si detecta un vacío o incompatibilidad en la API, commitea o limpia su avance parcial en `feat/issue-{hash}` y devuelve la *issue* a `Draft` notificando a `architect` mediante `REQUEST_CONTRACT_CHANGE` con el detalle en `blocking_notes`. Al terminar, marca su avance en `${PROJECT}/.backlog/issue-{hash}.md`, realiza su *commit* acotado a `frontend/**` y transiciona la *issue* a `FE_Gate2_Pending` (`Guided` inicial) o `FE_In_QA`.

#### 🐳 DevOps (`devops`) `[Tier 2]`

* **Rol:** Gestiona infraestructura local en Docker, higiene del monorepo Git del proyecto, merge de ramas `feat/issue-{hash}` hacia `dev`, paridad de variables de entorno (`.env.example`) y despliegues selectivos en la nube hasta `Dev` (`Deployed_Dev`). **No ejecuta ni dispara despliegues a `Prod`.**

* **Skills:**

  * 🌐 `[Prefabricado]` `docker-compose-orchestrator` *([Skills.sh](https://skills.sh))*: Crea los `Dockerfile` y une los servicios en `${PROJECT}/docker-compose.yml` para pruebas de integración y E2E locales.

  * 🌐 `[Prefabricado]` `ci-cd-pipelines` *([Skills.sh](https://skills.sh))*: Configura y ejecuta los despliegues selectivos por directorio (`frontend/` y `backend/`) hacia el ambiente `Dev` (`Deployed_Dev`).

  * 🌐 `[Prefabricado]` `backup-and-recovery` *([Skills.sh](https://skills.sh))*: Ejecuta respaldos automáticos de bases de datos de desarrollo/staging.

  * 🛠️ `[Crear]` `git-hygiene`: Inicializa el monorepo unificado en `${PROJECT}/`, administra ramas (`main`, `dev`, `feat/issue-{hash}`), bloquea *commits* directos a `dev`/`main` por otros roles y ejecuta el *merge* limpio al cerrar la *issue*.

* **Playbooks:**

  * `init-project-infra`: Prepara la estructura inicial de carpetas (`${PROJECT}/specs/mockups/`, `${PROJECT}/tests/api/`, `${PROJECT}/tests/e2e/`, `${PROJECT}/*/tests/unit/`), el repositorio Git único en `${PROJECT}/` con `.gitignore` y `.aiignore`, y las plantillas `.env.example` por capa.

  * `setup-local-e2e`: Verifica paridad entre claves de `.env.example` y variables activas en el entorno local, y define el *compose* listo para ser invocado de forma encapsulada en QA.

  * `release-deploy`: Verifica precondición `status: Ready_for_Dev` (abortando si tiene otro estado), valida que el HEAD de `feat/issue-{hash}` coincida con `certified_commit`, verifica paridad de variables en `.env.example`, ejecuta `git merge feat/issue-{hash}` hacia `dev`, elimina la rama `feat/issue-{hash}`, publica hacia `Dev` las capas listadas en `changed_layers` y actualiza el estado a `Deployed_Dev`. **Aquí finaliza la ejecución automática de la IA.**

#### 📝 Scribe (`scribe`) `[Tier 3]`

* **Rol:** Escribe y mantiene la memoria evolutiva del proyecto (*buildlogs* y `memory/index.md`), sincroniza los contratos reales verificados post-QA y purga artefactos efímeros al finalizar la validación técnica completa. Solo redacta y documenta; no coordina el flujo ni cambia estados de *issues*. Opera bajo la secuencia de cierre de `qa_lead` en **todos** los modos (`Turbo`, `Normal` y `Guided`).

* **Skills:**

  * 🛠️ `[Crear]` `buildlog-memory-writer`: Analiza el `git diff` unificado de `feat/issue-{hash}` y el reporte de `qa_lead` para ejecutar cuatro acciones atómicas:

    1. Genera `${PROJECT}/memory/buildlog-{hash}.md` con estructura híbrida (encabezado de 3 líneas, secciones modulares por capa, resumen de parches QA y contrato verificado).

    2. Añade el encabezado minimalista de 3 líneas a `${PROJECT}/memory/index.md` bajo `## <Dominio>`.

    3. Sincroniza y consolida los *endpoints* verificados en `${PROJECT}/specs/api-contracts.md` y el esquema vigente en `${PROJECT}/specs/db-schema.md` para reflejar lo certificado por QA.

    4. Elimina el prototipo efímero `${PROJECT}/specs/mockups/issue-{hash}.html` (si existe) y realiza el *commit* documental final en `feat/issue-{hash}`.

### 🛡️ Célula de Calidad (QA)

* **QA Lead (`qa_lead`) `[Tier 1]` (Coordinador de Calidad)**

  * **Rol:** Prepara el entorno de pruebas levantando Docker Compose mediante un script encapsulado, orquesta dos embudos especializados según la fase (`BE_In_QA` y `FE_In_QA`), coordina la generación de memoria y limpieza con `scribe` al aprobarse la última capa, consolida las evidencias en `${PROJECT}/.backlog/issue-{hash}.md` y gobierna el Gate 3 antes de liberar hacia `Dev`.

  * **Skills:**

    * 🛠️ `[Crear]` `backlog-gate-certifier`: Valida precondición (`BE_In_QA` o `FE_In_QA`), lee `scope` y `governance` de `${PROJECT}/.backlog/issue-{hash}.md`, ejecuta `scribe` al cerrar la fase final de la *issue*, captura el hash único certificado en `feat/issue-{hash}` (`certified_commit: <sha>`) y las capas modificadas (`changed_layers`), escribe el bloque **Certificación de Calidad (QA Gate Passed)** y actualiza el estado a `FE_In_Progress`, `Gate3_Pending` o `Ready_for_Dev`.

  * **Playbooks y Reglas de Gobierno (`qa-gate-pipeline`):**

    1. **Preparación de Entorno Encapsulada (Paso 0):** Al recibir una *issue* en `BE_In_QA` o `FE_In_QA` (o tras un parche de código), `qa_lead` ejecuta el comando encapsulado `npm run qa:env-up` (que internamente corre `docker compose -f ${PROJECT}/docker-compose.yml up -d --build --wait` validando paridad con `.env.example` sin exponer secretos) antes de lanzar los subagentes. Al cerrar la etapa de QA, ejecuta `npm run qa:env-down`.

    2. **Embudos Especializados por Fase:**

       * **Embudo Backend (`BE_In_QA`):** `0. qa:env-up` $\rightarrow$ `1. qa_automation` *(unitarias BE + integración HTTP `tests/api/`)* $\rightarrow$ `2. qa_security` *(OWASP + contratos)* $\rightarrow$ `3. qa_regression` *(impacto en backend)*. Si `scope == backend_only`, continúa con `4. scribe`.

       * **Embudo Frontend (`FE_In_QA`):** `0. qa:env-up` $\rightarrow$ `1. qa_automation` *(unitarias FE)* $\rightarrow$ `2. qa_manual` *(auditoría visual `tokens.css`/mockup + E2E navegador `tests/e2e/`)* $\rightarrow$ `3. qa_regression` *(impacto transversal)* $\rightarrow$ `4. scribe`.

    3. **Separación de Código y Devolución Directa:** Ningún agente de QA puede modificar el código fuente de la aplicación. Ante un fallo con intentos disponibles (`< 2/2`), `qa_lead` documenta el reporte de error y devuelve la *issue* a la capa activa (`BE_In_Progress` desde `BE_In_QA`, o `FE_In_Progress` desde `FE_In_QA`).

    4. **Circuit Breaker (Máx. 2 intentos):** Cada subagente de QA dispone de un máximo de **2 intentos de corrección** por etapa. Si el error persiste tras el segundo intento (`2/2`) en una misma etapa, `qa_lead` cambia el estado a `Blocked_Circuit_Breaker` y escala el bloqueo a `architect`.

    5. **Reinicio Completo de la Etapa tras Cambios:** Si un especialista modifica el código para corregir un hallazgo en cualquier filtro, `qa_lead` reinicia la validación de esa etapa desde el **Paso 0 (`qa:env-up`) y Paso 1 (`qa_automation`)**.

* **Subagentes QA:**

  * 🤖 **QA Automation (`qa_automation`) `[Tier 2]`**:

    * **Skills:** `vitest-testing` / `jest-testing` (`*/tests/unit/`) y `playwright-api-testing` (`${PROJECT}/tests/api/`).

  * 🕵️ **QA Manual (`qa_manual`) `[Tier 2 - Multimodal]`**:

    * **Skills:** `browser-use` / `playwright-browser` (`${PROJECT}/tests/e2e/`).

    * **Playbooks:** `e2e-exploration-loop` (ejecutado únicamente en `FE_In_QA`).

  * 🔒 **QA Security (`qa_security`) `[Tier 1]`**:

    * **Skills:** `owasp-security-auditor`.

    * **Playbooks:** `security-triage-protocol` (ejecutado en `BE_In_QA`; verifica tests `401`, clasifica riesgos y bloquea en Riesgo Alto o si el ajuste supera $\le 10$ archivos / $\le 200$ líneas).

  * 🔄 **QA Regresión (`qa_regression`) `[Tier 2]`**:

    * **Skills:** `codegraph-impact-analyzer`, `targeted-regression-runner`, `full-regression-runner`.

## 6. Arquitectura de Servidores MCP y Herramientas Deterministas

Para conectar los agentes con el entorno real sin exponer secretos ni permitir acciones fuera de rol, la Fábrica (`aidlc-root/`) define un catálogo central de servidores MCP en `.mcp.json` y restringe las herramientas, rutas y comandos permitidos dentro de cada archivo en `agents/`, inyectando la variable de proyecto activo (`${PROJECT}` = `.projects/<nombre-proyecto>`).

> **🔌 Nota de Adaptación para el Harness de Antigravity (Ejecución sin Fricción):**
>
> * **Soporte Nativo:** Antigravity carga de forma directa las reglas globales (`AGENTS.md`), los servidores MCP locales declarados en `.mcp.json`, las *skills* y los subagentes.
>
> * **Validación de Identidad y Rutas en *Wrappers* MCP:** Dado que los clientes MCP estándar no inyectan dinámicamente permisos de carpetas por subagente ni identifican qué subagente realiza la llamada en una misma sesión, todos los *wrappers* propios de la Fábrica (`filesystem-scoped`, `shell-runner`, `git-scoped` y `aidlc-state`) exigen el parámetro obligatorio `caller_agent_id` en cada invocación y validan la operación directamente contra `aidlc-root/agents/<caller_agent_id>.yaml` y el estado vivo de `issue-{hash}.md`.
>
> * **Aislamiento de Capacidades por Tier:** En Antigravity, los agentes **Tier 1** (`architect`, `qa_lead`, `qa_security`) operan con modelos de razonamiento profundo, mientras que los **Tier 2** y **Tier 3** (`scribe`) se delegan mediante subagentes o perfiles configurados con modelos ligeros/rápidos para optimizar latencia y costo.

### 6.1. Matriz Consolidada de Permisos por Rol y MCP

| Rol / Subagente (`ID`) | Filesystem (`RW` / `RO` / `Bloqueado`) | Shell | Git (Monorepo `${PROJECT}`) | `aidlc-state` | Herramientas Especiales |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 🧠 **Architect** (`architect`) | **RW:** `.backlog/**`, `specs/**` *(en `Draft`)*, `memory/index.md`<br>**RO:** `frontend/**`, `backend/**`, `tests/**`, `memory/buildlog-*`, `**/.env.example`<br>**Bloq:** `src/**` (W), `**/.env*` | ❌ Deshabilitado | 👁️ Read-Only (`status`, `log`, `diff`, `show`) | ✅ `set_issue_status` (Plan / Gate 1 / Rescate CB) | Ninguna |
| 🎨 **UX/UI Designer** (`ux_ui_designer`) | **RW:** `specs/tokens.css`, `specs/mockups/issue-{hash}.html` *(en `Draft`)*<br>**RO:** Resto de `specs/**`, `memory/**`, `.backlog/**`<br>**Bloq:** `frontend/**`, `backend/**`, `tests/**`, `**/.env*` | ❌ Deshabilitado | ❌ Deshabilitado | ❌ Bloqueado (solo lectura) | Ninguna |
| ⚙️ **Backend Dev** (`backend_dev`) | **RW:** `backend/**` (incl. `backend/tests/unit/**`)<br>**RO:** `specs/**` *(congelado en `BE_In_Progress`)*, `memory/**`, `.backlog/**`, `backend/.env.example`<br>**Bloq:** `frontend/**`, `specs/**` (W), `**/.env*` | ⚠️ Restringido (`build`, `lint`, migraciones, unit tests en `backend/`; sin `docker`) | ✍️ RW en `feat/issue-{hash}` acotado a `backend/**` *(sin `dev`/`main`)* | ✅ `set_issue_status` (`BE_In_Progress` $\rightarrow$ `BE_In_QA` / `BE_Gate2_Pending` / `Draft`) | Ninguna |
| 💻 **Frontend Dev** (`frontend_dev`) | **RW:** `frontend/**` (incl. `frontend/tests/unit/**`)<br>**RO:** `specs/**` *(congelado en `FE_In_Progress`)*, `memory/**`, `.backlog/**`, `frontend/.env.example`<br>**Bloq:** `backend/**`, `specs/**` (W), `**/.env*` | ⚠️ Restringido (`npm/pnpm/ng/next` en `frontend/`; sin `docker`) | ✍️ RW en `feat/issue-{hash}` acotado a `frontend/**` *(sin `dev`/`main`)* | ✅ `set_issue_status` (`FE_In_Progress` $\rightarrow$ `FE_In_QA` / `FE_Gate2_Pending` / `Draft`) | Ninguna |
| 🎯 **QA Lead** (`qa_lead`) | **RW:** `.backlog/issue-{hash}.md` (actas, reportes y `qa_attempts`)<br>**RO:** `specs/**`, `memory/**`, `frontend/**`, `backend/**`, `tests/**`<br>**Bloq:** Código fuente (`src/**`), `**/.env*` | ⚠️ Encapsulado (`npm run qa:env-up`, `npm run qa:env-down`) | 👁️ Read-Only (`rev-parse`, `status`, `log`, `diff`) | ✅ `set_issue_status` (Rechazo QA / CB / `FE_In_Progress` / Gate 3 / `Ready_for_Dev`) | Orquestador de subagentes QA y `scribe` |
| 🤖 **QA Automation** (`qa_automation`) | **RW:** `frontend/tests/unit/**`, `backend/tests/unit/**`, `tests/api/**`<br>**RO:** `.backlog/**`, `specs/**`, `frontend/**`, `backend/**`, `**/.env.example`<br>**Bloq:** Código fuente (`src/**`), `**/.env*` | ⚠️ Restringido (`vitest`, `jest`, `playwright` API tests; sin `docker`) | ✍️ RW en `feat/issue-{hash}` acotado a `**/tests/**` *(sin `dev`/`main`)* | ❌ Bloqueado (solo lectura) | Runners unitarios y HTTP API (`playwright`) |
| 🕵️ **QA Manual** (`qa_manual`) | **RW:** `tests/e2e/**`<br>**RO:** `specs/**`, `.backlog/**`, `frontend/**`<br>**Bloq:** `frontend/src/**`, `backend/**`, `**/.env*` | ⚠️ Restringido (runner E2E local; sin `docker`) | ✍️ RW en `feat/issue-{hash}` acotado a `tests/e2e/**` *(sin `dev`/`main`)* | ❌ Bloqueado (solo lectura) | 🌐 **Navegador** (`browser` / `playwright-browser` + visión multimodal) |
| 🔒 **QA Security** (`qa_security`) | **RW:** Ninguno<br>**RO:** `frontend/**`, `backend/**`, manifiestos, `specs/api-contracts.md`, `**/.env.example`<br>**Bloq:** Escritura en `${PROJECT}/**`, `**/.env` | ⚠️ Restringido (SAST, `npm audit`, `pip-audit`) | 👁️ Read-Only (`diff`, `log`, `show`) | ❌ Bloqueado (solo lectura) | Escáneres SAST / Auditoría OWASP |
| 🔄 **QA Regresión** (`qa_regression`) | **RW:** Ninguno<br>**RO:** `frontend/**`, `backend/**`, `specs/**`, `tests/**`, `**/.env.example`<br>**Bloq:** Escritura en `${PROJECT}/**`, `**/.env` | ⚠️ Restringido (`targeted-regression-runner` / `full-regression-runner`) | 👁️ Read-Only (`diff`, `log`, `rev-parse`, `status`) | ❌ Bloqueado (solo lectura) | 🧠 **CodeGraph** (`codegraph-impact-analyzer`) |
| 🐳 **DevOps** (`devops`) | **RW:** `docker-compose*.yml`, `Dockerfile*`, `.github/**`, `.gitignore`, `.aiignore`, `**/.env.example`<br>**RO:** `specs/**`, `memory/**`, `frontend/**`, `backend/**`, `tests/**`, `.backlog/**`<br>**Bloq:** `frontend/src/**`, `backend/src/**`, `**/.env` | ⚠️ Restringido (`docker compose`, paridad `.env.example`, deploy hasta `Dev`) | ✍️ RW completo (incl. creación de `feat/issue-{hash}` y merge a `dev`) | ✅ `set_issue_status` (`Ready_for_Dev` $\rightarrow$ `Deployed_Dev`) | Docker Compose y CLI/CI de despliegue a `Dev` |
| 📝 **Scribe** (`scribe`) | **RW:** `memory/buildlog-{hash}.md`, `memory/index.md`, `specs/api-contracts.md`, `specs/db-schema.md`, purga `specs/mockups/issue-{hash}.html`<br>**RO:** Resto de `specs/**`, `.backlog/**`, `frontend/**`, `backend/**`, `tests/**`<br>**Bloq:** Código fuente, `tests/**`, `**/.env*` | ❌ Deshabilitado | ✍️ RW en `feat/issue-{hash}` acotado a `memory/**` y `specs/**` *(sin `dev`/`main`)* | ❌ Bloqueado (solo lectura) | Ninguna |

### 6.2. Catálogo `.mcp.json` y Aislamiento de Secretos

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "node",
      "args": ["mcp-servers/filesystem-scoped/index.js"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}",
        "AGENTS_POLICY_DIR": "agents/",
        "MCP_FS_DENY_GLOBS": "**/.env,**/.env.*,!**/.env.example,**/.git/**"
      }
    },
    "shell": {
      "command": "node",
      "args": ["mcp-servers/shell-runner/index.js"],
      "env": {
        "PROJECT_ROOT": "${PROJECT}",
        "AGENTS_POLICY_DIR": "agents/",
        "STRIP_ENV_VARS": "true",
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

#### Garantías de Seguridad en Tiempo de Ejecución

1. **Bloqueo en `filesystem-scoped` + `.aiignore`:** Rechaza cualquier lectura o escritura sobre `**/.env*` (salvo `**/.env.example`) y bloquea escritura en `${PROJECT}/specs/**` siempre que el estado de la *issue* activa sea `BE_In_Progress` o `FE_In_Progress`.
2. **Protección de Ramas en `git-scoped`:** Impide que cualquier agente distinto de `devops` realice *commits*, *merges* o *pushes* sobre `main` o `dev`, y valida que los archivos en *staging* coincidan con el *glob* de carpeta permitido para su rol.
3. **Saneamiento en `shell-runner`:** Limpia `process.env` antes de ejecutar subprocesos, inyecta valores *mock* desde `.env.example` y redacciona cualquier patrón de token o cadena de conexión en `stdout`/`stderr` reemplazándolo por `[REDACTED_SECRET]`.
4. **Hook de Notificación (`scripts/notify-po.sh`):** Invocado automáticamente por `aidlc-state` al entrar en estados `*_Pending`, `Blocked_Circuit_Breaker` o `Paused_System_Error` (emitiendo alerta local de escritorio y/o webhook configurado).

---

## 7. Protocolo de Comunicaciones y Formato de Handoff

Para evitar que los agentes pasen historiales completos de conversación (saturando la ventana de contexto y elevando costos), toda transferencia de turno entre roles se realiza mediante un **Paquete de Handoff Estructurado** registrado en la sección `## 📨 Registro de Handoffs` al final de `${PROJECT}/.backlog/issue-{hash}.md` y enviado como mensaje de delegación al siguiente agente.

### 7.1. Estructura Obligatoria del Mensaje de Handoff

Cada entrega de testigo debe incluir exactamente estos 6 campos en formato YAML:

```yaml
handoff:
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
    Plan y contratos aprobados en Gate 1. Rama feat/issue-{hash} creada desde dev.
    Implementar endpoint POST /api/v1/invoices según api-contracts.md.
  blocking_notes: "Ninguna"             # Obligatorio si es rebote QA o cambio de contrato
```

### 7.2. Catálogo Cerrado de `action_type`

| `action_type` | Emisor $\rightarrow$ Receptor | Propósito |
| :--- | :--- | :--- |
| `REQUEST_MOCKUP` | `architect` $\rightarrow$ `ux_ui_designer` | Solicitar prototipo HTML+CSS en Fase 1 (`Draft`). |
| `REQUEST_GATE_APPROVAL` | `architect` / *Devs* / `qa_lead` $\rightarrow$ `product_owner` | Solicitar aprobación humana en Gate 1, Gate 2 (BE/FE) o Gate 3. |
| `DISPATCH_BACKEND` | `architect` $\rightarrow$ `backend_dev` | Iniciar implementación backend tras aprobar Gate 1 (`fullstack` / `backend_only`). |
| `DISPATCH_FRONTEND` | `architect` / `qa_lead` $\rightarrow$ `frontend_dev` | Iniciar implementación frontend tras Gate 1 (`frontend_only`) o tras aprobar `BE_In_QA` (`fullstack`). |
| `REQUEST_CONTRACT_CHANGE` | `backend_dev` / `frontend_dev` $\rightarrow$ `architect` | Pausar construcción y volver a `Draft` por ajuste en `specs/` (escalando `scope` si aplica). |
| `NOTIFY_QA_READY` | `backend_dev` / `frontend_dev` $\rightarrow$ `qa_lead` | Capa terminada; iniciar embudo QA especializado (`BE_In_QA` o `FE_In_QA`). |
| `RUN_QA_STAGE` | `qa_lead` $\rightarrow$ *Subagente QA* / `scribe` | Ejecutar filtro específico (`automation`, `manual`, `security`, `regression`, `scribe`). |
| `RETURN_QA_DEFECT` | `qa_lead` $\rightarrow$ `backend_dev` / `frontend_dev` | Devolver fallo puntual (`< 2/2`) con stacktrace y ruta del test fallido. |
| `ESCALATE_CIRCUIT_BREAKER` | `qa_lead` $\rightarrow$ `architect` | Escalar bloqueo (`2/2` fallos) para rediseño obligatorio. |
| `TRIGGER_DEV_DEPLOY` | `qa_lead` / `product_owner` $\rightarrow$ `devops` | Liberar `Ready_for_Dev` para merge `feat/issue-{hash} -> dev` y despliegue hasta `Deployed_Dev`. |

### 7.3. Reglas de Higiene de Contexto y Control de Bucles

1. **Lectura Acotada por `context_refs`:** El agente receptor tiene prohibido escanear todo el repositorio; debe abrir exclusivamente los archivos listados en `context_refs` más la sección de su dominio en `${PROJECT}/memory/index.md`.
2. **Límite de *Tool Calls* por Turno (Prevención de Bucles):** Si un agente ejecuta más de **15 invocaciones consecutivas** de herramientas (`shell` / `filesystem`) sin lograr que los tests pasen o sin avanzar de estado, el orquestador detiene el turno, incrementa `system_retries` en `issue-{hash}.md` y aplica el protocolo `Paused_System_Error` al llegar a `3/3`.
3. **Preservación de Trazabilidad:** Todo handoff queda anexado en `${PROJECT}/.backlog/issue-{hash}.md` bajo `## 📨 Registro de Handoffs` con marca de tiempo ISO-8601 para permitir auditoría completa en Gate 3.