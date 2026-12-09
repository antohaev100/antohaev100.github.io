# MatriCat

A 100% static, client-side procedural cognitive assessment suite powered by 3-Parameter Logistic (3PL) Item Response Theory (IRT) and Expected A Posteriori (EAP) adaptive scoring.

## Features

- **5 Adaptive Cognitive Batteries**:
  - **Matrix Reasoning (`Gf`)** — Procedural Raven-style matrices (standard multiple-choice & interactive Builder mode)
  - **Visual-Spatial (`Gv`)** — 3D Mental Rotation, Paper Folding, and Cube Nets
  - **Working Memory (`Gwm`)** — Operation Span, Symmetry Span, Continuous N-Back, Memory Updating, and Spatial Span
  - **Cognitive Speed (`Gs`/`Gt`)** — Symbol-Digit Coding, Visual Matching, Inspection Time, and Hick Choice RT
  - **Quantitative (`Gq`)** — Number Series, Figure Weights, and Algebra Word Problems
- **Educational IQ Quizzes** — Interactive quizzes covering IQ predictors, outcomes, measurement, and non-predictions.
- **Local Persistence** — Assessment sessions, active progress, and quiz state are saved locally in `localStorage` with zero backend dependencies.

## Development

```bash
npm install
npm run dev          # Start local dev server
npm run lint         # Type-check with TypeScript
npx tsx --test src/engine/*.test.ts  # Run engine unit tests
npm run build        # Build single-file bundle into dist/index.html
```

## License

Open source with **no license**.
