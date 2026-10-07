import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const output = new URL('../public/images/', import.meta.url)
await mkdir(output, { recursive: true })

const tooth = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="960" viewBox="0 0 640 640">
<rect width="640" height="640" fill="#f0f4f1"/>
<path d="M183 148 C149 169 144 218 157 266 L202 414 C219 465 213 533 242 536 C267 537 279 443 290 416 C303 386 334 386 347 416 C363 455 371 534 395 536 C424 539 422 470 440 416 L483 270 C498 218 484 166 449 148 C410 127 379 153 347 166 C328 174 311 173 292 166 C258 153 225 125 183 148Z" fill="#fcfdfb" stroke="#43645e" stroke-width="3"/>
<path d="M207 174 C179 186 173 220 184 261 L226 411 C237 444 234 487 244 495 C257 476 266 411 277 391 C296 358 345 358 365 391 C380 415 387 476 397 495 C405 474 403 440 416 409 L456 262 C468 226 461 187 437 175 C410 159 378 184 350 194 C329 203 309 203 287 194 C256 184 233 160 207 174Z" fill="#e8c58b" stroke="#b89b69" stroke-width="2"/>
<path d="M267 233 C277 214 294 239 319 238 C345 239 362 214 373 233 L354 329 C345 353 354 392 364 429 L350 405 C339 386 334 354 320 350 C306 350 299 386 289 405 L276 429 C285 392 296 353 286 329Z" fill="#bb6a5d"/>
<path d="M303 292 L321 341 L341 292" fill="none" stroke="#f7e8e2" stroke-width="3" stroke-linecap="round"/>
<path d="M178 211 L97 211 M218 289 L92 289 M329 266 L538 266" stroke="#557c73" stroke-width="1.5"/>
<circle cx="178" cy="211" r="4" fill="#2f6856"/><circle cx="218" cy="289" r="4" fill="#9d7443"/><circle cx="329" cy="266" r="4" fill="#a84d42"/>
<text x="36" y="198" font-family="sans-serif" font-size="17" fill="#253b36">Esmalte</text><text x="33" y="279" font-family="sans-serif" font-size="17" fill="#253b36">Dentina</text><text x="506" y="255" font-family="sans-serif" font-size="17" fill="#253b36">Pulpa</text>
<text x="320" y="591" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#526a62">Esquema conceptual · no diagnóstico</text>
</svg>`

const spectrum = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="540" viewBox="0 0 1000 450">
<rect width="1000" height="450" fill="#f0f4f1"/>
<g font-family="sans-serif" text-anchor="middle" fill="#253b36">
<g transform="translate(170 50)"><rect x="-100" y="100" width="200" height="110" rx="4" fill="#fcfdfb" stroke="#80978c"/><rect x="-100" y="210" width="200" height="75" fill="#e8c58b"/><ellipse cx="0" cy="122" rx="33" ry="14" fill="#cbd9be"/><text y="332" font-size="23">Inicial</text><text y="363" font-size="17">ICDAS 1–2</text></g>
<g transform="translate(500 50)"><rect x="-100" y="100" width="200" height="110" rx="4" fill="#fcfdfb" stroke="#80978c"/><rect x="-100" y="210" width="200" height="75" fill="#e8c58b"/><path d="M-30 100 L-25 145 L20 152 L29 100" fill="#d4dccd" stroke="#80978c"/><text y="332" font-size="23">Moderada</text><text y="363" font-size="17">ICDAS 3–4</text></g>
<g transform="translate(830 50)"><rect x="-100" y="100" width="200" height="110" rx="4" fill="#fcfdfb" stroke="#80978c"/><rect x="-100" y="210" width="200" height="75" fill="#e8c58b"/><path d="M-47 100 L-36 225 Q0 255 37 225 L45 100" fill="#a36a51"/><text y="332" font-size="23">Severa</text><text y="363" font-size="17">ICDAS 5–6</text></g>
<text x="500" y="49" font-size="16">Categorías combinadas ICCMS · esquema simplificado, no imagen clínica</text></g></svg>`

for (const [name, svg] of [['tooth-section', tooth], ['lesion-spectrum', spectrum]]) {
  await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(new URL(`${name}.png`, output)))
}
await writeFile(new URL('provenance.json', output), JSON.stringify({
  author: 'OdontoEstudio', method: 'Esquemas vectoriales originales rasterizados con Sharp',
  license: 'CC BY 4.0', source: 'Guia ICCMS 2014, tablas 2 y 3 para conceptos, sin copiar figuras',
  assets: ['tooth-section.png', 'lesion-spectrum.png'], diagnosticUse: false,
}, null, 2))
console.log('Dos esquemas originales generados con procedencia registrada.')