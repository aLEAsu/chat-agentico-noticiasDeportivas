'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, Sparkles, Loader2 } from 'lucide-react';
import { NewsCard } from '@/components/news/NewsCard';
import { getApiBase } from '@/lib/api-base';

export default function SearchPage() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      void handleSearch(initialQuery);
    }
  }, [initialQuery]);

  async function handleSearch(q: string) {
    const API = getApiBase();
    if (!q.trim()) return;
    setLoading(true);
    setSearched(true);

    try {
      const res = await fetch(`${API}/news/search?q=${encodeURIComponent(q)}&limit=30`);
      const data = await res.json();
      setResults(data.data || []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSearch(query);
    window.history.replaceState(null, '', `/search?q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <section className="hero-panel">
        <div className="eyebrow mb-4">
          <Sparkles className="h-3.5 w-3.5" />
          Busqueda semantica
        </div>
        <div className="grid gap-8 lg:grid-cols-[1fr_0.52fr]">
          <div>
            <h1 className="text-4xl font-bold text-[color:var(--text)] md:text-5xl">
              Encuentra noticias por significado, no solo por coincidencia textual.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-[color:var(--muted)]">
              Consulta transferencias, resultados, equipos o narrativas completas usando la capa semantica de Hermes.
            </p>
          </div>
          <div className="card-static p-5">
            <p className="text-sm leading-7 text-[color:var(--muted)]">
              Ideal para investigar historias relacionadas, comparar coberturas y descubrir piezas que comparten contexto.
            </p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="mt-8">
          <div className="relative max-w-4xl">
            <Search className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[color:var(--muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej: transferencias de futbol, lesiones NBA, ultima hora de Formula 1..."
              className="input-search pl-14 pr-36"
              autoFocus
            />
            <button type="submit" className="btn-primary absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2.5">
              Buscar
            </button>
          </div>
        </form>
      </section>

      <section className="mt-8">
        {loading && (
          <div className="card-static flex items-center justify-center gap-3 p-10">
            <Loader2 className="h-7 w-7 animate-spin text-[color:var(--brand)]" />
            <span className="text-[color:var(--muted-strong)]">Analizando la consulta...</span>
          </div>
        )}

        {!loading && searched && results.length === 0 && (
          <div className="card-static p-10 text-center">
            <Search className="mx-auto h-12 w-12 text-[color:var(--muted)]" />
            <h2 className="mt-4 text-2xl font-bold text-[color:var(--text)]">No encontramos resultados para "{query}"</h2>
            <p className="mt-2 text-[color:var(--muted)]">Prueba con nombres de equipos, torneos, jugadores o eventos.</p>
          </div>
        )}

        {!loading && results.length > 0 && (
          <div>
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">Resultados</p>
                <h2 className="mt-1 text-3xl font-bold text-[color:var(--text)]">{results.length} coincidencias para "{query}"</h2>
              </div>
            </div>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {results.map((item: any) => (
                <NewsCard key={item.id} news={item} />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
