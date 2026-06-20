// ============================================
// Hermes Agent - Structured Logger
// Winston-based con formato para agentes
// ============================================

import winston from 'winston';
import { env } from '../config/environment';

const { combine, timestamp, printf, colorize, errors } = winston.format;

/** Formato personalizado para logs de Hermes Agent */
const hermesFormat = printf(({ level, message, timestamp, agent, ...meta }) => {
  const agentTag = agent ? `[${agent}]` : '[hermes]';
  const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} ${level} ${agentTag} ${message}${metaStr}`;
});

export const logger = winston.createLogger({
  level: env.HERMES_LOG_LEVEL,
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    hermesFormat
  ),
  defaultMeta: { service: 'hermes-agent' },
  transports: [
    new winston.transports.Console({
      format: combine(colorize(), hermesFormat),
    }),
    new winston.transports.File({
      filename: 'logs/hermes-error.log',
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: 'logs/hermes-combined.log',
      maxsize: 10485760, // 10MB
      maxFiles: 10,
    }),
  ],
});

/** Logger especializado para un agente específico */
export function createAgentLogger(agentName: string) {
  return {
    info: (message: string, meta?: Record<string, any>) =>
      logger.info(message, { agent: agentName, ...meta }),
    warn: (message: string, meta?: Record<string, any>) =>
      logger.warn(message, { agent: agentName, ...meta }),
    error: (message: string, meta?: Record<string, any>) =>
      logger.error(message, { agent: agentName, ...meta }),
    debug: (message: string, meta?: Record<string, any>) =>
      logger.debug(message, { agent: agentName, ...meta }),
  };
}
