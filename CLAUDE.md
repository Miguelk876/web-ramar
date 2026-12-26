# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> 📘 **Para humanos**: lee primero `README.md` — explica setup, estructura y cómo agregar productos. Este archivo es para el contexto profundo que un asistente de IA necesita.

## Project Overview

Static marketing website for **Construaceros RAMAR**, a B2B steel/construction materials distributor based in Oaxaca, Mexico. 26 years in business, 7 active branches + 1 upcoming + 4 authorized distributors.

Vanilla HTML5 + CSS3 + JavaScript — no build, no package manager, no frameworks.

## Development

```bash
npx serve .             # or  python -m http.server 8080
```

There is no build — files are served as-is. There IS a pre-publish check script; run it after any change to the catalog, images, or shared chrome:

```bash
node scripts/verificar.js
```

It validates: PRODUCTS/TABLE_HTML parse and have no duplicate ids or orphaned table keys, required product fields, every local image reference exists on disk, internal links resolve, navbar/footer consistency, and WhatsApp float presence. Exit code 1 on errors — do not push if it fails.

It only checks **local** images. The catalog's product photos are hotlinked from supplier servers, so they can die silently when a supplier reorganizes their site. A second script checks those, run by hand (it makes ~88 requests to third-party servers and needs open outbound internet):

```bash
node scripts/verificar-fotos.js                 # informe completo
node scripts/verificar-fotos.js --solo-muertas  # solo lo que falla
node scripts/verificar-fotos.js --csv           # para hoja de cálculo
```

Exit 1 if any photo is dead, exit 2 if every request failed with the same code — that means the network running the script is blocked (proxy/firewall), not that the suppliers went down, so don't edit the catalog based on that run.

## Architecture

8 HTML pages linked via plain `<a href="...">` navigation:

| Page | Purpose | Notes |
|------|---------|-------|
| `index.html` | Homepage | Hero carousel, stats bar, "Por qué RAMAR", 10 rotating tips, FB feed embed |
| `nosotros.html` | History and values | |
| `catalogo.html` | **Single unified catalog** | NEVER split into sub-pages. Products live in JS arrays inside the file. Filters by category. |
| `guia.html` | "¿Qué material necesito?" | Project-type filters |
| `ubicaciones.html` | 7 branches + Google Maps | Has full Schema.org JSON-LD with all branch addresses |
| `contacto.html` | Form + contact info | Posts to Formspree → redirects to `gracias.html` |
| `gracias.html` | Thank-you page | `<meta name="robots" content="noindex">` |
| `aviso-privacidad.html` | Legal — LFPDPPP privacy notice | Linked from every footer and from the contact form. **Keep it truthful:** if a feature starts storing or transferring visitor data, the notice must be updated in the same commit. |

All pages share copy-pasted `<header class="navbar">` and `<footer>` blocks. **There are no server-side includes or components**, so changes to navbar/footer must be replicated in all 7 pages manually.

### Shared structure of every page
```html
<!DOCTYPE html>
<html lang="es">
<head>
  <!-- charset, viewport, title, description -->
  <!-- og:* tags, canonical, twitter:card -->
  <!-- favicons (6 sizes), site.webmanifest, theme-color -->
  <!-- preconnect Google Fonts, FA 6.4 from cdnjs, styles.css -->
  <!-- (index.html only) Schema.org Organization + WebSite JSON-LD -->
</head>
<body>
  <a href="#main" class="skip-link">Saltar al contenido principal</a>
  <header class="navbar">...</header>
  <main id="main">...</main>
  <footer id="footer-section">...</footer>
  <a class="whatsapp-float">...</a>
  <script src="main.js"></script>
</body>
</html>
```

## Files

- **`styles.css`** — all CSS for every page (~3700 lines). Variables declared at `:root` top:
  - `--color-blue: #1C2B54` (primary)
  - `--color-yellow: #F08018` (accent / CTAs)
  - `--color-red: #DD3B2E` (secondary accent)
  - `--font-heading: 'Oswald'`, `--font-body: 'Inter'`
- **`main.js`** — mobile hamburger toggle + `IntersectionObserver` for `.fade-in` (with 800 ms fallback that forces `.visible` if observer doesn't fire).
- **`assets/images/`** — local images. Files prefixed **`ramar-`** are the company's own photos, taken in the warehouse and supplied by the user; prefer them over hotlinked supplier photos whenever one covers the product. Since 2026-10-20 only **25** external photos remain, all from the manufacturer of the exact brand sold (see *Solo imágenes del producto que de verdad se vende*).
  - **Processing own photos:** phone shots arrive portrait at ~1.3 MB. Crop to landscape (4:3 for product cards, 16:9 for hero backgrounds), cap the long side at 1200 px / 1920 px, JPEG quality ~0.84, keeping each file under 500 KB. There is no ImageMagick, `cwebp` or PIL in this environment — resizing is done through Chromium's canvas (see the pattern in a prior session: serve the originals over the local HTTP server, load them by URL, `drawImage` a crop into a canvas, read back `toDataURL`). Loading originals as base64 data URIs fails with `EncodingError`; serve them by URL instead.
  - Remember the cache rule above: **never overwrite an image filename** — publish under a new name.
- **`assets/images/tips/*.svg`** — 10 hand-crafted illustrations for the home tips section. `electrodos.svg` is animated (welding sparks pulse).
- **`_headers`** (lo leen Cloudflare y Netlify por igual; hoy sirve Cloudflare) — CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy, cache policy. HTML, `styles.css` and `main.js` all revalidate on every request, so a deploy reaches visitors immediately. Images under `assets/images/` are cached for a year as `immutable`: **to replace an image, give it a new filename** and update the references — overwriting the same filename leaves returning visitors on the old one for up to a year.
- **`robots.txt` / `sitemap.xml`** — absolute URLs pointing to https://construacerosramar.mx (they never named the host, so the migration did not touch them).
- **`.well-known/security.txt`** — RFC 9116 contact.

## Key Patterns

- **Adding a page**: copy the closest existing page, update content. Then **add a nav link to every other page's header manually** (no shared include). Don't forget to update `sitemap.xml`.
- **Adding products**: products live in the JS data array inside `catalogo.html`. Each entry: `id`, `cat`, `name`, `tagline`, `svg` (inline) or `photo`, `svgNote`, `specs[]`, `wa` (URL-encoded WhatsApp text). Rendered into `.pcard` blocks via JS.
- **Responsive breakpoints**: `@media (max-width: 1100px | 900px | 768px | 600px | 480px)`. Hamburger activates at **900px**.
- **Scroll animations**: add `class="fade-in"`; `main.js` IntersectionObserver handles it.
- **Google Maps embeds**: in `ubicaciones.html`, each branch has an `<iframe>` with a Maps `src`. Get the embed URL from Google Maps → Share → Embed a map.
- **External dependencies** (CDN only): Google Fonts (Oswald, Inter), Font Awesome 6.4.0 (cdnjs), Microsoft Fluent Emoji 3D (downloaded locally to `assets/images/tips/` for offline reliability).

## SEO and standards (already implemented)

- HTML5 semantic (`<header> <nav> <main> <section> <footer>` everywhere)
- Canonical URLs on all 8 pages → https://construacerosramar.mx
- Open Graph + Twitter Card meta tags on all pages
- Schema.org JSON-LD: `Organization` (index.html), `LocalBusiness` × 7 (ubicaciones.html), `WebSite`
- Skip-to-content link on all pages
- `:focus-visible` global with brand color
- All `<img>` have `alt` attributes
- `_headers` enforces strict CSP, HSTS, no camera/mic/geo

## Mobile-first reality check

**The site is consumed primarily on cheap Android phones**: salespeople send WhatsApp links to leads. Test mentally on 360 px width before declaring any visual change done. Optimize image weight aggressively (target < 500 KB per photo). Tap targets ≥ 44 px.

## Company history (source of truth)

From the company's own printed history sheet, supplied by the user. `nosotros.html` follows this — don't rewrite it from imagination.

> ⚠️ **Privacy — this repository is public.** Discretion about the family, as the user set out on 2026-09-18.
>
> - **The founder, Félix Martínez Lázaro, may be named.** He has passed away and the user wants him credited in the company's story. Surname included.
> - **No one else.** No officer, no relative, no living family member — not on the pages, not in commit messages, not in PR descriptions, not in these notes. Write "un negocio de familia".
> - **Never explain what RAMAR stands for.** The acronym comes from family surnames; the user asked that it not be spelled out. "Construaceros" from *construyendo aceros* is fine.
> - If a future sheet, photo or message carries other names, leave them out and tell the user.

- **2000-08-08** — founded by **Félix Martínez Lázaro**; opens at Av. del Valle N°6, Col. Ex Garita, Santa Cruz Xoxocotlán, under the name **"Perfiles San Miguel"**. A 300 m² yard plus a 6 m² caseta used as the counter. "Perfiles" for the product; "San Miguel" for **San Miguel Amatlán**, Sierra Juárez, the founder's home town.
- **2010** — outgrows the first premises and moves to a larger site on Blvd. Guadalupe Hinojosa de Murat. More delivery units and staff, to cover the whole state.
- **2021** — takes the current name, **Construaceros RAMAR**, from *construyendo aceros*. (Do not spell out the RAMAR acronym — see the privacy note above.)
- Catalogue of **+5,000 products** across perfilería, aceros estructurales, láminas, aceros especiales, herrajes.
- Foráneas routes: Miahuatlán, Huatulco, Mixes, Juquila, Mixteca, Peras, Teojomulco, Istmo, Valle Nacional, Zimatlán.
- Customers by trade, **always in this order** (the user, 2026-11-16): **balconeros, herreros, hojalateros, mofleros, carroceros, torneros, estructuristas, revendedores, distribuidores, constructoras.** *"Siempre desde abajo"* — the balconero is the best customer and goes first, *"sí o sí"*; the big buyers go last. **Never number the list and never say why it is ordered that way.** The user (same day): *"no los vas a enumerar como dándole preferencia a otros, porque si no la gente se queja, se siente."* So the list is **one flat run of mentions**: no grouping (an earlier "…y estructuristas, **y también** a revendedores, distribuidores y constructoras" split it in two tiers and was removed), no bold on some trades (the contacto FAQ had `<strong>` on three of them — removed), no "principalmente" or similar. Name many trades, so the reader sees real customers. Every list on the site follows it: the `nosotros.html` hero, *Quiénes somos*, the *Nuestros clientes* chips, and the "¿Atienden a…?" FAQ in `contacto.html` (visible text **and** its FAQPage JSON-LD, which must match).
- Slogans: "Tu Soporte de Acero", the logo line "Si de perfil lo va a realizar, que sea de Construaceros RAMAR", and **"La Mujer de Acero"** — the resilience line the user explicitly wants kept. It stays unattributed on purpose; never pair it with a name.

**Historic photo (2026-10-20).** `ramar-historia-primeros-anos.jpg` sits in
`nosotros.html` → *Nuestra historia*, as a `<figure class="history-figure">`
after the growth / 2010 paragraph. Caption, confirmed by the user on
2026-10-20: *"Don Félix Martínez Lázaro, nuestro fundador, en nuestra sucursal de
San Jacinto Amilpas, que hoy es la sucursal Viguera."* The user rejected an
earlier "la sucursal que tuvimos" — it read as a branch that was lost. Say it
**became** Viguera. The man is the founder; the other person is a
family member who is **not** named, at the user's request (*"nada más me
menciona a mi papá"*). The family agreed to the photo being published. **No
year** — the user doesn't remember it; don't add one.
**The San Jacinto Amilpas branch became today's Viguera branch** — present
it as continuity, never as a branch that closed. He called it "San Jacinto Milpas";
the official municipality name, *Amilpas*, is what the page uses. It is a scanned
print: two people in the early shop, welders and power tools behind them. The
crop removed the scan border and a stack of **beer boxes** (Montejo, León) on
the left — not RAMAR products, and a public page should not show them.
⚠️ **Two identifiable people.** Only the founder is named, in the caption and
the `alt`; the family member stays unnamed, as the privacy rules above require. **Never place this photo next to the
"La Mujer de Acero" paragraph** or caption it with that line: the slogan stays
unattributed on purpose. The user approved publishing it **without names**
(*"me parece perfecto cómo lo solucionaste"*) and asked to improve it if
possible: colour was restored on canvas — per-channel levels stretch (fixes the
faded cast), gamma 1.18 for midtone depth, saturation ×1.15. Nothing was
retouched on the people.

**Second historic photo (2026-10-20).** `ramar-historia-caseta-natural.jpg`
goes right after the 2000 paragraph — the one that describes *"una caseta de
6 m² que hacía las veces de mostrador"* — with the caption *"Nuestros inicios:
la caseta que hacía las veces de mostrador."* The scan arrived **rotated 90°**;
it was turned upright and given a **light** touch: levels clipped at 0.2 %,
gamma 1.03, saturation ×1.04, unsharp mask blur 0.8 px / amount 0.18.
The first version (blur 1.4 px / amount 0.6, gamma 1.12, saturation ×1.15) was
published as `ramar-historia-caseta-inicios.jpg` and the user found it ugly
(*"está medio feo, hazlo más natural"*): hard edges round faces and hair,
blown whites. It was replaced under a **new filename** because of the one-year
image cache, and the old file deleted.
⛔ **Lesson for old scanned photos: restore lightly.** Strong sharpening and
saturation make a film print look fake. Compare against the untouched rotation
at 100 % on a face before publishing. It is nearly square, so
it uses `.history-figure--alta` (no 4:3 crop) to keep the roof and the people's
feet. The source also showed a **family altar** — flowers and framed portraits
— beside the booth; that is private and was cropped out. Several people appear,
some of them children at the time; **nobody is named**. The caption was
inferred from the history text (a small booth working as the counter); if the
user says it is another place, change it.

**History layout on desktop (2026-11-08).** The user: *"en la web de una
computadora no se ven bien las proporciones en la sección de nosotros"*. The
history was a two-column grid: all the text plus both historic photos in a very
long left column, and on the right a single small photo (`20260430_182703248_iOS.webp`,
tubes on a rack, `.history-img-stack`) with an empty gap below it. That right
column was **removed** (the photo is still used by `acero-maquinaria` in the
catalog). Above 900 px the history is now **rows** (`.history-row`): the 2000
paragraphs beside the caseta photo, then the San Jacinto photo (left, via
`.history-row--inv` + `order:-1`) beside the quote and the growth paragraph,
then 2021 / "La Mujer de Acero" / today **full width, away from both photos**.
A float layout was tried first and rejected: the photos overlapped vertically,
squeezed a paragraph into a narrow strip, and put the founder's photo beside
the "La Mujer de Acero" paragraph, which the rule above forbids. On phones the
DOM order is unchanged: text, photo, text, photo.

**"Quiénes somos" section of `nosotros.html` (2026-11-16).** Kept, at the
user's decision. Three fixes:
- **"carpinteros" removed** from the customer list. The user: *"si vendemos
  acero… ¿qué tiene que ver los demás?"* The list now names steel trades only,
  taken from the company sheet, in the bottom-up order set below.
- **No unprovable absolutes.** *"materiales de la más alta calidad al mejor
  precio"* and the bullet *"Calidad Garantizada en cada producto"* went (LFPC
  art. 32 asks for provable advertising, and "mejor precio" makes no sense on a
  site that publishes no prices). The bullet now reads *"Marcas reconocidas:
  Prolamsa, Lincoln, Phillips y PHV"* — brands the catalog actually carries.
- **"Certificado de Proveedor bajo solicitud" stays.** The user confirmed RAMAR
  issues it, depending on the supplier. Don't question or remove it.
Sweep for off-topic trades across the site: only this one was wrong. Uses such
as Phillips locks for wooden doors, PintuMex paint for tablaroca or a steel
workbench for a carpentry shop are uses of products RAMAR sells — they stay.

**Do not mention the intermediate trade name "Perfiles de Antequera"** — removed on user request; more corporate changes are expected and they don't want that history on the site. Don't explain "RAMAR" as surname initials either (see the privacy note).

**Branches vs. the sheet — resolved 2026-09-18.** The sheet lists a **Lachigolo** branch: it is **not** a RAMAR branch and must **not** be added to `ubicaciones.html`, the sitemap or the JSON-LD. The sheet predates **Tlacolula**, which **opened in December 2026** (user, 2026-12-21: *"ya abrimos la sucursal"*). Its "Próximamente" badge, the "aún no está abierta al público" line and "(próximamente)" in `cotizacion.js` were removed. Same hours as every branch, confirmed by the user the same day: Lun-Vie 8:00–18:00 · Sáb 8:00–14:00 (card and JSON-LD `openingHours`).

## Privacy notice — keep it accurate

`aviso-privacidad.html` describes the **real** data flows of this site, not boilerplate: the contact form is processed by FormSubmit and lands in Gmail; Google Maps, the Meta page plugin, Google Fonts and Cloudflare are embedded and see the visitor's IP; the site is hosted on Cloudflare (was Netlify until 2026-09-21; section 4 of the notice was corrected in the same commit, and the notice date bumped to 2026-09-21). On 2026-10-20 the notice was moved onto the **2025 LFPDPPP** — see *Other legal checks* below.

Two rules follow from that:

- **No localStorage, no own cookies, no analytics** without updating the notice in the same commit. The catalog's quote list deliberately uses `sessionStorage` (product ids and quantities only, cleared when the tab closes) and the notice says exactly that.
- **Add a new third party → disclose it.** Any new embed, form processor or tracking tool means a new bullet in sections 4 and 5 of the notice.

⚠️ The notice identifies the responsable by commercial name and the Matriz address. **The user still has to confirm the razón social with their accountant/lawyer**, and the whole document should be reviewed by a lawyer before being relied on.

## Fiscal and legal claims — be careful

The FAQ in `contacto.html` answers "¿Facturan?". Two rules, both learned the hard way on 2026-09-19:

- **Never ask the customer for their Constancia de Situación Fiscal — it is a fineable offence.** Under CFF art. 83 fr. IX conditioning a CFDI on handing over the CSF is an infraction, sanctioned by art. 84 with **$21,420 to $122,440**, and preventive closure of 3–15 days on repeat. Invoicing needs four data points — RFC, razón social o nombre, código postal fiscal, régimen fiscal — plus an email. The CSF carries far more (CURP, home address, phone, economic activities), so asking for it collects personal data well beyond what the purpose needs, which cuts against the proportionality principle of the LFPDPPP and against the privacy notice this repo publishes. The page now states plainly that it is **not** required.
- **Never state a shorter deadline than the law gives.** An earlier version asserted "una vez cerrado el mes, el SAT ya no permite emitirla con esa fecha". **That was false.** The SAT's position is that the invoice may be requested **throughout the same fiscal year** of the operation, and refusing it merely because the month closed is itself an improper practice. The page now says so.

> 🔎 **You CAN research from here.** `curl` and `WebFetch` on most sites are blocked by the egress proxy, but the **`WebSearch` tool works** and was what settled both points above. Don't conclude "no internet" from a failed `curl` — try `WebSearch` first. Some domains are still blocked to `WebFetch`, so prefer `WebSearch` and cross-check across several results.

General principle: for anything fiscal, legal or about deadlines, **verify with `WebSearch` before writing**, prefer describing what RAMAR *does* over what the law *says*, and still tell the user to have their contador or abogado confirm.

## Copy audit — 2026-09-21

The user reported that people were telling him the site had spelling mistakes. A
full pass over all visible text (139,859 characters across the 8 pages, including
what the JS renders) found 20 items. UTF-8 is clean on every page — there is no
mojibake, so don't go looking for one.

**Facts the user confirmed in that conversation, which the copy now reflects:**

- **Corte = only cutting to length. Nothing else.** Updated by the user on
  2026-10-05, after comparing against a competitor (Nayaceros, Tepic) that
  advertises doblez, rolado, plasma CNC, barrenado and punzonado. **RAMAR does
  none of those.** What it does:
  - **PTR y tubular** → **corte con disco**, al largo que pida el cliente
    (`ptr-c`, `ptr-r`, `ptr-regiopytsa`).
  - **Placa**, and **lámina antiderrapante** → a dedicated person at the counter
    cuts plate of different thicknesses (`placa-acero`, `lamina-antiderrapante`).
    Don't name or describe that person on the site.
  - **Barras of aceros especializados** — **Cold Roll** and **barra hueca** →
    **sierra de banda** (`acero-maquinaria`, `barra-hueca`).
  Each of those products carries a `{l:'Corte'}` spec, and the home card
  "Corte a Medida" lists the three. For any other material: "pregúntanos".
  The same day, two catalog entries were found **promising services RAMAR does
  not give** and were corrected: `ptr-regiopytsa` said *"V.A.: Corte · Doblez ·
  Punzonado · Biselado"* and `lamina-rectangular` said *"Corte recto · Doblez ·
  Punzonado · Rolado"* plus *"medidas a corte"*. `placa-acero`'s tip
  *"Espesores ≥3/8" requieren oxicorte"* was replaced by the corte spec — it
  contradicted the service and was already flagged as over-technical.
  **`bronce` also gets sierra de banda** — confirmed by the user the same day.
  Its "Bujes y casquillos torneados a medida" and "Bujes pre-torneados" read
  as a lathe service RAMAR doesn't give, and "hexagonal" contradicted the
  solo-redondo rule; all three were removed.
  ⚠️ Still unconfirmed, left as they were: `arquiduela` ("corte a medida") and
  `lamina-galvarro` ("Corte a medida"). Ask the user.
  Lámina Negra still **no se dobla ni se corta**; tablero de portones still
  **sin corte a medida**.
- **Polín Z is not stocked** — only Polín C (Canal Monten). The guide's advice to
  prefer Z over C for vanos > 6 m was removed; it now says to ask in the branch.
- **Electrode 6011 is not stocked** — the catalog carries 6013 and 7018 only. The
  6011 card was removed from `guia.html` along with its now-dead
  `.electrode-6011` CSS rules.
- **The Ejutla distributor's email stays as it is**, even though it contains
  `perfilesantequera`. The user decided that explicitly. It is the only remaining
  trace of that trade name on the site — do not "clean" it without asking.

**Spelling and consistency rules established:**

- `Lozacero`, never `Losacero`, and never `FortaDeck` or its `FD15/FD25/FD30`
  model codes. The product's SVG said "LOSACERO / FORTADECK"; it now says
  "LOZACERO" and the models read `Lozacero 15 / 25 / 30`.
- **`acero al carbón`**, not `al carbono`. Both forms were in use; the site was
  unified to `al carbón`, which is what customers say. `al carbono` is the more
  technically correct term if the user ever prefers it.
- **`Construaceros RAMAR`** in full caps. All 8 footers said
  "Construaceros Ramar".
- **`Av. del Valle`** — lowercase `del`, including inside the JSON-LD
  `streetAddress`.
- **No `®`** on the slogans. `ubicaciones.html` had "Somos tu soporte de Acero®",
  which asserts a registered trademark. Don't reintroduce it unless the user
  confirms the mark is registered.
- `Espacia` (no accent) is the imperative of *espaciar* — `Espacía` is wrong.

**Still open, waiting on the user:**

- **Calibre table in `guia.html`.** Rows for cal. **12** and **13** were exact
  duplicates of cal. **9** and **11**, which made cal. 12 read thicker than
  cal. 10 and 11 and contradicted the table's own headline ("número más alto =
  material más delgado"). A row labelled **`2/4`** (0.8750") is not a gauge
  designation at all. All three rows were **removed** on the user's instruction
  ("quita esas calibres") rather than guessed at. If he supplies the real values,
  add them back; if the `2/4` row meant plate sold by fraction, it belongs in a
  separate table, not in a gauge column.
- **Lozacero calibre.** The entry claimed "Cal. 18 al 24 · Peso 6.72–13.68 kg/m²".
  Per the rule above it is **solo cal. 22**, so the range was replaced with
  "Solo cal. 22" and the weight range dropped — it covered calibres that aren't
  sold. The kg/m² for cal. 22 alone is unknown; ask before writing one.
- **`guia.html` still recommends `PTR 4"×4"`** — corrected from cal. 12 to
  cal. 11, because the PTR table says 4" exists only in cal. 11.
- **Over-technical tips.** Several `Tip` fields still use language the user asked
  to avoid: `hss` cites ASTM A500, `barra-hueca` talks about presión hidráulica
  and ST-52, `placa-acero` about oxicorte. Not changed — flagged only.

## Performance — what was measured, and what not to re-try

Measured 2026-09-21 with Chromium: 360 px viewport, Fast 3G (1.6 Mbps / 150 ms),
CPU throttled 4×, 3 runs per page, scrolling the full page so lazy images enter
the viewport.

**CLS is 0.000 on all 8 pages.** All three runs, every page.

**Do not "fix" the missing `width`/`height` attributes on `<img>`.** None of the
24 `<img>` tags carry them, and it does not matter: the CSS already reserves the
box for every image, so nothing can shift.

| Class | What reserves the space |
|---|---|
| `.pcard-photo` | `height: 188px` (fixed) — covers the ~85 hotlinked supplier photos |
| `.tip-watermark` | `260px × 260px` (fixed) |
| `.promo-img` | `aspect-ratio: 4 / 3` |
| `.brand-logo` | `max-width` / `max-height` |
| Hero slides | CSS `background-image`, not `<img>` |

Adding the attributes would be a neutral change: more markup to maintain, zero
measurable gain. Per the performance-optimization skill, neutral is a revert.

Caveat on the measurement: external requests (Google Fonts, Font Awesome, the
hotlinked supplier photos) were aborted, because the egress proxy blocks them and
they hang the run. That turns out not to weaken the conclusion — `.pcard-photo`
has a fixed height, so those photos cannot shift anything whether they load or
not. `.pmodal-photo` has only `max-height: 260px`, but it renders inside a modal
the visitor opens, so any shift carries `hadRecentInput` and is excluded from CLS
by definition.

**If CLS ever needs re-measuring**, the script pattern is in the session notes:
`PerformanceObserver` on `layout-shift` with `buffered: true`, injected via
`addInitScript`, plus `Emulation.setCPUThrottlingRate` and
`Network.emulateNetworkConditions` over CDP.

## Promociones (`index.html`)

A `PROMOS` array inside `index.html`, rendered into `#promos-grid`. Sits between
the stats bar and the product categories, so it is the first thing after the hero.

- **The section carries `hidden` in the HTML.** The script removes it only when
  there is at least one live promo. Empty list, or a JS failure → stays hidden.
  Never show an empty block or an expired promo.
- Each entry: `titulo`, `texto` (accepts `<strong>`), `img`, `alt`, `hasta`
  (`'YYYY-MM-DD'`, inclusive), `wa` (URL-encoded). `img` and `wa` are optional —
  without `img` the card renders text-only, which looks fine.
- **Expiry is automatic**: `hasta` is compared as a string against today's local
  date (ISO dates sort chronologically). The day after `hasta`, the promo
  disappears on its own — nobody has to remember to remove it.
- `.promo-img` uses `aspect-ratio: 4/3` plus explicit `width`/`height` so the
  text doesn't jump while the photo loads (CLS).
- WhatsApp goes to `5219512283263` (the general number, same as the navbar).
- Image rules are the same as everywhere: landscape, under 500 KB, and **never
  overwrite a published filename** — `_headers` caches images for a year.

⚠️ `verificar.js` scans for `assets/images/…` references **even inside JS
comments**. The commented-out example entry deliberately uses
`ramar-promo-<nombre>.jpg` so the angle brackets break the regex; don't "fix" it
into a real-looking path or the check will fail on a file that doesn't exist.

**Deploy discipline (user, 2026-12-21):** *"no lo subas hasta que ya tengamos todo"* — batch changes and push to `main` only when the user says everything is ready.

**Pulling promos automatically from Facebook was considered and deliberately not
built** (2026-09-21). Reading a page's photos through the Graph API needs App
Review plus Business Verification (~20 days, frequently rejected) and a token
that expires every ~60 days and would fail silently. Worse, a blind pull would
put birthday and holiday posts into the site, portrait and 1–2 MB. If it is ever
revisited, the agreed design is: the user curates a Facebook album named `WEB`,
a scheduled job reads **only that album**, and it opens a PR rather than
publishing directly. Note that a server-side pull sends no visitor data to Meta,
so it would **not** require changing `aviso-privacidad.html` — but embedding any
new Meta widget on the page would.

## Home refresh — 2026-12-21

The user found the site *"algo anticuada"*. Done, at his choice:
- **"¿Por qué elegirnos?" is compact**: 2 columns on phones (was 6 tall cards in one column), short texts, title *"Por qué comprar en RAMAR"* (was the unprovable *"Tu mejor opción"*). *"Precios competitivos — alianzas directas con las mejores marcas y proveedores"* was replaced by *"Material en existencia — más de 5,000 productos"*. Category cards are 230 px tall on phones (were 340). Home at 360 px went from ~8,700 px to ~6,700 px.
- **Facebook tab: own photos, button, then the Meta page plugin.** The plugin was removed and then **restored the same day** at the user's request (*"que sí se vean mis publicaciones recientes"*). It now sits on top of `.fb-feed-respaldo`, a dashed box with a message, so a browser that blocks it shows that message instead of a blank hole. Meta stays in section 5 of `aviso-privacidad.html` (dated 2026-12-21) and `www.facebook.com` in the CSP `frame-src`.
- **Home search box** (`.hero-buscar`) under the hero subtitle: a plain GET form to `catalogo.html?q=…`. The catalog reads `q` on load and runs `buscarEnTodo()` (skipped when the URL also carries `#p-<id>`).
- **Less forced uppercase**: h1/h2 stay Oswald uppercase (brand voice); h3/h4, nav links and buttons are normal case — override block at the end of `styles.css`. On phones the hero logo is smaller, the two hero buttons sit side by side, and the carousel arrows are hidden (they covered the headline).
- **Unprovable claims removed** (LFPC art. 32): "precios competitivos" (nosotros CTA), "premium" / "alta calidad" on Phillips cards, "Excelente maquinabilidad" on latón. Nosotros' *"Marcas reconocidas: Lincoln, Phillips y PHV"* became *"Más de 5,000 productos en existencia"* — no supplier lists.
- The long `ventas@` address overflowed `contacto.html` at 360 px; `mailto:` links now wrap (`overflow-wrap: anywhere`).
- **The "Contamos con las mejores marcas" section was removed.** ⛔ The user does **not** want suppliers shown to competitors (*"no quiero compartir mis proveedores con la competencia"*): no brand-logo wall, no supplier lists, no "alianzas con proveedores". Product brand badges inside the catalog are a separate matter — they say what the customer is buying.
- Catalog menu fixed: Herramienta no longer lists *AXTech · Lincoln Electric*; Cerraduras no longer lists *aluminio · mueble*.

## Menú "de acero" (2026-12-21)

The user found the mobile menu dull (*"está muy sonso… algo de acero, como una viga saliendo e impactando"*) and loved the result (*"está padrísimo"*).
- **Phone (≤ 900 px):** opening the menu drops the panel (clip-path), then a **realistic IPR beam** — dark mill-scale steel, flange edges, plain I-section end, **no text on it** (the user rejected a stamped *CONSTRUACEROS RAMAR*: *"quitas el nombre"*) — slides in from the left and **hits the right edge**: panel shake, flash and 12 streak sparks. Then the links fall in staggered as big Oswald uppercase rows with a chevron; the current page has an orange bar. A footer row adds **Cotizar por WhatsApp** and **Contacto** (Contacto was missing from the phone menu). A dark veil closes it on tap; Escape closes it; the hamburger becomes an orange X. On short screens (landscape) the menu scrolls; `.nav-links > li { flex-shrink: 0 }` stops the rows (and the beam) from being squashed to 0 px.
- **Computer (≥ 901 px):** a thin steel beam sits under the navbar. It slides in and hits the right edge with sparks **only when the visitor enters the site** (`document.referrer` from another host or none) — not on every internal click. Nothing is stored in the browser. Nav hover/active underline is an orange "weld bead".
- Everything is built by `main.js` (`li.nav-viga`, `li.nav-pie`, `.nav-velo`, `.barra-viga`), so the 8 pages' HTML did not change. `prefers-reduced-motion` turns all of it off.
- Tested at 320×568, 360×640, 390×844, 740×360 (landscape), 1024×768, 1366×768 and 1920×1080 on index, catálogo and contacto: no horizontal scroll, every tap target ≥ 44 px, no JS errors.
- ⛔ The beam end is plain steel: never paint it (painted ends are the internal calibre code).
- **Beam end (2026-12-22):** the first version ended in a grey I-section cap glued on the right; the user found it ugly (*"es como una T… no se ve que tenga una terminación"*). It is now a **clean cut end**: a 9 px bevelled steel edge inside the beam, nothing sticking out.
- **The same steel language in more places (2026-12-22)**, all in `main.js` + the end of `styles.css`, no page HTML changed except `gracias.html`'s `<body class="pagina-gracias">`:
  - every `.section-title` gets an orange **weld bead** that is drawn left to right, with a white-hot spark at its tip, the first time it scrolls into view;
  - the home **stats bar counts up** (26, 8, +1,000, +5,000) when it appears; the final text is always restored exactly;
  - **"Agregar a mi cotización"** in the catalog fires a spark burst plus an impact shake (`window.chispazo(el)`);
  - `gracias.html`'s title lands with the same spark burst.
  Reduced motion turns all of it off (the bead is shown already drawn).

**Mid-size screens (2026-12-26).** The user's iPhone Fold/"Duo" (open, ~1000 px CSS, landscape-ish) showed the desktop navbar with **Contacto cut off** on the right, and the hero logo filling half the screen. Fixed in a block at the end of `styles.css`: at 901–1240 px the navbar tightens (padding, gaps); at 901–1100 px the phone pill becomes a round 44 px WhatsApp button; and when the screen is ≥ 901 px wide but ≤ 900 px tall the hero logo is capped at `62vh`. Test 905, 1000, 1100, 1180, 1240 px as well as the usual sizes.

⛔ **Rule from the user (2026-12-21): every design change must work on a computer and on any phone, down to the most basic one** (*"Teléfono, cualquier tipo de teléfono, y hasta el más básico, y computadora. Siempre debes hacer eso."*). Test at least 320 px, 360 px, a landscape phone, a tablet and a desktop before showing it, and keep animations on transform/opacity so cheap phones stay smooth.

## Quote list (`catalogo.html`)

`lista` is a `Map` of product id → `{producto, cantidad}`, mirrored into `sessionStorage` under `ramar-cotizacion` as `[[id, cantidad], …]`. `enviarLista()` builds one WhatsApp message with every line. The target number comes from `waDeSucursal()`.

**`SUCURSALES_WA` lists all 8 branches**, confirmed on 2026-09-21 against the company's printed branch directory. In that directory the numbers under **"Teléfono" are landlines** and those under **"Celular" are the ones that take WhatsApp** — that is the rule to apply for any new number.

✅ **Resolved 2026-11-19 — those were landlines.** The directory lists Matriz's **951 533 6045** and **951 549 4636** under *Teléfono*, and the site had published them as WhatsApp. The user: *"el número que pones para cotizar por WhatsApp de Matriz Ex Garita no tiene WhatsApp"*. Both are now **Tel. fijo** (`tel:` links) everywhere — the 8 footers, `contacto.html`, the Matriz card — and **Matriz's only WhatsApp is 951 228 3263**, also the quote target for `matriz` in `SUCURSALES_WA`. The same sweep found **Viguera's 951 229 1055** (recorded here as fijo) published as WhatsApp; it is now a `tel:` link too. **Rule: a number goes in a `wa.me` link only if it is under *Celular* in the directory or the user confirms it has WhatsApp.**

⚠️ The directory also lists **10 celulares for Matriz** and the site shows 3. The others (951 227 5121, 951 322 1154, 951 228 7621, 951 228 3683, 951 271 1683, 951 476 9740, 951 350 3587, 951 475 5306) were **not** added — 951 204 5998 was, on 2026-11-19: 14 phone chips on one card is unreadable. Decide with the user where they belong — likely the Telemarketing section of `contacto.html`.

### La ficha de producto y el botón "atrás" (corregido 2026-09-23)

El usuario reportó que en el teléfono abría un producto y **no podía cerrarlo**.
La causa no era la X: era el botón **"atrás"**, que en Android es *la* forma de
cerrar una ventana como esa.

`openModal()` usaba `history.replaceState`, así que la ficha no dejaba entrada
propia en el historial. Al tocar "atrás" el navegador volvía a la entrada
anterior, `hashchange` disparaba `aplicarHash()` — que cambiaba la vista de
atrás — y **la ficha se quedaba encima**, con `body { overflow: hidden }`
pegado. Volver a tocar "atrás" sacaba del catálogo sin cerrar nada.

Cómo quedó:

- `openModal()` usa **`pushState`** (solo si el hash no es ya `#p-<id>`), así la
  ficha tiene su propia entrada.
- `aplicarHash()` llama `closeModal(true)` en cuanto la dirección deja de
  apuntar a un producto. El `true` significa "el cierre vino del historial": no
  se vuelve a tocar la dirección.
- `closeModal()` sin ese argumento (la X, el fondo, Escape) hace `history.back()`
  para deshacer la entrada que dejó `openModal`, de modo que "atrás" y la X
  dejan el historial igual. ⚠️ `closeModal` ya **no** se pasa directo a
  `addEventListener` — el objeto `Event` llegaría como `desdeHistorial`.
- Una liga directa `#p-<id>` (la que mandan por WhatsApp) inserta antes la
  entrada de su categoría, para que "atrás" cierre la ficha en vez de sacar al
  visitante del sitio.
- `aplicarHash()` ya no vuelve a armar la categoría si es la que ya estaba
  activa: eso brincaba el scroll al inicio y borraba la búsqueda.

Dos arreglos que salieron en el mismo paso:

- **El botón de cerrar era un `float: right`** y por eso le quitaba ~60 px de
  ancho a **toda** la ficha, no solo al renglón donde está. Ahora va dentro de
  `.pmodal-close-wrap`, una franja `position: sticky` de **altura cero**, con el
  botón en `position: absolute`. Sigue visible al deslizar y el contenido usa el
  ancho completo. Lleva fondo blanco, borde y sombra porque queda encima de la
  foto.
- Pasó de **36 a 44 px**, que es el mínimo de toque que este archivo ya exigía.
- El bloqueo del fondo se centralizó en `bloquearFondo()` / `soltarFondo()`:
  antes, cerrar la ficha soltaba el scroll aunque la lista de cotización
  siguiera abierta. Escape ahora cierra primero la lista y si no la ficha.

Verificado en Chromium con los 104 productos a 360 px y a 1280 px (la X queda
alcanzable y sin scroll horizontal en todos), y con toques reales en Pixel 5,
iPhone 12 y Galaxy S9+.

**Segundo arreglo, 2026-10-29 — la X quedaba fuera de la pantalla en iPhone.**
El usuario mandó captura: la X se veía cortada arriba y *"debo alzar mucho para
cerrar"*. Causa: `.pmodal { max-height: 92vh }`. En Safari y Chrome de teléfono
`vh` mide la pantalla **sin** la barra del navegador; con la barra abierta la
ficha era más alta que lo visible y, anclada abajo, empujaba la X fuera. Ahora es
`92dvh` (alto que de verdad se ve), con `92vh` antes como respaldo; en escritorio
`90dvh`. ⚠️ No volver a `vh` en nada que se ancle a la pantalla del teléfono.
Además, en pantallas de hasta 780 px hay un **botón "Cerrar" pegado al pie de la
ficha** (`.pmodal-cerrar-abajo`, `#pmodal-close-abajo`, 48 px, respeta
`env(safe-area-inset-bottom)`), al alcance del pulgar. En escritorio no aparece.
Hace lo mismo que la X: `closeModal()`, que deshace la entrada del historial.
Probado en iPhone 12, iPhone SE, Android de 360 px y escritorio: la X y el botón
quedan dentro de lo visible, y tocar "Cerrar" cierra, regresa a la categoría y
suelta el scroll. (Chromium no puede simular la barra de Safari; lo que se probó
es que el alto ya se calcula con `dvh`.)

### ⛔ La tabla de calibres estaba mal — corregida 2026-10-03

**Toda la columna de espesores de `guia.html` era falsa**, aunque la nota al
pie dijera "MSG = Manufacturers' Standard Gauge". No eran valores MSG: eran una
serie de fracciones de pulgada que alguien armó a mano.

| Calibre | Decía | Es |
|---|---|---|
| 8  | 3.18 mm | **4.18 mm** |
| 10 | 2.54 mm | **3.42 mm** |
| 11 | 2.38 mm | **3.04 mm** |
| 14 | 1.98 mm | **1.90 mm** |
| 22 | 0.79 mm | **0.76 mm** |

El calibre 10 estaba **35% abajo** del real. En una página cuyo trabajo es
decirle al cliente qué comprar, eso es lo más grave que había en el sitio.

Esto además explica el pendiente que arrastrábamos: los calibres **12 y 13** se
habían quitado "porque rompían la regla de más número = más delgado". No era
culpa de ellos — sus valores **sí** eran los de MSG (2.66 y 2.28 mm) y chocaban
con el resto de la columna, que no lo era.

Los 16 renglones quedaron en MSG real, verificados contra tres distribuidores
mexicanos de acero: metric.com.mx, acerostoreo.com y metafibra.com. El
explorador interactivo usa exactamente los mismos números — **si alguna vez se
toca uno, hay que tocar el otro**, y la prueba de navegador compara los dos.

⚠️ **Pendiente de confirmar con el usuario:** MSG es el estándar de la lámina.
Si Prolamsa o el molino que surte el PTR publican un "calibre comercial" propio
más delgado, los renglones del PTR habría que ajustarlos a lo que de verdad
llega a la bodega. Los valores de lámina sí están firmes.

Las filas 4 a 7 se quitaron de la tabla: **la placa no se pide por calibre**,
se pide por fracción (3/16", ¼", 3/8", ½"). Eso ahora lo dice la nota al pie.

### cotizacion.js — la lista y la sucursal viven en un solo lugar

Antes todo esto estaba dentro de `catalogo.html` y la guía no podía usarlo.
Ahora `cotizacion.js` lo tiene y **las dos páginas lo cargan**. Trae las 8
sucursales, la lista de cotización y el panel, que **se arma solo por JS**: una
página que quiera la lista solo carga el archivo, no copia el HTML.

La lista acepta dos clases de renglón:

- **producto del catálogo** — lleva id y botones de ± piezas
- **material de la guía** — trae la medida ya calculada como texto
  (`29.5 m lin. · 5 pza.`) y por eso **no** lleva ±: no es una cantidad que se
  suba a mano. Se vuelve a agregar reemplazando, no sumando.

`catalogo.html` solo conserva el puente `agregarALista(id)`, que traduce un id
a un renglón. ⚠️ `PRODUCTS` y `CAT_NAMES` se declaran con `const`: son globales
de script pero **no cuelgan de `window`**. Desde `cotizacion.js` se consultan
con `typeof`, nunca como `window.PRODUCTS`.

Guarda en `sessionStorage` con la clave `ramar-cotizacion`. Ahora también mete
nombres de material y las medidas que el visitante capturó, no solo ids: por eso
se actualizó `aviso-privacidad.html` en el mismo commit. **Esa regla sigue en
pie** — si cambia lo que se guarda, el aviso cambia en el mismo commit.

### Los CTA de WhatsApp de la guía: data-wa-base y WANUM

La guía tenía 14 enlaces con el número de Matriz escrito a mano. Ahora cada CTA
lleva `data-wa-base="https://wa.me/WANUM?text=..."` y el selector de sucursal
llama a `aplicarSucursalEnLinks()`, que reescribe todos de un golpe.

⚠️ Un enlace creado **después** de elegir sucursal (el de la calculadora) no se
entera solo: hay que volver a llamar `aplicarSucursalEnLinks()` al insertarlo.

El del navbar y el flotante **se quedaron en el número general a propósito**:
son idénticos en las 8 páginas y cambiarlos solo aquí descuadraría el sitio.

### ⛔ `[hidden]` no gana contra un `display` de clase

Segunda vez que pasa en este proyecto (la primera fue `.promos-section`). La
burbuja "Mi cotización" **se veía marcando 0 con la lista vacía**, en la guía y
también en el catálogo en vivo, porque `.cot-burbuja` fija `display:inline-flex`
y eso le gana a la regla `[hidden] { display: none }` del navegador.

Siempre que una clase fije `display`, hay que escribir también
`.la-clase[hidden] { display: none; }`.

### Datos estructurados de la guía

`BreadcrumbList` + `ItemList` + `FAQPage`, en un solo `@graph`.

**No se usó `HowTo` a propósito:** Google retiró ese resultado enriquecido en
2023. Marcar los 11 proyectos como HowTo solo engordaría la página sin darle
nada. Si alguien lo pide, esa es la razón.

### ⚠️ Los dos proyectos nuevos traen consejos de oficio, no datos

`Herrajes del Portón` y `Chapa y Cerradura` cierran el hueco de las dos
categorías del catálogo que no aparecían en ninguna tarjeta. Pero sus
`proj-tip` y la regla de la calculadora (3 bisagras por hoja a partir de 2.2 m)
son **criterio de taller, no dato verificado**. El usuario los tiene que
revisar; si no le cuadran, se corrigen o se quitan.

### Cloudflare Web Analytics — prendido el 2026-10-03

El sitio **sí mide visitas**. Durante meses Cloudflare inyectó su beacon y la
propia CSP lo bloqueaba: salía error en consola en cada carga y no se medía
nada. Ahora `script-src` incluye `https://static.cloudflareinsights.com` y
`connect-src` nombra `https://cloudflareinsights.com`.

Es sin cookies, sin almacenamiento en el navegador y sin perfil del visitante.
Mide: página, referente, país, tipo de dispositivo, navegador, sistema
operativo y tiempo de carga. **El punto 6 del aviso de privacidad lo declara**
y por eso el aviso pasó de 11 a 12 secciones.

⚠️ La regla de siempre sigue: **si cambia lo que se mide o lo que se guarda,
el aviso cambia en el mismo commit.**

⚠️ No mide qué producto se abre. El catálogo es una sola página y la ficha se
abre encima con `pushState`; para Web Analytics todo es una visita a
`/catalogo`. Si alguna vez se quiere eso, es trabajo aparte.

## Content Rules

- The catalog (products) lives **ONLY** in `catalogo.html`. Never split into sub-pages, never add product listings to `index.html`. Sub-catalog files (`catalogo-comercial.html`, `catalogo-estructural.html`, `catalogo-especializado.html`, `catalogo-pintura.html`) were deleted on 2026-05-05 by user request — do not recreate them.

### Reading a warehouse photo — finish and shape (told by the user 2026-09-21)

Before placing any photo on a product, identify **shape** and **finish**. Putting
a photo on the wrong product is worse than leaving the supplier hotlink.

**Shape** — the user's own words for what look similar in a photo:

| He calls it | Catalog product |
|---|---|
| **Monten** | `polin-c` — Canal Monten / Polín C. C-channel with inward lips |
| **Cuadrado** | `ptr-c` — PTR Cuadrado. Closed square section |
| **Tubular** | rectangular tube — `ptr-r`. He names it apart from "cuadrado" |

**Finish** — by the colour of the *material itself*, not of the painted ends:

| Colour of the steel | What it is |
|---|---|
| **Verde** | **Galvanizado** |
| **Gris claro / medio claro** | **Galvanizado** too, a different type |
| **Negro** | Acero negro (the sheet version is sold as *Lámina Negra*) |
| Bright, mirror-like | Inoxidable — none of the photos so far |

⛔ **The painted ends are an internal code. NEVER publish it or explain it.**

RAMAR paints the cut ends **azul, naranja, amarillo, blanco** to identify the
**calibre** in the warehouse. They keep their own colour-to-calibre chart. The
user was explicit: *"eso no agregues… nosotros lo tenemos así para identificarlo
en la bodega, pero nadie sabe por qué lo pintamos así"*. Treat it like the RAMAR
acronym — it stays out of the site, the product text, the `alt` attributes and
the commit messages.

⚠️ **Correction to an earlier note.** The commit that added
`ramar-angulo-l-estibado.jpg` claimed "los cantos pintados de amarillo, verde y
azul son la marca de medida". That conflated two different things: **green is a
galvanised finish of the steel**, while **yellow, blue, orange and white are the
painted calibre code**. Don't repeat the conflation.

Practical consequence: **ask for the rack label.** The user's racks are labelled
("CHAMBRANA L", "15", "13", "14"), and that label settles the identification
faster than any visual guess. It is what resolved the chambrana question.

### Warehouse vocabulary the user taught (2026-09-21)

**Rack labels are measured in metres, and `82` means 82 cm.** Confirmed by the
user: *"si es 0.82, pues es centímetro"*. So a label reading `4.88 X 82` is
4.88 m × 0.82 m. That is how the real measurements for `lamina-zincalum`
(largos 4.27 / 4.88 / 5.50 m, anchos 0.82 y 1.08 m) and `lamina-acrilica`
(2.44 × 0.82 m and 3.05 × 0.82 m) were finally written — read off his own rack
labels, not guessed.

**Window profiles are asked for by the *ceja*.** The user: *"si es de una ceja,
posiblemente sí, para ventanas… está la de una ceja, dos cejas, en escalera"*.
So the stepped profile that took three photo batches to identify belongs to
`perfiles-ventana` — it is the *escalonado* (clave 122). `perfiles-ventana` now
carries a `Cómo pedirlo` spec with that vocabulary, because that is how the
customer says it at the counter.

**Two different round pipes — do not mix them up:**

| What it looks like | What it is |
|---|---|
| Black, unthreaded, rack says `TUBO NEGRO` | `tubos-negros` — gas LP, air, structure |
| **Grey (galvanised), blue-painted end, threaded** | `tubo-galvanizado-agua` — **water under pressure** |

The user described the second one specifically: *"tiene como una tapa azul y es
así como gris, y tiene enroscado para conectarlos… ese lo ocupan para
transportar agua con alta presión"*. It was **missing from the catalog** and was
added on 2026-09-21. Verified by research: galvanised cédula 40 with threaded
ends is made to ASTM A-53 / NMX-B-177 Grade A, hot-dip galvanised inside and
out, for water, gas and compressed air. Its diameters and lengths were **not**
written — ask the user.

Note this is *not* the same as `tubo-cerquero`, which is also galvanised cédula
40 but made to NMX-H-077 and sold for corrals and fences.

**Most steel arrives in one of two finishes** — plain *acero negro* or
*galvanizado*. Either one can come in; don't assume a single finish per product.

**`cortina-metalica` usage examples** were made concrete at the user's request
(*"da ejemplos"*): abarrotes, farmacia, papelería, taller mecánico, local de
plaza, bodega, cochera, estacionamiento.

**"Lámina tecate" = lámina de lata = hojalata.** Added as `lamina-lata` on
2026-09-21 at the user's instruction (*"busca una comparación y ya lo agregas"*).
The gold colour has a cause: **hojalata is low-carbon steel coated on both faces
with tin (estaño), not zinc.** Because the tin bonds firmly, the sheet can be
cut, bent, stamped and punched by hand without the coating flaking — which is
exactly why RAMAR's *hojalateros* buy it. Locally also called *corcholata*.

It is **not** a roofing sheet for the weather; galvanizada and Zinc Alum are.

Its `TABLE_HTML` entry is a **comparison table against RAMAR's other sheets**,
built because the user asked for the comparison. The axis is the coating:
lata = tin · negra = bare steel · galvanizada / acanalada / galvateja = zinc ·
Zinc Alum = zinc *and* aluminium · Pintro = zinc plus baked paint. Those coating
facts were verified by research, not assumed.

⚠️ Two things about `lamina-lata` still need the user: its **real medidas** (the
85 × 90 cm and 1.70 m figures found online belong to *other* stores and were
deliberately not written — the spec says "pregunta por la medida"), and a
**photo**. It currently carries an inline SVG because it was never clear which
of the warehouse photos showed the golden sheet.

### Two products the warehouse photos revealed were missing (2026-09-21)

Both were absent from the catalog until the user's photos surfaced them. Facts
below come from research, not assumption; anything RAMAR-specific says
"pregunta".

**`lamina-antiderrapante` — Lámina Antiderrapante.** Hot-rolled steel sheet with
a raised **diamond** pattern, made to **ASTM A-786 / A-786M** (that norm defines
the relief geometry and the thickness tolerance). Grades SAE-1008, SAE-1010 and
ASTM A-36. Standard sheet formats in Mexico are 3′×8′, 3′×10′, 4′×8′ and 4′×10′.
For foot traffic a thin gauge is enough; for forklifts and vehicles, 1/8″ to 1/4″.
RAMAR's own thicknesses were **not** written. Note the plate is also the
warehouse's own floor, visible in other photos.

**`reja-acero-panel` — Reja de Acero, panel soldado.** Galvanised steel rod
joined by electric welding and finished with **thermoset polyester baked paint**.
Panels are **2.50 m wide**, with standard heights 0.62 / 1.00 / 1.50 / 2.00 /
2.50 / 3.00 m. White and green are the usual immediate-delivery colours; the
user's photo shows white. Takes concertina or barbed wire on top.

**Do not confuse it with `malla-ciclonica`.** The reja arrives as a *rigid panel*
and does not get tensioned; the ciclónica is rolled chain-link that does. That
distinction is in the product's Tip because a customer asking for "malla" could
mean either.

⚠️ **A person appeared in one of the source photos** (an employee at the right
edge of the reja shot). The crop was tightened to exclude them: the repository is
public and `aviso-privacidad.html` covers visitors' data, not third parties'
likeness. Apply the same care to every future warehouse photo.

### ⛔ Before publishing any sentence, read it as the customer will (2026-10-20)

The user, after a caption said *"la sucursal que tuvimos en San Jacinto
Amilpas"*: *"Ten lógica cuando escribas algo… no puede ser que se sigan teniendo
ese tipo de equivocaciones… Tienes que buscar la mejor manera de presentarle las
cosas a las personas."* "La que tuvimos" reads as a branch that was **lost**; in
fact it **became** today's Viguera branch.

The mistake was not spelling, it was judgement: his words were transcribed
instead of being turned into what a customer should read. Rules:

1. **The user speaks informally, often by voice dictation.** His message is the
   *meaning*, not the copy. Rewrite it into what the buyer should read, keeping
   every fact. Use official names (San Jacinto **Amilpas**, not "Milpas").
2. **Present the company in continuity and growth** — what something is and what
   it became, never what was lost, closed, abandoned or "no longer" exists.
3. **Don't announce what isn't sold.** If RAMAR doesn't stock something, it simply
   doesn't appear. The `esmalte` card said *"ESMAFLEX ya no se vende — material
   rezagado"* — it advertised a product they don't carry and called stock
   "rezagado"; it was removed the same day.
4. **Before writing it, ask:** could a customer read this as loss, a problem, a
   weakness, a lecture or a promise RAMAR can't keep? If yes, rewrite. If a
   sentence can be read two ways, pick the one that is true *and* presents the
   company well — or ask the user.
5. Same family as the rules on not teaching (below), no prices, and only real
   images: the page speaks for the business to its customers.

A sweep of all visible text on the 7 public pages for loss/negative framing
("tuvimos", "ya no", "cerró", "dejamos de", "lamentablemente"…) found only the
ESMAFLEX note. "Para 2010 ya no cabíamos en el primer local" is growth, and the
invoicing FAQ's "no te la vamos a negar porque ya cerró el mes" reassures the
buyer — both stay.

### ⛔ The catalog does not teach. Say what it is and what it's for — nothing else.

The user was explicit on 2026-09-21, after a batch of new products came out
explanatory: *"no quiero que me le expliques al cliente… posiblemente te pedí una
explicación, pero para que TÚ te dieras cuenta de cómo era. Para que el cliente
luego piensa que nosotros le vemos la cara de zonzo."*

So: **research as much as needed to place a product correctly, then leave the
lesson out of the page.** The explanation is for whoever is writing the entry,
not for the buyer. The buyer is a herrero, a tornero, a constructor — they know
their trade better than the site does, and a lecture reads as condescension.

What an entry carries: a one-line `tagline`, medidas / calibres / acabado, a
short `Usos`, and at most one practical `Tip`. What it does **not** carry:

- why a material is the colour it is, or how its coating works
- norm numbers as teaching material (`ASTM A-786`, `NMX-B-177`, tin vs zinc)
- "no lo confundas con X" comparisons between products
- comparison tables built to explain a category

Four products added that night were rewritten down to that shape
(`lamina-antiderrapante`, `reja-acero-panel`, `tubo-galvanizado-agua`,
`lamina-lata`), and the comparison table that had been added to `lamina-lata`
was **deleted** — the user had asked for that comparison so the assistant would
understand the product, not so it would ship.

This extends the existing tip rule (avoid ASTM grades, hydraulic pressures, SAE
formulas): it is not only about being too technical, it is about not explaining
at all. **El maestro especialista orienta en sucursal.**

### ⛔ Solo imágenes del producto que de verdad se vende — regla de Profeco (2026-10-20)

The user found, on the live site, the Herrajes category showing a **generic stock
photo of steel beams on a construction site** on every PHV product. His words:
*"una persona puede llegar y decir, ese material yo lo vi en su página web… yo
quiero el que sale en la imagen… Tú te debes que también guiar de todo lo que
Profeco tenga regla."*

The legal hook is **LFPC art. 32**: advertising must be truthful and must not
induce error, and Profeco's stated position is that images must match the real
product offered. Profeco has fined under art. 32 before.

**Where that photo came from:** `catalogo.html` used
`steel_beams_1774503028306.webp` as the `onerror` fallback for every product
photo. `phv.com.mx` stopped serving its images to other sites, so all 8 PHV
products fell back to it. The same file was the background of the final CTA in
`nosotros.html` with `alt="Material RAMAR"`. **The file was deleted.** Do not
bring back any generic fallback image.

**What a product may show, in this order:**

1. An **own photo** (`assets/images/ramar-*`, or the user's `*_iOS.webp`).
2. A **manufacturer's photo of the exact brand and model RAMAR sells** —
   Phillips models, Truper, Goni 977, Lamitec panels, PintuMex Supervin.
3. The product's **inline SVG drawing** — clearly an illustration.
4. Otherwise the `.foto-pendiente` box: *"Pide la foto por WhatsApp"*.

`fotoFallo(img, id)` applies 3 → 4 when a photo fails to load, and `sinFoto()`
builds the box. A note under the product grid (`.cat-nota-imagenes`) tells the
buyer the photos are from the warehouse or the brand's manufacturer and the
drawings are illustrative.

**Removed on 2026-10-20 (49 product photos):**

- **Stock photos** — 10 from Pexels, 9 from Wikipedia. None showed RAMAR's
  material; the electrodes, for instance, were not Lincoln.
- **Competitors' photos** — 11 from Serviacero, 3 from Fortacero, 1 from
  monten.mx. Another distributor's product photo is not ours, and using it is
  also a copyright exposure. `duela-prolamsa` and `marco-puerta` were even
  sharing the **same** Fortacero image.
- **Wrong model or a product not sold** — 4 Makita photos of specific models
  (GA7030, DTD157, 4131, HR2475); `rotomartillo-oakland` showed the OAKTR-9013,
  but the rule is the **MR-3100**; `soldadora-oakland` showed an OAKSP-200;
  `primario-anticorrosivo` showed **Esmaflex**, which RAMAR does **not** sell.
- **Dead links** — the 8 `phv.com.mx` photos.

The category cards on the catalog menu had the same problem and now use own
photos (estructural, comercial, especializado, herrajes). Herramienta keeps its
colour gradient only — its background was a Makita grinder.

⚠️ Not confirmed: whether `esmalte` (photo: Esmalux SR) and `selladores`
(photo: Sellavin) are PintuMex lines RAMAR actually stocks. The user closed the
topic on 2026-10-20 (*"ya deja esa parte"*); don't ask again unprompted.
(`bisagras-phv` "Negras y pulidas" was confirmed by the user the same day.)

**Drawings for everything without a photo (user's request, same day):**
*"si no tienes la imagen, crea las figuras… para que te des una silueta al menos"*.
21 products were left with neither photo nor drawing and were showing the
*"Pide la foto por WhatsApp"* box; each now has an inline SVG silhouette in the
house style — `viewBox="0 0 260 190"`, navy `#1C2B54` shape, `#EEF2FF` details,
orange `#F08018` dimension lines and an Oswald caption at the bottom. They show
**the type of piece**, never a specific brand's model, and carry no prices or
codes. `verificar.js` reports **0 products without photo or svg**.
⚠️ The 18 Phillips products and `compresor-goni` still have **no drawing** —
they rely on the manufacturer's photo. If that photo fails to load, the box
appears. Phillips models differ in form (sobreponer, embutir, manija…), so a
generic lock drawing could show the wrong type; ask the user to confirm the
Phillips photos load live before deciding.

**Every new photo, from now on, goes through this filter.** If it is not RAMAR's
own and not the manufacturer's photo of that exact model, it does not go in.

### Other legal checks done the same day

- **Privacy notice (LFPDPPP).** A **new LFPDPPP** came into force on
  **21 March 2025**; the **INAI was dissolved** and its role passed to the
  **Secretaría Anticorrupción y Buen Gobierno**. The notice cited "su Reglamento
  y los Lineamientos del Aviso de Privacidad" (instruments of the abrogated 2010
  law); it now cites the 2025 law "y la demás normativa aplicable" and names the
  Secretaría as the authority in section 12. It also asked invoice clients for
  the full **domicilio fiscal**; CFDI 4.0 needs only the **código postal**, so it
  now says that — consistent with the fiscal rules above. Date bumped to
  2026-10-20. Still needs a lawyer's review.
- **LFPC art. 76 Bis** (electronic commerce): the provider must give a physical
  address, phone numbers and other means for complaints before the
  transaction. The site already does, per branch in `ubicaciones.html`.
- ⚠️ **LFPC art. 7 Bis** (show the total price) — **open question.** Research
  found no ruling on whether a catalog that publishes no prices and sends the
  buyer to quote by WhatsApp breaches it. The site keeps its no-price policy;
  the user should ask a lawyer.

### ⛔ No prices. Crop them out of photos.

The site publishes **no prices**, on purpose — `contacto.html` answers *"¿Por qué
no veo los precios en la página?"* with the real reason: steel moves, a published
price would be wrong within days. Keep it that way.

That extends to **photos of the shop floor**. On 2026-09-22 a counter photo of a
Phillips handleset arrived with a **$717.66** price starburst, a neighbouring
item's **$436.05**, and a handwritten internal code (**6651**) on an orange tag.
The crop was tightened to leave all three out, keeping only the product and its
packaging. Do the same every time: price tags, internal SKU tags and shelf codes
do not go on the site.

The internal code was also **not** published as a model number — it looks like a
RAMAR shelf tag, not a Phillips reference. `phillips-gatillo` says "pregunta por
el modelo" until the user confirms one.

### Catalog content rules (RAMAR-specific reality)

Nayvi Padilla (redes) reviewed the catalog in 2026-06. The 96 products reflect what RAMAR **actually stocks in Oaxaca** — don't let generic steel-industry knowledge override these:

- **PTR**: never use "Serie C"/"Serie R" code naming — customers ask by calibre, not code. PTR Cuadrado: cal. 11 is the main one; cal. 12, 14, 16 only in select sizes. PTR Rectangular: only cal. 11, 14, 16. All 6 m.
- **One PTR, no brand** (user, 2026-11-19: *"nada más debe haber uno y no debes mencionar marcas"*). The separate `ptr-regiopytsa` card ("PTR y Tubería Estructural") was **removed**; its light calibres **18, 20, 22** now live in `ptr-r`'s spec and table note. `ID_ANTERIOR` sends `#p-ptr-regiopytsa` to `#p-ptr-r`. The `PROLAMSA` badge was removed from `ptr-c` and `ptr-r`, and "Prolamsa" from the *Quiénes somos* brands bullet (now *Lincoln, Phillips y PHV*). Never name the steel mill on PTR.
- **HSS**: only square 4"–12". Espesores in **fraction of inch**, never mm. No kg/m column.
- **Canal U and Ángulo L are two products** (`canal-u`, `angulo-l`), split on 2026-11-19 at the user's request (*"¿por qué el canal U y el ángulo L están juntos?"*). They used to be one card, `canal-angulo`. Old links to `#p-canal-angulo` (shared by WhatsApp) are rewritten to `#p-angulo-l` by `ID_ANTERIOR` in `catalogo.html` — the old card's photo was the ángulo. The guía's "Ver ángulo L" link points to `#p-angulo-l`. Ángulo keeps `ramar-angulo-l-estibado.jpg`; Canal U has a drawing. Canal U **10" is stocked** (user, 2026-11-19). Its weight table was **wrong**: the kg/m column held numbers close to lb/ft (3" said 4.5 kg/m; real CE 76 is 6.10). Rewritten with the lightest canal estándar per size — CE 76 ×6.10, 102 ×8.04, 152 ×12.20, 203 ×17.11, 254 ×22.76 kg/m — plus kg per 6 m.
- **Barra Redonda y Barra Cuadrada A-36 are two products** (`barra-redonda`, `barra-cuadrada`), split on 2026-11-19 in the same sweep as Canal/Ángulo. They used to be one card, `barras`; `ID_ANTERIOR` sends `#p-barras` to `#p-barra-cuadrada` (the old card's photo was the cuadrado). Retorcida belongs to the cuadrada. The user confirmed the spec ranges (redonda to 2½", cuadrada to 2"), so the tables were extended with computed weights (round 0.006165·d², square 0.00785·a², kg/m with d in mm).
- **`viga-ipr` is only IPR** — its name used to read "Viga IPR / IPS" while `viga-ips` has its own card. Renamed 2026-11-19.
- **Vigas IPR**: peraltes 6, 8, 10, 12, 14 only (no 4"). **Largos 6 m y 12 m** (user, 2026-11-19); the weight table carries kg per 6 m and per 12 m piece. Only IPR — `viga-ips` was not touched.
- **Rejilla electroforjada**: one medida only (1/8"×1", panel 1×6 m, 140 kg).
- **Lámina HR is named "Lámina Negra"** (id stays `lamina-hr`). No "HR"/"CR"/"fría"/A-36/A572 wording. Cal. 14–26. No se dobla ni se corta.
- **Cold Rolled (`lamina-fria`)** is a redirect product — consult Aceros RAMAR.
- **Lámina Galvanizada**: G-45 (not G-60). **Pintro**: solo color rojo. **Galvateja**: solo cal. 26 (Plus = térmica).
- **Lozacero** (not "Losacero"/"FortaDeck"): solo cal. 22.
- **Tablero portones** (the user just calls it *tablero*): modelo 170, **calibre 22**, sin corte a medida. Medidas the user gave on 2026-10-12 (several voice messages; "verde" = galvanizado, "pintado" = café): **galvanizado** 3′×8′, 4′×4′, 4′×6′, 4′×8′, 4′×10′ · **pintado café** 3′×6′, 3′×10′, 4′×6′, 4′×8′ · A **4′×7′** was mentioned and then **removed** at the user's request — he could not find it in the warehouse. **Negro only in 4′×10′** — the user first said *"solo café y galvanizado"*, then corrected: *"4 × 10, negro, sí se maneja"*. So 4′×10′ is galvanizado **and** negro; every other size is café and/or galvanizado. A garbled fragment that sounded like "4 × 6 y media" was left out, and the user confirmed it should not be added. That replaced the old "anchos 2–10 pulgadas · Galvanizado o Negro" and a tip comparing cal. 20 vs 22 — cal. 20 is not stocked. Photo: `ramar-tablero-portones-verde-cafe.jpg` — own, replaced a fortacero.com hotlink. Chosen by the user's request (*"elige la mejor foto"*) from four warehouse shots: it shows the face with its channels, the profile on the edge, and both finishes at once (green in front, café behind). Two earlier crops (green edge-on, café face) were swapped before ever reaching `main`, so no published filename was overwritten.
- **Paint is PintuMex, and paint only.** RAMAR does **NOT** sell impermeabilizantes — the `impermeabilizante` product and its `TABLE_HTML` entry were removed on 2026-09-17 by user request, along with the home tip "¿Cuánto dura el imper?" and `assets/images/tips/imper.svg`. Don't reintroduce waterproofing products, IMPERFIBRA or AQUAMAR lines under any name.
- **Pinturas vinílicas**: solo SUPERVIN, OMAR, VINET, KOLORTEX, CH14 (sobre pedido). ESMAFLEX is rezago — never list it.
- **Primario anticorrosivo**: solo Rojo Óxido (1L, ¼, galón, cubeta).
- **Tubería cédula**: solo Ced. 30 y 40. Pared varies by medida, not cédula. Se maneja en mm.
- **Nylamid**: barras hasta 8" Ø; placas ½/¾/1" de 60×60 cm; solo blanco normal (no autolubricado G).
- **Acero maquinaria**: 1018 en redondo/hexagonal/cuadrado; 1045 y 4140 solo redondo; hexagonal hasta 1½".
- **Bronce**: solo redondos 9¾"–10". **Latón**: solo redondos + cuadrado ¾; no solera.
- **Cerraduras Phillips**: only the surviving models (715 AS/CL/IF/LL, 620, 625 DC, AS 625, 775, 800/CH/MAX, 850, 875, X-900/MAX). Mueble and aluminio lines were removed for low rotation — don't re-add.
- **Bisagras PHV**: **negras y pulidas** — the user corrected the old "solo pulidas" rule on 2026-10-20 (*"No, también negras"*). Diámetros **3/8" · 1/2" · 5/8" · 3/4" · 1"** — **no 7/8"**: the counter display board shows exactly those five, so 7/8" was removed from `bisagras-phv` the same day.
- **From the counter pegboard (2026-10-20)** — the user: *"esto se maneja igual… debes descifrar todo eso"*. Four products added:
  - `taquete-expansivo` (consumibles): **sin tornillo** 3/16" · 1/4" · 5/16" · 3/8" · 1/2"; **con tornillo** (nut and washer) 3/16" · 1/4" · 5/16" · 3/8" · 1/2" · 5/8" · 3/4". Two of the seven had no size label; the user said *"ahí calcúlale"*, and they were read off the board's descending order (the unlabeled pieces sit between 5/8–3/8 and 3/8–1/4, so 1/2 and 5/16). Drawing, not photo.
  - `pijas` (consumibles): **punta de broca para techar** 1" · 1¼" · 1½" · 2" · 2½" · 3"; also pija blanca, pija oro and punta normal ("pregunta por la medida"). The board says **"X 100"** — *Venta: por ciento*, confirmed by the user (*"sí, x100"*). Drawing, not photo.
  - `cable-porta-electrodo` (consumibles, `provider:'Argos'`): **#4 · #2 · 1/0 · 2/0**, negro, **por metro**. The user: *"es cable para soldar"* — the tagline says "cable para soldar" so the search finds it. Photo `ramar-cable-porta-electrodo.jpg`.
  - `cadena` (herrajes): **1/8" · 3/16" · 1/4" · 5/16" · 3/8"**. Photo `ramar-cadena-medidas.jpg`, with the sizes handwritten on the board. **Se vende por metro y se cobra por kilo** — confirmed by the user on 2026-10-20. Finish was not stated — don't add one.
  ⚠️ That board carries **yellow price tags next to almost every piece**. Only the chain and cable areas could be cropped clean, which is why taquetes and pijas got drawings. A person at the counter, at the far right of the shot, is also out of both crops.
- **PHV is the herraje brand** — the user: *"de donde es todo nuestro herraje y todo"*. Nine products carry `provider:'PHV'`.
  - ✅ **Jaladeras — resolved 2026-09-22: the catalog is right, the old rule was stale.** An earlier note in this file said *"Jaladeras: solo Estriada y Trenzada, aluminio, atornilladas"*. It is **wrong** and has been removed. What RAMAR actually sells is what `jaladeras-manijas-phv` publishes: **Chica · Estriada · Trenzada · Colonial · De lujo**, in **acero negro · latón · cromado**, **soldable o atornillada** — plus `jaladera-h-phv`. Don't trim the catalog back to two types.
  - **`jaladera-h-phv`** was added 2026-09-22: a tubular **tipo H** entrance pull, **Ø 30 mm**, largos **450 / 650 / 1200 mm**, **satinada y negra**. The user confirmed it is PHV. Its measurements come from his own shelf labels (`HR45275` = 450 mm long × 275 mm centres, satinada; `HR120010S/N` = 1200 × 1000, satinada/negra). The **HR codes were not published** — same call as the `6651` tag, they read as RAMAR shelf labels. If they are PHV references, the user can say so and they go in.

⚠️ **All 8 original PHV products hotlink to `phv.com.mx`**, so the whole herrajes section depends on one external server and fails together if they block hotlinking or move the site. `phv.com.mx` **and Facebook are both blocked by the egress proxy**, so neither the images nor PHV's Facebook page can be checked or pulled from here — the user offered the Facebook page as a photo source on 2026-09-22 and it does not work for that. Ask him to open the Herrajes category and confirm whether those 8 photos still load.
- **Lanzas**: Forjada, Romana CH/G, Barroco, Azteca, Samurai, Árabe, Contemporáneo (±protección), Flor de Liz (±protección), Galo, Gótico, Puflé 107/105. **No alfanje.**
- **Soldadoras**: NO AXTech MIG/TIG, NO Lincoln. Sí: AXT, WF, Línea VOLT (bivoltaje). Microalambre 5 kg y 1 kg.
  - ⚠️ **"NO Lincoln" applies to the *machines* only.** The **electrodes are Lincoln** — the user said so on 2026-09-22 and `electrodo-6013`, `electrodo-7018` and `electrodo-6010` carry `provider:'Lincoln'`. Don't strip that badge thinking of the soldadora rule.
- **Electrodos** (all Lincoln), with the diameters the user gave on 2026-09-22:
  - **6013** — 1/8" · 3/32"
  - **7018** — 1/8" · **5/32"** · 3/32"
  - **6010** — 1/8" only. It was **missing from the catalog** and was added that day.
  - Note the guide's electrode section used to show a **6011** card. It was removed on 2026-09-21 for not being stocked, and that turned out right — what RAMAR carries is **6010**, a different electrode. Don't reintroduce 6011.
- **Herramienta**: **Makita, DeWalt y Oakland** — confirmed by the user on 2026-10-20 (Oakland is the house brand). The 4 Makita product photos removed that day showed *specific models*; the products now carry drawings, and the user said to leave that part as it is (*"ya deja esa parte"*) — don't put model photos back. Rotomartillo = SDS Oakland 800W MR-3100 c/maletín. Compresores Goni Mod. 977 y 940 con accesorios.
- **One tool per card** (user, 2026-11-19: *"cada uno debe estar separado"*). `taladro` is only Taladro (rotomartillo is the Oakland card), `amoladora` is Amoladora Angular (no "esmeriles"), `cortadora-metal` is the tronzadora 14", and `sierra-circular`, `sierra-reciproca` and `llave-impacto` are their own cards with drawings. Series codes (GA, DTD, LC/JR…) were taken out of the Marcas specs.
- **Truper manual**: NO diablos, paletas, cinceles ni crowbar. Carretilla única: 4.5 ft³ neumática Truper 11740.
- **Tips**: avoid over-technical language (ASTM grades, hydraulic pressures, SAE formulas) — el maestro especialista orienta en sucursal.

### Correo de ventas — `ventas@construacerosramar.mx` (2026-11-20)

The user: *"agrega este correo como el principal de todo en ventas"*. It is now the email in **all 8 footers** (as a `mailto:` link), the *Correo de Ventas* item in `contacto.html`, its meta description, and the `Organization` JSON-LD in `index.html`.
Deliberately **not** changed:
- **The contact form still posts to `formsubmit.co/ramar.matriz@gmail.com`**, with `_cc` = ventas@. FormSubmit needs a one-time activation click from a new target address, and the domain's Google Workspace MX setup was still pending — moving the target blind could drop quotes. Once the user confirms ventas@ receives mail, the target can move (then FormSubmit will send an activation email to ventas@ on the first submission).
- **Matriz's branch card** in `ubicaciones.html` (and its LocalBusiness JSON-LD) keeps `ramar.matriz@gmail.com` — that is the branch's own address.
- **The privacy notice's ARCO / opt-out address** stays `ramar.matriz@gmail.com`. Section 4 now says the form also reaches ventas@ via Google Workspace; notice dated 2026-11-20.

### Correos por área (2026-12-21)

Google Workspace groups of the domain, taken from the user's own welcome emails. `contacto.html` → *Datos de Contacto* lists the public ones under **"Correos por área"**: ventas@ (ventas y cotizaciones) · herrajes@ · logistica@ (entregas) · compras@ (proveedores) · recursoshumanos@ (bolsa de trabajo) · marketing@ (publicidad y redes). **Not published:** contabilidad@ (the user, same day: *"quita la de las facturas por lo mientras"* — out of the list and the "¿Facturan?" FAQ until he says otherwise), and the internal sistemas@, inventarios@, coordinacion@. Never publish the people's names behind the groups or their personal `nombre.apellido@` addresses. ventas@ stays the single email in the footers. Each address carries `<wbr>` before the `@` so it breaks cleanly at 360 px.
⚠️ Google Groups may reject mail from outside the domain by default — each group needs "Quién puede publicar: cualquier usuario de la Web". The user must confirm that in groups.google.com.

### Phone numbers — fijo vs WhatsApp (NOT interchangeable)

- Navbar + floating button: `951 228 3263` → WhatsApp `https://wa.me/5219512283263` (never `tel:`)

### Social links — always use the `www.` form

`https://www.facebook.com/ConstruacerosRamarOficial` · `https://www.instagram.com/ramar.oficial` · `https://www.tiktok.com/@ramar.oficial`

Dropping `www` broke Facebook and TikTok for real users (TikTok in particular does not serve the bare domain reliably). The Facebook page plugin iframe is a *bonus*, never the only content in its panel: tracking protection blocks it often, which left the panel looking empty — the "Abrir nuestro Facebook" button sits above the iframe for that reason.
- Matriz fijo: `951 517 3157`, `951 533 6831` → `tel:` links, `fa-solid fa-phone` icon
- Matriz fijo también: `951 533 6045`, `951 549 4636` → `tel:` links (they are **not** WhatsApp — see the resolved note above)
- Matriz WhatsApp: **`951 228 3263`** (the quote target) **and `951 204 5998`** (added 2026-11-19 at the user's request; one of the directory's Matriz *celulares*; it is a saleswoman's direct line, labelled **"Ventas directas"** in the Matriz card and in Contacto — never with her name) → `wa.me` links in the Matriz card, Contacto and the 8 footers. It is the **redes** number (the one social media uses), confirmed by the user on 2026-11-19 (*"pon el de redes, es 951-228-3263"*).
- Viguera WhatsApp `951 416 0571`/`951 228 3259`, fijo `951 229 1055` and `951 522 9549` · La Unión WhatsApp `951 272 1019`/`951 228 3269`

## Deployment

**Migrated off Netlify to Cloudflare on 2026-09-21.** Netlify is no longer the
host — do not send anyone there, and do not reintroduce `construacerosramar.netlify.app`
in `canonical`, `og:url`, `sitemap.xml` or `robots.txt`.

- **Cloudflare** (canonical): https://construacerosramar.mx — a **Worker with
  static assets**, not Cloudflare Pages. The dashboard steers new projects to
  Workers now, so that is what this is: project `web-ramar`, direct URL
  `web-ramar.motocrossmiguel.workers.dev`.
- **GitHub Pages** (backup): https://miguelk876.github.io/web-ramar/

Both auto-deploy on `git push origin main`. Cloudflare reads `_headers` for
static assets exactly as Netlify did, so the security and cache policy carried
over unchanged. GitHub Pages ignores `_headers` — security headers there are
defaults.

**`wrangler.jsonc` is what makes it work.** Without it, `npx wrangler deploy`
publishes an empty Worker: the build reports "Success", and the dashboard shows
*No URLs enabled*, *Bindings 0* and zero invocations. It happened on the first
attempt. The config declares `assets.directory: "./"` and no `main`, because
there is no server code. `.assetsignore` keeps `CLAUDE.md`, `README.md`,
`scripts/` and `.claude/` out of what gets served.

DNS: the domain stays **registered at Akky**, with nameservers delegated to
Cloudflare (`ben.ns.cloudflare.com`, `betty.ns.cloudflare.com`). The zone holds
a Worker route on the apex, a proxied `CNAME www → construacerosramar.mx`, and
the `google-site-verification` TXT for Search Console — **don't delete that TXT.**

### ⚠️ Incident 2026-11-18 — `smtp.google.com` entered as a nameserver at Akky

Cloudflare emailed *"construacerosramar.mx stopped using its assigned
nameservers"*: the delegation at Akky read `ben.ns.cloudflare.com`,
**`smtp.google.com`**, `betty.ns.cloudflare.com`. `smtp.google.com` is Google
Workspace's **MX** value, not a nameserver — someone setting up Google email put
it in Akky's nameserver fields. Cloudflare marked the zone **"moved"** and would
have **deleted it after 7 days** (site and Email Routing gone).

Fixed by the user at Akky (only the two Cloudflare nameservers left);
Cloudflare's *"[Confirmation] … Our network is now boosting
construacerosramar.mx"* email arrived on 2026-11-19, so the zone is active.

Lessons: **Akky holds only the two nameservers — nothing else, ever.** Mail
records (MX, SPF, DKIM, DMARC) go in **Cloudflare DNS**. If Google Workspace is
adopted, its MX `smtp.google.com` replaces the Cloudflare Email Routing MX
records in Cloudflare, not at Akky. **Cause found (2026-11-19):** a **Google Workspace** account on the domain was
created on 2026-11-12 (security alerts reached the owner's recovery mailbox:
2-step verification on, authenticator added). So it was RAMAR's own Workspace
set-up, not an intrusion — the MX value was simply typed into Akky. Pending:
for that mailbox to *receive* mail, Cloudflare must point MX to
`smtp.google.com` (priority 1), Email Routing must be turned off (its
route1/2/3 MX records conflict), SPF becomes `v=spf1 include:_spf.google.com
~all`, then DKIM from Google Admin and a DMARC record. Keep the
`google-site-verification` TXT that belongs to Search Console.
This environment cannot query DNS (UDP and DoH are blocked) and the user
declined to store a Cloudflare API token, so state checks rely on his
screenshots.

### The other domain: `construacerosramar.com`

The user also owns **`construacerosramar.com`**, discovered 2026-09-22. It is a
**separate domain**, not an alias, and it **expires 11 December 2026**.

**What it does today:** its nameservers are `ns1/ns2/ns3.wordpress.com` and it
resolves to `192.0.78.24` / `.25` — Automattic. So an **old WordPress site is
still live on it**. Anyone typing the `.com` lands on outdated content, not on
this site. It does not appear in search results, so it is not stealing rankings,
but it should not be serving separate content either.

**The agreed plan (user's decision pending execution):** keep **`.mx` as the
canonical site** — everything already points there, and a `.mx` ccTLD helps for
local searches in Oaxaca — and **renew the `.com` purely to redirect it**:

1. Renew before 11 Dec 2026. Letting it drop would leave a 26-year-old trade name
   free for anyone to register.
2. Move its DNS to Cloudflare, same as the `.mx`.
3. Add a Redirect Rule `construacerosramar.com → construacerosramar.mx`.
4. That also retires the old WordPress site.

**Never make the `.com` canonical.** Do not put it in `canonical`, `og:url`,
`sitemap.xml` or `robots.txt`. One stale reference survived until 2026-09-22: the
hidden `_subject` field of the contact form in `contacto.html` read *"Nueva
cotización desde construacerosramar.com"*. It was corrected to `.mx` and the
whole site is now free of `.com` mentions — keep it that way.

✅ **Instagram: `@ramar.oficial` is the current account** (user, 2026-12-21). All 12 Instagram links on the site already point to it. `@construaceros.ramar` is not used — don't link it.

### Why the move — and the deploy discipline that goes with it

Netlify moved to a **credits** model (Sept 2025): 300 credits/month on the free
plan, **15 credits per production deploy**, so roughly **20 deploys a month**, and
when they run out **every site on the team is paused** and visitors get a "Site
not available" page until the cycle resets. That is what happened: seven pushes
to `main` in one day exhausted it. It was not traffic.

Cloudflare's free plan has unmetered static-asset bandwidth and 500 builds a
month, so the same mistake costs nothing. **But batch changes and push once
anyway** — a deploy per fix is sloppy regardless of who is paying.

To force redeploy without changes: `git commit --allow-empty -m "chore: redeploy" && git push`.

✅ **Verified 2026-09-21:** Cloudflare *is* serving the `_headers` policy.
securityheaders.com graded `construacerosramar.mx` an **A** and reported
`Content-Security-Policy`, `Permissions-Policy`, `Referrer-Policy`,
`X-Content-Type-Options` and `X-Frame-Options` all present. Nothing was lost in
the migration. (The grade was capped at A because that scan went over `http://`,
where HSTS is not sent — re-scan over `https://` to see it.)

Note for future sessions: the egress proxy blocks HTTP to
`construacerosramar.mx` and to `*.workers.dev` from this environment, so the
live site cannot be fetched from here. DNS *can* be queried — `dig` is absent but
`pip install dnspython` works, and querying `ben.ns.cloudflare.com` directly is
how the records were confirmed during the migration. For anything that needs a
real HTTP response, ask the user or use an external scanner.
