# Photo editor modal — design

**Date :** 2026-05-19
**Scope :** Nouvelle feature
**Auteur :** brainstorming session

## Contexte

L'app permet d'uploader une photo d'agent via [components/agents/photo-upload.tsx](../../../components/agents/photo-upload.tsx) (depuis le formulaire agent) — le fichier est envoyé tel quel à l'API `agentsApi.uploadPhoto(matricule, file)`. Aucun ajustement n'est possible avant l'envoi, et la photo affichée dans le dossier ([components/agents/detail/dossier-hero.tsx](../../../components/agents/detail/dossier-hero.tsx)) est en lecture seule.

Comme la photo est imprimée sur une carte d'identité officielle (template 54×85.6 mm avec une zone photo fixe), elle doit pouvoir être recadrée et corrigée (exposition, contraste, etc.) avant d'être sauvegardée.

## Objectif

Un éditeur photo dans un modal Mantine offrant :
- **6 sliders** d'ajustement : luminosité, contraste, saturation, teinte, exposition, netteté
- **4 presets** : Studio, Doux, Punchy, Noir & blanc
- **Crop** verrouillé en 3:4 portrait (poignées de coin + drag)
- **Transforms** : rotation 90° gauche/droite, miroir horizontal
- **Toggle** Noir & blanc
- **Reset** complet
- **Sortie** : JPEG 600×800 (qualité 0.9) ré-uploadé via l'API existante

Déclenché depuis **deux points** :
- Le formulaire agent — quand l'utilisateur choisit un fichier, le modal s'ouvre avant l'upload
- Le dossier — clic sur la photo de l'agent, le modal s'ouvre avec la photo actuelle (fetch depuis `agentsApi.photoUrl`)

## Architecture

```
components/agents/photo-editor/
├── photo-editor-modal.tsx      ← composant orchestrateur (modal + footer + flow save)
├── photo-canvas.tsx            ← Stage react-konva : image, filtres, crop overlay
├── photo-controls.tsx          ← panneau droit : presets, sliders, toggle N&B
├── photo-toolbar.tsx           ← barre sous le canvas : rotation, miroir, reset
├── presets.ts                  ← définitions des 4 presets (valeurs sliders)
└── use-photo-editor-state.ts   ← reducer + custom hook exposant state + dispatch

lib/photo/
└── export.ts                   ← Konva stage + crop rect → File (JPEG 600×800)
```

(6 composants dans `photo-editor/` + 1 helper dans `lib/photo/`.)

**Pourquoi cette granularité :**
- `photo-editor-modal.tsx` orchestre le cycle de vie (load source, save, error states, modal open/close). Ne touche pas Konva.
- `photo-canvas.tsx` est responsable de l'affichage : il connaît Konva, l'image source, les filtres appliqués, le crop overlay. Pas de logique métier.
- `photo-controls.tsx` ne sait rien de Konva — c'est du Mantine pur. Communique uniquement via `state` + `dispatch`.
- `photo-toolbar.tsx` séparé de `photo-controls.tsx` car positionné différemment (sous le canvas, pas dans le panneau droit).
- `presets.ts` et `use-photo-editor-state.ts` sont des modules utilitaires sans dépendances UI.
- `lib/photo/export.ts` isole la logique d'export pour qu'elle puisse être testée et réutilisée (et pour ne pas polluer le modal avec des manipulations bas-niveau de Canvas).

### Tech

**Konva** (déjà dans les deps) pour le rendu :
- Filtres natifs : `Konva.Filters.Brighten`, `Konva.Filters.Contrast`, `Konva.Filters.HSL` (saturation + teinte), `Konva.Filters.Enhance` (netteté), `Konva.Filters.Grayscale`
- Pour appliquer plusieurs filtres : `image.filters([Filter1, Filter2, ...])` puis `image.cache()` (Konva requiert que le node soit cached pour appliquer des filtres).
- L'exposition (pas un filtre Konva natif) est implémentée comme une seconde passe de `Brighten` plus douce, ou via une multiplication de gamma sur le canvas. **Choix : mapper "exposure" sur un `Brighten` complémentaire** — la distinction luminosité/exposition reste perceptible dans la sortie (la luminosité décale linéairement, l'exposition à l'aide d'un facteur cumulé). C'est suffisant pour des photos d'identité.

**Mantine** pour le modal, sliders, boutons (cohérent avec le reste de l'app).

## Interface du composant racine

```ts
interface PhotoEditorModalProps {
  opened: boolean;
  onClose: () => void;
  /**
   * Source de l'image : soit un File fraîchement sélectionné (formulaire),
   * soit une URL absolue/relative (dossier — la photo actuelle de l'agent).
   */
  source: File | string;
  /** Matricule de l'agent — utilisé pour appeler agentsApi.uploadPhoto. */
  matricule: string;
  /**
   * Appelé après une sauvegarde réussie. Le parent décide quoi faire
   * (refresh, invalidate queries, fermer le modal, etc.).
   */
  onSaved: () => void;
}
```

Le modal ne sait rien de la provenance — il prend une source, sort un File uploadé.

## State (reducer)

```ts
interface EditorState {
  /* sliders, défaut 0, range -100..+100 sauf indication */
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;        // -100..+100 mappé vers -π..+π
  exposure: number;
  sharpness: number;  // 0..+100 (pas de valeurs négatives utiles)

  /* options */
  grayscale: boolean;
  rotation: 0 | 90 | 180 | 270;
  mirror: boolean;

  /* crop en coordonnées de l'image source (avant rotation/miroir) */
  crop: { x: number; y: number; width: number; height: number };

  /* preset actif — purement informatif pour highlight UI */
  activePreset: "studio" | "doux" | "punchy" | "nb" | null;
}

type Action =
  | { type: "setSlider"; key: SliderKey; value: number }
  | { type: "applyPreset"; preset: PresetName }
  | { type: "rotate"; dir: "left" | "right" }
  | { type: "toggleMirror" }
  | { type: "toggleGrayscale" }
  | { type: "setCrop"; rect: CropRect }
  | { type: "reset" }
  | { type: "initCrop"; imageWidth: number; imageHeight: number };
```

**Pourquoi un reducer plutôt que useState multiples :**
- Les presets touchent 6+ valeurs d'un coup — un dispatch unique est plus propre que 6 setStates
- Le reset est trivialement `dispatch({ type: "reset" })`
- Plus simple à tester (réducer pur, sans React)

**Modification d'un slider invalide `activePreset`** — si l'utilisateur ajuste après avoir appliqué Studio, le bouton Studio se désactive visuellement (cohérent avec le mockup où Studio est highlighted).

## Mapping sliders → filtres Konva

Tous les sliders affichent une plage `[-100, +100]` (ou `[0, +100]` pour netteté) avec valeur par défaut `0`. Le mapping vers les unités Konva :

| Slider      | Range UI  | Mappé vers                                     |
|-------------|-----------|------------------------------------------------|
| Luminosité  | -100..100 | `Brighten.brightness`: `value / 100` (range -1..1) |
| Contraste   | -100..100 | `Contrast.contrast`: `value` direct (Konva range -100..100) |
| Saturation  | -100..100 | `HSL.saturation`: `value / 50` (range -2..2)   |
| Teinte      | -100..100 | `HSL.hue`: `value * 1.8` (range -180..180 deg) |
| Exposition  | -100..100 | seconde passe Brighten avec coefficient `value / 200` |
| Netteté     | 0..100    | `Enhance.enhance`: `value / 100` (range 0..1)  |

`Grayscale` est appliqué (ou non) comme filtre additionnel, indépendant des sliders.

**Ordre d'application** des filtres (important — Konva les exécute dans l'ordre du tableau) :

```ts
image.filters([
  Konva.Filters.Brighten,    // luminosité + exposition cumulées
  Konva.Filters.Contrast,
  Konva.Filters.HSL,         // saturation + teinte
  Konva.Filters.Enhance,     // netteté
  ...(grayscale ? [Konva.Filters.Grayscale] : []),
]);
image.cache();  // requis pour que les filtres prennent effet
```

Re-cache requis à chaque changement d'une valeur. Pour éviter le surcoût à chaque tick de slider, on debounce le `image.cache()` à ~50 ms via `setTimeout`/`useEffect` cleanup.

## Presets

```ts
const PRESETS = {
  studio: { brightness: 10, contrast: 15, saturation: 0, hue: 0, exposure: 5, sharpness: 20, grayscale: false },
  doux:   { brightness: 5,  contrast: -10, saturation: 10, hue: 0, exposure: 0, sharpness: 10, grayscale: false },
  punchy: { brightness: 10, contrast: 30, saturation: 25, hue: 0, exposure: 10, sharpness: 30, grayscale: false },
  nb:     { brightness: 0,  contrast: 15, saturation: 0, hue: 0, exposure: 0, sharpness: 20, grayscale: true },
};
```

Appliquer un preset remplace toutes les valeurs simultanément (ne réinitialise PAS la rotation, le miroir ou le crop).

## Crop

- **Aspect ratio verrouillé** : 3:4 portrait. Les 4 poignées de coin redimensionnent en gardant le ratio.
- **Modèle d'interaction** : l'image est fixe dans le stage, c'est le rectangle de crop qui se déplace/se redimensionne (style Photoshop, pas Instagram). Confirmé par le mockup visuel.
- **Initialisation** : au chargement de l'image (ou après une rotation), le crop est centré dans le stage et inscrit dans le ratio 3:4 le plus grand possible — tient compte des dimensions courantes de l'image *après* rotation.
- **Coordonnées** : stockées dans le **système de coordonnées du stage Konva** (donc post-rotation et post-miroir). C'est ce système qui est consommé par `stage.toCanvas({ x, y, width, height })` à l'export.
- **Rotation** : un changement de rotation **réinitialise le crop** via `dispatch({ type: "initCrop", imageWidth, imageHeight })` avec les dimensions de l'image après rotation. C'est acceptable car la rotation est rare pour des photos d'identité.

Implémentation : un `Konva.Rect` semi-transparent (border blanc 2px) au-dessus de l'image, plus un `Konva.Transformer` attaché au rect, configuré avec `keepRatio={true}` + `enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}` (Konva fournit le drag + le resize-with-ratio out-of-the-box).

L'overlay "voile sombre" (le reste de l'image grisée) est obtenu par 4 rectangles `Konva.Rect` autour du crop, en fill `rgba(15, 23, 42, 0.55)`.

## Pipeline d'export

```ts
async function exportToFile(stage: Konva.Stage, cropRect: CropRect, matricule: string): Promise<File> {
  const TARGET_WIDTH = 600;  // 3:4 portrait
  const TARGET_HEIGHT = 800;
  const pixelRatio = TARGET_WIDTH / cropRect.width; // converts stage units → output pixels

  const canvas = stage.toCanvas({
    x: cropRect.x,
    y: cropRect.y,
    width: cropRect.width,
    height: cropRect.height,
    pixelRatio,
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Export failed"))),
      "image/jpeg",
      0.9
    );
  });

  return new File([blob], `${matricule}.jpg`, { type: "image/jpeg" });
}
```

`stage.toCanvas({ x, y, width, height })` est l'API Konva pour exporter une région du stage, avec tous les filtres appliqués. Le `pixelRatio` permet d'obtenir une sortie 600×800 quel que soit le zoom d'affichage.

## Flow de sauvegarde

1. Click sur "Enregistrer la photo"
2. Bouton passe en `loading` (Mantine `<Button loading>`)
3. `const file = await exportToFile(stageRef.current, state.crop, matricule)`
4. `await agentsApi.uploadPhoto(matricule, file)`
5. Sur succès : `notifications.show({ color: "green", message: "Photo enregistrée" })`, `onSaved()`, `onClose()`
6. Sur erreur : `notifications.show({ color: "red", message: ... })`, bouton sort du loading, modal reste ouvert pour que l'utilisateur retente

## États d'erreur & loading

- **Chargement de l'image** (au montage) : pendant que l'image se charge dans `<img>` (off-DOM), afficher un `<Loader />` Mantine dans la zone canvas.
- **Échec de chargement** (image corrompue ou URL invalide) : afficher une `<Alert color="red">` avec un bouton "Réessayer" qui retente le chargement. Cancel reste possible.
- **Échec d'upload** : voir flow ci-dessus.

## Intégration

### 1. Formulaire agent — [photo-upload.tsx](../../../components/agents/photo-upload.tsx)

Aujourd'hui, `handleFile` upload immédiatement le fichier choisi. **Modification** :
- `handleFile` stocke le `File` dans un state local et ouvre le `PhotoEditorModal`
- Le modal appelle `agentsApi.uploadPhoto` lui-même (au moment du Save)
- `onSaved` met à jour le preview local + invalide la query `["agent", id]` si dispo
- Les actions "Choisir un fichier" et "Éditer la photo actuelle" cohabitent : si une photo existe déjà (`initialPath` set), un second bouton "Éditer" ouvre le modal avec `agentsApi.photoUrl(matricule)` comme source.

### 2. Dossier — [dossier-hero.tsx](../../../components/agents/detail/dossier-hero.tsx)

- La `.photoCard` devient cliquable : ajout d'un `onClick` qui ouvre le `PhotoEditorModal`
- Hover : overlay sombre + texte "Éditer la photo" (sinon c'est un easter egg). CSS pur via `.photoCard:hover`.
- `source` passée au modal = `agentsApi.photoUrl(matricule)`
- `onSaved` invalide la query `["agent", agent.id]` pour rafraîchir l'affichage. Le `photoUrl` se charge avec un cache-bust query param `?t=Date.now()` pour éviter le cache du navigateur (pattern déjà utilisé dans `photo-upload.tsx`).

## Accessibilité & robustesse

- Tous les sliders ont un `aria-label` français (ex: "Ajustement de la luminosité")
- Les boutons preset ont un état `aria-pressed`
- Le modal est focusable et trappe le focus (Mantine `<Modal>` natif)
- L'image source est chargée avec `crossOrigin="anonymous"` pour permettre `toDataURL()` sans erreur de sécurité (même si même origine en pratique, c'est plus robuste)
- Si l'image source est sur un autre domaine sans CORS, l'export échouera silencieusement — on affiche une alerte explicite
- Le viewport Konva est borné à `min(canvas zone width, 600px)` pour rester rapide même sur grandes images

## Hors scope (YAGNI)

- Undo / redo (le bouton Reset suffit)
- Courbes RGB / niveaux séparés
- Balance des blancs séparée (la teinte couvre)
- Suppression de fond (nécessiterait TensorFlow.js, ~5-10 MB de modèle)
- Aperçu "avant/après" en toggle (les sliders permettent de revenir à 0 visuellement)
- Sauvegarde non-destructive / historique (on remplace la photo serveur)
- Crop libre / autres ratios (3:4 imposé par le template carte)

## Critères d'acceptation

1. Depuis le formulaire agent, choisir un fichier ouvre l'éditeur avant l'upload. Le fichier sauvegardé est bien le JPEG 600×800 modifié, pas le fichier original.
2. Depuis le dossier, cliquer sur la photo de l'agent ouvre l'éditeur préchargé avec la photo actuelle. Au save, le dossier se rafraîchit avec la nouvelle photo.
3. Les 6 sliders modifient la prévisualisation en temps réel (pas de re-render lourd au-delà de quelques dizaines de ms par changement).
4. Cliquer sur un preset met à jour les 6 sliders + le toggle N&B en une fois, et highlight le preset.
5. Le crop reste verrouillé en 3:4 portrait quel que soit le redimensionnement.
6. Rotation et miroir s'appliquent dans la prévisualisation et dans le fichier exporté.
7. Reset remet tout à zéro (sliders, presets, transforms, crop initial).
8. La sortie est exactement 600×800 px, JPEG, qualité 0.9.
9. Si l'image source ne peut pas être chargée, une alerte claire s'affiche et Cancel reste fonctionnel.
