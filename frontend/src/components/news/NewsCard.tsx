 'use client';

import Link from 'next/link';
import ClientImage from '@/components/ui/ClientImage';
import { Clock3, Eye, ArrowUpRight } from 'lucide-react';
import type { NewsItem } from '@/types';

interface NewsCardProps {
  news: NewsItem;
  variant?: 'default' | 'featured' | 'compact';
}

export function NewsCard({ news, variant = 'default' }: NewsCardProps) {
  const timeAgo = news.publishedAt ? getTimeAgo(new Date(news.publishedAt)) : 'Reciente';

  if (variant === 'compact') {
    return (
      <Link href={`/news/${news.slug}`} className="card group flex gap-4 p-4">
        <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded-[20px] bg-[rgba(15,118,110,0.08)]">
          {news.imageUrl ? (
            <ClientImage
              src={news.imageUrl}
              alt={news.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <span className="text-3xl">{news.category?.icon || 'H'}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[color:var(--muted)]">
            <span>{news.source?.name}</span>
            <span className="h-1 w-1 rounded-full bg-[rgba(114,82,53,0.38)]" />
            <span>{timeAgo}</span>
          </div>
          <h3 className="line-clamp-3 text-base font-bold leading-6 text-[color:var(--text)] group-hover:text-[color:var(--brand-strong)]">
            {news.title}
          </h3>
        </div>
      </Link>
    );
  }

  if (variant === 'featured') {
    return (
      <Link href={`/news/${news.slug}`} className="card group relative min-h-[460px]">
        <div className="absolute inset-0">
          {news.imageUrl ? (
            <ClientImage
              src={news.imageUrl}
              alt={news.title}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,rgba(15,118,110,0.22),rgba(180,83,9,0.18))] text-7xl">
              {news.category?.icon || 'H'}
            </div>
          )}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(24,19,16,0.06),rgba(24,19,16,0.82))]" />
        </div>

        <div className="relative flex h-full flex-col justify-end p-7 md:p-8">
          {news.category && (
            <span
              className="badge mb-4 w-fit text-white"
              style={{ backgroundColor: news.category.color || '#0f766e' }}
            >
              {news.category.name}
            </span>
          )}
          <h2 className="max-w-2xl text-3xl font-bold leading-tight text-white md:text-4xl">
            {news.title}
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-7 text-white/78 md:text-base">
            {news.summary || news.description}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-medium uppercase tracking-[0.16em] text-white/74">
            <span>{news.source?.name}</span>
            <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{timeAgo}</span>
            <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{news.viewCount}</span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link href={`/news/${news.slug}`} className="card group flex h-full flex-col">
      <div className="relative aspect-[16/10] overflow-hidden bg-[rgba(15,118,110,0.08)]">
        {news.imageUrl ? (
          <ClientImage
            src={news.imageUrl}
            alt={news.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-5xl text-[color:var(--muted)]">
            {news.category?.icon || 'H'}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          {news.category ? (
            <span
              className="badge"
              style={{
                backgroundColor: `${news.category.color || '#0f766e'}18`,
                color: news.category.color || '#0f766e',
              }}
            >
              {news.category.name}
            </span>
          ) : (
            <span className="badge bg-[rgba(114,82,53,0.08)] text-[color:var(--muted)]">General</span>
          )}
          <ArrowUpRight className="h-4 w-4 text-[color:var(--muted)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[color:var(--brand)]" />
        </div>

        <h3 className="line-clamp-3 text-xl font-bold leading-7 text-[color:var(--text)] group-hover:text-[color:var(--brand-strong)]">
          {news.title}
        </h3>
        <p className="mt-3 line-clamp-3 text-sm leading-7 text-[color:var(--muted)]">
          {news.summary || news.description}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          <span>{news.source?.name}</span>
          <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{timeAgo}</span>
        </div>
      </div>
    </Link>
  );
}

function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return 'Ahora';
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}
