'use client';

import { Radio, Radar, Database, BrainCircuit } from 'lucide-react';

const footerItems = [
  { icon: Radar, label: 'Recoleccion automatica' },
  { icon: BrainCircuit, label: 'Analisis editorial con IA' },
  { icon: Database, label: 'Busqueda semantica con vectores' },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[color:var(--border)] bg-[rgba(10,13,20,0.92)]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="eyebrow mb-4">
              <Radio className="h-3.5 w-3.5" />
              Sports intelligence
            </div>
            <h2 className="text-2xl font-bold text-[color:var(--text)] md:text-3xl">
              Un panel deportivo que prioriza noticias frescas y cobertura accionable.
            </h2>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)] md:text-base">
              Hermes Agent combina ingesta, filtro temporal, clasificacion, resumen y publicacion en una sola experiencia.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {footerItems.map(({ icon: Icon, label }) => (
              <div key={label} className="stat-chip">
                <Icon className="h-4 w-4 text-[color:var(--brand)]" />
                {label}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-[rgba(114,82,53,0.12)] pt-5 text-sm text-[color:var(--muted)] md:flex-row md:items-center md:justify-between">
          <p>Hermes Agent | Laboratorio de inteligencia agentica aplicada a noticias deportivas.</p>
          <p>Backend + PostgreSQL + pgvector + Next.js</p>
        </div>
      </div>
    </footer>
  );
}
