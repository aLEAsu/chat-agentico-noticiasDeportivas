'use client';

import type { ReactNode } from 'react';
import { useState, useEffect } from 'react';
import {
  Shield, Activity, Database, AlertTriangle, RefreshCw,
  Play, Loader2, Clock3, Cpu, TrendingUp, Newspaper,
  BrainCircuit, Radar,
} from 'lucide-react';
import type { AgentMetric, LogEntry } from '@/types';
import { getApiBase } from '@/lib/api-base';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export default function AdminPage() {
  const [metrics, setMetrics] = useState<any>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState<string | null>(null);
  const [logFilter, setLogFilter] = useState<{ agent: string; level: string }>({ agent: '', level: '' });

  const fetchData = async () => {
    const API = getApiBase();
    try {
      const [mRes, lRes, sRes, hRes] = await Promise.all([
        fetch(`${API}/admin/metrics`),
        fetch(`${API}/admin/logs?limit=100`),
        fetch(`${API}/admin/stats`),
        fetch(`${API}/admin/health`),
      ]);

      const [m, l, s, h] = await Promise.all([
        mRes.ok ? mRes.json() : null,
        lRes.ok ? lRes.json() : { data: [] },
        sRes.ok ? sRes.json() : null,
        hRes.ok ? hRes.json() : null,
      ]);

      setMetrics(m);
      setLogs(l.data || []);
      setStats(s?.data);
      setHealth(h);
    } catch {
      setMetrics(null);
      setLogs([]);
      setStats(null);
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
    const interval = setInterval(() => {
      void fetchData();
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const triggerAgent = async (name: string) => {
    const API = getApiBase();
    setTriggering(name);
    try {
      await fetch(`${API}/admin/agents/${name}/trigger`, { method: 'POST' });
      await fetchData();
    } catch {
      // Intencionalmente silencioso hasta tener capa de toasts.
    } finally {
      setTriggering(null);
    }
  };

  const filteredLogs = logs.filter((log) => {
    if (logFilter.agent && log.agent !== logFilter.agent) return false;
    if (logFilter.level && log.level !== logFilter.level) return false;
    return true;
  });

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[color:var(--brand)]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <section className="hero-panel">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="eyebrow mb-4">
              <Shield className="h-3.5 w-3.5" />
              Centro de control
            </div>
            <h1 className="text-4xl font-bold text-[color:var(--text)] md:text-5xl">
              Supervisa agentes, salud operativa y volumen editorial.
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-8 text-[color:var(--muted)]">
              Esta consola resume el estado del pipeline autonomo: ingestion, analisis, publicacion y calidad de ejecucion.
            </p>
          </div>

          <button onClick={() => void fetchData()} className="btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Actualizar panel
          </button>
        </div>
      </section>

      {health && (
        <div className="card-static mt-6 flex flex-wrap items-center gap-4 p-5">
          <div className={`h-3 w-3 rounded-full ${health.status === 'healthy' ? 'bg-emerald-500' : 'bg-red-500'}`} />
          <span className="font-semibold text-[color:var(--text)]">
            Sistema {health.status === 'healthy' ? 'operativo' : 'con incidencias'}
          </span>
          <span className="stat-chip">DB: {health.database}</span>
          <span className="stat-chip">IA: {health.ai?.status || 'unknown'}</span>
          <span className="stat-chip">Modelo: {health.ai?.model || 'n/d'}</span>
          <span className="ml-auto text-sm text-[color:var(--muted)]">
            Uptime {Math.floor((health.uptime || 0) / 60)}m {Math.floor((health.uptime || 0) % 60)}s
          </span>
        </div>
      )}

      <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Newspaper className="h-5 w-5" />} label="Noticias hoy" value={stats?.newsToday || 0} />
        <StatCard icon={<Database className="h-5 w-5" />} label="Total noticias" value={metrics?.database?.totalNews || 0} />
        <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Publicadas" value={metrics?.database?.publishedNews || 0} />
        <StatCard icon={<AlertTriangle className="h-5 w-5" />} label="Errores 24h" value={stats?.errorsLast24h || 0} />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr]">
        {metrics?.agents?.map((agent: AgentMetric) => (
          <div key={agent.name} className="card-static p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  {agent.name === 'collector' ? (
                    <Radar className="h-5 w-5 text-[color:var(--brand)]" />
                  ) : (
                    <BrainCircuit className="h-5 w-5 text-[color:var(--brand)]" />
                  )}
                  <h2 className="text-2xl font-bold capitalize text-[color:var(--text)]">{agent.name}</h2>
                </div>
                <span className="stat-chip">
                  <Cpu className="h-4 w-4 text-[color:var(--brand)]" />
                  {agent.status === 'running' ? 'Activo' : 'Detenido'}
                </span>
              </div>

              <button
                onClick={() => void triggerAgent(agent.name)}
                disabled={triggering === agent.name}
                className="btn-primary px-4 py-2.5 disabled:opacity-60"
              >
                {triggering === agent.name ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Ejecutar
              </button>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <MetricMini label="Ejecuciones" value={agent.totalRuns} />
              <MetricMini label="Items procesados" value={agent.totalItemsProcessed} />
              <MetricMini label="Errores" value={agent.totalErrors} />
              <MetricMini label="Promedio" value={`${Math.round(agent.avgExecutionTimeMs)}ms`} />
            </div>

            {agent.lastRun && (
              <div className="mt-5 flex items-center gap-2 text-sm text-[color:var(--muted)]">
                <Clock3 className="h-4 w-4" />
                Ultima ejecucion: {new Date(agent.lastRun).toLocaleString('es-ES')}
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="mt-8 card-static p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="eyebrow mb-3">
              <Activity className="h-3.5 w-3.5" />
              Telemetria operacional
            </div>
            <h2 className="text-3xl font-bold text-[color:var(--text)]">Logs del sistema</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={logFilter.agent}
              onChange={(e) => setLogFilter((value) => ({ ...value, agent: e.target.value }))}
              className="input-search py-3 text-sm"
            >
              <option value="">Todos los agentes</option>
              <option value="collector">Collector</option>
              <option value="analyzer">Analyzer</option>
            </select>
            <select
              value={logFilter.level}
              onChange={(e) => setLogFilter((value) => ({ ...value, level: e.target.value }))}
              className="input-search py-3 text-sm"
            >
              <option value="">Todos los niveles</option>
              <option value="info">Info</option>
              <option value="warn">Warn</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>

        <div className="mt-6 max-h-[520px] space-y-2 overflow-y-auto">
          {filteredLogs.length === 0 ? (
            <div className="rounded-[24px] bg-white/50 p-8 text-center text-[color:var(--muted)]">
              No hay logs disponibles para este filtro.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="rounded-[24px] border border-[rgba(114,82,53,0.1)] bg-white/56 px-4 py-3">
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  <span>{new Date(log.createdAt).toLocaleTimeString('es-ES')}</span>
                  <span>[{log.agent}]</span>
                  <span className={
                    log.level === 'error'
                      ? 'text-red-600'
                      : log.level === 'warn'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }>
                    {log.level}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted-strong)]">{log.message}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="card-static p-5">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgba(15,118,110,0.1)] text-[color:var(--brand)]">
        {icon}
      </div>
      <p className="text-3xl font-bold text-[color:var(--text)]">{value}</p>
      <p className="mt-1 text-sm text-[color:var(--muted)]">{label}</p>
    </div>
  );
}

function MetricMini({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-[24px] bg-white/58 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[color:var(--text)]">{value}</p>
    </div>
  );
}
