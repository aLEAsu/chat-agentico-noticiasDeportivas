// ============================================
// Hermes Agent - Admin API Routes
// Panel de administración, logs, métricas
// ============================================

import { Router, Request, Response } from 'express';
import { prisma } from '../../database/prisma';
import { orchestrator } from '../../hermes-core/agent-orchestrator';
import { ollamaService } from '../../services/ollama.service';
import { env } from '../../config/environment';

const router = Router();

/**
 * GET /api/admin/metrics
 * Métricas de los agentes autónomos
 */
router.get('/metrics', async (_req: Request, res: Response) => {
  try {
    const agentMetrics = orchestrator.getAllMetrics();

    const [totalNews, publishedNews, totalSources, totalCategories] = await Promise.all([
      prisma.news.count(),
      prisma.news.count({ where: { isPublished: true } }),
      prisma.source.count(),
      prisma.category.count(),
    ]);

    res.json({
      agents: agentMetrics,
      database: {
        totalNews,
        publishedNews,
        pendingAnalysis: totalNews - publishedNews,
        totalSources,
        totalCategories,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo métricas' });
  }
});

/**
 * GET /api/admin/logs
 * Logs de los agentes con filtrado
 */
router.get('/logs', async (req: Request, res: Response) => {
  try {
    const agent = req.query.agent as string;
    const level = req.query.level as string;
    const limit = Math.min(200, parseInt(req.query.limit as string) || 50);

    const where: any = {};
    if (agent) where.agent = agent;
    if (level) where.level = level;

    const logs = await prisma.agentLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    res.json({ data: logs });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo logs' });
  }
});

/**
 * POST /api/admin/agents/:name/trigger
 * Ejecuta manualmente un ciclo del agente
 */
router.post('/agents/:name/trigger', async (req: Request, res: Response) => {
  try {
    const result = await orchestrator.triggerAgent(req.params.name);
    res.json({ data: result });
  } catch (error) {
    res.status(400).json({ error: `Error: ${error}` });
  }
});

/**
 * POST /api/admin/agents/:name/start
 * Inicia un agente
 */
router.post('/agents/:name/start', async (req: Request, res: Response) => {
  try {
    await orchestrator.startAgent(req.params.name);
    res.json({ message: `Agente ${req.params.name} iniciado` });
  } catch (error) {
    res.status(400).json({ error: `Error: ${error}` });
  }
});

/**
 * POST /api/admin/agents/:name/stop
 * Detiene un agente
 */
router.post('/agents/:name/stop', async (req: Request, res: Response) => {
  try {
    orchestrator.stopAgent(req.params.name);
    res.json({ message: `Agente ${req.params.name} detenido` });
  } catch (error) {
    res.status(400).json({ error: `Error: ${error}` });
  }
});

/**
 * GET /api/admin/trends
 * Tendencias deportivas actuales
 */
router.get('/trends', async (_req: Request, res: Response) => {
  try {
    const trends = await prisma.trend.findMany({
      where: { isActive: true },
      orderBy: { score: 'desc' },
      take: 20,
    });
    res.json({ data: trends });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo tendencias' });
  }
});

/**
 * GET /api/admin/stats
 * Estadísticas generales del sistema
 */
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      newsToday,
      newsThisWeek,
      topCategories,
      topSources,
      recentErrors,
    ] = await Promise.all([
      prisma.news.count({ where: { scrapedAt: { gte: today } } }),
      prisma.news.count({
        where: { scrapedAt: { gte: new Date(Date.now() - 7 * 86400000) } },
      }),
      prisma.category.findMany({
        include: { _count: { select: { news: true } } },
        orderBy: { news: { _count: 'desc' } },
        take: 5,
      }),
      prisma.source.findMany({
        include: { _count: { select: { news: true } } },
        orderBy: { news: { _count: 'desc' } },
        take: 5,
      }),
      prisma.agentLog.count({
        where: { level: 'error', createdAt: { gte: new Date(Date.now() - 86400000) } },
      }),
    ]);

    res.json({
      data: {
        newsToday,
        newsThisWeek,
        topCategories: topCategories.map((c) => ({ name: c.name, count: c._count.news })),
        topSources: topSources.map((s) => ({ name: s.name, count: s._count.news })),
        errorsLast24h: recentErrors,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo estadísticas' });
  }
});

/**
 * GET /api/admin/health
 * Health check del sistema
 */
router.get('/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const agents = orchestrator.getAllMetrics();

    res.json({
      status: 'healthy',
      database: 'connected',
      ai: {
        provider: 'Ollama',
        model: env.OLLAMA_MODEL,
        status: ollamaService.getStatus() ? 'active' : 'unavailable',
      },
      agents: agents.map((a) => ({ name: a.name, status: a.status })),
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({ status: 'unhealthy', error: String(error) });
  }
});

export default router;
