import Link from 'next/link';
import { ArrowRight, Flame, TrendingUp, Clock3, Newspaper } from 'lucide-react';
import { NewsCard } from '@/components/news/NewsCard';
import { getApiBase } from '@/lib/api-base';

async function getData() {
  const API = getApiBase();

  try {
    const [newsRes, featuredRes, trendsRes, categoriesRes] = await Promise.all([
      fetch(`${API}/news?limit=12`, { next: { revalidate: 60 } }),
      fetch(`${API}/news/featured`, { next: { revalidate: 60 } }),
      fetch(`${API}/trends`, { next: { revalidate: 120 } }),
      fetch(`${API}/categories`, { next: { revalidate: 300 } }),
    ]);

    const [news, featured, trends, categories] = await Promise.all([
      newsRes.ok ? newsRes.json() : { data: [] },
      featuredRes.ok ? featuredRes.json() : { data: [] },
      trendsRes.ok ? trendsRes.json() : { data: [] },
      categoriesRes.ok ? categoriesRes.json() : { data: [] },
    ]);

    return {
      news: news.data || [],
      featured: featured.data || [],
      trends: trends.data || [],
      categories: categories.data || [],
    };
  } catch {
    return { news: [], featured: [], trends: [], categories: [] };
  }
}

export default async function HomePage() {
  const { news, featured, trends, categories } = await getData();
  const lead = featured[0] || news[0];
  const rail = news.slice(0, 6);
  const sideFeatured = featured.slice(1, 3);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-6 md:py-8">
      <section className="hero-panel">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="eyebrow mb-4">
              <Flame className="h-3.5 w-3.5" />
              Fresh sports coverage
            </div>
            <h1 className="max-w-4xl text-4xl font-extrabold leading-tight md:text-5xl">
              Portada deportiva enfocada solo en noticias recientes y realmente publicables.
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-8 text-[color:var(--muted)]">
              Hermes filtra contenido de las ultimas 48 horas, limita el volumen por categoria y acelera la publicacion de lo nuevo.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/search" className="btn-primary">
                Explorar noticias
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/admin" className="btn-secondary">
                Centro de control
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <div className="stat-chip">
                <Clock3 className="h-4 w-4 text-[color:var(--brand)]" />
                Maximo 48 horas de antiguedad
              </div>
              <div className="stat-chip">
                <Newspaper className="h-4 w-4 text-[color:var(--brand)]" />
                10 noticias por categoria cada 24h
              </div>
            </div>
          </div>

          <div className="card-static p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[color:var(--muted)]">Estado del feed</p>
                <h2 className="mt-1 text-2xl font-extrabold">Cobertura activa</h2>
              </div>
              <TrendingUp className="h-6 w-6 text-[color:var(--brand)]" />
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface-2)] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">Destacadas</p>
                <p className="mt-2 text-3xl font-extrabold">{featured.length}</p>
                <p className="mt-1 text-sm text-[color:var(--muted)]">Historias visibles en portada</p>
              </div>
              <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface-2)] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">Tendencias</p>
                <p className="mt-2 text-3xl font-extrabold">{trends.length}</p>
                <p className="mt-1 text-sm text-[color:var(--muted)]">Temas detectados hoy</p>
              </div>
              <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface-2)] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">Categorias</p>
                <p className="mt-2 text-3xl font-extrabold">{categories.length}</p>
                <p className="mt-1 text-sm text-[color:var(--muted)]">Verticales activas</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {lead ? (
        <section className="grid gap-5 lg:grid-cols-[1.35fr_0.9fr]">
          <NewsCard news={lead} variant="featured" />
          <div className="flex flex-col gap-5">
            {sideFeatured.map((item: any) => (
              <NewsCard key={item.id} news={item} variant="compact" />
            ))}
            <div className="card-static p-5">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[color:var(--muted)]">Tendencias</p>
              <div className="mt-4 space-y-3">
                {trends.slice(0, 5).map((trend: any, index: number) => (
                  <Link key={trend.id} href={`/search?q=${encodeURIComponent(trend.keyword)}`} className="flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-white/5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--brand-soft)] text-sm font-extrabold text-[color:var(--brand)]">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[color:var(--text)]">{trend.keyword}</p>
                      <p className="text-xs text-[color:var(--muted)]">{trend.newsCount} noticias relacionadas</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="card-static p-10 text-center">
          <h2 className="text-3xl font-extrabold">Todavia no hay noticias publicadas en la portada.</h2>
          <p className="mx-auto mt-3 max-w-2xl text-[color:var(--muted)]">
            El sistema ya esta filtrando y publicara solo noticias nuevas de las ultimas 48 horas.
          </p>
        </section>
      )}

      <section className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <div className="eyebrow mb-3">Ultimo corte</div>
              <h2 className="section-title">Noticias recientes</h2>
            </div>
            <Link href="/search" className="btn-ghost hidden md:inline-flex">Busqueda semantica</Link>
          </div>

          {rail.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 stagger">
              {rail.map((item: any) => (
                <NewsCard key={item.id} news={item} />
              ))}
            </div>
          ) : (
            <div className="card-static p-8">
              <p className="text-base text-[color:var(--muted)]">No hay noticias recientes publicadas todavia.</p>
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <div className="card-static p-5">
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[color:var(--muted)]">Categorias</p>
              <h3 className="mt-1 text-2xl font-extrabold">Cobertura por deporte</h3>
            </div>
            <div className="space-y-2">
              {categories.map((category: any) => (
                <Link
                  key={category.id}
                  href={`/category/${category.slug}`}
                  className="flex items-center justify-between rounded-2xl px-3 py-3 hover:bg-white/5"
                >
                  <span className="font-semibold text-[color:var(--text)]">{category.icon} {category.name}</span>
                  <span className="text-sm text-[color:var(--muted)]">{category.newsCount}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="card-static p-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[color:var(--muted)]">Reglas del flujo</p>
            <div className="mt-4 space-y-4">
              <div>
                <h4 className="text-lg font-extrabold">Solo noticias recientes</h4>
                <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">Si una noticia es anterior a 48 horas, ni siquiera entra al proceso de revision.</p>
              </div>
              <div>
                <h4 className="text-lg font-extrabold">Maximo 10 por categoria</h4>
                <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">Cada 24 horas se almacenan hasta 10 noticias por categoria para mantener velocidad y orden.</p>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}
