// ============================================
// Hermes Agent - Error Handler Middleware
// Manejo centralizado de errores HTTP
// ============================================

import { Request, Response, NextFunction } from 'express';
import { logger } from '../../utils/logger';

/** Middleware de manejo de errores global */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  logger.error(`Unhandled error: ${err.message}`, {
    agent: 'api',
    stack: err.stack,
  });

  res.status(500).json({
    error: 'Error interno del servidor',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
}

/** Middleware para rutas no encontradas */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Ruta no encontrada' });
}
