// ============================================
// Hermes Agent - Environment Configuration
// ============================================

import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  DATABASE_URL: process.env.DATABASE_URL || '',
  BACKEND_PORT: parseInt(process.env.BACKEND_PORT || '4000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',

  // Ollama / Gemma4
  OLLAMA_URL: process.env.OLLAMA_URL || 'http://ollama:11434',
  OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'gemma3:4b',

  // Hermes Agent
  HERMES_COLLECTOR_INTERVAL_MS: parseInt(process.env.HERMES_COLLECTOR_INTERVAL_MS || '600000', 10),
  HERMES_ANALYZER_INTERVAL_MS: parseInt(process.env.HERMES_ANALYZER_INTERVAL_MS || '300000', 10),
  HERMES_MAX_RETRIES: parseInt(process.env.HERMES_MAX_RETRIES || '3', 10),
  HERMES_RATE_LIMIT_MS: parseInt(process.env.HERMES_RATE_LIMIT_MS || '2000', 10),
  HERMES_LOG_LEVEL: process.env.HERMES_LOG_LEVEL || 'info',
  HERMES_RECENT_NEWS_MAX_AGE_HOURS: parseInt(process.env.HERMES_RECENT_NEWS_MAX_AGE_HOURS || '48', 10),
  HERMES_CATEGORY_DAILY_LIMIT: parseInt(process.env.HERMES_CATEGORY_DAILY_LIMIT || '10', 10),

  // Embeddings
  EMBEDDING_DIMENSION: parseInt(process.env.EMBEDDING_DIMENSION || '384', 10),
  SIMILARITY_THRESHOLD: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.78'),
} as const;

export function validateEnvironment(): void {
  if (!env.DATABASE_URL) {
    throw new Error('[Hermes] DATABASE_URL no configurada');
  }
}
