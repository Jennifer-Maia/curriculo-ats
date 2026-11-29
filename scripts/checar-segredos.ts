/**
 * Roda depois do build: falha se achar chave de IA nos arquivos que vão para o navegador.
 * Uso: node scripts/checar-segredos.ts [pasta]   (padrão: dist)
 */
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { acharSegredos } from './segredos.ts'

const EXTENSOES = new Set(['.js', '.mjs', '.html', '.json', '.webmanifest', '.css', '.map', '.txt'])

function arquivos(pasta: string): string[] {
  return readdirSync(pasta, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && EXTENSOES.has(extname(e.name)))
    .map((e) => join(e.parentPath, e.name))
}

const pasta = process.argv[2] ?? 'dist'
let total = 0
for (const arquivo of arquivos(pasta)) {
  for (const a of acharSegredos(readFileSync(arquivo, 'utf8'))) {
    total++
    console.error(`✗ ${arquivo}: ${a.tipo} → ${a.trecho}`)
  }
}
if (total > 0) {
  console.error(`\n${total} possível(is) chave(s) no código do navegador. Build bloqueado.`)
  process.exit(1)
}
console.log(`✓ Nenhuma chave de IA em ${pasta}/`)
