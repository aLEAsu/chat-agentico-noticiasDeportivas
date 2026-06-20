import Link from 'next/link';
import { ChevronLeft, ArrowRight } from 'lucide-react';
import { NewsCard } from '@/components/news/NewsCard';
import { getApiBase } from '@/lib/api-base';

async function getCategoryData(slug: string, page: number) {
  const API = getApiBase();
  try {
    const res = await fetch(`${API}/categories/${slug}/news?page=${page}&limit=20`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return { news: [], category: null, pagination: null };
    const data = await res.json();
    return { news: data.data || [], category: data.category, pagination: data.pagination };
  } catch {
    return { news: [], category: null, pagination: null };
  }
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { page?: string };
}) {
  const page = parseInt(searchParams.page || '1');
  const { news, category, pagination } = await getCategoryData(params.slug, page);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <section className="hero-panel">
        <Link href="/" className="btn-ghost inline-flex px-0">
          <ChevronLeft className="h-4 w-4" />
          Volver a portada
        </Link>

        <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="eyebrow mb-4">Cobertura por disciplina</div>
            <h1 className="text-4xl font-bold text-[color:var(--text)] md:text-5xl">
              {category ? `${category.icon} ${category.name}` : 'Categoria'}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-[color:var(--muted)]">
              {pagination?.total || 0} noticias publicadas en esta vertical editorial.
            </p>
          </div>

          <div className="card-static p-5 lg:max-w-sm">
            <p className="text-sm leading-7 text-[color:var(--muted)]">
              Usa esta vista para revisar consistencia de clasificacion, volumen de cobertura y calidad del contenido por deporte.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-8">
        {news.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {news.map((item: any) => (
              <NewsCard key={item.id} news={item} />
            ))}
          </div>
        ) : (
          <div className="card-static p-10 text-center">
            <h2 className="text-2xl font-bold text-[color:var(--text)]">No hay noticias publicadas en esta categoria.</h2>
            <p className="mt-2 text-[color:var(--muted)]">Esto puede indicar falta de ingesta, clasificacion pendiente o ausencia real de datos.</p>
          </div>
        )}
      </section>

      {pagination && pagination.totalPages > 1 && (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {page > 1 && (
            <Link href={`/category/${params.slug}?page=${page - 1}`} className="btn-secondary">
              Anterior
            </Link>
          )}
          <span className="stat-chip">Pagina {page} de {pagination.totalPages}</span>
          {page < pagination.totalPages && (
            <Link href={`/category/${params.slug}?page=${page + 1}`} className="btn-primary">
              Siguiente
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
