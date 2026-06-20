// ============================================
// Hermes Agent - Prisma Client Singleton
// Evita múltiples instancias en desarrollo
// ============================================

import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: [
      { level: 'error', emit: 'event' },
      { level: 'warn', emit: 'event' },
    ],
  });

// Log de errores de Prisma
prisma.$on('error' as never, (e: any) => {
  logger.error('Prisma error', { error: e.message });
});

prisma.$on('warn' as never, (e: any) => {
  logger.warn('Prisma warning', { warning: e.message });
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
