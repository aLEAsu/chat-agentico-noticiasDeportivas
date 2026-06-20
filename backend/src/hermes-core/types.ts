// ============================================
// Hermes Agent - Core Type Definitions
// Tipos base para el sistema de agentes
// ============================================

/** Estado posible de un agente autónomo */
export type AgentStatus = 'idle' | 'running' | 'error' | 'stopped';

/** Configuración base de un agente Hermes */
export interface HermesAgentConfig {
  /** Nombre único del agente */
  name: string;
  /** Descripción del propósito del agente */
  description: string;
  /** Intervalo de ejecución automática en ms */
  intervalMs: number;
  /** Número máximo de reintentos por tarea */
  maxRetries: number;
  /** Delay entre requests para rate limiting */
  rateLimitMs: number;
  /** Si el agente se inicia automáticamente */
  autoStart: boolean;
}

/** Resultado de una ejecución de agente */
export interface AgentExecutionResult {
  success: boolean;
  agent: string;
  startedAt: Date;
  completedAt: Date;
  itemsProcessed: number;
  errors: string[];
  metadata?: Record<string, any>;
}

/** Métricas de un agente para el panel admin */
export interface AgentMetrics {
  name: string;
  status: AgentStatus;
  lastRun: Date | null;
  totalRuns: number;
  totalItemsProcessed: number;
  totalErrors: number;
  avgExecutionTimeMs: number;
  isScheduled: boolean;
  nextRun: Date | null;
}

/** Noticia extraída sin procesar */
export interface RawNewsItem {
  title: string;
  description: string;
  content: string;
  author: string | null;
  imageUrl: string | null;
  originalUrl: string;
  publishedAt: Date | null;
  sourceName: string;
  category: string | null;
}

/** Resultado del análisis de una noticia */
export interface AnalysisResult {
  newsId: string;
  summary: string;
  tags: string[];
  category: string;
  relevanceScore: number;
  similarNewsIds: string[];
}
