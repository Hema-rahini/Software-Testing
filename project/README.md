# Engineering Measurement Error Analysis System (Frontend Prototype)

**Institution:** Saveetha Institute of Medical and Technical Sciences (SIMATS)  
**Presented By:** Harini Hema Rahini P (192321049), Akshaya (192371052)  
**Supervised By:** Mary Jeya Jothi Rethinam

## Overview
A zero-backend, 100% client-side interactive frontend prototype implementing the three-module measurement error analysis system using **Uniform** (bounded/resolution) and **Normal** (random scatter) probability distributions.

## How to Run
- **Option 1 (Direct Open):** Double-click `index.html` in File Explorer to open directly in Chrome, Edge, or Firefox (works completely offline with no dependencies).
- **Option 2 (Local Server):** Run `npx serve .` or `python -m http.server 8080` inside this folder and visit `http://localhost:8080`.

## Implemented Modules
1. **Module 1 — Data & Error Input:** Parse readings $x_i$, set reference value $\mu$ (manual or sample mean), instrument limit $\pm a$, tolerance $\pm T$, coverage factor $k$, detect IQR/z-score outliers, and toggle outlier inclusion.
2. **Module 2 — Probability Engine:** Fit Uniform ($a, b$ and $u_B = a/\sqrt{3}$) and Normal ($\bar{e}, s, u_A = s/\sqrt{n}$) models, inspect interactive PDF overlays, and run configurable Monte Carlo simulations ($2{,}000$–$50{,}000$ trials).
3. **Module 3 — Evaluation & Decision:** Compute combined uncertainty $u_c = \sqrt{u_A^2 + u_B^2}$, expanded uncertainty $U = k \cdot u_c$, variance contribution breakdown, Kolmogorov–Smirnov goodness-of-fit model ranking, and Pass/Marginal/Fail tolerance verdict.
4. **Worked Example & PPT Theory Tabs:** Interactive Digital Caliper sensitivity sliders (reproducing $25.00 \pm 0.06\text{ mm}$ and ~95% Uniform variance share), comparison matrix, and references.
