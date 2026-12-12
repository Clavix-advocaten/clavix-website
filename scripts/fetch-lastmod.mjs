// Schrijft src/data/lastmod.json: per pad de datum van de laatste wijziging, voor de sitemap.
// Draait vóór elke build (zie package.json "prebuild").
//
// - Pagina's uit Sanity: _updatedAt van het document.
// - Vaste pagina's (src/pages/**/*.astro zonder [slug]): de datum van de laatste commit op het
//   bronbestand. Een lijstpagina krijgt de nieuwste van die datum en de documenten die zij toont.
//   Zonder git, of met een ondiepe kloon (dan heeft elk bestand dezelfde datum), blijven de
//   vaste pagina's zonder datum, zoals voorheen.
import { writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const Q = encodeURIComponent(`{
  "clusters": *[_type=="clusterPage" && !(_id in path("drafts.**"))]{"slug": slug.current, _updatedAt},
  "pillars": *[_type=="pillarPage" && !(_id in path("drafts.**"))]{"slug": slug.current, _updatedAt},
  "sectoren": *[_type=="sectorPage" && !(_id in path("drafts.**"))]{"slug": slug.current, _updatedAt},
  "notities": *[_type=="blogPost" && !(_id in path("drafts.**"))]{"slug": slug.current, _updatedAt},
  "vragen": *[_type=="faq" && !(_id in path("drafts.**"))]{_updatedAt}
}`)

const res = await fetch(`https://74qey4fk.api.sanity.io/v2024-12-01/data/query/production?query=${Q}`)
const { result } = await res.json()

const map = {}
for (const c of result.clusters) map[`/clusters/${c.slug}/`] = c._updatedAt
for (const p of result.pillars) map[`/praktijkgebieden/${p.slug}/`] = p._updatedAt
for (const s of result.sectoren) map[`/sectoren/${s.slug}/`] = s._updatedAt
for (const n of result.notities) map[`/notities/${n.slug}/`] = n._updatedAt
const uitSanity = Object.keys(map).length

// --- vaste pagina's ---------------------------------------------------------
const NIET_IN_SITEMAP = new Set(['/404/', '/zoeken/'])
const laatste = (datums) => datums.filter(Boolean).map((d) => new Date(d)).sort((a, b) => a - b).pop()?.toISOString()
const nieuwste = (...lijsten) => laatste(lijsten.flat().map((d) => d._updatedAt))
// Lijstpagina's: de pagina verandert ook als een van de getoonde documenten verandert.
const TOONT = {
  '/': nieuwste(result.notities),
  '/kennisbank/': nieuwste(result.clusters, result.pillars),
  '/notities/': nieuwste(result.notities),
  '/sectoren/': nieuwste(result.sectoren),
  '/veelgestelde-vragen/': nieuwste(result.vragen),
}

function vasteBestanden(map_, basis = '') {
  const uit = []
  for (const e of readdirSync(map_, { withFileTypes: true })) {
    if (e.isDirectory()) uit.push(...vasteBestanden(join(map_, e.name), `${basis}/${e.name}`))
    else if (e.name.endsWith('.astro') && !e.name.includes('[')) {
      const naam = e.name.slice(0, -'.astro'.length)
      uit.push({ bestand: join(map_, e.name), pad: naam === 'index' ? `${basis}/` : `${basis}/${naam}/` })
    }
  }
  return uit
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

let vast = 0
try {
  if (git('rev-parse', '--is-shallow-repository') === 'true') throw new Error('ondiepe kloon')
  for (const { bestand, pad } of vasteBestanden('src/pages')) {
    if (NIET_IN_SITEMAP.has(pad)) continue
    const commit = git('log', '-1', '--format=%cI', '--', bestand)
    if (!commit) continue
    map[pad] = laatste([commit, TOONT[pad]])
    vast++
  }
} catch (e) {
  console.warn(`lastmod: vaste pagina's zonder datum (${e.message})`)
}

mkdirSync('src/data', { recursive: true })
writeFileSync('src/data/lastmod.json', JSON.stringify(map, null, 1))
console.log(`lastmod.json: ${Object.keys(map).length} paden (${uitSanity} uit Sanity, ${vast} vaste pagina's)`)
