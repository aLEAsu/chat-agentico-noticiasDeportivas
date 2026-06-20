'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Search, Menu, X, Shield, ArrowRight, Radio } from 'lucide-react';

const navLinks = [
  { href: '/', label: 'Portada' },
  { href: '/category/futbol', label: 'Futbol' },
  { href: '/category/baloncesto', label: 'Basket' },
  { href: '/category/tenis', label: 'Tenis' },
  { href: '/category/formula-1', label: 'Motor' },
  { href: '/category/esports', label: 'Esports' },
];

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');

  return (
    <header className="sticky top-0 z-50 border-b border-[color:var(--border)] bg-[rgba(10,13,20,0.94)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#dc2626,#ef4444)] text-white shadow-[0_16px_30px_rgba(220,38,38,0.24)]">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-bold leading-none text-[color:var(--text)]">Hermes Sports</p>
              <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--muted)]">Breaking news desk</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href} className="btn-ghost">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <form action="/search" className="relative w-[320px]">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--muted)]" />
            <input
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Transferencias, resultados, analisis..."
              className="input-search py-3 pl-11 pr-12 text-sm"
            />
            <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-[rgba(239,68,68,0.12)] p-2 text-[color:var(--brand)]">
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
          <Link href="/admin" className="btn-secondary">
            <Shield className="h-4 w-4" />
            Centro de control
          </Link>
        </div>

        <button
          onClick={() => setIsOpen((value) => !value)}
          className="rounded-full border border-[color:var(--border)] bg-[color:var(--surface)] p-3 text-[color:var(--muted)] lg:hidden"
          aria-label="Abrir menu"
        >
          {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {isOpen && (
        <div className="border-t border-[color:var(--border)] bg-[rgba(10,13,20,0.98)] px-4 py-4 lg:hidden">
          <form action="/search" className="mb-4">
            <input
              type="search"
              name="q"
              placeholder="Buscar noticias..."
              className="input-search py-3 text-sm"
            />
          </form>
          <div className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-2xl px-4 py-3 text-sm font-medium text-[color:var(--muted)] hover:bg-white/5 hover:text-white"
                onClick={() => setIsOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <Link href="/admin" className="btn-secondary mt-2 justify-center" onClick={() => setIsOpen(false)}>
              <Shield className="h-4 w-4" />
              Centro de control
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
