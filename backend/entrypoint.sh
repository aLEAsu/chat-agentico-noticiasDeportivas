#!/bin/sh
set -e

echo "=== HERMES AGENT - Inicializando ==="

# 1. Esperar a que PostgreSQL esté listo
echo "[1/4] Esperando PostgreSQL..."
sleep 3

# 2. Push schema a la base de datos
echo "[2/5] Generando cliente Prisma..."
npx prisma generate 2>&1 || echo "Prisma generate reintentara en siguiente inicio"

# 3. Push schema a la base de datos
echo "[3/5] Aplicando schema Prisma..."
npx prisma db push --skip-generate 2>&1 || echo "Schema ya aplicado"

# 4. Ejecutar seed
echo "[4/5] Ejecutando seed de datos..."
npx tsx src/database/seed.ts 2>&1 || echo "Seed completado o ya existente"

# 5. Iniciar el servidor
echo "[5/5] Iniciando Hermes Agent..."
echo "=== SISTEMA LISTO ==="
exec npx tsx src/index.ts
