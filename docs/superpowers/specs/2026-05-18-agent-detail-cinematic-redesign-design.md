# Refonte cinématique de la fiche agent — « Dossier papier »

**Date :** 2026-05-18
**Portée :** [components/agents/agent-detail.tsx](../../../components/agents/agent-detail.tsx)
**Auteur :** brainstorming session

## Contexte

La page de détail d'un agent ([app/agents/detail/page.tsx](../../../app/agents/detail/page.tsx)) est aujourd'hui une carte Mantine plate :
photo à gauche (3 colonnes), liste de 9 lignes label/valeur à droite (9 colonnes), pas de hiérarchie, pas d'aperçu de la carte officielle alors que c'est le cœur métier.

L'app étant un outil de génération de cartes de police, on veut une fiche agent qui **ressemble à un dossier officiel comme dans un film policier** : papier sépia, machine à écrire, tampon « CONFIDENTIEL », photo agrafée.

## Direction visuelle retenue

**Style : « Dossier papier »** (validé sur écran 2 du brainstorm visuel)

- Fond sépia (`#f3ead4`) avec lignes horizontales façon feuille tapée
- Police machine à écrire (`Courier New` / `Courier`) pour les IDs, labels, en-têtes
- Tampon rouge **CONFIDENTIEL · POLICE NATIONALE** en haut à droite, légèrement incliné (`rotate(-8deg)`)
- Bandeau d'en-tête **DOSSIER PERSONNEL · N° DOSS-{matricule}-PN · {date}**
- Photo dans un cadre crème, légèrement inclinée, avec une pince argentée visible en haut
- Boutons carrés, bordure noire 2px, labels en MAJUSCULES espacées
- Badge statut : pavé plein vert (`#166534`) sans coins ronds, texte blanc espacé

## Structure de la page (validée sur écran 1)

```
┌────────────────────────────────────────────────────────────────────┐
│ Breadcrumbs (skin Mantine inchangé)                                │
│ PageHeader (skin Mantine inchangé)                                 │
├────────────────────────────────────────────────────────────────────┤
│  ╔══════════════════════════════════════════════════════════════╗  │  ← début
│  ║                                          [CONFIDENTIEL] ↗   ║  │    du skin
│  ║  ┌─────────────────────────────────────────────────────┐   ║  │    dossier
│  ║  │ DOSSIER PERSONNEL    N° DOSS-12345-PN · 04.08.2024 │   ║  │
│  ║  └─────────────────────────────────────────────────────┘   ║  │
│  ║                                                              ║  │
│  ║  ┌─────────┐   SOULEY, IBRAHIM                              ║  │
│  ║  │ photo   │   Inspecteur Principal — Police Nationale     ║  │
│  ║  │ agrafée │   MAT: 12345  |  CARTE: NIG-2024-08712        ║  │
│  ║  │         │   [● EN SERVICE]                              ║  │
│  ║  └─────────┘   [ MODIFIER ] [ APERÇU ] [ GÉNÉRER CARTE ]   ║  │
│  ║                                                              ║  │
│  ║  ┌───────┬───────┬───────┬───────┐                          ║  │
│  ║  │ ÂGE   │ ANC.  │ G.SAN │ CARTE │                          ║  │
│  ║  │ 42a   │ 18a   │ O+    │ ✓ OK  │                          ║  │
│  ║  └───────┴───────┴───────┴───────┘                          ║  │
│  ║                                                              ║  │
│  ║  ┌──────────────────────────┐ ┌──────────────────────────┐  ║  │
│  ║  │ IDENTITÉ & SERVICE       │ │ CARTE OFFICIELLE         │  ║  │
│  ║  │ Sexe ........ Masculin   │ │  ┌─────────────────┐     │  ║  │
│  ║  │ Né le ....... 14.03.1984 │ │  │ Miniature       │     │  ║  │
│  ║  │ Lieu ........ Niamey     │ │  │ carte (rendu    │     │  ║  │
│  ║  │ Grade ....... Insp.Pr.   │ │  │ template HTML)  │     │  ║  │
│  ║  │ Corps ....... PN         │ │  └─────────────────┘     │  ║  │
│  ║  │ Affect. ..... Comm.Cent. │ │  [ APERÇU ] [ RÉIMPR. ]  │  ║  │
│  ║  │ Tél. ........ 90 12 34   │ │                          │  ║  │
│  ║  └──────────────────────────┘ └──────────────────────────┘  ║  │
│  ╚══════════════════════════════════════════════════════════════╝  │
└────────────────────────────────────────────────────────────────────┘
```

## Décisions de portée

### Skin limité au contenu de la fiche
Le skin « dossier papier » s'applique **uniquement** à l'intérieur de [agent-detail.tsx](../../../components/agents/agent-detail.tsx).
Le `AppShell`, les breadcrumbs et le `PageHeader` (gérés par [app/agents/detail/page.tsx](../../../app/agents/detail/page.tsx)) conservent leur skin Mantine actuel. Raison : isoler le blast radius et garder une navigation neutre/familière.

### Miniature de carte → réutilise `CardPreviewModal`
La miniature à droite est cliquable (et le bouton « APERÇU » à côté) — elle ouvre le `CardPreviewModal` existant ([card-preview-modal.tsx](../../../components/agents/card-preview-modal.tsx)).
Pour la miniature elle-même, on **réutilise le pipeline existant** :
- `templatesApi.getDefault()` pour récupérer le template
- `renderAgentTemplate(template.html, agent, grade, corps)` pour produire le HTML
- Rendu dans un `<iframe sandbox="allow-same-origin">` à taille réduite (~200px de large)

Si pas de template par défaut : afficher un placeholder « Aucun template configuré » avec lien vers `/templates`.

### KPIs (bande nouvelle)
Quatre cellules calculées à l'affichage, pas de nouveau champ DB :
- **Âge** : `ageFromDate(agent.date_naissance)` ([lib/format.ts](../../../lib/format.ts) — existe déjà)
- **Ancienneté** : `dayjs().diff(dayjs(agent.created_at), "year")` ans
  *Note : on utilise `created_at` faute de champ `date_embauche`. Si l'utilisateur souhaite plus tard un vrai champ "date d'embauche", c'est une évolution de schéma séparée.*
- **Groupe sanguin** : `agent.groupe_sanguin ?? "—"`
- **État carte** : `agent.num_carte ? "✓ OK" : "— Non émise"`

## Décomposition des composants

Le composant actuel `AgentDetail` fait trop de choses (header, infos, miniature, génération carte). On le décompose en sous-composants colocalisés dans `components/agents/detail/` :

```
components/agents/detail/
├── agent-detail-dossier.tsx       ← racine ; orchestre hooks + modal (remplace l'ancien)
├── dossier-hero.tsx               ← ligne "RÉPUBLIQUE DU NIGER" + bandeau DOSSIER + photo agrafée + nom/grade/IDs + boutons
├── dossier-kpis.tsx               ← bande des 4 KPI
├── dossier-info-panel.tsx         ← panneau Identité & Service (colonne gauche)
├── dossier-card-preview.tsx       ← miniature carte (iframe) + boutons APERÇU/RÉIMPRIMER
└── dossier.module.css             ← tous les styles décoratifs (papier, tampon, pince, cadre photo, bandeau)
```

Pourquoi cette granularité :
- 5 composants au lieu de 8 — on évite le sur-découpage. La photo + cadre + pince restent dans `dossier-hero.tsx` car ils ne sont utilisés qu'à un endroit. Le tampon idem.
- Un seul `.module.css` partagé car les styles décoratifs sont fortement co-dépendants (papier de fond, lignes horizontales, encres) et tenir 5 fichiers CSS séparés synchronisés serait fragile.

Chaque composant :
- prend exactement les props qu'il consomme — pas de prop drilling de l'objet `Agent` entier sauf pour `dossier-card-preview` (qui en a besoin pour `renderAgentTemplate`)
- est purement présentationnel sauf `agent-detail-dossier.tsx` qui orchestre les hooks (`useGrades`, `useCorps`, `useGenerateCard`) et la modale `CardPreviewModal`

Le fichier `agent-detail.tsx` actuel sera **supprimé** et remplacé par `agent-detail-dossier.tsx`. La page [app/agents/detail/page.tsx](../../../app/agents/detail/page.tsx) sera mise à jour pour importer le nouveau composant.

### Styles & tokens
Pas de Tailwind dans le projet — Mantine + CSS Modules. Tokens couleur déclarés en tête de `dossier.module.css` via custom properties scopées au conteneur racine :

```css
.dossier {
  --paper:    #f3ead4;
  --ink:      #2a1f10;
  --rule:     #8b6f3a;
  --stamp:    #b91c1c;
  --active:   #166534;
  --mono:     "Courier New", "Courier", monospace;
}
```

## Comportement et interactions

| Élément              | Action                                                     |
|----------------------|------------------------------------------------------------|
| Bouton MODIFIER      | inchangé — `Link href="/agents/modifier?id={id}"`           |
| Bouton APERÇU        | ouvre `CardPreviewModal` (inchangé)                         |
| Miniature carte (clic)| ouvre `CardPreviewModal` aussi                             |
| Bouton GÉNÉRER CARTE | inchangé — `useGenerateCard` puis PDF + download            |
| Tampon CONFIDENTIEL  | purement décoratif, non interactif                          |
| Photo agrafée        | conserve l'upload — clic ouvre `FileButton` comme aujourd'hui |

**Icônes des boutons** : on conserve les icônes Tabler actuelles (`IconPencil`, `IconEye`, `IconId`) — pas d'emoji en prod. Les emojis du mockup étaient des placeholders visuels.

**État de chargement de la miniature** :
- Pendant le fetch du template : afficher un placeholder gris clair `54mm × 85.6mm` avec texte "Chargement…" en monospace
- Si pas de template par défaut : afficher un encart "Aucun template configuré" avec lien vers `/templates`
- Si erreur de rendu : afficher "Aperçu indisponible" + bouton retry

## Accessibilité & robustesse

- Le tampon « CONFIDENTIEL » est `aria-hidden="true"` (décoration)
- Les lignes horizontales du papier sont en CSS pur (pas d'image)
- Contraste texte/fond vérifié : `#2a1f10` sur `#f3ead4` = ratio ~10:1 (AAA)
- La police monospace s'applique aux IDs/labels uniquement ; le nom et le grade gardent une sans-serif système pour la lisibilité
- Responsive : aucune adaptation mobile prévue (app Tauri desktop, fenêtre minimum 1024px confirmée dans le code existant). Largeur cible : conteneur Mantine `xl` (~1200px).

## Hors scope

Les éléments suivants ne font **pas** partie de ce design :
- Mode sombre (le papier est intrinsèquement clair)
- Internationalisation au-delà du français déjà en place
- Timeline / historique d'événements (proposée dans l'option C visuelle, écartée par l'utilisateur)
- Nouveaux champs DB (date d'embauche, contact urgence, etc.)
- Refonte du skin pour les autres pages (liste agents, formulaire, etc.)

## Critères d'acceptation

1. La fiche d'un agent existant affiche correctement les KPIs Âge / Ancienneté / Groupe / État carte
2. Le tampon « CONFIDENTIEL » apparaît incliné en haut à droite, sans casser le layout sur écrans étroits (≥1024px)
3. La miniature carte rend le template par défaut via `renderAgentTemplate` dans un iframe à taille réduite ; clic ouvre `CardPreviewModal`
4. Si aucun template par défaut : placeholder « Aucun template configuré » avec lien `/templates`
5. Les boutons MODIFIER / APERÇU / GÉNÉRER conservent leur comportement actuel
6. Pas de régression sur l'upload de photo (clic ouvre toujours le sélecteur de fichier)
7. La page reste lisible et utilisable sans JavaScript supplémentaire (le rendu CSS du dossier doit fonctionner même si l'iframe miniature échoue)
