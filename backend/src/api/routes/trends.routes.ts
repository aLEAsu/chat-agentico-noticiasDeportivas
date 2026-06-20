// ============================================
// Hermes Agent - Trends API Routes
// ============================================

import { Router, Request, Response } from 'express';
import { prisma } from '../../database/prisma';

const router = Router();

/**
 * GET /api/trends
 * Tendencias deportivas activas
 */
router.get('/', async (_req: Request, res: Response) => {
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

export default router;
