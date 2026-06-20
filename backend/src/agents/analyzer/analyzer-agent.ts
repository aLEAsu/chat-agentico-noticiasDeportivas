// ============================================
// HERMES AGENT — AGENTE ANALIZADOR Y PUBLICADOR
// Agente autónomo #2: Usa Gemma4 via Ollama para
// resumir, clasificar, generar tags, detectar
// tendencias y publicar noticias.
// ============================================

import { HermesBaseAgent } from '../../hermes-core/base-agent';
import { AgentExecutionResult } from '../../hermes-core/types';
import { prisma } from '../../database/prisma';
import { embeddingService } from '../../services/embedding.service';
import { ollamaService } from '../../services/ollama.service';
import { env } from '../../config/environment';
import { extractKeywords, generateSlug } from '../../utils/helpers';

export class AnalyzerAgent extends HermesBaseAgent {
  constructor() {
    super({
      name: 'analyzer',
      description: 'Analizador autónomo con IA Gemma4 — resume, clasifica y publica',
      intervalMs: env.HERMES_ANALYZER_INTERVAL_MS,
      maxRetries: env.HERMES_MAX_RETRIES,
      rateLimitMs: env.HERMES_RATE_LIMIT_MS,
      autoStart: true,
    });
  }

  protected async execute(): Promise<AgentExecutionResult> {
    const startedAt = new Date();
    const errors: string[] = [];
    let totalProcessed = 0;

    try {
      // 1. Obtener noticias pendientes de análisis
      const pending = await prisma.news.findMany({
        where: {
          isAnalyzed: false,
          publishedAt: {
            gte: new Date(Date.now() - env.HERMES_RECENT_NEWS_MAX_AGE_HOURS * 3600000),
          },
        },
        include: { source: true, category: true },
        orderBy: { scrapedAt: 'desc' },
        take: 30, // Lotes de 30 para no saturar Ollama
      });

      this.logger.info(`${pending.length} noticias pendientes de análisis`);

      if (pending.length === 0) {
        this.logger.info('No hay noticias pendientes — ciclo vacío');
        return {
          success: true, agent: this.config.name, startedAt,
          completedAt: new Date(), itemsProcessed: 0, errors: [],
        };
      }

      const aiAvailable = ollamaService.getStatus();
      this.logger.info(`IA Gemma4: ${aiAvailable ? 'ACTIVA' : 'NO DISPONIBLE (usando fallbacks)'}`);

      for (const news of pending) {
        try {
          // 2. Generar resumen con Gemma4 o fallback extractivo
          let summary: string;
          if (aiAvailable) {
            const aiSummary = await ollamaService.summarizeNews(news.title, news.content);
            summary = aiSummary || this.fallbackSummary(news.title, news.content);
          } else {
            summary = this.fallbackSummary(news.title, news.content);
          }

          // 3. Auto-clasificar si no tiene categoría
          let categoryId = news.categoryId;
          if (!categoryId) {
            categoryId = await this.classifyNews(news.title, news.description || '', aiAvailable);
          }

          // 4. Generar tags automáticos
          const tags = await this.generateTags(news.title, news.content, aiAvailable);
          await this.saveTags(news.id, tags);

          // 5. Calcular relevancia
          const relevanceScore = this.calculateRelevance(news);

          // 6. Actualizar noticia: analizada + publicada
          await prisma.news.update({
            where: { id: news.id },
            data: {
              summary,
              isAnalyzed: true,
              isPublished: true,
              categoryId,
              relevanceScore,
              isFeatured: relevanceScore > 0.7,
            },
          });

          totalProcessed++;
          this.logger.info(`✓ Analizada: "${news.title.substring(0, 50)}..." (score: ${relevanceScore.toFixed(2)})`);
        } catch (err) {
          const msg = `Error analizando ${news.id}: ${err}`;
          this.logger.error(msg);
          errors.push(msg);
        }
      }

      // 7. Detectar tendencias globales
      await this.detectTrends();

      // 8. Actualizar noticias destacadas
      await this.updateFeatured();

    } catch (err) {
      const msg = `Error general analyzer: ${err}`;
      this.logger.error(msg);
      errors.push(msg);
    }

    return {
      success: errors.length < totalProcessed, // Exitoso si procesó más de lo que falló
      agent: this.config.name,
      startedAt,
      completedAt: new Date(),
      itemsProcessed: totalProcessed,
      errors,
    };
  }

  /**
   * Resumen extractivo como fallback cuando Gemma4 no está disponible.
   */
  private fallbackSummary(title: string, content: string): string {
    const sentences = content
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 30 && s.length < 500);

    if (sentences.length === 0) return content.substring(0, 300);

    const titleWords = new Set(title.toLowerCase().split(/\s+/).filter((w) => w.length > 3));

    const scored = sentences.map((s, i) => {
      const words = s.toLowerCase().split(/\s+/);
      const overlap = words.filter((w) => titleWords.has(w)).length;
      const posBonus = i < 3 ? 2 : 0;
      return { s, score: overlap + posBonus };
    });

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .sort((a, b) => sentences.indexOf(a.s) - sentences.indexOf(b.s))
      .map((x) => x.s)
      .join('. ') + '.';
  }

  /**
   * Clasifica noticia usando Gemma4 o fallback por keywords.
   */
  private async classifyNews(title: string, description: string, useAI: boolean): Promise<string | null> {
    if (useAI) {
      const aiCategory = await ollamaService.classifyNews(title, description);
      if (aiCategory) {
        const cat = await prisma.category.findFirst({
          where: { name: { equals: aiCategory, mode: 'insensitive' } },
        });
        if (cat) return cat.id;
      }
    }

    // Fallback: clasificación por keywords
    return this.keywordClassify(title, description);
  }

  private async keywordClassify(title: string, description: string): Promise<string | null> {
    const text = `${title} ${description}`.toLowerCase();
    const rules: [string, string[]][] = [
      ['futbol', ['fútbol', 'football', 'soccer', 'gol', 'liga', 'champions', 'premier']],
      ['baloncesto', ['basketball', 'baloncesto', 'nba', 'basket']],
      ['tenis', ['tennis', 'tenis', 'atp', 'wta', 'wimbledon']],
      ['mma', ['mma', 'ufc', 'boxing', 'boxeo', 'fight']],
      ['esports', ['esports', 'gaming', 'league of legends', 'valorant']],
      ['formula-1', ['f1', 'formula 1', 'grand prix']],
      ['nfl', ['nfl', 'super bowl', 'touchdown']],
      ['beisbol', ['baseball', 'béisbol', 'mlb']],
      ['ciclismo', ['cycling', 'ciclismo', 'tour de france']],
    ];

    for (const [slug, keywords] of rules) {
      if (keywords.some((kw) => text.includes(kw))) {
        const cat = await prisma.category.findUnique({ where: { slug } });
        return cat?.id || null;
      }
    }
    return null;
  }

  /**
   * Genera tags con Gemma4 o fallback por extracción de keywords.
   */
  private async generateTags(title: string, content: string, useAI: boolean): Promise<string[]> {
    if (useAI) {
      const aiTags = await ollamaService.generateTags(title, content);
      if (aiTags.length > 0) return aiTags;
    }

    // Fallback: extracción de keywords
    return extractKeywords(`${title} ${content}`, 6);
  }

  private async saveTags(newsId: string, tagNames: string[]): Promise<void> {
    for (const name of tagNames) {
      try {
        const slug = name.toLowerCase().replace(/[^a-záéíóúñü0-9]+/g, '-').replace(/^-|-$/g, '');
        if (!slug || slug.length < 2) continue;

        const tag = await prisma.tag.upsert({
          where: { slug },
          update: { count: { increment: 1 } },
          create: { name, slug, count: 1 },
        });

        await prisma.newsTag.upsert({
          where: { newsId_tagId: { newsId, tagId: tag.id } },
          update: {},
          create: { newsId, tagId: tag.id },
        });
      } catch {
        // Tags duplicados se ignoran
      }
    }
  }

  private calculateRelevance(news: any): number {
    let score = 0.5;
    if (news.content.length > 500) score += 0.1;
    if (news.content.length > 1000) score += 0.05;
    if (news.imageUrl) score += 0.1;
    if (news.author) score += 0.05;

    if (news.publishedAt) {
      const hours = (Date.now() - new Date(news.publishedAt).getTime()) / 3600000;
      if (hours < 6) score += 0.15;
      else if (hours < 24) score += 0.05;
    }

    return Math.min(score, 1.0);
  }

  private async detectTrends(): Promise<void> {
    try {
      const recent = await prisma.news.findMany({
        where: {
          scrapedAt: { gte: new Date(Date.now() - 24 * 3600000) },
          isPublished: true,
        },
        include: { category: true },
      });

      const freq: Record<string, { count: number; category: string }> = {};
      for (const n of recent) {
        const kws = extractKeywords(`${n.title} ${n.description || ''}`, 5);
        for (const kw of kws) {
          if (!freq[kw]) freq[kw] = { count: 0, category: n.category?.name || 'Otros' };
          freq[kw].count++;
        }
      }

      await prisma.trend.updateMany({ where: { isActive: true }, data: { isActive: false } });

      const top = Object.entries(freq).sort((a, b) => b[1].count - a[1].count).slice(0, 20);
      for (const [keyword, data] of top) {
        if (data.count >= 2) {
          await prisma.trend.create({
            data: { keyword, category: data.category, score: data.count / Math.max(recent.length, 1), newsCount: data.count, isActive: true },
          });
        }
      }

      this.logger.info(`${top.length} tendencias detectadas`);
    } catch (err) {
      this.logger.error(`Error detectando tendencias: ${err}`);
    }
  }

  private async updateFeatured(): Promise<void> {
    try {
      await prisma.news.updateMany({ where: { isFeatured: true }, data: { isFeatured: false } });
      const topNews = await prisma.news.findMany({
        where: { isPublished: true, publishedAt: { gte: new Date(Date.now() - 48 * 3600000) } },
        orderBy: [{ relevanceScore: 'desc' }, { viewCount: 'desc' }],
        take: 5,
      });
      for (const n of topNews) {
        await prisma.news.update({ where: { id: n.id }, data: { isFeatured: true } });
      }
    } catch (err) {
      this.logger.error(`Error actualizando featured: ${err}`);
    }
  }
}
