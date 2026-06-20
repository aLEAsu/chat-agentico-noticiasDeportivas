// ============================================
// HERMES AGENT — Main Entry Point
// Inicia API + Agentes Autónomos + Ollama AI
// ============================================

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { env, validateEnvironment } from './config/environment';
import { logger } from './utils/logger';
import { prisma } from './database/prisma';
import { orchestrator } from './hermes-core/agent-orchestrator';
import { ollamaService } from './services/ollama.service';
import { CollectorAgent } from './agents/collector/collector-agent';
import { AnalyzerAgent } from './agents/analyzer/analyzer-agent';
import { errorHandler, notFoundHandler } from './api/middleware/error-handler';

import newsRoutes from './api/routes/news.routes';
import categoriesRoutes from './api/routes/categories.routes';
import adminRoutes from './api/routes/admin.routes';
import trendsRoutes from './api/routes/trends.routes';

async function bootstrap(): Promise<void> {
  console.log('\n========================================');
  console.log('  HERMES AGENT — Starting System');
  console.log('========================================\n');

  // 1. Validar entorno
  validateEnvironment();
  logger.info('Variables de entorno OK', { agent: 'system' });

  // 2. Conectar a PostgreSQL con reintentos
  let dbConnected = false;
  for (let i = 0; i < 10; i++) {
    try {
      await prisma.$connect();
      logger.info('PostgreSQL conectado', { agent: 'system' });
      dbConnected = true;
      break;
    } catch (error) {
      logger.warn(`Esperando PostgreSQL... intento ${i + 1}/10`, { agent: 'system' });
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  if (!dbConnected) {
    logger.error('No se pudo conectar a PostgreSQL tras 10 intentos', { agent: 'system' });
    process.exit(1);
  }

  // 3. Inicializar Ollama/Gemma4 (en background, no bloquea)
  logger.info('Inicializando Ollama AI...', { agent: 'system' });
  ollamaService.initialize().then(() => {
    logger.info(`Ollama: ${ollamaService.getStatus() ? 'ACTIVO' : 'no disponible (fallbacks activos)'}`, { agent: 'system' });
  }).catch(() => {
    logger.warn('Ollama no pudo inicializarse — se usarán fallbacks', { agent: 'system' });
  });

  // 4. Express API
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '10mb' }));
  app.use(morgan('short', {
    stream: { write: (msg: string) => logger.info(msg.trim(), { agent: 'http' }) },
  }));

  // Rutas
  app.use('/api/news', newsRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/trends', trendsRoutes);

  app.get('/api', (_req, res) => {
    res.json({
      name: 'Hermes Agent API',
      version: '2.0.0',
      ai: ollamaService.getStatus() ? `${env.OLLAMA_MODEL} (activo)` : 'fallback',
      agents: orchestrator.getAgentNames(),
      endpoints: {
        news: '/api/news',
        search: '/api/news/search?q=query',
        featured: '/api/news/featured',
        categories: '/api/categories',
        trends: '/api/trends',
        admin: '/api/admin/metrics',
        health: '/api/admin/health',
      },
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  // 5. Iniciar HTTP server
  app.listen(env.BACKEND_PORT, '0.0.0.0', () => {
    logger.info(`API corriendo en http://0.0.0.0:${env.BACKEND_PORT}`, { agent: 'system' });
  });

  // 6. Registrar e iniciar agentes autónomos
  const collector = new CollectorAgent();
  const analyzer = new AnalyzerAgent();

  orchestrator.register(collector);
  orchestrator.register(analyzer);

  collector.on('cycleComplete', (r) => {
    logger.info(`Collector: ${r.itemsProcessed} noticias recolectadas`, { agent: 'orchestrator' });
    if (r.itemsProcessed > 0) {
      orchestrator.triggerAgent('analyzer').catch((error) => {
        logger.warn(`No se pudo disparar analyzer tras collector: ${error}`, { agent: 'orchestrator' });
      });
    }
  });
  analyzer.on('cycleComplete', (r) => {
    logger.info(`Analyzer: ${r.itemsProcessed} noticias analizadas`, { agent: 'orchestrator' });
  });

  // Iniciar agentes (con delay para que BD esté lista)
  setTimeout(async () => {
    logger.info('Iniciando agentes autónomos...', { agent: 'system' });
    await orchestrator.startAll();
    logger.info('=== HERMES AGENT OPERATIVO ===', { agent: 'system' });
    logger.info(`Agentes: ${orchestrator.getAgentNames().join(', ')}`, { agent: 'system' });
  }, 5000);
}

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Cerrando Hermes Agent...', { agent: 'system' });
  orchestrator.stopAll();
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  orchestrator.stopAll();
  await prisma.$disconnect();
  process.exit(0);
});

process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled: ${reason}`, { agent: 'system' });
});

bootstrap().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
