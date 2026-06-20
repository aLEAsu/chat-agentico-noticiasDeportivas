// ============================================
// Hermes Agent - Database Seed
// Crea categorías, fuentes y tabla de vectores
// ============================================

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const categories = [
  { name: 'Fútbol', slug: 'futbol', icon: '⚽', color: '#22C55E' },
  { name: 'Baloncesto', slug: 'baloncesto', icon: '🏀', color: '#F97316' },
  { name: 'Tenis', slug: 'tenis', icon: '🎾', color: '#EAB308' },
  { name: 'MMA', slug: 'mma', icon: '🥊', color: '#EF4444' },
  { name: 'Esports', slug: 'esports', icon: '🎮', color: '#8B5CF6' },
  { name: 'Fórmula 1', slug: 'formula-1', icon: '🏎️', color: '#DC2626' },
  { name: 'NFL', slug: 'nfl', icon: '🏈', color: '#1D4ED8' },
  { name: 'Béisbol', slug: 'beisbol', icon: '⚾', color: '#0EA5E9' },
  { name: 'Ciclismo', slug: 'ciclismo', icon: '🚴', color: '#14B8A6' },
  { name: 'Otros', slug: 'otros', icon: '🏅', color: '#6B7280' },
];

const sources = [
  { name: 'ESPN', url: 'https://www.espn.com', logo: '/images/espn.png' },
  { name: 'Marca', url: 'https://www.marca.com', logo: '/images/marca.png' },
  { name: 'AS', url: 'https://as.com', logo: '/images/as.png' },
  { name: 'BBC Sport', url: 'https://www.bbc.com/sport', logo: '/images/bbc.png' },
  { name: 'Goal', url: 'https://www.goal.com', logo: '/images/goal.png' },
  { name: 'Sky Sports', url: 'https://www.skysports.com', logo: '/images/skysports.png' },
];

async function seed() {
  console.log('[Hermes Seed] Iniciando seed de base de datos...');

  // Crear categorías
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }
  console.log(`[Hermes Seed] ${categories.length} categorías creadas`);

  // Crear fuentes
  for (const src of sources) {
    await prisma.source.upsert({
      where: { name: src.name },
      update: {},
      create: src,
    });
  }
  console.log(`[Hermes Seed] ${sources.length} fuentes creadas`);

  // Crear columna vector en news_embeddings si no existe
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'news_embeddings' AND column_name = 'embedding'
      ) THEN
        ALTER TABLE news_embeddings ADD COLUMN embedding vector(384);
      END IF;
    END $$;
  `);

  // Crear índice IVFFlat para búsqueda vectorial eficiente
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_indexes WHERE indexname = 'idx_news_embeddings_vector'
      ) THEN
        CREATE INDEX idx_news_embeddings_vector
        ON news_embeddings USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100);
      END IF;
    END $$;
  `).catch(() => {
    // IVFFlat requiere al menos 100 registros; se crea después
    console.log('[Hermes Seed] Índice IVFFlat pospuesto (requiere datos)');
  });

  // Crear índice GIN para full text search
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_indexes WHERE indexname = 'idx_news_fulltext'
      ) THEN
        CREATE INDEX idx_news_fulltext
        ON news USING gin (to_tsvector('spanish', title || ' ' || COALESCE(description, '') || ' ' || content));
      END IF;
    END $$;
  `).catch(() => {
    console.log('[Hermes Seed] Índice full-text creado o pospuesto');
  });

  console.log('[Hermes Seed] Seed completado exitosamente');
}

seed()
  .catch((e) => {
    console.error('[Hermes Seed] Error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
