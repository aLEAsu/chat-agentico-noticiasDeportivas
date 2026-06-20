export function getApiBase(): string {
  if (typeof window === 'undefined') {
    return process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
  }

  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
}
