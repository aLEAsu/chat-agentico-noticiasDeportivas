// ============================================
// Hermes Agent - News Source Definitions
// Feeds RSS verificados y funcionales
// ============================================

export interface SourceConfig {
  name: string;
  feedUrl: string;
  defaultCategory: string;
  language: 'es' | 'en';
}

/**
 * Fuentes con feeds RSS/Atom reales verificados.
 * Se priorizan feeds públicos estables.
 */
export const NEWS_SOURCES: SourceConfig[] = [
  {
    name: 'ESPN',
    feedUrl: 'https://www.espn.com/espn/rss/news',
    defaultCategory: 'Otros',
    language: 'en',
  },
  {
    name: 'Marca',
    feedUrl: 'https://e00-marca.uecdn.es/rss/portada.xml',
    defaultCategory: 'Fútbol',
    language: 'es',
  },
  {
    name: 'BBC Sport',
    feedUrl: 'https://feeds.bbci.co.uk/sport/rss.xml',
    defaultCategory: 'Otros',
    language: 'en',
  },
  {
    name: 'AS',
    feedUrl: 'https://feeds.as.com/mrss-s/pages/as/site/as.com/portada',
    defaultCategory: 'Fútbol',
    language: 'es',
  },
  {
    name: 'Sky Sports',
    feedUrl: 'https://www.skysports.com/rss/12040',
    defaultCategory: 'Fútbol',
    language: 'en',
  },
  {
    name: 'ESPN Deportes',
    feedUrl: 'https://espndeportes.espn.com/espn/rss/news',
    defaultCategory: 'Otros',
    language: 'es',
  },
];
