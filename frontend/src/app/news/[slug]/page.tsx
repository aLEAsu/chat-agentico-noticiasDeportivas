import Link from 'next/link';
import { ChevronLeft, Clock3, Eye, User, ExternalLink, Tag } from 'lucide-react';
import { NewsCard } from '@/components/news/NewsCard';
import ClientImage from '@/components/ui/ClientImage';
import { getApiBase } from '@/lib/api-base';

async function getNewsDetail(slug: string) {
  const API = getApiBase();
  try {
    const res = await fetch(`${API}/news/${slug}`, { next: { revalidate: 30 } });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data;
  } catch {
    return null;
  }
}

export default async function NewsDetailPage({ params }: { params: { slug: string } }) {
  const news = await getNewsDetail(params.slug);

  if (!news) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="card-static p-10 text-center">
          <h1 className="text-3xl font-bold text-[color:var(--text)]">No pudimos cargar esta noticia.</h1>
          <p className="mt-3 text-[color:var(--muted)]">Puede no existir, no estar publicada o haber fallado la consulta al backend.</p>
          <Link href="/" className="btn-primary mt-6">Volver al inicio</Link>
        </div>
      </div>
    );
  }

  const publishedDate = news.publishedAt
    ? new Date(news.publishedAt).toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Fecha no disponible';

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <article className="space-y-6">
          <div className="hero-panel">
            <Link href="/" className="btn-ghost inline-flex px-0">
              <ChevronLeft className="h-4 w-4" />
              Volver a portada
            </Link>

            {news.category && (
              <div className="mt-5">
                <span
                  className="badge"
                  style={{
                    backgroundColor: `${news.category.color || '#0f766e'}18`,
                    color: news.category.color || '#0f766e',
                  }}
                >
                  {news.category.name}
                </span>
              </div>
            )}

            <h1 className="mt-4 text-4xl font-bold leading-tight text-[color:var(--text)] md:text-5xl">
              {news.title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-[color:var(--muted)]">
              <span className="flex items-center gap-2"><Clock3 className="h-4 w-4" />{publishedDate}</span>
              {news.author && <span className="flex items-center gap-2"><User className="h-4 w-4" />{news.author}</span>}
              <span className="flex items-center gap-2"><Eye className="h-4 w-4" />{news.viewCount} vistas</span>
              <span>Fuente: {news.source?.name}</span>
            </div>
          </div>

          {news.imageUrl && (
            <div className="card-static overflow-hidden">
              <ClientImage
                src={news.imageUrl}
                alt={news.title}
                className="max-h-[520px] w-full object-cover"
              />
            </div>
          )}

          {news.summary && (
            <div className="card-static p-6">
              <div className="eyebrow mb-4">Sintesis editorial IA</div>
              <p className="text-base leading-8 text-[color:var(--muted-strong)]">{news.summary}</p>
            </div>
          )}

          <div className="card-static p-6 md:p-8">
            <div className="space-y-5 text-base leading-8 text-[color:var(--muted-strong)]">
              {news.content.split('\n').filter(Boolean).map((paragraph: string, index: number) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </div>

          {news.tags && news.tags.length > 0 && (
            <div className="card-static p-6">
              <div className="mb-4 flex items-center gap-2 text-[color:var(--muted)]">
                <Tag className="h-4 w-4" />
                <span className="text-sm font-semibold uppercase tracking-[0.18em]">Tags</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {news.tags.map((item: any) => (
                  <Link
                    key={item.tag.slug}
                    href={`/search?q=${encodeURIComponent(item.tag.name)}`}
                    className="stat-chip"
                  >
                    #{item.tag.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </article>

        <aside className="space-y-6">
          <div className="card-static p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">Contexto</p>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
              Esta vista permite evaluar calidad del resumen, limpieza del contenido recolectado y coherencia de metadata.
            </p>
            <a
              href={news.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary mt-5 w-full justify-center"
            >
              <ExternalLink className="h-4 w-4" />
              Abrir fuente original
            </a>
          </div>

          {news.relatedNews && news.relatedNews.length > 0 && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">Relacionadas</p>
                <h2 className="mt-1 text-2xl font-bold text-[color:var(--text)]">Mas contexto</h2>
              </div>
              {news.relatedNews.map((item: any) => (
                <NewsCard key={item.id} news={item} variant="compact" />
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
