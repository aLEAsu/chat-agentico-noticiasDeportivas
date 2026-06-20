# HERMES AGENT - Plataforma Autónoma de Noticias Deportivas

Sistema de noticias deportivas automatizado impulsado por **agentes autónomos** construidos con **Hermes Agent**, utilizando **PostgreSQL + pgvector** para búsqueda semántica y **Next.js** para la interfaz web.

---

## Arquitectura del Sistema

```
┌─────────────────────────────────────────────────────────┐
│                    HERMES AGENT                         │
│                                                         │
│  ┌──────────────────┐     ┌──────────────────────┐     │
│  │  AGENTE 1         │     │  AGENTE 2              │     │
│  │  RECOLECTOR       │────▶│  ANALIZADOR            │     │
│  │  - Scraping RSS   │     │  - Clasificación       │     │
│  │  - Deduplicación  │     │  - Resúmenes IA        │     │
│  │  - Embeddings     │     │  - Tendencias          │     │
│  │  - Rate limiting  │     │  - Publicación         │     │
│  └──────────────────┘     └──────────────────────┘     │
│            │                         │                   │
│            ▼                         ▼                   │
│  ┌─────────────────────────────────────────────┐       │
│  │         PostgreSQL + pgvector               │       │
│  │  - Noticias, Categorías, Tags              │       │
│  │  - Embeddings vectoriales (384d)           │       │
│  │  - Búsqueda semántica (cosine similarity)  │       │
│  │  - Full-text search                        │       │
│  └─────────────────────────────────────────────┘       │
│            │                                             │
│            ▼                                             │
│  ┌─────────────────────────────────────────────┐       │
│  │         API REST (Express + TypeScript)     │       │
│  │  /api/news | /api/search | /api/admin      │       │
│  └─────────────────────────────────────────────┘       │
│            │                                             │
│            ▼                                             │
│  ┌─────────────────────────────────────────────┐       │
│  │         Frontend (Next.js + TailwindCSS)    │       │
│  │  Home | Búsqueda | Categorías | Admin      │       │
│  └─────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────┘
```

---

## Stack Tecnológico

| Componente       | Tecnología                      |
|------------------|---------------------------------|
| Backend          | Node.js + TypeScript + Express  |
| Frontend         | Next.js 14 + TailwindCSS        |
| Base de datos    | PostgreSQL 16 + pgvector        |
| ORM              | Prisma                          |
| Automatización   | Hermes Agent (framework propio) |
| Infraestructura  | Docker + Docker Compose         |
| Embeddings       | Feature hashing (384 dims)      |

---

## Requisitos Previos

- **Docker** y **Docker Compose** instalados
- **Node.js 20+** (solo si ejecutas sin Docker)
- **Git**

---

## Ejecución con Docker (Recomendado)

### 1. Clonar/Navegar al proyecto

```bash
cd "hermes agent"
```

### 2. Iniciar todos los servicios

```bash
docker-compose up -d --build
```

Esto levanta automáticamente:
- **PostgreSQL** con pgvector en puerto `5432`
- **Backend** (API + Agentes) en puerto `4000`
- **Frontend** (Next.js) en puerto `3000`

### 3. Inicializar la base de datos

```bash
docker exec hermes-backend npm run setup
```

### 4. Acceder

- **Frontend**: http://localhost:3000
- **API**: http://localhost:4000/api
- **Admin**: http://localhost:3000/admin
- **Health**: http://localhost:4000/api/admin/health

---

## Ejecución Manual (Sin Docker)

### 1. PostgreSQL con pgvector

```bash
# Instalar pgvector en tu PostgreSQL local
# O usar la imagen Docker solo para la BD:
docker run -d --name hermes-pg \
  -e POSTGRES_USER=hermes \
  -e POSTGRES_PASSWORD=hermes_secret_2024 \
  -e POSTGRES_DB=hermes_sports \
  -p 5432:5432 \
  pgvector/pgvector:pg16
```

### 2. Backend

```bash
cd backend
npm install
npm run setup        # Genera Prisma client, push schema, seed
npm run dev          # Inicia en localhost:4000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev          # Inicia en localhost:3000
```

---

## Variables de Entorno

Copiar `.env.example` a `.env` y ajustar valores:

| Variable                       | Descripción                              | Default       |
|--------------------------------|------------------------------------------|---------------|
| `DATABASE_URL`                 | URL de conexión PostgreSQL               | (ver .env)    |
| `BACKEND_PORT`                 | Puerto del servidor API                  | `4000`        |
| `FRONTEND_PORT`                | Puerto del frontend                      | `3000`        |
| `HERMES_COLLECTOR_INTERVAL_MS` | Intervalo de recolección (ms)            | `600000` (10m)|
| `HERMES_ANALYZER_INTERVAL_MS`  | Intervalo de análisis (ms)               | `300000` (5m) |
| `HERMES_RATE_LIMIT_MS`         | Delay entre requests (ms)                | `2000`        |
| `EMBEDDING_DIMENSION`          | Dimensión de vectores                    | `384`         |
| `SIMILARITY_THRESHOLD`         | Umbral de similitud coseno               | `0.78`        |

---

## Agentes Autónomos

### Agente 1 - Recolector (`collector`)
- Consulta feeds RSS de ESPN, Marca, AS, BBC Sport, Goal, Sky Sports
- Extrae título, descripción, contenido, autor, fecha, imagen, URL
- Detecta duplicados por URL y similitud de título
- Genera embeddings vectoriales automáticamente
- Implementa rate limiting y reintentos con backoff exponencial
- Se ejecuta cada 10 minutos (configurable)

### Agente 2 - Analizador (`analyzer`)
- Lee noticias no analizadas de la base de datos
- Genera resúmenes extractivos con IA
- Clasifica automáticamente en categorías deportivas
- Genera tags automáticos por keywords y entidades
- Detecta tendencias en las últimas 24 horas
- Calcula score de relevancia (0-1)
- Publica automáticamente noticias analizadas
- Se ejecuta cada 5 minutos (configurable)

---

## Endpoints API

| Método | Ruta                              | Descripción                    |
|--------|-----------------------------------|--------------------------------|
| GET    | `/api/news`                       | Lista noticias paginadas       |
| GET    | `/api/news/featured`              | Noticias destacadas            |
| GET    | `/api/news/search?q=`             | Búsqueda semántica (pgvector)  |
| GET    | `/api/news/:slug`                 | Detalle de noticia             |
| GET    | `/api/categories`                 | Lista categorías               |
| GET    | `/api/categories/:slug/news`      | Noticias por categoría         |
| GET    | `/api/trends`                     | Tendencias activas             |
| GET    | `/api/admin/metrics`              | Métricas de agentes            |
| GET    | `/api/admin/logs`                 | Logs del sistema               |
| GET    | `/api/admin/stats`                | Estadísticas generales         |
| GET    | `/api/admin/health`               | Health check                   |
| POST   | `/api/admin/agents/:name/trigger` | Ejecutar agente manualmente    |
| POST   | `/api/admin/agents/:name/start`   | Iniciar agente                 |
| POST   | `/api/admin/agents/:name/stop`    | Detener agente                 |

---

## Estructura del Proyecto

```
hermes-agent/
├── docker-compose.yml
├── .env / .env.example
├── README.md
├── scripts/
│   └── init-db.sql                  # Habilita pgvector
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   └── schema.prisma            # Schema de BD
│   └── src/
│       ├── index.ts                 # Entry point
│       ├── config/
│       │   └── environment.ts       # Variables de entorno
│       ├── database/
│       │   ├── prisma.ts            # Prisma singleton
│       │   └── seed.ts              # Seed de datos
│       ├── hermes-core/
│       │   ├── types.ts             # Tipos del framework
│       │   ├── base-agent.ts        # Clase base de agentes
│       │   ├── agent-orchestrator.ts# Orquestador
│       │   └── index.ts
│       ├── agents/
│       │   ├── collector/
│       │   │   ├── collector-agent.ts # Agente Recolector
│       │   │   └── sources.ts        # Config de fuentes RSS
│       │   └── analyzer/
│       │       └── analyzer-agent.ts  # Agente Analizador
│       ├── services/
│       │   └── embedding.service.ts  # Servicio pgvector
│       ├── api/
│       │   ├── routes/
│       │   │   ├── news.routes.ts
│       │   │   ├── categories.routes.ts
│       │   │   ├── admin.routes.ts
│       │   │   └── trends.routes.ts
│       │   └── middleware/
│       │       └── error-handler.ts
│       └── utils/
│           ├── logger.ts            # Winston logger
│           └── helpers.ts           # Utilidades
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── next.config.js
    ├── tailwind.config.ts
    ├── tsconfig.json
    └── src/
        ├── app/
        │   ├── layout.tsx           # Layout global
        │   ├── globals.css          # Estilos globales
        │   ├── page.tsx             # Home
        │   ├── search/page.tsx      # Búsqueda semántica
        │   ├── admin/page.tsx       # Panel admin
        │   ├── category/[slug]/page.tsx  # Categoría
        │   └── news/[slug]/page.tsx      # Detalle noticia
        ├── components/
        │   ├── layout/
        │   │   ├── Navbar.tsx
        │   │   └── Footer.tsx
        │   └── news/
        │       └── NewsCard.tsx
        ├── lib/
        │   └── api.ts               # API client
        └── types/
            └── index.ts             # TypeScript types
```

---

## Características Técnicas

- **Embeddings vectoriales**: Feature hashing de 384 dimensiones, normalización L2, bi-gramas
- **Búsqueda semántica**: Cosine similarity via pgvector con índice IVFFlat
- **Full-text search**: Índice GIN con tsvector en español
- **Deduplicación**: Por URL + hash de contenido + similitud vectorial
- **Rate limiting**: Delays configurables entre requests y fuentes
- **Reintentos**: Backoff exponencial configurable
- **Logs estructurados**: Winston con archivos rotativos + persistencia en BD
- **Health checks**: Endpoint de monitoreo con estado de BD y agentes
- **Dark mode**: Interfaz completamente en tema oscuro
- **Responsive**: Adaptable a móvil, tablet y escritorio

---

## Autor

Desarrollado como proyecto académico de Sistemas Expertos — Corte 3
Universidad — Noveno Semestre
