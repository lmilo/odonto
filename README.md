# OdontoEstudio

Aplicación web de autoestudio de odontología: lecturas cortas, práctica con explicación, tarjetas, casos y simulacros cronometrados. Cada lectura y cada pregunta apunta a la página o diapositiva exacta de su fuente, y el build falla si esa trazabilidad se rompe.

> **Aviso de salud:** material de divulgación y autoestudio. No reemplaza la consulta con un profesional de la salud ni sirve para diagnosticar o decidir tratamientos.

**Demo:** https://odonto-estudio.netlify.app/

| Biblioteca | Lección | Práctica con fuente | Móvil |
|---|---|---|---|
| ![Biblioteca](docs/capturas/biblioteca.png) | ![Lección](docs/capturas/leccion.png) | ![Práctica](docs/capturas/practica-con-fuente.png) | ![Móvil](docs/capturas/movil.png) |

## Qué contiene

5 materias, 39 temas y 302 preguntas, más 3 casos ficticios:

- **Cariología:** guía ICCMS, OMS y resumen de clase (índices, flúor, cepillado, caries radicular).
- **Patología:** lesiones pigmentadas y vasculares, tejidos blandos, glándulas salivales.
- **Oclusión y análisis de modelos:** ajuste oclusal, articulador, arcos, planos y curvas, relaciones.
- **Historia clínica y normatividad:** componentes del examen y Resolución 1995 de 1999 (resumen estudiantil, no el texto oficial).
- **Anestesia:** técnicas de bloqueo mandibular.

El progreso se guarda solo en el navegador (sin cuentas ni servidor) y se puede exportar e importar como respaldo.

## Cómo se valida el contenido y las fuentes

Es la parte diferencial del proyecto:

1. **Inventario de fuentes** (`fuentes.json`): cada documento con huella SHA-256, estado de revisión y permiso de redistribución. `npm run sources:check` falla si un PDF nuevo no está inventariado o si uno registrado cambió.
2. **Esquema por pregunta** (`src/lib/schema.ts`, Zod): cada pregunta exige explicación por cada opción, al menos una referencia con localizador y estado `verificado-contra-fuentes`.
3. **Validación de contenido** (`npm run validate:content`, dentro del build): IDs únicos, fuente existente, página dentro del documento, mínimo de preguntas y tamaño de lección por tema.
4. **Texto propio:** las lecciones se redactan con palabras propias; los PDF originales no se publican (están en `.gitignore`).

«Verificado contra fuentes» significa contraste documental; **no** es aprobación de un docente ni de la universidad. El pénsum no está confirmado y la organización por materias es provisional.

## Stack

Astro 7 (salida estática) · React 19 · TypeScript · Zod · marked · Vitest · Playwright + axe-core · Netlify · GitHub Actions.

## Cómo correrlo

Requiere Node ≥ 22.12 (el repo fija 24 con `mise`).

```bash
npm install
npm run dev -- --port 4331     # desarrollo
npm run build                  # sources:check + validate:content + astro build
npm test                       # unitarias y de contenido (Vitest)
npx playwright install chromium && npm run test:e2e   # e2e + accesibilidad AA
```

Los PDF fuente no están en el repositorio: el build no los necesita (comprueba sus huellas solo si están presentes).

## Estado honesto

- Los textos salen de apuntes y presentaciones de clase de autoría no siempre confirmada; solo se usó el texto extraíble. Imágenes, tablas escaneadas y columnas mezcladas se omitieron y no se afirma nada sobre ellas.
- Sin revisión profesional. Algunos datos de los apuntes (dosis, concentraciones) se presentan como «según el documento», no como indicación.
- Las opciones correctas tienden a ser algo más largas que los distractores en algunos temas.
- Sin cuentas, sincronización ni tutor con IA.

## Licencia

- **Código:** [MIT](LICENSE).
- **Contenido** (lecciones, preguntas, explicaciones): todos los derechos reservados. Ver [CONTENIDO.md](CONTENIDO.md).

<details>
<summary>English summary</summary>

**OdontoEstudio** is a static, Spanish-language study app for dental students: short readings, practice questions with per-option explanations, flashcards, fictional cases and timed mock exams. It covers 5 subjects, 39 topics and 302 questions.

What sets it apart is source traceability: every reading and question cites the exact page or slide of its source document. `fuentes.json` inventories each source with a SHA-256 hash and redistribution status; the build runs `sources:check` and a Zod-based `validate:content` step that fails on unknown sources, out-of-range pages or thin topics. Lessons are written in original words and the source PDFs are never published.

Stack: Astro 7, React 19, TypeScript, Zod, Vitest, Playwright + axe-core, Netlify, GitHub Actions. Run it with `npm install && npm run dev -- --port 4331`.

Honest status: content comes from class notes of partly unconfirmed authorship (extractable text only), has not been reviewed by a professional, and is educational material that does not replace a dental consultation. Code is MIT; content (lessons and questions) is all rights reserved and derives from class notes, see CONTENIDO.md.

</details>
