# Cinematic "Dossier Papier" Agent Detail — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the agent detail card into a movie-style "police dossier" UI — sepia paper, typewriter font, red CONFIDENTIEL stamp, paper-clipped tilted photo, KPI strip, and a live card preview that reuses `CardPreviewModal`.

**Architecture:** The current single-file `components/agents/agent-detail.tsx` is replaced by a folder `components/agents/detail/` containing 5 focused components (root orchestrator + 4 presentational pieces) sharing one CSS module. The breadcrumbs / `PageHeader` / `AppShell` stay untouched — only the inner card is reskinned.

**Tech Stack:** Next.js 15 (static export), React 19, Mantine 9, `@tabler/icons-react`, `@tanstack/react-query`, `dayjs`, CSS Modules (postcss-preset-mantine).

**Spec:** [docs/superpowers/specs/2026-05-18-agent-detail-cinematic-redesign-design.md](../specs/2026-05-18-agent-detail-cinematic-redesign-design.md)

**No test framework is installed in this project.** Verification per task is via `pnpm build` (TS + bundle) and `pnpm dev` (visual check in browser at http://localhost:1420/agents/detail/?id={existing-id}). The plan reflects this — no unit-test steps, but explicit visual-verification steps.

---

## File Structure

**Created:**
- `components/agents/detail/dossier.module.css` — paper background, tokens, all decorative styles
- `components/agents/detail/dossier-kpis.tsx` — 4-cell KPI strip (age / seniority / blood / card status)
- `components/agents/detail/dossier-info-panel.tsx` — left panel "Identité & Service"
- `components/agents/detail/dossier-card-preview.tsx` — right panel: iframe rendering the default template, opens `CardPreviewModal` on click
- `components/agents/detail/dossier-hero.tsx` — top zone: ministry line + DOSSIER bandeau + clipped tilted photo + name/grade/IDs + action buttons + CONFIDENTIEL stamp
- `components/agents/detail/agent-detail-dossier.tsx` — root orchestrator; reads hooks, owns `CardPreviewModal` open state, calls `useGenerateCard`

**Modified:**
- `app/agents/detail/page.tsx` — import the new component instead of the old one

**Deleted:**
- `components/agents/agent-detail.tsx` — replaced by `agent-detail-dossier.tsx`

---

## Task 1: Scaffolding + CSS module with paper background and tokens

**Files:**
- Create: `components/agents/detail/dossier.module.css`
- Create: `components/agents/detail/agent-detail-dossier.tsx` (stub)

This task lays down the visual foundation — the sepia paper, monospace typography, tokens — and a minimal root component that just renders an empty paper sheet with the agent's name. We can already visually verify "the paper looks right" before adding any content.

- [ ] **Step 1: Create the CSS module with tokens and paper background**

Create `components/agents/detail/dossier.module.css`:

```css
/* === Tokens scoped to the dossier === */
.dossier {
  --paper:    #f3ead4;
  --paper-2:  #ede0bf;
  --ink:      #2a1f10;
  --rule:     #8b6f3a;
  --stamp:    #b91c1c;
  --active:   #166534;
  --mono:     "Courier New", "Courier", monospace;

  position: relative;
  background:
    radial-gradient(ellipse at top, rgba(120, 80, 30, 0.08), transparent 60%),
    radial-gradient(ellipse at bottom right, rgba(120, 80, 30, 0.06), transparent 70%),
    var(--paper);
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  border: 1px solid #c8b27a;
  border-radius: 8px;
  padding: 28px 30px;
  box-shadow: inset 0 0 60px rgba(120, 80, 30, 0.12);
  overflow: hidden;
}

/* Horizontal typewriter lines, behind everything but interactive */
.dossier::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: repeating-linear-gradient(
    0deg,
    transparent 0px,
    transparent 26px,
    rgba(120, 80, 30, 0.05) 26px,
    rgba(120, 80, 30, 0.05) 27px
  );
  pointer-events: none;
}

/* Everything actually rendered sits above the lines */
.dossier > * {
  position: relative;
  z-index: 1;
}
```

- [ ] **Step 2: Create the stub root component**

Create `components/agents/detail/agent-detail-dossier.tsx`:

```tsx
"use client";
import type { Agent } from "@/types/agent";
import styles from "./dossier.module.css";

export function AgentDetailDossier({ agent }: { agent: Agent }) {
  return (
    <div className={styles.dossier}>
      <h1 style={{ fontFamily: "var(--mono)", margin: 0 }}>
        {agent.nom} {agent.prenom}
      </h1>
    </div>
  );
}
```

- [ ] **Step 3: Temporarily wire the new stub into the page so we can see it**

Edit `app/agents/detail/page.tsx`. Replace the existing `AgentDetail` import and usage with the new component:

```tsx
"use client";
import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader, Box } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AgentDetailDossier } from "@/components/agents/detail/agent-detail-dossier";
import { useAgent } from "@/hooks/use-agents";

function AgentDetailContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const id = Number(sp.get("id"));
  const { data, isLoading } = useAgent(id || null);

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Agents" }, { label: data ? `${data.nom} ${data.prenom}` : "—" }]}>
      <PageHeader
        title={data ? `${data.nom} ${data.prenom}` : "Chargement…"}
        description={<span style={{ color: "#1e3a8a", cursor: "pointer" }} onClick={() => router.push("/agents")}>← Retour à la liste</span>}
      />
      {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : data ? <AgentDetailDossier agent={data} /> : null}
    </AppShell>
  );
}

export default function AgentDetailPage() {
  return (
    <Suspense fallback={<Box p="xl" ta="center"><Loader /></Box>}>
      <AgentDetailContent />
    </Suspense>
  );
}
```

(The old `components/agents/agent-detail.tsx` stays on disk for now — we delete it at the end so we can A/B compare during dev if needed.)

- [ ] **Step 4: Build to verify everything compiles**

Run: `pnpm build`
Expected: "Compiled successfully". No TypeScript errors.

- [ ] **Step 5: Visual check**

Run: `pnpm dev`, open http://localhost:1420/agents/, click any agent. The detail page should show a sepia paper card with just the agent's name in monospace. Faint horizontal lines should be visible behind the text.

- [ ] **Step 6: Commit**

```bash
git add components/agents/detail/dossier.module.css \
        components/agents/detail/agent-detail-dossier.tsx \
        app/agents/detail/page.tsx
git commit -m "feat(agent-detail): scaffold dossier skin with paper background and tokens"
```

---

## Task 2: KPI strip component

**Files:**
- Create: `components/agents/detail/dossier-kpis.tsx`
- Modify: `components/agents/detail/dossier.module.css` (append KPI styles)
- Modify: `components/agents/detail/agent-detail-dossier.tsx` (render KPIs)

The 4-cell strip showing Âge / Ancienneté / Groupe sanguin / État carte. Pure presentational, fully derived from the `Agent` object.

- [ ] **Step 1: Append KPI styles to the CSS module**

Open `components/agents/detail/dossier.module.css`. Append at the end:

```css
.kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin: 18px 0;
}

.kpi {
  border: 1px solid var(--ink);
  background: rgba(255, 255, 255, 0.35);
  padding: 10px 12px;
}

.kpiLabel {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  opacity: 0.7;
}

.kpiValue {
  font-size: 20px;
  font-weight: 800;
  margin-top: 2px;
}

.kpiSub {
  font-family: var(--mono);
  font-size: 10px;
  opacity: 0.6;
  margin-top: 1px;
}

.kpiValueOk {
  color: var(--active);
}
```

- [ ] **Step 2: Create the KPIs component**

Create `components/agents/detail/dossier-kpis.tsx`:

```tsx
"use client";
import dayjs from "dayjs";
import type { Agent } from "@/types/agent";
import styles from "./dossier.module.css";

function ageYears(iso?: string | null): number | null {
  if (!iso) return null;
  return dayjs().diff(dayjs(iso), "year");
}

export function DossierKpis({ agent }: { agent: Agent }) {
  const age = ageYears(agent.date_naissance);
  const seniority = ageYears(agent.created_at);
  const cardOk = Boolean(agent.num_carte);

  return (
    <div className={styles.kpis}>
      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Âge</div>
        <div className={styles.kpiValue}>{age != null ? `${age} ans` : "—"}</div>
        <div className={styles.kpiSub}>
          {agent.date_naissance ? `né le ${dayjs(agent.date_naissance).format("DD.MM.YYYY")}` : ""}
        </div>
      </div>

      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Ancienneté</div>
        <div className={styles.kpiValue}>{seniority != null ? `${seniority} ans` : "—"}</div>
        <div className={styles.kpiSub}>
          {agent.created_at ? `depuis ${dayjs(agent.created_at).format("DD.MM.YYYY")}` : ""}
        </div>
      </div>

      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Groupe sang.</div>
        <div className={styles.kpiValue}>{agent.groupe_sanguin ?? "—"}</div>
        <div className={styles.kpiSub}>&nbsp;</div>
      </div>

      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Carte</div>
        <div className={`${styles.kpiValue} ${cardOk ? styles.kpiValueOk : ""}`}>
          {cardOk ? "✓ OK" : "— Non émise"}
        </div>
        <div className={styles.kpiSub}>
          {cardOk ? agent.num_carte : "à générer"}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Render KPIs in the root**

Edit `components/agents/detail/agent-detail-dossier.tsx`:

```tsx
"use client";
import type { Agent } from "@/types/agent";
import { DossierKpis } from "./dossier-kpis";
import styles from "./dossier.module.css";

export function AgentDetailDossier({ agent }: { agent: Agent }) {
  return (
    <div className={styles.dossier}>
      <h1 style={{ fontFamily: "var(--mono)", margin: 0 }}>
        {agent.nom} {agent.prenom}
      </h1>
      <DossierKpis agent={agent} />
    </div>
  );
}
```

- [ ] **Step 4: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 5: Visual check**

Run: `pnpm dev`, navigate to an agent detail. Verify:
- 4 boxed cells in a row, each with a label, big value, and small subtitle
- Values are correct (use an agent you know — e.g. age matches their birth date)
- If `groupe_sanguin` or `num_carte` is null, you see `—` / `— Non émise`
- The "Carte" cell value is green when a card is issued

- [ ] **Step 6: Commit**

```bash
git add components/agents/detail/dossier-kpis.tsx \
        components/agents/detail/dossier.module.css \
        components/agents/detail/agent-detail-dossier.tsx
git commit -m "feat(agent-detail): add KPI strip (age, seniority, blood, card status)"
```

---

## Task 3: Info panel (Identité & Service)

**Files:**
- Create: `components/agents/detail/dossier-info-panel.tsx`
- Modify: `components/agents/detail/dossier.module.css` (append panel + row styles)
- Modify: `components/agents/detail/agent-detail-dossier.tsx` (render the panel)

Left-column panel listing the full identity/service info as dashed rows. Takes the `Agent`, the resolved `Grade` and `Corps` (optional).

- [ ] **Step 1: Append panel + row styles**

Append to `components/agents/detail/dossier.module.css`:

```css
.panel {
  border: 1px solid var(--ink);
  background: rgba(255, 255, 255, 0.4);
  padding: 14px 16px;
}

.panelTitle {
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  margin: 0 0 10px;
  padding-bottom: 6px;
  border-bottom: 2px solid var(--ink);
}

.row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 6px 0;
  border-bottom: 1px dashed rgba(42, 31, 16, 0.25);
  font-size: 13px;
}

.row:last-child {
  border-bottom: 0;
}

.rowLabel {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  opacity: 0.65;
}

.rowValue {
  font-weight: 600;
}
```

- [ ] **Step 2: Create the info-panel component**

Create `components/agents/detail/dossier-info-panel.tsx`:

```tsx
"use client";
import dayjs from "dayjs";
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import styles from "./dossier.module.css";

interface Props {
  agent: Agent;
  grade?: Grade;
  corps?: Corps;
}

function fmt(iso?: string | null): string {
  return iso ? dayjs(iso).format("DD.MM.YYYY") : "—";
}

export function DossierInfoPanel({ agent, grade, corps }: Props) {
  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitle}>Identité &amp; Service</h3>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Sexe</span>
        <span className={styles.rowValue}>{agent.sexe === "M" ? "Masculin" : "Féminin"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Né le</span>
        <span className={styles.rowValue}>
          {fmt(agent.date_naissance)}
          {agent.lieu_naissance ? ` — ${agent.lieu_naissance}` : ""}
        </span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Groupe sang.</span>
        <span className={styles.rowValue}>{agent.groupe_sanguin ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Grade</span>
        <span className={styles.rowValue}>{grade?.libelle ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Corps</span>
        <span className={styles.rowValue}>{corps?.libelle ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Affectation</span>
        <span className={styles.rowValue}>{agent.service ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Téléphone</span>
        <span className={styles.rowValue}>{agent.telephone ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Enregistré le</span>
        <span className={styles.rowValue}>{fmt(agent.created_at)}</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Render the panel in the root**

Edit `components/agents/detail/agent-detail-dossier.tsx`. We now also need to resolve grade + corps:

```tsx
"use client";
import type { Agent } from "@/types/agent";
import { useGrades } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import { DossierKpis } from "./dossier-kpis";
import { DossierInfoPanel } from "./dossier-info-panel";
import styles from "./dossier.module.css";

export function AgentDetailDossier({ agent }: { agent: Agent }) {
  const { data: grades } = useGrades();
  const { data: corps } = useCorps();
  const grade = grades?.find((g) => g.id === agent.grade_id);
  const corpsObj = grade?.corps_id ? corps?.find((c) => c.id === grade.corps_id) : undefined;

  return (
    <div className={styles.dossier}>
      <h1 style={{ fontFamily: "var(--mono)", margin: 0 }}>
        {agent.nom} {agent.prenom}
      </h1>
      <DossierKpis agent={agent} />
      <DossierInfoPanel agent={agent} grade={grade} corps={corpsObj} />
    </div>
  );
}
```

- [ ] **Step 4: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 5: Visual check**

Run: `pnpm dev`, navigate to an agent detail. Verify:
- Panel below the KPIs has a typewriter-uppercase title "IDENTITÉ & SERVICE" with double-underline
- 8 rows separated by dashed lines
- Labels are monospace uppercase, values are bold
- For agents missing optional data (e.g. no phone), the row shows "—"

- [ ] **Step 6: Commit**

```bash
git add components/agents/detail/dossier-info-panel.tsx \
        components/agents/detail/dossier.module.css \
        components/agents/detail/agent-detail-dossier.tsx
git commit -m "feat(agent-detail): add identity & service info panel"
```

---

## Task 4: Card preview panel with iframe

**Files:**
- Create: `components/agents/detail/dossier-card-preview.tsx`
- Modify: `components/agents/detail/dossier.module.css` (append card-preview styles)
- Modify: `components/agents/detail/agent-detail-dossier.tsx` (render side-by-side layout)

Right-column panel rendering a miniature of the agent's badge inside an `<iframe>` using the same pipeline as `CardPreviewModal` (`templatesApi.getDefault()` + `renderAgentTemplate`). Clicking the miniature or the "Aperçu" button opens the full `CardPreviewModal`. The "Réimprimer" button calls the same generate-card flow as the existing component.

- [ ] **Step 1: Append two-column + card-preview styles**

Append to `components/agents/detail/dossier.module.css`:

```css
.twoCol {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 14px;
}

.cardSlot {
  background: rgba(255, 255, 255, 0.5);
  border: 1px solid var(--rule);
  padding: 12px;
  min-height: 380px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  cursor: zoom-in;
}

.cardSlot:hover {
  background: rgba(255, 255, 255, 0.65);
}

.cardIframe {
  width: 204px;        /* 54mm @ 96dpi */
  height: 323px;       /* 85.6mm @ 96dpi */
  border: none;
  background: transparent;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
  pointer-events: none;
}

.cardPlaceholder {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--rule);
  text-align: center;
  line-height: 1.6;
}

.cardActions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.1em;
  font-weight: 700;
  text-transform: uppercase;
  border: 2px solid var(--ink);
  background: var(--paper);
  color: var(--ink);
  cursor: pointer;
}

.btn:hover {
  background: var(--paper-2);
}

.btnPrim {
  background: var(--ink);
  color: var(--paper);
}

.btnPrim:hover {
  background: #0e0a04;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

- [ ] **Step 2: Create the card-preview component**

Create `components/agents/detail/dossier-card-preview.tsx`:

```tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { IconEye, IconId } from "@tabler/icons-react";
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import { templatesApi } from "@/lib/api/templates";
import { renderAgentTemplate } from "@/lib/template-engine";
import styles from "./dossier.module.css";

interface Props {
  agent: Agent;
  grade?: Grade;
  corps?: Corps;
  onOpenPreview: () => void;
  onRegenerate: () => void;
  regenerating: boolean;
}

export function DossierCardPreview({
  agent,
  grade,
  corps,
  onOpenPreview,
  onRegenerate,
  regenerating,
}: Props) {
  const [html, setHtml] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "no-template" | "error">("loading");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    templatesApi
      .getDefault()
      .then((tpl) => {
        if (cancelled) return;
        const previewAgent = { ...agent, num_carte: agent.num_carte ?? "NE-POL-XXXXXXX" };
        setHtml(renderAgentTemplate(tpl.html, previewAgent, grade, corps));
        setState("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setState("no-template");
      });
    return () => {
      cancelled = true;
    };
  }, [agent, grade, corps]);

  useEffect(() => {
    if (state !== "ready" || !html || !iframeRef.current) return;
    const doc = iframeRef.current.contentDocument;
    if (!doc) return;
    doc.open();
    doc.write(html);
    doc.close();
  }, [html, state]);

  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitle}>Carte officielle</h3>

      <div
        className={styles.cardSlot}
        onClick={onOpenPreview}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenPreview();
          }
        }}
      >
        {state === "loading" && (
          <div className={styles.cardPlaceholder}>Chargement…</div>
        )}
        {state === "ready" && (
          <iframe
            ref={iframeRef}
            className={styles.cardIframe}
            title="Aperçu carte"
            sandbox="allow-same-origin"
          />
        )}
        {state === "no-template" && (
          <div className={styles.cardPlaceholder}>
            Aucun template par défaut.
            <br />
            <a href="/templates/" style={{ color: "var(--stamp)", textDecoration: "underline" }}>
              Configurer un template →
            </a>
          </div>
        )}
        {state === "error" && (
          <div className={styles.cardPlaceholder}>Aperçu indisponible</div>
        )}
      </div>

      <div className={styles.cardActions}>
        <button
          type="button"
          className={styles.btn}
          onClick={onOpenPreview}
          disabled={state !== "ready"}
        >
          <IconEye size={14} /> Aperçu
        </button>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnPrim}`}
          onClick={onRegenerate}
          disabled={regenerating}
        >
          <IconId size={14} /> {agent.num_carte ? "Réimprimer" : "Générer"}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Render the two-column layout in the root**

Replace the contents of `components/agents/detail/agent-detail-dossier.tsx`:

```tsx
"use client";
import { useState } from "react";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import type { Agent } from "@/types/agent";
import { useGrades } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import { useGenerateCard } from "@/hooks/use-agents";
import { templatesApi } from "@/lib/api/templates";
import { renderAgentTemplate } from "@/lib/template-engine";
import { generateCardPdf, downloadPdf } from "@/lib/card-pdf-generator";
import { CardPreviewModal } from "../card-preview-modal";
import { DossierKpis } from "./dossier-kpis";
import { DossierInfoPanel } from "./dossier-info-panel";
import { DossierCardPreview } from "./dossier-card-preview";
import styles from "./dossier.module.css";

export function AgentDetailDossier({ agent }: { agent: Agent }) {
  const { data: grades } = useGrades();
  const { data: corps } = useCorps();
  const grade = grades?.find((g) => g.id === agent.grade_id);
  const corpsObj = grade?.corps_id ? corps?.find((c) => c.id === grade.corps_id) : undefined;

  const [previewOpen, { open: openPreview, close: closePreview }] = useDisclosure(false);
  const generate = useGenerateCard();
  const [generating, setGenerating] = useState(false);

  const handleRegenerate = async () => {
    setGenerating(true);
    try {
      const updated = await generate.mutateAsync(agent.id);
      let template;
      try {
        template = await templatesApi.getDefault();
      } catch {
        notifications.show({
          color: "red",
          title: "Aucun template",
          message: "Aucun template par défaut. Importez-en un dans /templates et marquez-le par défaut.",
        });
        return;
      }
      const html = renderAgentTemplate(template.html, updated, grade, corpsObj);
      const pdfBytes = await generateCardPdf(html, { pageWidthMm: 54, pageHeightMm: 85.6 });
      downloadPdf(pdfBytes, `carte-${updated.matricule}.pdf`);
      notifications.show({ color: "green", message: `Carte ${updated.num_carte} générée` });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className={styles.dossier}>
      <h1 style={{ fontFamily: "var(--mono)", margin: 0 }}>
        {agent.nom} {agent.prenom}
      </h1>

      <DossierKpis agent={agent} />

      <div className={styles.twoCol}>
        <DossierInfoPanel agent={agent} grade={grade} corps={corpsObj} />
        <DossierCardPreview
          agent={agent}
          grade={grade}
          corps={corpsObj}
          onOpenPreview={openPreview}
          onRegenerate={handleRegenerate}
          regenerating={generating}
        />
      </div>

      <CardPreviewModal
        agent={agent}
        grade={grade}
        corps={corpsObj}
        opened={previewOpen}
        onClose={closePreview}
      />
    </div>
  );
}
```

- [ ] **Step 4: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 5: Visual check**

Run: `pnpm dev`, open an agent detail. Verify:
- Two side-by-side panels below the KPIs
- Right panel shows a miniature of the badge (or a placeholder if no template is configured)
- Clicking the miniature opens the full `CardPreviewModal` (same modal as before)
- Clicking "Aperçu" button also opens the modal
- Clicking "Réimprimer" (or "Générer") triggers PDF download and a green notification

Edge case: navigate to `/templates/` and unmark the default template, refresh agent detail → miniature shows "Aucun template par défaut" with a working link. Reset the default template after.

- [ ] **Step 6: Commit**

```bash
git add components/agents/detail/dossier-card-preview.tsx \
        components/agents/detail/dossier.module.css \
        components/agents/detail/agent-detail-dossier.tsx
git commit -m "feat(agent-detail): add live card preview reusing CardPreviewModal"
```

---

## Task 5: Hero zone (stamp, ministry line, DOSSIER bandeau, clipped photo, identity, actions)

**Files:**
- Create: `components/agents/detail/dossier-hero.tsx`
- Modify: `components/agents/detail/dossier.module.css` (append hero + stamp + photo styles)
- Modify: `components/agents/detail/agent-detail-dossier.tsx` (replace temporary h1 with hero)

The biggest visual piece. Includes:
- Decorative ministry line at the top
- "DOSSIER PERSONNEL · N° DOSS-{matricule}-PN · {date}" bandeau with thick border
- Tilted photo card with a paper-clip pseudo-element on top
- Identity block: name (uppercase with under-rule), grade, MAT/CARTE in monospace, EN SERVICE / RETRAITÉ / SUSPENDU pill
- Action buttons: MODIFIER (Link), APERÇU (opens modal), GÉNÉRER CARTE (triggers regenerate)
- Absolute-positioned tilted red CONFIDENTIEL stamp

- [ ] **Step 1: Append hero, stamp, photo, ministry-line, bandeau styles**

Append to `components/agents/detail/dossier.module.css`:

```css
/* Ministry line at the very top */
.ministry {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  opacity: 0.55;
  margin-bottom: 12px;
}

/* DOSSIER bandeau */
.bandeau {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border: 2px solid var(--ink);
  background: rgba(255, 255, 255, 0.4);
  padding: 10px 14px;
  margin-bottom: 18px;
  font-family: var(--mono);
}

.bandeauTitle {
  font-weight: 900;
  font-size: 16px;
  letter-spacing: 0.25em;
}

.bandeauDno {
  font-size: 11px;
  letter-spacing: 0.15em;
}

/* Hero layout */
.hero {
  display: grid;
  grid-template-columns: 170px 1fr;
  gap: 24px;
  margin-bottom: 18px;
}

/* Photo card with paper-clip */
.photoCard {
  position: relative;
  background: #fff;
  padding: 8px 8px 28px;
  border: 1px solid var(--rule);
  transform: rotate(-1.5deg);
  box-shadow: 3px 4px 8px rgba(0, 0, 0, 0.15);
}

.photoCard::before {
  content: "";
  position: absolute;
  top: -10px;
  left: 50%;
  transform: translateX(-50%);
  width: 30px;
  height: 18px;
  background: #94a3b8;
  border-radius: 2px 2px 5px 5px;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.4),
    inset 0 -2px 0 rgba(0, 0, 0, 0.2);
}

.photoFrame {
  aspect-ratio: 3 / 4;
  background: linear-gradient(135deg, #5a4a30 0%, #8b7355 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 48px;
  font-weight: 700;
  letter-spacing: -1px;
  overflow: hidden;
}

.photoFrame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: sepia(0.25) contrast(0.95);
}

.photoCaption {
  text-align: center;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.15em;
  margin-top: 6px;
  color: var(--rule);
}

/* Identity block */
.heroName {
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 0.06em;
  margin: 0 0 4px;
  text-transform: uppercase;
  border-bottom: 2px solid var(--ink);
  padding-bottom: 6px;
}

.heroGrade {
  font-size: 14px;
  margin: 10px 0 0;
}

.heroIds {
  font-family: var(--mono);
  font-size: 12px;
  margin: 6px 0 0;
  opacity: 0.8;
  letter-spacing: 0.05em;
}

.heroIds strong {
  font-weight: 700;
  opacity: 1;
}

.statusPill {
  display: inline-block;
  margin-top: 12px;
  background: var(--active);
  color: #fff;
  padding: 4px 14px;
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.statusPill[data-statut="RETRAITE"] {
  background: #525252;
}

.statusPill[data-statut="SUSPENDU"] {
  background: #b45309;
}

.heroActions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

/* CONFIDENTIEL stamp */
.stamp {
  position: absolute;
  top: 22px;
  right: 28px;
  border: 3px solid var(--stamp);
  color: var(--stamp);
  padding: 6px 14px;
  font-family: var(--mono);
  font-weight: 900;
  font-size: 16px;
  letter-spacing: 0.15em;
  transform: rotate(-8deg);
  opacity: 0.85;
  z-index: 2;
  pointer-events: none;
}

.stampSub {
  display: block;
  font-size: 9px;
  letter-spacing: 0.2em;
  text-align: center;
  margin-top: 2px;
  font-weight: 700;
}
```

- [ ] **Step 2: Create the hero component**

Create `components/agents/detail/dossier-hero.tsx`:

```tsx
"use client";
import Link from "next/link";
import dayjs from "dayjs";
import { IconPencil, IconEye, IconId } from "@tabler/icons-react";
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import { agentsApi } from "@/lib/api/agents";
import { initials } from "@/lib/format";
import styles from "./dossier.module.css";

interface Props {
  agent: Agent;
  grade?: Grade;
  corps?: Corps;
  onOpenPreview: () => void;
  onRegenerate: () => void;
  regenerating: boolean;
}

const STATUS_LABEL: Record<Agent["statut"], string> = {
  ACTIF: "● EN SERVICE",
  RETRAITE: "RETRAITÉ",
  SUSPENDU: "SUSPENDU",
};

export function DossierHero({
  agent,
  grade,
  corps,
  onOpenPreview,
  onRegenerate,
  regenerating,
}: Props) {
  const photoSrc = agent.photo_path ? agentsApi.photoUrl(agent.matricule) : null;
  const dossierNum = `DOSS-${agent.matricule}-PN`;
  const filedOn = dayjs(agent.created_at).format("DD.MM.YYYY");

  return (
    <>
      <div className={styles.stamp} aria-hidden="true">
        CONFIDENTIEL
        <span className={styles.stampSub}>POLICE NATIONALE</span>
      </div>

      <div className={styles.ministry}>
        République du Niger · Ministère de l&apos;Intérieur · Direction Générale
      </div>

      <div className={styles.bandeau}>
        <div className={styles.bandeauTitle}>DOSSIER PERSONNEL</div>
        <div className={styles.bandeauDno}>N° {dossierNum} · {filedOn}</div>
      </div>

      <div className={styles.hero}>
        <div>
          <div className={styles.photoCard}>
            <div className={styles.photoFrame}>
              {photoSrc ? (
                <img src={photoSrc} alt={`${agent.nom} ${agent.prenom}`} />
              ) : (
                <span>{initials(agent.nom, agent.prenom)}</span>
              )}
            </div>
            <div className={styles.photoCaption}>— ID PHOTO —</div>
          </div>
        </div>

        <div>
          <h1 className={styles.heroName}>
            {agent.nom}, {agent.prenom}
          </h1>
          <p className={styles.heroGrade}>
            {grade?.libelle ?? "Grade inconnu"}
            {corps ? ` — ${corps.libelle}` : ""}
          </p>
          <p className={styles.heroIds}>
            MATRICULE : <strong>{agent.matricule}</strong>
            {agent.num_carte ? <> &nbsp;|&nbsp; CARTE : <strong>{agent.num_carte}</strong></> : null}
          </p>
          <span className={styles.statusPill} data-statut={agent.statut}>
            {STATUS_LABEL[agent.statut]}
          </span>

          <div className={styles.heroActions}>
            <Link
              href={`/agents/modifier?id=${agent.id}`}
              className={styles.btn}
              style={{ textDecoration: "none" }}
            >
              <IconPencil size={14} /> Modifier
            </Link>
            <button type="button" className={styles.btn} onClick={onOpenPreview}>
              <IconEye size={14} /> Aperçu
            </button>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrim}`}
              onClick={onRegenerate}
              disabled={regenerating}
            >
              <IconId size={14} /> Générer carte
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
```

- [ ] **Step 3: Wire the hero into the root and remove the temporary h1**

Edit `components/agents/detail/agent-detail-dossier.tsx`. Replace the JSX inside the return with:

```tsx
  return (
    <div className={styles.dossier}>
      <DossierHero
        agent={agent}
        grade={grade}
        corps={corpsObj}
        onOpenPreview={openPreview}
        onRegenerate={handleRegenerate}
        regenerating={generating}
      />

      <DossierKpis agent={agent} />

      <div className={styles.twoCol}>
        <DossierInfoPanel agent={agent} grade={grade} corps={corpsObj} />
        <DossierCardPreview
          agent={agent}
          grade={grade}
          corps={corpsObj}
          onOpenPreview={openPreview}
          onRegenerate={handleRegenerate}
          regenerating={generating}
        />
      </div>

      <CardPreviewModal
        agent={agent}
        grade={grade}
        corps={corpsObj}
        opened={previewOpen}
        onClose={closePreview}
      />
    </div>
  );
```

Also add the import at the top of `agent-detail-dossier.tsx`:

```tsx
import { DossierHero } from "./dossier-hero";
```

- [ ] **Step 4: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 5: Visual check**

Run: `pnpm dev`, open an agent detail. Verify:
- Top-right corner has a red CONFIDENTIEL · POLICE NATIONALE stamp, tilted
- Below it: ministry line in small monospace caps
- Bordered "DOSSIER PERSONNEL — N° DOSS-…-PN · DATE" bandeau
- Photo zone with paper-clip on top, slight tilt, sepia tint if photo present, big initials if not
- Identity block: big uppercase name with under-rule, grade, MAT/CARTE in monospace, status pill
- 3 buttons (Modifier / Aperçu / Générer) in dossier style — black borders, monospace caps
- Modifier navigates to `/agents/modifier?id={id}`
- Aperçu opens the modal
- Générer triggers the PDF download flow

Status pill variations: change an agent's status to RETRAITE or SUSPENDU via the modifier page → pill background should change (gray for RETRAITE, amber for SUSPENDU).

- [ ] **Step 6: Commit**

```bash
git add components/agents/detail/dossier-hero.tsx \
        components/agents/detail/dossier.module.css \
        components/agents/detail/agent-detail-dossier.tsx
git commit -m "feat(agent-detail): add hero zone with stamp, clipped photo, identity, actions"
```

---

## Task 6: Delete old component and final cleanup

**Files:**
- Delete: `components/agents/agent-detail.tsx`

The old `AgentDetail` is no longer referenced anywhere (the page now imports `AgentDetailDossier`). Remove it.

- [ ] **Step 1: Confirm no references remain**

Run: `grep -rn "agent-detail" components/ app/ --include='*.tsx' --include='*.ts' | grep -v "agent-detail-dossier" | grep -v "agents/detail/"`
Expected: no output. If there are still references besides the new `agent-detail-dossier` and `app/agents/detail/page.tsx`, fix them before deleting.

- [ ] **Step 2: Delete the file**

```bash
git rm components/agents/agent-detail.tsx
```

- [ ] **Step 3: Build**

Run: `pnpm build`
Expected: still compiles cleanly.

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor(agent-detail): remove old AgentDetail component"
```

---

## Task 7: Final visual QA pass

This is a manual checklist run against the spec's acceptance criteria. Open the app, exercise each scenario.

- [ ] **Step 1: Start dev server**

Run: `pnpm dev`

- [ ] **Step 2: Verify the spec's acceptance criteria**

For an existing agent with a complete profile:
- [ ] KPIs Âge / Ancienneté / Groupe / État carte all populated correctly
- [ ] CONFIDENTIEL stamp visible top-right, tilted, doesn't overlap clickable buttons
- [ ] Miniature card renders the default template; clicking the miniature opens `CardPreviewModal`
- [ ] MODIFIER button navigates to `/agents/modifier?id={id}`
- [ ] APERÇU button opens the modal
- [ ] GÉNÉRER CARTE produces a PDF download

For an agent without a card yet (`num_carte` null):
- [ ] Hero IDs line shows only MATRICULE (no `| CARTE` segment)
- [ ] KPI "Carte" cell shows "— Non émise" in default color (not green)
- [ ] Miniature renders with placeholder card number (per existing `previewAgent` logic)
- [ ] GÉNÉRER button label is "Générer" not "Réimprimer"

For an agent with `statut = RETRAITE` or `SUSPENDU`:
- [ ] Status pill changes background color (gray / amber) and label

When no default template exists (unset it temporarily via `/templates/`):
- [ ] Miniature shows "Aucun template par défaut" with a working link to `/templates/`
- [ ] APERÇU and GÉNÉRER still work as before (errors shown via the existing notification flow)
- [ ] **Reset** the default template after testing

Photo upload regression:
- [ ] The clipped photo card displays the existing photo if any, or initials otherwise
- [ ] *(Note: the upload UI moved into `/agents/modifier` — the dossier hero is read-only for photo display. Verify upload still works from the modifier page if it was used from the detail page before. The old `AgentDetail` did embed `PhotoUpload` here, so this is the one behavior change. If the user expected to upload from the detail page, surface this in feedback.)*

- [ ] **Step 3: Commit any tweaks discovered**

If the QA pass surfaces issues, fix them and commit with `fix(agent-detail): ...`.

- [ ] **Step 4: Final commit if no issues**

```bash
git status   # should be clean
```

If clean, the feature is done.

---

## Notes for the implementer

- **One CSS module, append-only:** Every task adds rules to `dossier.module.css`. Keep the file ordered by visual zone (paper → bandeau → hero → KPIs → panels → buttons → stamp) so it stays navigable.
- **No prop drilling of `Agent` beyond what each component needs:** `dossier-kpis` and `dossier-hero` take the whole `Agent` because they consume many fields; `dossier-info-panel` and `dossier-card-preview` also need grade/corps. That's the right cut.
- **The `CardPreviewModal` is rendered at the root, opened from both the hero button and the miniature panel.** Don't render it inside each child — single source of truth for the modal's open state.
- **Photo upload is intentionally removed from the detail page.** The old `agent-detail.tsx` embedded `PhotoUpload`, which clashed with the "clipped photo" visual. Photo upload remains available in `/agents/modifier`. Flag this to the user if it turns out they want upload directly from the detail page; that's a small follow-up (modal trigger on photo click).
