// ============================================
// Hermes Agent - News API Routes
// Endpoints para noticias deportivas
// ============================================

import { Router, Request, Response } from 'express';
import { prisma } from '../../database/prisma';
import { embeddingService } from '../../services/embedding.service';
import { env } from '../../config/environment';

const router = Router();
const recentNewsCutoff = () => new Date(Date.now() - env.HERMES_RECENT_NEWS_MAX_AGE_HOURS * 3600000);

/**
 * GET /api/news
 * Lista noticias publicadas con paginación
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, parseInt(req.query.limit as string) || 20);
    const category = req.query.category as string;
    const source = req.query.source as string;
    const skip = (page - 1) * limit;

    const where: any = {
      isPublished: true,
      publishedAt: { gte: recentNewsCutoff() },
    };
    if (category) where.category = { slug: category };
    if (source) where.source = { name: source };

    const [news, total] = await Promise.all([
      prisma.news.findMany({
        where,
        include: {
          source: { select: { name: true, logo: true } },
          category: { select: { name: true, slug: true, icon: true, color: true } },
          tags: { include: { tag: { select: { name: true, slug: true } } } },
        },
        orderBy: { publishedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.news.count({ where }),
    ]);

    res.json({
      data: news,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo noticias' });
  }
});

/**
 * GET /api/news/featured
 * Noticias destacadas
 */
router.get('/featured', async (_req: Request, res: Response) => {
  try {
    const featured = await prisma.news.findMany({
      where: {
        isPublished: true,
        isFeatured: true,
        publishedAt: { gte: recentNewsCutoff() },
      },
      include: {
        source: { select: { name: true, logo: true } },
        category: { select: { name: true, slug: true, icon: true, color: true } },
      },
      orderBy: { relevanceScore: 'desc' },
      take: 5,
    });
    res.json({ data: featured });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo destacadas' });
  }
});

/**
 * GET /api/news/search
 * Búsqueda semántica usando pgvector
 */
router.get('/search', async (req: Request, res: Response) => {
  try {
    const query = req.query.q as string;
    if (!query || query.length < 2) {
      return res.status(400).json({ error: 'Query mínimo de 2 caracteres' });
    }

    const limit = Math.min(30, parseInt(req.query.limit as string) || 20);

    // Búsqueda semántica con pgvector
    const semanticResults = await embeddingService.semanticSearch(query, limit);

    // Complementar con full-text search
    const fullTextResults = await prisma.news.findMany({
      where: {
        isPublished: true,
        publishedAt: { gte: recentNewsCutoff() },
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
          { content: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: {
        source: { select: { name: true } },
        category: { select: { name: true, slug: true, icon: true } },
      },
      take: limit,
    });

    // Combinar resultados, priorizando semánticos
    const seenIds = new Set(semanticResults.map((r) => r.id));
    const combined = [
      ...semanticResults,
      ...fullTextResults
        .filter((r) => !seenIds.has(r.id))
        .map((r) => ({ ...r, similarity: 0.5 })),
    ];

    res.json({ data: combined, query });
  } catch (error) {
    res.status(500).json({ error: 'Error en búsqueda' });
  }
});

/**
 * GET /api/news/:slug
 * Detalle de una noticia por slug
 */
router.get('/:slug', async (req: Request, res: Response) => {
  try {
    const news = await prisma.news.findUnique({
      where: { slug: req.params.slug },
      include: {
        source: true,
        category: true,
        tags: { include: { tag: true } },
      },
    });

    if (!news) {
      return res.status(404).json({ error: 'Noticia no encontrada' });
    }

    // Incrementar viewCount
    await prisma.news.update({
      where: { id: news.id },
      data: { viewCount: { increment: 1 } },
    });

    // Obtener noticias relacionadas via pgvector
    const related = await embeddingService.findSimilarToNews(news.id, 5);
    let relatedNews: any[] = [];

    if (related.length > 0) {
      relatedNews = await prisma.news.findMany({
        where: {
          id: { in: related.map((r) => r.newsId) },
          isPublished: true,
          publishedAt: { gte: recentNewsCutoff() },
        },
        include: {
          source: { select: { name: true } },
          category: { select: { name: true, slug: true, icon: true } },
        },
        take: 5,
      });
    }

    res.json({ data: { ...news, relatedNews } });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo noticia' });
  }
});

export default router;
