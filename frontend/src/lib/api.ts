// ============================================
// Hermes Agent - API Client
// Cliente HTTP para comunicarse con el backend
// ============================================

import { getApiBase } from './api-base';

/** Fetch wrapper con manejo de errores */
async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const API_BASE = getApiBase();
  const url = `${API_BASE}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    next: { revalidate: 60 }, // ISR: revalidar cada 60s
  });

  if (!res.ok) {
    throw new Error(`API Error: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

// --- News ---
export async function getNews(page = 1, limit = 20, category?: string) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (category) params.set('category', category);
  return fetchApi<any>(`/news?${params}`);
}

export async function getFeaturedNews() {
  return fetchApi<any>('/news/featured');
}

export async function getNewsBySlug(slug: string) {
  return fetchApi<any>(`/news/${slug}`);
}

export async function searchNews(query: string, limit = 20) {
  return fetchApi<any>(`/news/search?q=${encodeURIComponent(query)}&limit=${limit}`);
}

// --- Categories ---
export async function getCategories() {
  return fetchApi<any>('/categories');
}

export async function getCategoryNews(slug: string, page = 1) {
  return fetchApi<any>(`/categories/${slug}/news?page=${page}`);
}

// --- Trends ---
export async function getTrends() {
  return fetchApi<any>('/trends');
}

// --- Admin ---
export async function getAdminMetrics() {
  return fetchApi<any>('/admin/metrics');
}

export async function getAdminLogs(agent?: string, level?: string, limit = 50) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (agent) params.set('agent', agent);
  if (level) params.set('level', level);
  return fetchApi<any>(`/admin/logs?${params}`);
}

export async function getAdminStats() {
  return fetchApi<any>('/admin/stats');
}

export async function triggerAgent(name: string) {
  return fetchApi<any>(`/admin/agents/${name}/trigger`, { method: 'POST' });
}

export async function getHealthCheck() {
  return fetchApi<any>('/admin/health');
}
