// ============================================
// Hermes Agent - Base Agent (Abstract Class)
// Clase base que todos los agentes autónomos
// deben extender. Gestiona ciclo de vida,
// scheduling, reintentos y métricas.
// ============================================

import { EventEmitter } from 'events';
import { createAgentLogger } from '../utils/logger';
import { prisma } from '../database/prisma';
import {
  AgentStatus,
  AgentExecutionResult,
  AgentMetrics,
  HermesAgentConfig,
} from './types';

export abstract class HermesBaseAgent extends EventEmitter {
  protected config: HermesAgentConfig;
  protected status: AgentStatus = 'idle';
  protected logger;
  protected intervalHandle: NodeJS.Timeout | null = null;
  protected metrics: AgentMetrics;

  constructor(config: HermesAgentConfig) {
    super();
    this.config = config;
    this.logger = createAgentLogger(config.name);

    this.metrics = {
      name: config.name,
      status: 'idle',
      lastRun: null,
      totalRuns: 0,
      totalItemsProcessed: 0,
      totalErrors: 0,
      avgExecutionTimeMs: 0,
      isScheduled: false,
      nextRun: null,
    };
  }

  /** Método abstracto: lógica principal del agente */
  protected abstract execute(): Promise<AgentExecutionResult>;

  /** Inicia el agente con scheduling automático */
  async start(): Promise<void> {
    if (this.status === 'running') {
      this.logger.warn('El agente ya está en ejecución');
      return;
    }

    this.logger.info(`Iniciando agente: ${this.config.name}`);
    this.status = 'running';
    this.metrics.status = 'running';
    this.metrics.isScheduled = true;

    // Ejecución inicial
    await this.runCycle();

    // Scheduling periódico
    this.intervalHandle = setInterval(
      () => this.runCycle(),
      this.config.intervalMs
    );

    this.metrics.nextRun = new Date(Date.now() + this.config.intervalMs);
    this.emit('started', this.config.name);
  }

  /** Detiene el agente */
  stop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    this.status = 'idle';
    this.metrics.status = 'idle';
    this.metrics.isScheduled = false;
    this.metrics.nextRun = null;
    this.logger.info(`Agente detenido: ${this.config.name}`);
    this.emit('stopped', this.config.name);
  }

  /** Ejecuta un ciclo completo del agente */
  async runCycle(): Promise<AgentExecutionResult> {
    const startTime = Date.now();
    this.logger.info('Iniciando ciclo de ejecución');

    try {
      const result = await this.execute();

      // Actualizar métricas
      const executionTime = Date.now() - startTime;
      this.metrics.totalRuns++;
      this.metrics.totalItemsProcessed += result.itemsProcessed;
      this.metrics.totalErrors += result.errors.length;
      this.metrics.lastRun = new Date();
      this.metrics.avgExecutionTimeMs =
        (this.metrics.avgExecutionTimeMs * (this.metrics.totalRuns - 1) + executionTime) /
        this.metrics.totalRuns;

      if (this.intervalHandle) {
        this.metrics.nextRun = new Date(Date.now() + this.config.intervalMs);
      }

      // Guardar log en base de datos
      await this.saveLog(
        result.success ? 'info' : 'warn',
        `Ciclo completado: ${result.itemsProcessed} items procesados, ${result.errors.length} errores`,
        { executionTimeMs: executionTime, ...result.metadata }
      );

      this.logger.info(
        `Ciclo completado en ${executionTime}ms: ${result.itemsProcessed} items, ${result.errors.length} errores`
      );

      this.emit('cycleComplete', result);
      return result;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Error en ciclo: ${errorMsg}`);
      this.metrics.totalErrors++;

      await this.saveLog('error', `Error en ciclo: ${errorMsg}`);

      this.emit('error', error);

      return {
        success: false,
        agent: this.config.name,
        startedAt: new Date(startTime),
        completedAt: new Date(),
        itemsProcessed: 0,
        errors: [errorMsg],
      };
    }
  }

  /** Guarda un log del agente en la base de datos */
  protected async saveLog(
    level: string,
    message: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await prisma.agentLog.create({
        data: {
          agent: this.config.name,
          level,
          message,
          metadata: metadata || undefined,
        },
      });
    } catch (error) {
      // No fallar si el log no se puede guardar
      this.logger.warn('No se pudo guardar log en BD');
    }
  }

  /** Retorna las métricas actuales del agente */
  getMetrics(): AgentMetrics {
    return { ...this.metrics };
  }

  /** Retorna el estado actual del agente */
  getStatus(): AgentStatus {
    return this.status;
  }

  /** Retorna la configuración del agente */
  getConfig(): HermesAgentConfig {
    return { ...this.config };
  }
}
