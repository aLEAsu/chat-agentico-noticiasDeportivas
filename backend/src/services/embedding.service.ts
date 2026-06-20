// ============================================
// Hermes Agent - Embedding Service
// Genera embeddings vectoriales para búsqueda
// semántica usando un modelo TF-IDF local
// (sin dependencia externa obligatoria)
// ============================================

import { prisma } from '../database/prisma';
import { createAgentLogger } from '../utils/logger';
import { env } from '../config/environment';
import crypto from 'crypto';

const logger = createAgentLogger('embedding-service');

/**
 * Servicio de embeddings vectoriales.
 * Usa un enfoque TF-IDF hasheado de dimensión fija
 * para generar vectores sin dependencias externas.
 * Compatible con pgvector para similarity search.
 */
export class EmbeddingService {
  private dimension: number;

  constructor() {
    this.dimension = env.EMBEDDING_DIMENSION;
  }

  /**
   * Genera un embedding vectorial para un texto dado.
   * Usa hashing trick (feature hashing) para crear
   * un vector de dimensión fija sin vocabulario.
   */
  generateEmbedding(text: string): number[] {
    const cleanText = text.toLowerCase().replace(/[^\w\sáéíóúñü]/g, '');
    const words = cleanText.split(/\s+/).filter((w) => w.length > 2);

    // Vector de dimensión fija inicializado en 0
    const vector = new Float32Array(this.dimension);

    // Feature hashing: cada palabra se hashea a una posición del vector
    for (const word of words) {
      const hash = crypto.createHash('md5').update(word).digest();
      const index = hash.readUInt32LE(0) % this.dimension;
      const sign = hash.readUInt32LE(4) % 2 === 0 ? 1 : -1;
      vector[index] += sign;
    }

    // Bi-gramas para capturar contexto
    for (let i = 0; i < words.length - 1; i++) {
      const bigram = words[i] + '_' + words[i + 1];
      const hash = crypto.createHash('md5').update(bigram).digest();
      const index = hash.readUInt32LE(0) % this.dimension;
      const sign = hash.readUInt32LE(4) % 2 === 0 ? 1 : -1;
      vector[index] += sign * 0.5; // Peso menor para bi-gramas
    }

    // Normalizar L2 para cosine similarity
    const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (norm > 0) {
      for (let i = 0; i < this.dimension; i++) {
        vector[i] /= norm;
      }
    }

    return Array.from(vector);
  }

  /**
   * Almacena el embedding de una noticia en PostgreSQL/pgvector
   */
  async storeEmbedding(newsId: string, text: string): Promise<void> {
    const vector = this.generateEmbedding(text);
    const vectorStr = `[${vector.join(',')}]`;

    try {
      // Upsert: crear o actualizar el registro en news_embeddings
      const existing = await prisma.newsEmbedding.findUnique({
        where: { newsId },
      });

      if (existing) {
        await prisma.$executeRawUnsafe(
          `UPDATE news_embeddings SET embedding = $1::vector WHERE "newsId" = $2`,
          vectorStr,
          newsId
        );
      } else {
        const embRecord = await prisma.newsEmbedding.create({
          data: { newsId },
        });
        await prisma.$executeRawUnsafe(
          `UPDATE news_embeddings SET embedding = $1::vector WHERE id = $2`,
          vectorStr,
          embRecord.id
        );
      }

      logger.debug(`Embedding almacenado para noticia ${newsId}`);
    } catch (error) {
      logger.error(`Error almacenando embedding: ${error}`);
      throw error;
    }
  }

  /**
   * Busca noticias similares usando cosine similarity de pgvector
   */
  async findSimilar(
    text: string,
    limit: number = 10,
    threshold: number = env.SIMILARITY_THRESHOLD
  ): Promise<Array<{ newsId: string; similarity: number }>> {
    const vector = this.generateEmbedding(text);
    const vectorStr = `[${vector.join(',')}]`;

    try {
      const results = await prisma.$queryRawUnsafe<
        Array<{ newsId: string; similarity: number }>
      >(
        `SELECT ne."newsId", 1 - (ne.embedding <=> $1::vector) as similarity
         FROM news_embeddings ne
         WHERE ne.embedding IS NOT NULL
         ORDER BY ne.embedding <=> $1::vector
         LIMIT $2`,
        vectorStr,
        limit
      );

      return results.filter((r) => r.similarity >= threshold);
    } catch (error) {
      logger.error(`Error en búsqueda semántica: ${error}`);
      return [];
    }
  }

  /**
   * Encuentra noticias similares a una noticia existente
   */
  async findSimilarToNews(
    newsId: string,
    limit: number = 5
  ): Promise<Array<{ newsId: string; similarity: number }>> {
    try {
      const results = await prisma.$queryRawUnsafe<
        Array<{ newsId: string; similarity: number }>
      >(
        `SELECT ne2."newsId", 1 - (ne1.embedding <=> ne2.embedding) as similarity
         FROM news_embeddings ne1
         JOIN news_embeddings ne2 ON ne1."newsId" != ne2."newsId"
         WHERE ne1."newsId" = $1 AND ne1.embedding IS NOT NULL AND ne2.embedding IS NOT NULL
         ORDER BY ne1.embedding <=> ne2.embedding
         LIMIT $2`,
        newsId,
        limit
      );

      return results;
    } catch (error) {
      logger.error(`Error buscando similares: ${error}`);
      return [];
    }
  }

  /**
   * Búsqueda semántica de noticias con datos completos
   */
  async semanticSearch(
    query: string,
    limit: number = 20
  ): Promise<
    Array<{
      id: string;
      title: string;
      description: string | null;
      imageUrl: string | null;
      slug: string;
      similarity: number;
      publishedAt: Date | null;
      categoryName: string | null;
    }>
  > {
    const vector = this.generateEmbedding(query);
    const vectorStr = `[${vector.join(',')}]`;

    try {
      const results = await prisma.$queryRawUnsafe<any[]>(
        `SELECT n.id, n.title, n.description, n."imageUrl", n.slug,
                1 - (ne.embedding <=> $1::vector) as similarity,
                n."publishedAt", c.name as "categoryName"
         FROM news_embeddings ne
         JOIN news n ON ne."newsId" = n.id
         LEFT JOIN categories c ON n."categoryId" = c.id
         WHERE ne.embedding IS NOT NULL
           AND n."isPublished" = true
           AND n."publishedAt" >= $3
         ORDER BY ne.embedding <=> $1::vector
         LIMIT $2`,
        vectorStr,
        limit,
        new Date(Date.now() - env.HERMES_RECENT_NEWS_MAX_AGE_HOURS * 3600000)
      );

      return results;
    } catch (error) {
      logger.error(`Error en semantic search: ${error}`);
      return [];
    }
  }
}

export const embeddingService = new EmbeddingService();
