# Labirinto do Saber: Design System contract

This document is for the leads restyling pages. Everything listed here exists in:

- `src/styles/tokens.css`: CSS custom properties. Read this file; each token is commented.
- `src/styles/global.css`: the reset, the app background and the `ds-` primitives.
- `src/components/ui/*`: the shared components, already restyled.

Both style files are imported once in `src/index.js`, before `index.css` and the App. Do not import them again.

UI copy is Brazilian Portuguese. Keep it.

---

## 1. Rules everyone follows

1. **No raw hex in page CSS.** Use `var(--…)` from `tokens.css`. If a value is missing, use the closest existing token. Do not add new hues.
2. **Breakpoints.** Use exactly these values, always as `max-width` queries. Custom properties cannot be used inside `@media`, so write the literals:
   ```css
   @media (max-width: 1024px) { /* tablet */ }
   @media (max-width: 768px)  { /* mobile: bottom tab bar appears */ }
   @media (max-width: 480px)  { /* small phone */ }
   ```
   Design and check every screen at **375px**. The only exception is `.ds-show-mobile`, which internally uses `min-width: 769px`.
3. **Scope your page CSS.** All page CSS is global, and App.js imports every page at startup, so every page's CSS is active on every route. Prefix every class with the page's own prefix (`home-`, `atv-`, `tg-`…). Never write bare element selectors (`body`, `*`, `button`, `h1`, `input`…) or generic names (`.header`, `.modal-overlay`, `.dashboard-container`, `.icon`…). See §8.
4. **Glass is for chrome and controls only** (§4). Content stays solid.
5. **One spacing scale.** Use `--space-*`, which runs on a 4px grid. Control rows are 40px (`--control-h-md`) or 48px (`--control-h-lg`). Keep adjacent glass controls at least 8px apart (`--space-2`).
6. **Contrast.** Never put white text on turquoise or mint. On `--color-primary` or `--color-mint` fills, use `--color-on-primary` (dark teal). Small teal text on white or on a tint uses `--color-accent-text` / `--color-link` (`#00756f`, AA). `#008d85` (`--color-brand-800`) is for text 18px and up or bold text, and for hover states. `--color-text-subtle` (#999) is for placeholders and disabled states only. Its lowest grey for real text is `--color-text-tertiary`.

---

## 2. Tokens (intended use)

| Group | Tokens | Use |
|---|---|---|
| Brand | `--color-brand-50/100/200/400/500/600/700/800/900/950`, `--color-mint`, `--color-mint-hover` | 400 = primary turquoise `#63e9e2`. 50/100 = tints for selected and hover states. 200 = tinted borders. 600 = focus ring and icons. 900 = teal ink for small text. 950 = text on turquoise/mint fills. |
| Brand aliases | `--color-primary`, `--color-primary-hover`, `--color-primary-strong`, `--color-on-primary`, `--color-link`, `--color-link-hover`, `--color-accent-text` | Prefer these over the numbered tokens. |
| Text | `--color-text-strong` (#111, titles), `--color-text` (#1a1a1a), `--color-text-body` (#333), `--color-text-muted` (#555), `--color-text-tertiary` (#737373, meta), `--color-text-subtle` (#999, placeholder only), `--color-text-inverse` | |
| Surface | `--color-bg`, `--color-bg-alt`, `--color-surface` (white cards), `--color-surface-muted`, `--color-surface-tint`, `--color-surface-tint-strong`, `--color-overlay` (modal scrim) | |
| Border | `--color-border` (inputs), `--color-border-subtle` (dividers), `--color-border-strong` (hover), `--color-border-brand` | |
| Feedback | `--color-danger` (text and danger fill), `--color-danger-strong` (icons), `--color-danger-bg`, `--color-danger-border`, `--color-warning` (fill only), `--color-warning-text`, `--color-warning-bg`, `--color-success(-bg)`, `--color-info(-bg)` | Success and info use the brand teal. |
| Legacy | `--color-legacy-yellow(-hover)` | Auth screens and ButtonYellow only. |
| Spacing | `--space-0,1,2,3,4,5,6,8,10,12,16` = 0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px | |
| Radius | `--radius-xs` 6, `-sm` 8 (inputs), `-md` 12 (list items), `-lg` 14 (sections), `-xl` 18 (cards), `-2xl` 24 (modals/sheets), `-pill`, `-circle` | |
| Shadow | `--shadow-xs/sm/md/lg/xl`, `--shadow-brand` (turquoise glow for the main CTA), `--shadow-mint` | `md` is the default card. `xl` is for modals. |
| Type | `--font-sans`; weights `--font-regular/medium/semibold/bold/extrabold`; sizes `--text-xs` 12, `-sm` 14, `-base` 16, `-lg` 18, `-xl` 20, `-2xl` 24; fluid `--text-title` (24→36px, page h1), `--text-section` (18→24px), `--text-display`; `--leading-tight/snug/normal` | Page titles use weight 800. Nunito 400–800 is loaded. |
| Controls | `--control-h-sm` 32, `--control-h-md` 40, `--control-h-lg` 48, `--touch-target` 44, `--control-gap` 8 | |
| Z-index | `--z-base` 1, `--z-raised` 10, `--z-dropdown` 30, `--z-sticky` 40, **`--z-nav` 60**, `--z-overlay` 1000, `--z-modal` 1010, `--z-popover` 1100, `--z-toast` 1200 | The nav is deliberately low so existing page modals (z 100–2000) cover it. Keep non-overlay content below 60. |
| Motion | `--duration-instant/fast/base/slow` (80/140/200/320ms), `--ease-standard/out/in/spring` | Durations become 0 under reduced motion. |
| Glass | `--glass-fill`, `--glass-fill-strong`, `--glass-fill-tint`, `--glass-fill-fallback`, `--glass-fill-tint-fallback`, `--glass-border`, `--glass-edge`, `--glass-blur(-strong)`, `--glass-saturate`, `--glass-backdrop(-strong)`, `--glass-highlight`, `--glass-shadow(-lg)`, `--aurora` | See §4. |
| Layout | `--layout-max` 1240, `--layout-max-narrow` 880, `--page-gutter` (40→24→16), `--page-pad-top/bottom`, `--section-gap`, `--card-pad` (24→16), `--navbar-h` (72→64→56), `--bottom-bar-h` 64, `--safe-top/right/bottom/left`, **`--bottom-nav-offset`** | `--bottom-nav-offset` is 0 except at 768px and below on pages that show the NavBar. |

---

## 3. Page skeleton (every authenticated screen)

```jsx
<div className="ds-page xyz-page">
  <Navbar activePage="activities" />
  <main className="ds-container">            {/* or "ds-container ds-container--narrow" for forms */}
    <header className="ds-page-header">
      <div className="ds-page-header__text">
        <button className="ds-back-link" onClick={...}><BackChevronIcon /><span>Voltar</span></button>   {/* optional */}
        <h1 className="ds-page-header__title">Atividades</h1>
        <p className="ds-page-header__subtitle">Gerencie suas atividades</p>
      </div>
      <div className="ds-page-header__actions">
        <button className="ds-btn ds-btn--secondary">Filtrar</button>
        <button className="ds-btn ds-btn--primary">+ Nova atividade</button>
      </div>
    </header>

    <section className="ds-section">…</section>
  </main>
</div>
```

- **Backgrounds.** `ds-page` is transparent so the aurora shows through. Remove opaque page-level backgrounds (`background-color: #fcfcff` on `.xyz-page`). Cards stay white.
- **Bottom space.** Never add bottom padding for the tab bar yourself. It is reserved centrally (§6).
- **Header actions.** At 768px and below, actions drop under the title, take full width, and the buttons share the row.
- **NavBar `activePage` values:** `"dashboard" | "agenda" | "students" | "activities" | "reports" | "anamnese" | "resources" | "profile" | "notifications"`. New screens reached from Recursos (plans, evolution, assessments, team, help) pass `"resources"`; account screens (change password, join team, notification preferences) pass `"profile"`. On mobile, `reports`, `anamnese` and `notifications` light the "Recursos" tab. Without the prop, the active item is guessed from the URL. Route-by-route values: `ROUTES_AND_SEAMS.md` §2.

---

## 4. Liquid glass rules

Glass is plain CSS: translucent white fill, `backdrop-filter: blur() saturate()`, a 1px light rim, an inset top highlight, an outer hairline and a soft shadow. It needs the aurora behind it, so do not cover the page with opaque backgrounds.

**Use glass for:** the NavBar (done), the bottom tab bar (done), floating and sticky action bars (`.ds-action-bar`), modals and sheets (`.ds-modal`), popovers and dropdown menus, pills, segmented controls (`.ds-segmented`), secondary buttons (`.ds-btn--secondary`), the search pill (SearchBar), and toolbar rows that float over content.

**Do not use glass for:** content cards, list items, tables, forms, calendars, text panels, or anything long-form. Use `.ds-card` (solid white) for these. Do not nest glass inside glass, and do not put glass on glass.

- **Recipe.** Use the `.ds-glass` class, or copy this when the element already has a class:
  ```css
  background: var(--glass-fill);
  -webkit-backdrop-filter: var(--glass-backdrop);
  backdrop-filter: var(--glass-backdrop);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-highlight), 0 0 0 1px var(--glass-edge), var(--glass-shadow);
  ```
- **Fallbacks are automatic.** Without `backdrop-filter` support, or with `prefers-reduced-transparency`, the glass tokens switch to opaque fills. Always use the tokens so the fallback applies.
- **Fixed children.** `backdrop-filter` creates a containing block for `position: fixed` children, so never put a fixed element inside a glass element.

---

## 5. `ds-` primitives (global.css)

### Layout
```html
<div class="ds-stack">…</div>                 <!-- column, gap 16; ds-stack--sm (8) / ds-stack--lg (24); custom: style="--ds-gap: 12px" -->
<div class="ds-row ds-row--between">…</div>   <!-- wrapping row, gap 12; --end, --nowrap; child .ds-grow fills -->
<div class="ds-grid">…cards…</div>            <!-- auto-fill, min 280px/col, 1 col when narrower -->
<div class="ds-grid ds-grid--sm">             <!-- min 200px; ds-grid--lg = 340px; custom: style="--ds-grid-min: 240px" -->
<div class="ds-grid ds-grid--3">              <!-- fixed 3 cols → 2 at 1024px → 1 at 768px (also --2, --4) -->
<div class="ds-split">main | aside</div>      <!-- 1fr + 340px aside (--ds-aside); 1 col at 1024px -->
<section class="ds-section"><h2 class="ds-section-title">Hoje</h2>…</section>
```

### Card (solid content)
```html
<article class="ds-card">                     <!-- also: ds-card--flat, ds-card--tint, ds-card--interactive (hover lift) -->
  <div class="ds-card__header"><h3 class="ds-card__title">Sessões</h3><a class="ds-link">Ver todas</a></div>
  …
</article>
```

### Glass
```html
<div class="ds-glass">…</div>  <!-- radius 18 by default; ds-glass--strong (more opaque, menus/sheets); ds-glass--tint (brand) -->
```

### Buttons
The default height is 40px. Pills use weight 700 and 16px text.
```html
<button class="ds-btn ds-btn--primary">Salvar</button>      <!-- turquoise fill, dark-teal text: main CTA (one per view) -->
<button class="ds-btn ds-btn--mint">Aplicar</button>        <!-- mint fill -->
<button class="ds-btn ds-btn--solid">Iniciar</button>       <!-- deep teal + white, small high-emphasis -->
<button class="ds-btn ds-btn--secondary">Cancelar</button>  <!-- glass -->
<button class="ds-btn ds-btn--ghost">Ver mais</button>      <!-- text-only teal -->
<button class="ds-btn ds-btn--danger">Excluir</button>      <!-- red fill, white text -->
<button class="ds-btn ds-btn--danger-soft">Remover</button> <!-- red text on #fdf2f1 -->
<button class="ds-btn ds-btn--primary ds-btn--lg ds-btn--block">Continuar</button>   <!-- 48px, full width -->
<button class="ds-btn ds-btn--secondary ds-btn--icon" aria-label="Editar"><svg …/></button>  <!-- square/circle -->
```
Sizes: `--sm` (32px, dense only; grows to 44px on touch), the default (40px), `--lg` (48px). Disabled: use `disabled` or `aria-disabled="true"`. SVGs inside a button are 18px.

### Form fields
```html
<div class="ds-field">
  <label class="ds-label" for="nome">Nome</label>
  <input id="nome" class="ds-input" />                   <!-- ds-input--lg = 48px; 48px automatically ≤768 -->
  <p class="ds-field__hint">Como aparece no relatório</p>
  <p class="ds-field__error">Campo obrigatório</p>       <!-- pair with aria-invalid="true" on the input -->
</div>
<select class="ds-select">…</select>                      <!-- custom chevron -->
<textarea class="ds-textarea"></textarea>                 <!-- min 96px, vertical resize -->
```
At 768px and below, every text input, select and textarea inside `#root` is forced to 16px (this stops iOS from zooming on focus). Do not fight this rule.

### Chips and badges
```html
<button class="ds-chip" aria-pressed="false">Todas</button>
<button class="ds-chip is-active" aria-pressed="true">Matemática</button>   <!-- mint, dark text -->
<span class="ds-badge">Concluída</span>            <!-- brand tint; --neutral, --danger, --warning -->
```

### Segmented control (tabs)
```html
<div class="ds-segmented" role="tablist">           <!-- ds-segmented--block = full width, equal items -->
  <button class="ds-segmented__item is-active" role="tab" aria-selected="true">Atividades</button>
  <button class="ds-segmented__item" role="tab" aria-selected="false">Grupos</button>
</div>
```
The control scrolls horizontally when it does not fit. It never wraps.

### Modal and bottom sheet
```jsx
{open && (
  <div className="ds-modal-overlay" onClick={close}>
    <div className="ds-modal" role="dialog" aria-modal="true" aria-labelledby="m-title"
         onClick={(e) => e.stopPropagation()}>          {/* ds-modal--sm 420 / default 560 / ds-modal--lg 880 */}
      <div className="ds-modal__header">
        <h2 id="m-title" className="ds-modal__title">Novo grupo</h2>
        <button className="ds-modal__close" aria-label="Fechar" onClick={close}>×</button>
      </div>
      <div className="ds-modal__body">…scrolls…</div>
      <div className="ds-modal__footer">
        <button className="ds-btn ds-btn--secondary">Cancelar</button>
        <button className="ds-btn ds-btn--primary">Salvar</button>
      </div>
    </div>
  </div>
)}
```
- **Desktop:** a centred dialog with at most 90dvh of height. Only the body scrolls.
- **768px and below:** a bottom sheet with full width, top-rounded corners, a grab handle and safe-area padding. Footer buttons share the row.
- **Scroll lock:** page scroll is locked automatically while any `.ds-modal-overlay` is in the DOM, via `body:has()`.

### Sticky action bar (forms and builders)
```html
<div class="ds-action-bar">
  <button class="ds-btn ds-btn--secondary">Cancelar</button>
  <button class="ds-btn ds-btn--primary">Salvar</button>
</div>
```
Make it the last child of the scrolling content. It sticks to the viewport bottom, above the mobile tab bar, using `--bottom-nav-offset`.

### Back navigation
```html
<!-- Round, beside the title (works on <button> and <a>) -->
<button class="ds-back-btn" aria-label="Voltar"><BackArrowIcon /></button>
<!-- Text, above the title -->
<button class="ds-back-link"><BackChevronIcon /><span>Voltar</span></button>
```
Never use the PNG arrows (`seta_icon_esquerda.png`, `back-button.png`) or a typed "‹ Voltar". Import `BackArrowIcon` / `BackChevronIcon` from `src/components/ui/BackIcons.js`. `.ds-back-btn` is 44px, glass, 20px arrow in `--color-text`. `.ds-back-link` is `--text-sm` bold `--color-link`, 44px tall. Pages may only position them, not restyle them.

### Table
```html
<div class="ds-table-wrap">                    <!-- horizontal scroll container -->
  <table class="ds-table">…</table>            <!-- min-width 640px (override: style="--ds-table-min: 520px") -->
</div>
<table class="ds-table ds-table--stack">…<td data-label="Aluno">Ana</td>…</table>  <!-- ≤768: each row becomes a label/value card -->
```

### Empty state and skeleton
```html
<div class="ds-empty">
  <div class="ds-empty__icon"><svg…/></div>
  <h3 class="ds-empty__title">Nenhuma atividade</h3>
  <p class="ds-empty__text">Crie a primeira atividade para começar.</p>
  <div class="ds-empty__actions"><button class="ds-btn ds-btn--primary">Criar</button></div>
</div>

<span class="ds-skeleton ds-skeleton--title"></span>
<span class="ds-skeleton ds-skeleton--text"></span>
<div class="ds-skeleton ds-skeleton--card"></div>
<span class="ds-skeleton ds-skeleton--circle" style="width:40px"></span>
```

### Misc
`ds-link`, `ds-divider` (on an `<hr>`), `ds-text-muted`, `ds-truncate`, `ds-sr-only`, `ds-hide-mobile` (hidden at 768px and below), `ds-show-mobile` (shown only at 768px and below).
Keyframes you can reuse: `ds-fade-in`, `ds-pop-in`, `ds-sheet-up`, `ds-shimmer`.

On coarse pointers, `.ds-btn`, `.ds-chip`, `.ds-segmented__item` and `.ds-modal__close` are at least 44px.

---

## 6. Mobile tab bar and bottom space (already solved centrally)

- **What NavBar renders.** At 768px and below, NavBar shows a compact glass top bar (logo + avatar) and a floating fixed glass tab bar: 64px tall, 8px from the bottom plus the safe area.
- **How space is reserved.** NavBar adds `body.ds-has-nav` while it is mounted. A second, independent path is `body:has(.ds-tabbar)`. Either one sets `body { padding-bottom: var(--bottom-nav-offset) }` and defines `--bottom-nav-offset` (80px + safe area). Pages need to do nothing for normal flow content.
- **Anything you position `fixed` or `sticky` at the bottom must add the offset:**
  ```css
  .xyz-fab { position: fixed; right: var(--space-4); bottom: calc(var(--bottom-nav-offset) + var(--space-4)); }
  ```
- **Full-height layouts.** If a page uses `height: 100vh` with an internal scroll area, subtract the offset: `height: calc(100dvh - var(--navbar-h) - var(--bottom-nav-offset))`.
- **Sticky top bar.** The NavBar top bar is `position: sticky`. A wrapper with `overflow: hidden/auto` around it breaks sticky. Keep `overflow` off page root containers; use `overflow-x: clip` if needed.
- **Modals cover the tab bar.** Use a z-index of 1000 or more, i.e. `--z-overlay`.

---

## 7. Responsive patterns to use

| Problem | Pattern |
|---|---|
| Rows of cards | `.ds-grid` (auto-fill), or `--2/--3/--4` (collapse 4→2→1, 3→2→1, 2→1) |
| Main + side panel (list + calendar) | `.ds-split`, stacked at 1024px and below. Put the most important column first in the DOM. |
| Fixed widths (`width: 340px`, `width: 300px`) | `width: min(100%, 340px)`, or `flex: 1 1 340px` with `min-width: 0` |
| Fixed font sizes on titles | `var(--text-title)` / `var(--text-section)`, or `clamp()` |
| Tables | Use `.ds-table-wrap` for scrolling, or `.ds-table--stack` to turn rows into cards on mobile. Do not shrink columns until they are unreadable. |
| Modals | `.ds-modal`, which becomes a bottom sheet at 768px and below. When converting an existing page modal, keep its state logic and swap only the classes. |
| Sticky save/cancel bars | `.ds-action-bar`, which sits above the tab bar |
| Horizontal tab or filter rows | `.ds-segmented` (scrolls), or a `.ds-row` of `.ds-chip` (wraps) |
| Header with many actions | `.ds-page-header__actions` wraps. For 3 or more actions on mobile, show the primary one and move the rest to an overflow menu. |
| Desktop-only decoration | `.ds-hide-mobile` |
| Flex children overflowing | Add `min-width: 0` on the flex/grid child, and `overflow-wrap: anywhere` on long names and emails |
| Images | Media is already capped at `max-width: 100%`. Give avatars a fixed square plus `object-fit: cover`. |

---

## 8. Known global-CSS collisions in `src/pages` (fix them in your page)

All page CSS loads at startup, in `App.js` import order. When two pages define the same selector, the later import wins on every route.

1. **Leaking `body {}` / `* {}` rules.** These appear in EditStudent, GroupSelect, ManageActivities, ManageGroup, ManageNotebook, patients, patientsDetails, ReportPacient (also `* { box-sizing }` and an `@import` of Nunito 400/600/700) and sessionInit.
   - global.css neutralises body font, colour and background with `html body`. Delete these rules when you touch the page.
   - Several put `-apple-system` before `'Nunito'`, which makes Apple devices render the system font instead of Nunito.
2. **Stale copies of the old NavBar CSS** (`.header`, `.logo`, `.navbar`, `.nav-link`, `.nav-link.active`, `.user-controls`, `.icon`, `.profile-icon`) live in GroupSelect, ManageActivities, ManageGroup, ManageNotebook, Profile, ReportPacient, ReportSession, plus `.header` / `.nav-link.active` in patients, session and sessionActivities.
   - The new NavBar uses only `ds-nav*` / `ds-tabbar*`, so these rules no longer reach it. Delete them.
   - **Live bug:** `mainReport` uses `className="icon"` on its own icons, so the stale `.icon { height: 41px; width: 48px }` rules from those pages apply to it. Rename to a `report-` prefixed class.3. **`.dashboard-container`** is defined in 15 page stylesheets: ActivityDetails, GroupSelect, mainReport, ManageActivities, ManageGroup, ManageNotebook, patients, ReportPacient, session, sessionActivities, sessionGroup, sessionInit, sessionNotebook, sessionTitle, sessionType. Whichever loads last wins everywhere. Replace it with `ds-page` plus a page-prefixed class.
4. **`.modal-overlay` / `.modal-content` / `.modal-header`** are defined in GroupSelect, ManageGroup and mainReport, with different z-index values and backgrounds. Migrate to `.ds-modal-overlay` / `.ds-modal`. CreateStudentModal is already scoped under `.ds-student-modal` and is unaffected.
5. **`.pagination-controls` / `.page-number` / `.page-arrow` / `.page-btn`** are redefined in about 11 pages: GroupSelect, ManageActivities, ManageGroup, ManageNotebook, NotebookDetails, patients, ReportPacient, session, sessionActivities, sessionGroup, sessionNotebook.
   - The `PageTurner` component is scoped under `.ds-pager` and ignores these rules.
   - Pages that hand-roll their own pagination with these class names still get whichever copy loads last. Switch them to `<PageTurner/>`, or rename.
6. **`.input-group` / `.input-label` / `.custom-input`** in `resetPassword/style.css` used to restyle `InputWhite` on Login, Register and forgotPassword. The component is now scoped under `.ds-input-field` and wins. Rename resetPassword's classes.
7. **Other names repeated across pages:** `.dropdown-menu` (16 defs), `.seta`, `.create-caderno`, `.top-container`, `.select-plus-btn`, `.back-arrow-icon`, `.back-arrow-link`, `.back-arrow-button`, `.edit-profile-btn`, `.checkbox-group`, `.divider`, `.form-input`, `.modal-close-btn`, `.lock-icon`, `.remove-activity-btn`, `.top-nav-row`. They are identical or near-identical copies today, but any edit to one leaks to all. Prefix them.
8. **Opaque page backgrounds.** About 30 page stylesheets set `background(-color): #fcfcff/#f9f9f9/#f5f6fa/#f6f8fb/#fff` on page roots, which hides the aurora. Use `.ds-page`, or `background: transparent`, on root containers. Cards keep white.
9. **Page z-indexes.** Dropdowns at z 10–20 slide under the sticky NavBar (z 60) when scrolled. That is fine for in-flow menus. Popovers that must overlap the nav need `--z-popover`. `sessionInit` uses 9999/999999, which is fine because it renders no NavBar.
10. **`mainReport` passes `activePage="relatorios"`, but NavBar expects `"reports"`.** As a result, no tab is highlighted on that page. Fix it in the page (NavBar logic is intentionally unchanged).
11. **Focus outlines.** global.css adds a teal `:focus-visible` ring at single-class specificity. Page rules like `.x:focus { outline: none }` remove it. Do not remove outlines without a visible replacement.

---

## 9. Shared components (status)

| Component | Root classes | Notes |
|---|---|---|
| `NavBar` | `ds-nav`, `ds-tabbar`, `ds-nav-menu`, `ds-nav__icon-btn`, `ds-nav__badge` | Sticky glass top bar: Início, Agenda, Alunos, Atividades, Relatórios, Anamneses, Recursos, then the `NotificationBell` seam and the avatar menu (Perfil, Equipe, Preferências de notificação, Ajuda, Trocar senha, Sair). At 1024px and below Relatórios/Anamneses hide (they live in Recursos). At 768px and below: logo + bell + avatar on top and a 5-tab glass bottom bar ("Início", "Agenda", "Alunos", "Atividades", "Recursos"). Reads the user from `useSession()` (no own `/educator/me` call). Toggles `body.ds-has-nav`. Prop: `activePage`. |
| `ButtonYellow` | `custom-button ds-button-legacy` | Legacy pale-yellow pill, 48px min-height. Auth screens only. New UI uses `.ds-btn`. |
| `InputWhite` | `input-group ds-input-field` | 48px input, label linked via `useId`. |
| `SearchBar` | `search-filter-container ds-search` | Glass pill, `min(100%, 320px)`, full width at 768px and below. |
| `PageTurner` | `pagination-controls ds-pager` | 40px pill buttons, wraps, 44px on touch. |
| `MiniCalendar` | `mini-cal ds-mini-cal` | Solid. Selected day = turquoise with dark text. Fits 375px. |
| `CreateStudentModal` | `modal-overlay ds-student-modal` | Glass dialog with sticky header/footer. Bottom sheet at 768px and below. Single column at 768px and below. |

To restyle a shared component for one page only, nest under your page class (`.atv-page .ds-search …`). Do not edit `src/components/ui` from a page task.

---

## 10. Foundation components (F0, parity project)

All live in `src/components/ui/`. Use them in new code instead of `window.alert`, `window.confirm` or hand-rolled modals. `ToastProvider` and `ConfirmProvider` are mounted once in `App.js`.

| Component | Import | API |
|---|---|---|
| Toast | `import { useToast } from "…/components/ui/Toast"` | `const toast = useToast(); toast.success("Plano salvo")`; also `error`, `info`, `warning`, `show(msg, { tone, duration, action: { label, onClick } })`, `dismiss(id)`. Default 4 s (errors 6 s, `duration: 0` = sticky). Max 3. Top-centre on desktop, above the tab bar on mobile. Root `.ds-toast-region` (never printed). Never put clinical data in a toast. |
| ConfirmDialog | `import ConfirmDialog, { useConfirm } from "…/components/ui/ConfirmDialog"` | Imperative: `if (await confirm({ title, message, confirmLabel, cancelLabel, tone: "danger" })) …`. Controlled: `<ConfirmDialog open title message confirmLabel cancelLabel tone busy onConfirm onCancel />` (use `busy` while the request runs). Danger tone focuses Cancel first. |
| Modal | `import Modal from "…/components/ui/Modal"` | `<Modal open onClose title size="sm\|md\|lg" footer={…} dismissible initialFocusRef>…</Modal>`. Portals the `.ds-modal` markup (bottom sheet ≤768px), Escape/overlay close, focus trap and focus return. |
| Tabs | `import Tabs, { TabPanel } from "…/components/ui/Tabs"` | `<Tabs idPrefix="pd" items={[{ key, label, badge? }]} value onChange block ariaLabel />` + `<TabPanel idPrefix="pd" tabKey="planos" active={tab === "planos"}>`. Built on `.ds-segmented` (scrolls, never wraps), arrow-key navigation. |
| StatusBadge | `import StatusBadge from "…/components/ui/StatusBadge"` | `<StatusBadge tone="brand\|success\|info\|neutral\|warning\|danger">Ativo</StatusBadge>` over `.ds-badge`. |
| Avatar | `import Avatar from "…/components/ui/Avatar"` | `<Avatar src={photoUrl} name="Ana Souza" size={40} />` — photo, or initials on brand-100 when missing/broken. |
| State blocks | `import { LoadingState, EmptyState, ErrorState } from "…/components/ui/StateBlocks"` | `<LoadingState message="Carregando planos..." />` (or `variant="skeleton" lines={3}`); `<EmptyState title text icon actions />`; `<ErrorState message onRetry retryLabel="Tentar de novo" secondaryAction={{ label, onClick }} />`. Show retry only when it makes sense (`isRetryable(err)` from `src/api/client`). |

**Pure helpers** (no UI) are in `src/lib/`: `dates.js` (São Paulo dates and formatting), `format.js`, `labels.js`, `whatsapp.js`, `share.js` (print/share/clipboard/download). See `ROUTES_AND_SEAMS.md` §1.

### Print

`global.css` §6 is the print base for "Imprimir" (`window.print()`, via `printPage()` from `src/lib/share.js`):

- Never printed: `.ds-nav`, `.ds-tabbar`, `.ds-action-bar`, `.ds-toast-region`, `.ds-modal-overlay`, `.ds-back-btn`, `.ds-back-link`, `.ds-page-header__actions`, and anything with `.ds-no-print`.
- `.ds-print-only` is hidden on screen and shown on paper (e.g. a printable header).
- `.ds-print-page-break` starts a new page; `.ds-print-avoid-break` keeps a block together.
- A4 with 16 mm margins, white background, no aurora, no glass or shadows.
- Pages add their own `@media print` rules under their prefix (e.g. `.prt-sheet`), never bare selectors.
