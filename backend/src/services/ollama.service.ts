// ============================================
// Hermes Agent - Ollama AI Service
// Integración con modelo local Gemma4 via Ollama
// para resúmenes, clasificación y análisis
// ============================================

import axios, { AxiosInstance } from 'axios';
import { createAgentLogger } from '../utils/logger';
import { env } from '../config/environment';

const logger = createAgentLogger('ollama-service');

interface OllamaResponse {
  model: string;
  response: string;
  done: boolean;
}

/**
 * Servicio de IA local usando Ollama con Gemma4.
 * Todas las inferencias se ejecutan localmente sin
 * dependencias de APIs externas.
 */
export class OllamaService {
  private client: AxiosInstance;
  private model: string;
  private isAvailable: boolean = false;

  constructor() {
    this.model = env.OLLAMA_MODEL;
    this.client = axios.create({
      baseURL: env.OLLAMA_URL,
      timeout: 120000, // 2 min para inferencia
    });
  }

  /**
   * Verifica si Ollama está disponible y descarga el modelo si es necesario.
   * Se ejecuta al iniciar el sistema.
   */
  async initialize(): Promise<void> {
    try {
      // Verificar que Ollama responde
      await this.client.get('/api/tags');
      logger.info(`Ollama conectado en ${env.OLLAMA_URL}`);

      // Verificar si el modelo existe, si no, descargarlo
      const models = await this.client.get('/api/tags');
      const modelExists = models.data?.models?.some(
        (m: any) => m.name === this.model || m.name.startsWith(this.model.split(':')[0])
      );

      if (!modelExists) {
        logger.info(`Descargando modelo ${this.model}... (esto puede tomar varios minutos)`);
        await this.client.post('/api/pull', {
          name: this.model,
          stream: false,
        });
        logger.info(`Modelo ${this.model} descargado exitosamente`);
      } else {
        logger.info(`Modelo ${this.model} disponible`);
      }

      this.isAvailable = true;
    } catch (error) {
      logger.warn(`Ollama no disponible: ${error}. Se usarán fallbacks locales.`);
      this.isAvailable = false;
    }
  }

  /**
   * Genera texto usando el modelo local.
   * Si Ollama no está disponible, retorna null para usar fallback.
   */
  async generate(prompt: string, maxTokens: number = 500): Promise<string | null> {
    if (!this.isAvailable) return null;

    try {
      const response = await this.client.post<OllamaResponse>('/api/generate', {
        model: this.model,
        prompt,
        stream: false,
        options: {
          num_predict: maxTokens,
          temperature: 0.3,     // Baja temperatura para resúmenes precisos
          top_p: 0.9,
          repeat_penalty: 1.1,
        },
      });

      return response.data.response?.trim() || null;
    } catch (error) {
      logger.error(`Error generando con Ollama: ${error}`);
      return null;
    }
  }

  /**
   * Genera un resumen de noticia deportiva.
   */
  async summarizeNews(title: string, content: string): Promise<string | null> {
    const truncatedContent = content.substring(0, 2000);
    const prompt = `Eres un periodista deportivo experto. Resume la siguiente noticia en exactamente 2-3 oraciones claras y concisas en español. Solo devuelve el resumen, sin explicaciones adicionales.

Título: ${title}

Contenido: ${truncatedContent}

Resumen:`;

    return this.generate(prompt, 200);
  }

  /**
   * Clasifica una noticia en una categoría deportiva.
   */
  async classifyNews(title: string, description: string): Promise<string | null> {
    const prompt = `Clasifica esta noticia deportiva en UNA sola categoría. Responde SOLO con el nombre de la categoría, sin explicación.

Categorías disponibles: Fútbol, Baloncesto, Tenis, MMA, Esports, Fórmula 1, NFL, Béisbol, Ciclismo, Otros

Título: ${title}
Descripción: ${description}

Categoría:`;

    const result = await this.generate(prompt, 20);
    if (!result) return null;

    // Limpiar y validar la respuesta
    const validCategories = ['Fútbol', 'Baloncesto', 'Tenis', 'MMA', 'Esports', 'Fórmula 1', 'NFL', 'Béisbol', 'Ciclismo', 'Otros'];
    const cleaned = result.trim().replace(/[^a-záéíóúñü\s0-9]/gi, '').trim();

    return validCategories.find(c =>
      cleaned.toLowerCase().includes(c.toLowerCase())
    ) || null;
  }

  /**
   * Genera tags automáticos para una noticia.
   */
  async generateTags(title: string, content: string): Promise<string[]> {
    const prompt = `Genera exactamente 5 tags cortos (1-2 palabras cada uno) para esta noticia deportiva. Responde SOLO con los tags separados por comas, sin numeración ni explicación.

Título: ${title}
Contenido: ${content.substring(0, 1000)}

Tags:`;

    const result = await this.generate(prompt, 60);
    if (!result) return [];

    return result
      .split(',')
      .map(t => t.trim().toLowerCase().replace(/[^a-záéíóúñü\s0-9-]/gi, ''))
      .filter(t => t.length > 1 && t.length < 30)
      .slice(0, 8);
  }

  /** Retorna si el servicio está disponible */
  getStatus(): boolean {
    return this.isAvailable;
  }
}

// Singleton
export const ollamaService = new OllamaService();
