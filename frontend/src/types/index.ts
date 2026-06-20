// ============================================
// Hermes Agent - Frontend Types
// ============================================

export interface NewsItem {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  content: string;
  summary: string | null;
  author: string | null;
  imageUrl: string | null;
  originalUrl: string;
  publishedAt: string | null;
  isPublished: boolean;
  isFeatured: boolean;
  viewCount: number;
  relevanceScore: number | null;
  source: { name: string; logo: string | null };
  category: { name: string; slug: string; icon: string | null; color: string | null } | null;
  tags?: Array<{ tag: { name: string; slug: string } }>;
  relatedNews?: NewsItem[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  newsCount: number;
}

export interface Trend {
  id: string;
  keyword: string;
  category: string | null;
  score: number;
  newsCount: number;
  detectedAt: string;
}

export interface AgentMetric {
  name: string;
  status: string;
  lastRun: string | null;
  totalRuns: number;
  totalItemsProcessed: number;
  totalErrors: number;
  avgExecutionTimeMs: number;
  isScheduled: boolean;
  nextRun: string | null;
}

export interface LogEntry {
  id: string;
  agent: string;
  level: string;
  message: string;
  metadata: any;
  createdAt: string;
}
