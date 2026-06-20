// ============================================
// Hermes Agent - Orchestrator
// Gestiona el ciclo de vida de todos los
// agentes autónomos del sistema
// ============================================

import { HermesBaseAgent } from './base-agent';
import { AgentMetrics } from './types';
import { logger } from '../utils/logger';

class AgentOrchestrator {
  private agents: Map<string, HermesBaseAgent> = new Map();
  private static instance: AgentOrchestrator;

  private constructor() {}

  /** Singleton del orquestador */
  static getInstance(): AgentOrchestrator {
    if (!AgentOrchestrator.instance) {
      AgentOrchestrator.instance = new AgentOrchestrator();
    }
    return AgentOrchestrator.instance;
  }

  /** Registra un nuevo agente en el sistema */
  register(agent: HermesBaseAgent): void {
    const config = agent.getConfig();
    if (this.agents.has(config.name)) {
      logger.warn(`Agente "${config.name}" ya registrado, reemplazando...`);
      this.agents.get(config.name)?.stop();
    }
    this.agents.set(config.name, agent);
    logger.info(`Agente "${config.name}" registrado`, { agent: 'orchestrator' });
  }

  /** Inicia todos los agentes registrados */
  async startAll(): Promise<void> {
    logger.info(`Iniciando ${this.agents.size} agentes...`, { agent: 'orchestrator' });
    const startPromises = Array.from(this.agents.entries()).map(async ([name, agent]) => {
      try {
        if (agent.getConfig().autoStart) {
          await agent.start();
          logger.info(`Agente "${name}" iniciado`, { agent: 'orchestrator' });
        }
      } catch (error) {
        logger.error(`Error iniciando agente "${name}": ${error}`, { agent: 'orchestrator' });
      }
    });

    await Promise.allSettled(startPromises);
  }

  /** Detiene todos los agentes */
  stopAll(): void {
    logger.info('Deteniendo todos los agentes...', { agent: 'orchestrator' });
    for (const [name, agent] of this.agents) {
      agent.stop();
      logger.info(`Agente "${name}" detenido`, { agent: 'orchestrator' });
    }
  }

  /** Inicia un agente específico por nombre */
  async startAgent(name: string): Promise<void> {
    const agent = this.agents.get(name);
    if (!agent) throw new Error(`Agente "${name}" no encontrado`);
    await agent.start();
  }

  /** Detiene un agente específico */
  stopAgent(name: string): void {
    const agent = this.agents.get(name);
    if (!agent) throw new Error(`Agente "${name}" no encontrado`);
    agent.stop();
  }

  /** Ejecuta manualmente un ciclo de un agente */
  async triggerAgent(name: string) {
    const agent = this.agents.get(name);
    if (!agent) throw new Error(`Agente "${name}" no encontrado`);
    return agent.runCycle();
  }

  /** Obtiene métricas de todos los agentes */
  getAllMetrics(): AgentMetrics[] {
    return Array.from(this.agents.values()).map((a) => a.getMetrics());
  }

  /** Obtiene un agente por nombre */
  getAgent(name: string): HermesBaseAgent | undefined {
    return this.agents.get(name);
  }

  /** Lista nombres de agentes registrados */
  getAgentNames(): string[] {
    return Array.from(this.agents.keys());
  }
}

export const orchestrator = AgentOrchestrator.getInstance();
