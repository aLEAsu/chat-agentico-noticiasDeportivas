// ============================================
// HERMES AGENT — AGENTE RECOLECTOR DE NOTICIAS
// Agente autónomo #1: Scraping ético via RSS,
// deduplicación, embeddings, rate limiting.
// ============================================

import axios from 'axios';
import * as cheerio from 'cheerio';
import { HermesBaseAgent } from '../../hermes-core/base-agent';
import { AgentExecutionResult } from '../../hermes-core/types';
import { prisma } from '../../database/prisma';
import { embeddingService } from '../../services/embedding.service';
import { env } from '../../config/environment';
import { generateSlug, cleanHtml, delay, withRetry } from '../../utils/helpers';
import { NEWS_SOURCES, SourceConfig } from './sources';
import { orchestrator } from '../../hermes-core/agent-orchestrator';

interface ParsedNewsItem {
  title: string;
  description: string;
  content: string;
  author: string | null;
  imageUrl: string | null;
  originalUrl: string;
  publishedAt: Date | null;
  sourceName: string;
}

export class CollectorAgent extends HermesBaseAgent {
  private knownUrls: Set<string> = new Set();
  private readonly recentNewsCutoffMs = env.HERMES_RECENT_NEWS_MAX_AGE_HOURS * 3600000;
  private readonly categoryDailyLimit = env.HERMES_CATEGORY_DAILY_LIMIT;

  constructor() {
    super({
      name: 'collector',
      description: 'Recolector autónomo de noticias deportivas via RSS',
      intervalMs: env.HERMES_COLLECTOR_INTERVAL_MS,
      maxRetries: env.HERMES_MAX_RETRIES,
      rateLimitMs: env.HERMES_RATE_LIMIT_MS,
      autoStart: true,
    });
  }

  /** Carga URLs existentes para deduplicación rápida en memoria */
  private async loadKnownUrls(): Promise<void> {
    try {
      const existing = await prisma.news.findMany({ select: { originalUrl: true } });
      existing.forEach((n) => this.knownUrls.add(n.originalUrl));
      this.logger.info(`Cache de deduplicación: ${this.knownUrls.size} URLs cargadas`);
    } catch {
      this.logger.warn('No se pudo cargar cache de URLs — se continúa sin cache');
    }
  }

  protected async execute(): Promise<AgentExecutionResult> {
    const startedAt = new Date();
    const errors: string[] = [];
    let totalProcessed = 0;

    // Recargar cache de URLs al inicio de cada ciclo
    await this.loadKnownUrls();

    for (const source of NEWS_SOURCES) {
      const processedBeforeSource = totalProcessed;
      try {
        this.logger.info(`Scrapeando fuente: ${source.name} (${source.feedUrl})`);

        const items = await this.fetchFeed(source);
        this.logger.info(`${items.length} items parseados de ${source.name}`);

        if (items.length === 0) {
          this.logger.warn(`${source.name}: feed vacío o inaccesible`);
          continue;
        }

        for (const item of items) {
          try {
            // Deduplicar por URL
            if (this.knownUrls.has(item.originalUrl)) continue;

            // Deduplicar por título similar (previene noticias duplicadas de distintas fuentes)
            const titleDuplicate = await prisma.news.findFirst({
              where: { title: { equals: item.title, mode: 'insensitive' } },
              select: { id: true },
            });
            if (titleDuplicate) {
              this.knownUrls.add(item.originalUrl);
              continue;
            }

            // Almacenar noticia
            const stored = await this.storeNewsItem(item, source);
            this.knownUrls.add(item.originalUrl);
            if (!stored) continue;
            totalProcessed++;

            this.logger.info(`✓ Almacenada: "${item.title.substring(0, 60)}..." [${source.name}]`);

          } catch (itemErr) {
            const msg = `Item error [${source.name}]: ${itemErr}`;
            this.logger.error(msg);
            errors.push(msg);
          }
        }

        if (totalProcessed > processedBeforeSource) {
          orchestrator.triggerAgent('analyzer').catch((error) => {
            this.logger.warn(`No se pudo disparar analyzer tras ${source.name}: ${error}`);
          });
        }

        // Rate limiting entre fuentes RSS
        await delay(this.config.rateLimitMs);
      } catch (sourceErr) {
        const msg = `Fuente error [${source.name}]: ${sourceErr}`;
        this.logger.error(msg);
        errors.push(msg);
      }
    }

    this.logger.info(`Ciclo completado: ${totalProcessed} noticias nuevas, ${errors.length} errores`);

    return {
      success: true,
      agent: this.config.name,
      startedAt,
      completedAt: new Date(),
      itemsProcessed: totalProcessed,
      errors,
      metadata: { sourcesProcessed: NEWS_SOURCES.length, knownUrls: this.knownUrls.size },
    };
  }

  /**
   * Obtiene y parsea un feed RSS con reintentos automáticos.
   */
  private async fetchFeed(source: SourceConfig): Promise<ParsedNewsItem[]> {
    return withRetry(async () => {
      const response = await axios.get(source.feedUrl, {
        timeout: 20000,
        headers: {
          'User-Agent': 'HermesAgent/1.0 (Educational Sports Aggregator; contact: admin@hermes.local)',
          'Accept': 'application/rss+xml, application/xml, text/xml, application/atom+xml, */*',
        },
        // Aceptar cualquier status para inspeccionar el cuerpo
        validateStatus: (status) => status < 500,
      });

      if (response.status !== 200) {
        this.logger.warn(`${source.name} retornó status ${response.status}`);
        return [];
      }

      return this.parseRssFeed(response.data, source);
    }, this.config.maxRetries, 3000);
  }

  /**
   * Parsea XML RSS/Atom y extrae noticias limpias.
   */
  private parseRssFeed(xml: string, source: SourceConfig): ParsedNewsItem[] {
    const $ = cheerio.load(xml, { xmlMode: true });
    const items: ParsedNewsItem[] = [];

    // Soportar tanto RSS <item> como Atom <entry>
    const entries = $('item').length > 0 ? $('item') : $('entry');

    entries.each((_, el) => {
      try {
        // Título
        const title = $(el).find('title').first().text().trim();
        if (!title || title.length < 5) return;

        // URL original
        let link = $(el).find('link').first().text().trim();
        if (!link) link = $(el).find('link').first().attr('href') || '';
        if (!link) return;

        // Descripción
        const rawDesc = $(el).find('description').first().text().trim()
          || $(el).find('summary').first().text().trim()
          || '';
        const description = cleanHtml(rawDesc) || title;

        // Contenido completo
        const rawContent = $(el).find('content\\:encoded').text().trim()
          || $(el).find('content').text().trim()
          || rawDesc;
        const content = cleanHtml(rawContent) || description;

        // Imagen: buscar en múltiples posiciones
        const imageUrl =
          $(el).find('media\\:content').attr('url')
          || $(el).find('media\\:thumbnail').attr('url')
          || $(el).find('enclosure[type^="image"]').attr('url')
          || $(el).find('enclosure').attr('url')
          || this.extractImageFromHtml(rawDesc)
          || null;

        // Autor
        const author =
          $(el).find('dc\\:creator').text().trim()
          || $(el).find('author name').text().trim()
          || $(el).find('author').text().trim()
          || null;

        // Fecha de publicación
        const dateStr = $(el).find('pubDate').text().trim()
          || $(el).find('published').text().trim()
          || $(el).find('updated').text().trim();
        const publishedAt = dateStr ? new Date(dateStr) : null;

        if (!publishedAt) {
          return;
        }

        // Validar fecha: no aceptar fechas futuras o más antiguas que la ventana operativa
        if (isNaN(publishedAt.getTime()) || publishedAt > new Date()) {
          return;
        }

        const ageMs = Date.now() - publishedAt.getTime();
        if (ageMs > this.recentNewsCutoffMs) {
          return;
        }

        items.push({
          title: cleanHtml(title),
          description: description.substring(0, 1000),
          content: content.substring(0, 10000),
          author: author ? author.substring(0, 200) : null,
          imageUrl,
          originalUrl: link,
          publishedAt,
          sourceName: source.name,
        });
      } catch {
        // Item malformado, ignorar silenciosamente
      }
    });

    return items;
  }

  /** Extrae URL de imagen de HTML embebido en descripción */
  private extractImageFromHtml(html: string): string | null {
    const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    return match?.[1] || null;
  }

  /**
   * Detecta categoría deportiva basándose en keywords del contenido.
   */
  private detectCategory(title: string, description: string, defaultCat: string): string {
    const text = `${title} ${description}`.toLowerCase();

    const rules: [string, string[]][] = [
      ['Fútbol', ['fútbol', 'football', 'soccer', 'gol ', 'liga', 'champions', 'premier league', 'laliga', 'serie a', 'bundesliga', 'ligue 1', 'copa del rey', 'europa league', 'real madrid', 'barcelona', 'messi', 'mbappé', 'haaland']],
      ['Baloncesto', ['basketball', 'baloncesto', 'nba', 'euroliga', 'basket', 'canasta', 'lebron', 'lakers', 'celtics']],
      ['Tenis', ['tennis', 'tenis', 'atp', 'wta', 'wimbledon', 'roland garros', 'us open', 'australian open', 'nadal', 'djokovic', 'sinner', 'alcaraz']],
      ['MMA', ['mma', 'ufc', 'bellator', 'boxing', 'boxeo', 'pelea', 'fight', 'knockout', 'ko ', 'mcgregor']],
      ['Esports', ['esports', 'e-sports', 'gaming', 'league of legends', 'valorant', 'csgo', 'cs2', 'dota', 'worlds']],
      ['Fórmula 1', ['formula 1', 'fórmula 1', 'f1 ', ' f1', 'verstappen', 'hamilton', 'grand prix', 'leclerc', 'ferrari f1', 'red bull racing']],
      ['NFL', ['nfl', 'football americano', 'super bowl', 'touchdown', 'quarterback', 'patriots', 'chiefs']],
      ['Béisbol', ['baseball', 'béisbol', 'beisbol', 'mlb', 'home run', 'world series']],
      ['Ciclismo', ['cycling', 'ciclismo', 'tour de france', 'giro', 'vuelta a españa', 'pogačar']],
    ];

    for (const [category, keywords] of rules) {
      if (keywords.some((kw) => text.includes(kw))) {
        return category;
      }
    }

    return defaultCat;
  }

  /**
   * Almacena una noticia en PostgreSQL con su embedding vectorial.
   */
  private async storeNewsItem(item: ParsedNewsItem, source: SourceConfig): Promise<boolean> {
    // Obtener o crear la fuente
    let dbSource = await prisma.source.findUnique({ where: { name: item.sourceName } });
    if (!dbSource) {
      dbSource = await prisma.source.create({
        data: { name: item.sourceName, url: source.feedUrl },
      });
    }

    // Detectar categoría
    const categoryName = this.detectCategory(item.title, item.description, source.defaultCategory);
    const category = await prisma.category.findFirst({ where: { name: categoryName } });
    const recentWindowStart = new Date(Date.now() - 24 * 3600000);

    // Limitar el almacenamiento a 10 noticias por categoría cada 24h
    const categoryNewsCount = await prisma.news.count({
      where: {
        categoryId: category?.id || null,
        scrapedAt: { gte: recentWindowStart },
      },
    });

    if (categoryNewsCount >= this.categoryDailyLimit) {
      this.logger.info(
        `Límite alcanzado para categoría ${categoryName}: ${this.categoryDailyLimit} noticias en 24h`
      );
      return false;
    }

    // Crear noticia
    const news = await prisma.news.create({
      data: {
        title: item.title,
        slug: generateSlug(item.title),
        description: item.description,
        content: item.content,
        author: item.author,
        imageUrl: item.imageUrl,
        originalUrl: item.originalUrl,
        publishedAt: item.publishedAt || new Date(),
        sourceId: dbSource.id,
        categoryId: category?.id || null,
        isPublished: false, // Se publica tras análisis del Agente 2
      },
    });

    // Generar embedding para búsqueda semántica con pgvector
    try {
      const embText = `${item.title} ${item.description} ${item.content.substring(0, 500)}`;
      await embeddingService.storeEmbedding(news.id, embText);
    } catch (embErr) {
      this.logger.warn(`Embedding fallido para ${news.id}: ${embErr}`);
    }

    return true;
  }
}
