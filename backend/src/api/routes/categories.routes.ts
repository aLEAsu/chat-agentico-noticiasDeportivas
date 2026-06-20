// ============================================
// Hermes Agent - Categories API Routes
// ============================================

import { Router, Request, Response } from 'express';
import { prisma } from '../../database/prisma';
import { env } from '../../config/environment';

const router = Router();
const recentNewsCutoff = () => new Date(Date.now() - env.HERMES_RECENT_NEWS_MAX_AGE_HOURS * 3600000);

/**
 * GET /api/categories
 * Lista todas las categorías con conteo de noticias
 */
router.get('/', async (_req: Request, res: Response) => {
  try {
    const categories = await prisma.category.findMany({
      include: {
        _count: { select: { news: { where: { isPublished: true, publishedAt: { gte: recentNewsCutoff() } } } } },
      },
      orderBy: { name: 'asc' },
    });

    res.json({
      data: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        icon: c.icon,
        color: c.color,
        newsCount: c._count.news,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo categorías' });
  }
});

/**
 * GET /api/categories/:slug/news
 * Noticias de una categoría específica
 */
router.get('/:slug/news', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, parseInt(req.query.limit as string) || 20);
    const skip = (page - 1) * limit;

    const category = await prisma.category.findUnique({
      where: { slug: req.params.slug },
    });

    if (!category) {
      return res.status(404).json({ error: 'Categoría no encontrada' });
    }

    const [news, total] = await Promise.all([
      prisma.news.findMany({
        where: {
          categoryId: category.id,
          isPublished: true,
          publishedAt: { gte: recentNewsCutoff() },
        },
        include: {
          source: { select: { name: true, logo: true } },
          category: { select: { name: true, slug: true, icon: true, color: true } },
        },
        orderBy: { publishedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.news.count({
        where: {
          categoryId: category.id,
          isPublished: true,
          publishedAt: { gte: recentNewsCutoff() },
        },
      }),
    ]);

    res.json({
      data: news,
      category,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ error: 'Error obteniendo noticias por categoría' });
  }
});

export default router;
