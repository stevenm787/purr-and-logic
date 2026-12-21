# Software Design Document (SDD): *Purr & Logic* (Working Title)

**Studio:** Tourmaline Studios (`@tourmaline-studios-brand`)  
**Document Version:** 1.0.0  
**Target Platform:** Apple iPad Pro 10.5-inch (2017, Model `MPHG2B/A`, iPadOS `17.7.11`)  
**Deployment Model:** 100% Local / Offline-First (Single Device, Zero Monetization)  
**Execution Target:** Antigravity Multi-Agent Orchestrator Pipeline  

---

## 1. Orchestrator Execution Directive (Antigravity Optimization)

> **SYSTEM DIRECTIVE FOR ANTIGRAVITY ORCHESTRATOR:**  
> This SDD is structured as a deterministic blueprint for parallel multi-agent execution. Before dispatching sub-agents, the Orchestrator **MUST** ingest `@tourmaline-studios-brand` from the workspace context and emit a shared `src/theme/brandTokens.ts` and `src/theme/tokens.css` contract. All downstream agents must consume these tokens strictly and adhere to the TypeScript interfaces defined in Section 6.

### 1.1 Agent Topology & Parallel Execution DAG

```mermaid
graph TD
    P0[Phase 0: Orchestrator<br/>Ingest @tourmaline-studios-brand + Vite/PWA Scaffold + Shared Types]
    
    P0 --> A1[Agent 1: Match-3 Engine<br/>Pure TS Grid, Cascade, Power-ups, Deadlock Shuffle]
    P0 --> A2[Agent 2: Sudoku Engine<br/>Deterministic Generator, Unique-Solution Solver, Hint Logic]
    P0 --> A3[Agent 3: Asset & Audio Pipeline<br/>6 Cute Cat SVGs, Animations, Web Audio Synth]
    P0 --> A4[Agent 4: Persistence & i18n<br/>IndexedDB/LocalStorage, pl-PL & en-GB Strings]

    A1 --> P2[Phase 2: UI/UX & Canvas Agent<br/>iPad 10.5" 4:3 Layout, 120Hz Animations, Dual-Mode HUD]
    A2 --> P2
    A3 --> P2
    A4 --> P2

    P2 --> P3[Phase 3: PWA & Local Deploy Agent<br/>Service Worker, Offline Cache, iPadOS Standalone Meta]
    P3 --> P4[Phase 4: QA & Verification Agent<br/>Vitest Unit Suites, Playwright iPad Pro 10.5" Viewport Audit]
```

---

## 2. Target Hardware & Local Deployment Strategy

### 2.1 Verified Device Profile
Extracted from target device diagnostics:
*   **Device:** iPad Pro (10.5-inch, 2017) — `MPHG2B/A`
*   **OS:** iPadOS `17.7.11`
*   **SoC / RAM:** Apple A10X Fusion, 4 GB RAM
*   **Display:** 10.5" Retina, `2224 × 1668` px (Logical viewport: `1112 × 834` pt in Landscape / `834 × 1112` pt in Portrait), 4:3 aspect ratio, **120Hz ProMotion**, P3 Wide Color.
*   **System Locale:** **Polish (`pl-PL`)** — UI defaults to Polish with an instant in-game toggle to English (`en-GB`).

### 2.2 Architecture Decision: Offline-First PWA (Zero Expiration)
Free Apple Developer accounts enforce a **7-day provisioning expiration** on sideloaded native Swift/Xcode apps, which would lock the user out weekly. To guarantee permanent, zero-maintenance local deployment on a single iPad:
*   **Stack:** React 18 + TypeScript + Vite + Tailwind CSS + Vite PWA Plugin (`vite-plugin-pwa` / Workbox).
*   **Installation:** Served once over the local Wi-Fi network (e.g., `npx vite preview --host`) and installed via Safari $\rightarrow$ **Share** $\rightarrow$ **Dodaj do ekranu początkowego (Add to Home Screen)**.
*   **Runtime:** Runs in iPadOS Standalone Mode (`apple-mobile-web-app-capable: yes`), 100% offline via Service Worker precaching of all JS, CSS, SVGs, fonts, and audio. Never expires, requires no internet after install, and supports 120Hz `requestAnimationFrame` transitions.

### 2.3 Anti-Monetization Mandate (Hard Constraint)
*   **ZERO** in-app purchases, ads, banners, rewarded video prompts, or external links.
*   **ZERO** lives/hearts/energy timers or "wait to play" gates.
*   **ZERO** telemetry, analytics, or external network requests post-install.
*   Retries, hints, and undos are 100% free and frictionless.

---

## 3. Brand Integration (`@tourmaline-studios-brand`)

The Orchestrator must read `@tourmaline-studios-brand` and map its visual identity into `src/theme/brandTokens.ts`:
*   **Splash Screen:** Displays the Tourmaline Studios mark and palette for 1.5s on cold launch.
*   **Color System:** Primary surfaces, typography, button accents, and celebratory states must derive from `@tourmaline-studios-brand`.
*   **Accessibility & Readability:** Because this is a cozy, high-clarity iPad game, maintain a minimum contrast ratio of $4.5:1$ for all text and Sudoku digits, with generous touch targets ($\ge 52\text{pt} \times 52\text{pt}$).

---

## 4. Core Gameplay Loops & Mechanics

### 4.1 The Alternating Progression Loop
Levels alternate strictly between **Cat Match-3** (fast, tactile, dopamine-rich) and **Sudoku** (calm, logical, meditative) to prevent fatigue and create a "just one more level" rhythm:

| Level Parity | Game Mode | Primary Loop | Cross-Mode Synergy Reward |
| :--- | :--- | :--- | :--- |
| **Odd Levels** (1, 3, 5, ...) | **Cat Match-3** | Swap cute cat faces to clear objectives within generous move limits. | High cascades charge the **Purr-fect Hint** meter (+1 free smart hint for the next Sudoku). |
| **Even Levels** (2, 4, 6, ...) | **Sudoku** | Fill the grid with logical deduction using tactile notes & highlighting. | Completing a Sudoku grants a **Zen Start** (1 free Yarn Bomb placed on the next Match-3 board). |

### 4.2 Mode A: Cat-Themed Match-3 ("Candy Crush" Style)
*   **Grid:** $8 \times 8$ board (scaling gently from $7 \times 7$ on Level 1).
*   **The 6 Cat Tiles (Distinct Fur Colors + Unique Silhouettes/Markings for Accessibility):**
    1.  **Ginger Tabby** (`ginger`): Warm orange fur, forehead "M" stripes, happy wink.
    2.  **Tuxedo** (`tuxedo`): Charcoal black with white muzzle/bib, bright green eyes.
    3.  **Siamese** (`siamese`): Cream fur with chocolate-brown ears/mask, sapphire blue eyes.
    4.  **Calico** (`calico`): White base with orange & dark patches, round cheeks.
    5.  **Russian Blue** (`russian_blue`): Soft slate-blue fur, sleek ears, golden eyes.
    6.  **Tourmaline Rose / Lilac Fold** (`lilac_fold`): Soft pastel rose/lilac fur, folded ears (brand-accent cat; introduced from Level 5+).
*   **Special Power-Ups (Skill-Earned Only):**
    *   **Match 4 in a line** $\rightarrow$ **Zoomies Cat** (horizontal or vertical dash clearing the entire row/column).
    *   **Match L or T shape** $\rightarrow$ **Yarn Bomb** (explodes in a $3 \times 3$ radius).
    *   **Match 5 in a line** $\rightarrow$ **Catnip Rainbow** (swap with any cat to clear all cats of that fur color).
    *   **Combo Swaps:** Swapping two power-ups triggers a mega-effect (e.g., Zoomies + Yarn Bomb clears 3 rows and 3 columns).
*   **Level Objectives (Rotating Variety):**
    *   *Score Target* (reach $N$ points).
    *   *Cat Collector* (match $X$ Ginger and $Y$ Siamese cats).
    *   *Cozy Cushions* (clear "yarn/cushion" background tiles by matching cats on top of them).
*   **Feel & "Juice":**
    *   120Hz spring-physics tile drops and squash-and-stretch bounces on match.
    *   Automatic deadlock detection: if no valid moves remain, trigger a playful "Cat Nap Shuffle" with zero penalty.
    *   Subtle idle ear-twitch or blink animations on random cats every 4–6 seconds.

### 4.3 Mode B: Tactile Sudoku
*   **Gentle Onboarding Curve:**
    *   **Level 2:** $4 \times 4$ mini-Sudoku (teaches controls & notes).
    *   **Level 4:** $6 \times 6$ Sudoku (medium warm-up).
    *   **Level 6+:** Classic $9 \times 9$ Sudoku, smoothly scaling from Easy (42+ clues) to Medium (32–36 clues) and Hard (26–30 clues).
*   **iPad-First UX Features:**
    *   **Dual Input:** Tap cell $\rightarrow$ tap number pad, OR lock a number on the pad to tap-fill multiple cells rapidly.
    *   **Pencil / Notes Mode:** Clean $3 \times 3$ sub-grid inside each cell; auto-clears conflicting pencil marks when a valid digit is placed in the same row/col/box.
    *   **Smart Highlighting:** Tapping a cell highlights its row, column, $3 \times 3$ box, and all matching digits on the board.
    *   **Gentle Error Feedback:** Optional toggle (on by default) softly highlights conflicting digits without punitive "3 strikes = Game Over" mechanics.
    *   **Unlimited Undo & Free Smart Hint:** Smart Hint highlights a logically deducible cell (e.g., Naked Single) and explains *why* in Polish/English.

### 4.4 Cozy Meta-Loop: The Cat Lounge
*   Every completed level awards **1–3 Yarn Stars** and unlocks a collectible **Cat Portrait Card** or **Lounge Item** (e.g., sunlit windowsill, scratching post, cozy rug) displayed on the Home screen.
*   Includes a **Daily Play Streak** badge (purely positive celebration; never resets harshly or guilts the player).

---

## 5. Technical Architecture & File Structure

```text
purr-and-logic/
├── public/
│   ├── manifest.webmanifest          # PWA manifest (standalone, orientation: any)
│   └── icons/                        # Apple touch icons (180x180, 167x167 iPad Pro)
├── src/
│   ├── theme/
│   │   ├── brandTokens.ts            # Generated from @tourmaline-studios-brand
│   │   └── tokens.css                # CSS custom properties
│   ├── types/
│   │   └── game.ts                   # Shared contracts (Section 6)
│   ├── engines/
│   │   ├── match3/
│   │   │   ├── board.ts              # Grid generation, no-initial-match guarantee
│   │   │   ├── matcher.ts            # Match-3/4/5/L/T detection & power-up synthesis
│   │   │   ├── gravity.ts            # Cascade, refill, deadlock detection & shuffle
│   │   │   └── match3.test.ts        # Unit tests
│   │   └── sudoku/
│   │       ├── generator.ts          # Seeded 4x4, 6x6, 9x9 unique-solution generator
│   │       ├── solver.ts             # Backtracking solver + logical hint engine
│   │       └── sudoku.test.ts        # Unit tests
│   ├── assets/
│   │   ├── cats/                     # Parametric SVG components for all 6 cat breeds
│   │   └── audio/
│   │       └── soundEngine.ts        # Web Audio API synth (purr, pop, chime, victory)
│   ├── i18n/
│   │   ├── pl.ts                     # Default Polish localization
│   │   └── en.ts                     # English localization
│   ├── store/
│   │   └── persistence.ts            # IndexedDB + localStorage fallback for progress
│   ├── components/
│   │   ├── HomeLounge.tsx            # Level map + Cozy Cat Lounge
│   │   ├── Match3View.tsx            # 120Hz touch-enabled Match-3 board + HUD
│   │   ├── SudokuView.tsx            # Tactile Sudoku grid + Number pad + Notes
│   │   └── VictoryModal.tsx          # Star celebration + Synergy reward handoff
│   ├── App.tsx
│   └── main.tsx
├── vite.config.ts                    # Vite + vite-plugin-pwa (Workbox precache)
└── package.json
```

---

## 6. Shared Data Contracts (`src/types/game.ts`)

All parallel sub-agents **must** implement against these exact interfaces:

```ts
export type Locale = 'pl' | 'en';
export type LevelMode = 'match3' | 'sudoku';

export type CatBreed =
  | 'ginger'
  | 'tuxedo'
  | 'siamese'
  | 'calico'
  | 'russian_blue'
  | 'lilac_fold';

export type PowerUpType = 'none' | 'zoomies_h' | 'zoomies_v' | 'yarn_bomb' | 'catnip_rainbow';

export interface CatTile {
  id: string;
  breed: CatBreed;
  powerUp: PowerUpType;
  row: number;
  col: number;
  hasCushion?: boolean;
}

export interface SudokuCell {
  row: number;
  col: number;
  value: number | null;
  solution: number;
  isGiven: boolean;
  notes: number[];
  hasConflict: boolean;
}

export interface PlayerProgress {
  currentLevel: number;
  starsByLevel: Record<number, 1 | 2 | 3>;
  savedPurrHints: number;       // Earned in Match-3, spent in Sudoku
  hasZenStartBonus: boolean;    // Earned in Sudoku, applied in next Match-3
  unlockedLoungeItems: string[];
  locale: Locale;
  soundEnabled: boolean;
  gentleErrorHighlight: boolean;
}
```

---

## 7. iPad Pro 10.5" UX & Performance Specifications

1.  **Responsive 4:3 Layout:** Support both **Landscape** (`1112 × 834` pt — board on left, HUD/controls/number pad on right) and **Portrait** (`834 × 1112` pt — HUD on top, board center, controls bottom).
2.  **Touch Ergonomics:**
    *   Disable Safari rubber-band scrolling (`overscroll-behavior: none; touch-action: none;`) and accidental text selection (`user-select: none; -webkit-user-select: none;`).
    *   Match-3 supports both **swipe-to-swap** (threshold: `18px`) and **tap-then-tap** for effortless one-handed or resting-on-lap play.
3.  **120Hz ProMotion Optimization:**
    *   Animate only GPU-composited properties (`transform`, `opacity`).
    *   Keep DOM node count minimal; use crisp inline SVGs for cat faces so they scale razor-sharp at 264 PPI.

---

## 8. Verification & Acceptance Criteria (Phase 4 QA Agent)

The QA Agent must verify all criteria before marking the build ready for iPad deployment:

*   [ ] **Unit Tests (`vitest run`):**
    *   Match-3 engine generates zero pre-existing matches on start, resolves cascades deterministically, and auto-shuffles on deadlock.
    *   Sudoku generator produces puzzles with **exactly 1 unique solution** across $4 \times 4$, $6 \times 6$, and $9 \times 9$ grids in $< 150\text{ms}$.
*   [ ] **Offline Audit:** DevTools Network tab set to **Offline** after initial load; full app reloads and plays both Match-3 and Sudoku with zero console errors.
*   [ ] **Viewport Audit:** Playwright renders at `1112 × 834` and `834 × 1112` with zero horizontal/vertical overflow and all interactive buttons $\ge 52\text{px}$.
*   [ ] **Localization Audit:** All UI labels, tutorials, and victory screens render cleanly in Polish (`pl-PL`) with no untranslated English fallbacks.
*   [ ] **Brand Audit:** Color tokens, typography, and splash screen strictly match `@tourmaline-studios-brand`.