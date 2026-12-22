/* ==========================================================================
   Interactive SVG Charts for Module 1, Module 2, and Module 3
   Zero external dependencies — crisp vector graphics + hover tooltips.
   ========================================================================== */
(function (global) {
  "use strict";

  const M = global.ErrorLabMath;

  function fmtNum(v, decimals = 4) {
    if (!Number.isFinite(v)) return "—";
    if (Math.abs(v) >= 1000) return v.toFixed(1);
    if (Math.abs(v) >= 10) return v.toFixed(3);
    return v.toFixed(decimals);
  }

  function niceTicks(min, max, count = 6) {
    const span = max - min;
    if (span <= 0) return [min];
    const roughStep = span / Math.max(1, count - 1);
    const pow10 = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const frac = roughStep / pow10;
    let niceFrac = 1;
    if (frac <= 1.2) niceFrac = 1;
    else if (frac <= 2.5) niceFrac = 2;
    else if (frac <= 5.5) niceFrac = 5;
    else niceFrac = 10;
    const step = niceFrac * pow10;
    const start = Math.ceil(min / step) * step;
    const ticks = [];
    for (let t = start; t <= max + step * 1e-6; t += step) {
      ticks.push(Number(t.toPrecision(10)));
    }
    return ticks;
  }

  function attachHoverOverlay(container, svg, pad, plotW, plotH, xMin, xMax, formatHtml) {
    const existingTip = container.querySelector(".chart-tooltip");
    const tip =
      existingTip ||
      (() => {
        const el = document.createElement("div");
        el.className = "chart-tooltip";
        container.appendChild(el);
        return el;
      })();

    const ns = "http://www.w3.org/2000/svg";
    const guide = document.createElementNS(ns, "line");
    guide.setAttribute("y1", pad.top);
    guide.setAttribute("y2", pad.top + plotH);
    guide.setAttribute("stroke", "#475569");
    guide.setAttribute("stroke-width", "1");
    guide.setAttribute("stroke-dasharray", "3 3");
    guide.style.display = "none";
    svg.appendChild(guide);

    const overlay = document.createElementNS(ns, "rect");
    overlay.setAttribute("x", pad.left);
    overlay.setAttribute("y", pad.top);
    overlay.setAttribute("width", plotW);
    overlay.setAttribute("height", plotH);
    overlay.setAttribute("fill", "transparent");
    overlay.style.cursor = "crosshair";
    svg.appendChild(overlay);

    overlay.addEventListener("mousemove", (evt) => {
      const rect = svg.getBoundingClientRect();
      const scaleX = svg.viewBox.baseVal.width / Math.max(1, rect.width);
      const svgX = (evt.clientX - rect.left) * scaleX;
      const clampedX = Math.max(pad.left, Math.min(pad.left + plotW, svgX));
      const valX = xMin + ((clampedX - pad.left) / plotW) * (xMax - xMin);

      guide.setAttribute("x1", clampedX);
      guide.setAttribute("x2", clampedX);
      guide.style.display = "block";

      tip.innerHTML = formatHtml(valX);
      tip.style.opacity = "1";

      const containerRect = container.getBoundingClientRect();
      let left = evt.clientX - containerRect.left + 14;
      if (left + 190 > containerRect.width) left = evt.clientX - containerRect.left - 195;
      const top = Math.max(8, evt.clientY - containerRect.top - 36);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    });

    overlay.addEventListener("mouseleave", () => {
      guide.style.display = "none";
      tip.style.opacity = "0";
    });
  }

  // 1. Module 1: Error Sequence & Outlier Plot
  function renderErrorScatterChart(container, analysis, unit) {
    if (!container) return;
    container.innerHTML = "";
    const rows = analysis.readingRows;
    if (!rows.length) {
      container.innerHTML = '<div style="padding:24px;color:#64748b;text-align:center;">Enter numeric readings to view the error plot.</div>';
      return;
    }

    const W = 740;
    const H = 260;
    const pad = { top: 20, right: 24, bottom: 38, left: 62 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const errs = rows.map((r) => r.error);
    const maxAbs = Math.max(
      analysis.input.limitA * 1.2,
      analysis.input.toleranceT * 1.15,
      ...errs.map((e) => Math.abs(e)),
      1e-6
    );
    const yMin = -maxAbs * 1.1;
    const yMax = maxAbs * 1.1;

    const xScale = (idx) =>
      rows.length === 1
        ? pad.left + plotW / 2
        : pad.left + (idx / (rows.length - 1)) * plotW;
    const yScale = (v) => pad.top + ((yMax - v) / (yMax - yMin)) * plotH;

    const yTicks = niceTicks(yMin, yMax, 5);
    const tolT = analysis.input.toleranceT;
    const limA = analysis.input.limitA;

    const gridLines = yTicks
      .map((t) => {
        const y = yScale(t);
        return `
          <line x1="${pad.left}" y1="${y}" x2="${pad.left + plotW}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
          <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748b" font-family="monospace">${fmtNum(t, 3)}</text>
        `;
      })
      .join("");

    // Tolerance band [-T, +T]
    const yTolTop = Math.max(pad.top, yScale(tolT));
    const yTolBot = Math.min(pad.top + plotH, yScale(-tolT));

    const pointsSvg = rows
      .map((r, i) => {
        const cx = xScale(i);
        const cy = yScale(r.error);
        let fill = "#0284c7";
        let stroke = "#ffffff";
        let radius = 5;
        if (r.excluded) {
          fill = "#cbd5e1";
          stroke = "#64748b";
        } else if (r.isOutlier) {
          fill = "#dc2626";
          stroke = "#ffffff";
          radius = 6.5;
        }
        return `
          <g class="scatter-pt" data-idx="${i}">
            ${r.isOutlier && !r.excluded ? `<circle cx="${cx}" cy="${cy}" r="10" fill="none" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="2 2"/>` : ""}
            <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
            <text x="${cx}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#64748b">${r.index}</text>
          </g>
        `;
      })
      .join("");

    const svgStr = `
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
        <rect x="${pad.left}" y="${yTolTop}" width="${plotW}" height="${Math.max(0, yTolBot - yTolTop)}" fill="#ecfdf5" opacity="0.7"/>
        ${gridLines}
        <line x1="${pad.left}" y1="${yScale(0)}" x2="${pad.left + plotW}" y2="${yScale(0)}" stroke="#0f172a" stroke-width="1.2"/>
        <!-- Limits ±a -->
        <line x1="${pad.left}" y1="${yScale(limA)}" x2="${pad.left + plotW}" y2="${yScale(limA)}" stroke="#ea580c" stroke-width="1.4" stroke-dasharray="5 4"/>
        <line x1="${pad.left}" y1="${yScale(-limA)}" x2="${pad.left + plotW}" y2="${yScale(-limA)}" stroke="#ea580c" stroke-width="1.4" stroke-dasharray="5 4"/>
        <text x="${pad.left + plotW - 4}" y="${yScale(limA) - 4}" text-anchor="end" font-size="10" font-weight="700" fill="#ea580c">+a (${fmtNum(limA, 3)})</text>
        <!-- Tolerance ±T -->
        <line x1="${pad.left}" y1="${yScale(tolT)}" x2="${pad.left + plotW}" y2="${yScale(tolT)}" stroke="#059669" stroke-width="1.4" stroke-dasharray="3 3"/>
        <line x1="${pad.left}" y1="${yScale(-tolT)}" x2="${pad.left + plotW}" y2="${yScale(-tolT)}" stroke="#059669" stroke-width="1.4" stroke-dasharray="3 3"/>
        <text x="${pad.left + 6}" y="${yScale(tolT) - 4}" text-anchor="start" font-size="10" font-weight="700" fill="#059669">+T (±${fmtNum(tolT, 3)} ${unit})</text>
        <!-- Axes -->
        <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
        <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${pad.left + plotW}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
        ${pointsSvg}
        <text x="${pad.left + plotW / 2}" y="${H - 1}" text-anchor="middle" font-size="10.5" fill="#475569" font-weight="600">Reading # (i)</text>
        <text x="14" y="${pad.top + plotH / 2}" text-anchor="middle" font-size="10.5" fill="#475569" font-weight="600" transform="rotate(-90 14 ${pad.top + plotH / 2})">Error eᵢ (${unit})</text>
      </svg>
    `;
    container.innerHTML = svgStr;
  }

  // 2. Module 2: Dual-Distribution PDF Comparison Chart
  function renderPdfComparisonChart(container, analysis, opts, unit) {
    if (!container) return;
    container.innerHTML = "";

    const errors = analysis.stats.sortedErrors;
    if (!errors.length) {
      container.innerHTML = '<div style="padding:32px;color:#64748b;text-align:center;">No active error values to plot.</div>';
      return;
    }

    const W = 780;
    const H = 330;
    const pad = { top: 24, right: 24, bottom: 44, left: 58 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const meanN = analysis.normal.mean;
    const stdN = Math.max(analysis.normal.std, analysis.input.limitA * 0.1, 1e-6);
    const limA = analysis.input.limitA;
    const tolT = analysis.input.toleranceT;
    const fitA = analysis.uniform.fitA;
    const fitB = analysis.uniform.fitB;

    const xMin = Math.min(
      -limA * 1.35,
      -tolT * 1.2,
      fitA * 1.15,
      meanN - 3.4 * stdN,
      errors[0]
    );
    const xMax = Math.max(
      limA * 1.35,
      tolT * 1.2,
      fitB * 1.15,
      meanN + 3.4 * stdN,
      errors[errors.length - 1]
    );

    // Histogram bins for empirical errors
    const binCount = Math.min(14, Math.max(5, Math.round(Math.sqrt(errors.length) * 1.5)));
    const hMin = Math.min(errors[0], -limA);
    const hMax = Math.max(errors[errors.length - 1], limA);
    const binW = Math.max((hMax - hMin) / binCount, 1e-6);
    const histBins = Array.from({ length: binCount }, (_, i) => ({
      x0: hMin + i * binW,
      x1: hMin + (i + 1) * binW,
      count: 0,
      density: 0
    }));
    for (const e of errors) {
      const idx = Math.min(binCount - 1, Math.max(0, Math.floor((e - hMin) / binW)));
      histBins[idx].count++;
    }
    for (const b of histBins) {
      b.density = b.count / (errors.length * binW);
    }

    const peakNormal = M.normalPdf(meanN, meanN, stdN);
    const peakUnifBound = 1 / (2 * limA);
    const peakUnifFit = 1 / Math.max(fitB - fitA, 1e-9);
    const peakHist = opts.showHist ? Math.max(...histBins.map((b) => b.density), 0) : 0;

    const yMax =
      Math.max(
        opts.showNormal ? peakNormal : 0,
        opts.showUniformBound ? peakUnifBound : 0,
        opts.showUniformFit ? peakUnifFit : 0,
        peakHist,
        1e-6
      ) * 1.18;

    const xScale = (x) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
    const yScale = (y) => pad.top + ((yMax - y) / yMax) * plotH;

    const xTicks = niceTicks(xMin, xMax, 7);
    const yTicks = niceTicks(0, yMax, 5);

    const gridSvg = [
      ...yTicks.map((t) => {
        const y = yScale(t);
        return `<line x1="${pad.left}" y1="${y}" x2="${pad.left + plotW}" y2="${y}" stroke="#e2e8f0"/>
                <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748b" font-family="monospace">${t.toFixed(1)}</text>`;
      }),
      ...xTicks.map((t) => {
        const x = xScale(t);
        return `<line x1="${x}" y1="${pad.top}" x2="${x}" y2="${pad.top + plotH}" stroke="#f1f5f9"/>
                <text x="${x}" y="${pad.top + plotH + 16}" text-anchor="middle" font-size="10.5" fill="#64748b" font-family="monospace">${fmtNum(t, 3)}</text>`;
      })
    ].join("");

    // Tolerance shaded band [-T, +T]
    const tolLeft = Math.max(pad.left, xScale(-tolT));
    const tolRight = Math.min(pad.left + plotW, xScale(tolT));
    const tolBandSvg = opts.showTolerance
      ? `<rect x="${tolLeft}" y="${pad.top}" width="${Math.max(0, tolRight - tolLeft)}" height="${plotH}" fill="#059669" opacity="0.08"/>
         <line x1="${tolLeft}" y1="${pad.top}" x2="${tolLeft}" y2="${pad.top + plotH}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4 3"/>
         <line x1="${tolRight}" y1="${pad.top}" x2="${tolRight}" y2="${pad.top + plotH}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4 3"/>
         <text x="${tolRight - 4}" y="${pad.top + 14}" text-anchor="end" font-size="10" font-weight="700" fill="#059669">Tolerance ±${fmtNum(tolT, 3)}</text>`
      : "";

    // Empirical Histogram
    const histSvg = opts.showHist
      ? histBins
          .map((b) => {
            const x0 = xScale(b.x0);
            const x1 = xScale(b.x1);
            const yTop = yScale(b.density);
            const h = pad.top + plotH - yTop;
            return `<rect x="${x0}" y="${yTop}" width="${Math.max(1, x1 - x0 - 1)}" height="${Math.max(0, h)}" fill="#94a3b8" opacity="0.30" stroke="#64748b" stroke-width="0.7"/>`;
          })
          .join("")
      : "";

    // Instrument Bound Uniform [-a, +a]
    let unifBoundSvg = "";
    if (opts.showUniformBound) {
      const ux0 = xScale(-limA);
      const ux1 = xScale(limA);
      const uy = yScale(peakUnifBound);
      const base = yScale(0);
      unifBoundSvg = `
        <rect x="${ux0}" y="${uy}" width="${Math.max(0, ux1 - ux0)}" height="${base - uy}" fill="#f59e0b" opacity="0.14"/>
        <polyline points="${ux0},${base} ${ux0},${uy} ${ux1},${uy} ${ux1},${base}" fill="none" stroke="#ea580c" stroke-width="2.6"/>
      `;
    }

    // Data-Fitted Uniform [fitA, fitB]
    let unifFitSvg = "";
    if (opts.showUniformFit) {
      const fx0 = xScale(fitA);
      const fx1 = xScale(fitB);
      const fy = yScale(peakUnifFit);
      const base = yScale(0);
      unifFitSvg = `
        <polyline points="${fx0},${base} ${fx0},${fy} ${fx1},${fy} ${fx1},${base}" fill="none" stroke="#d97706" stroke-width="2" stroke-dasharray="6 3"/>
      `;
    }

    // Normal PDF Curve
    let normalSvg = "";
    if (opts.showNormal) {
      const samples = 140;
      const pts = [];
      const areaPts = [`${xScale(xMin)},${yScale(0)}`];
      for (let i = 0; i <= samples; i++) {
        const xv = xMin + (i / samples) * (xMax - xMin);
        const yv = M.normalPdf(xv, meanN, stdN);
        const px = xScale(xv).toFixed(1);
        const py = yScale(yv).toFixed(1);
        pts.push(`${px},${py}`);
        areaPts.push(`${px},${py}`);
      }
      areaPts.push(`${xScale(xMax)},${yScale(0)}`);
      normalSvg = `
        <polygon points="${areaPts.join(" ")}" fill="#38bdf8" opacity="0.14"/>
        <polyline points="${pts.join(" ")}" fill="none" stroke="#0284c7" stroke-width="2.8"/>
      `;
    }

    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `
      ${tolBandSvg}
      ${gridSvg}
      ${histSvg}
      ${unifBoundSvg}
      ${unifFitSvg}
      ${normalSvg}
      <line x1="${xScale(0)}" y1="${pad.top}" x2="${xScale(0)}" y2="${pad.top + plotH}" stroke="#0f172a" stroke-width="1" stroke-dasharray="2 3"/>
      <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
      <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${pad.left + plotW}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
      <text x="${pad.left + plotW / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#475569" font-weight="600">Measurement Error e (${unit})</text>
      <text x="14" y="${pad.top + plotH / 2}" text-anchor="middle" font-size="11" fill="#475569" font-weight="600" transform="rotate(-90 14 ${pad.top + plotH / 2})">Probability Density f(e)</text>
    `;
    container.appendChild(svg);

    attachHoverOverlay(container, svg, pad, plotW, plotH, xMin, xMax, (vx) => {
      const fN = M.normalPdf(vx, meanN, stdN);
      const fUb = M.uniformPdf(vx, -limA, limA);
      const fUf = M.uniformPdf(vx, fitA, fitB);
      return `
        <div><strong>e = ${fmtNum(vx, 4)} ${unit}</strong></div>
        <div style="color:#7dd3fc;">Normal PDF: ${fN.toFixed(3)}</div>
        <div style="color:#fdba74;">Uniform (±a): ${fUb.toFixed(3)}</div>
        <div style="color:#fde68a;">Uniform (fit): ${fUf.toFixed(3)}</div>
      `;
    });
  }

  // 3. Module 2: Monte Carlo Combined Error Simulation Histogram
  function renderMonteCarloChart(container, analysis, unit) {
    if (!container) return;
    container.innerHTML = "";
    const mc = analysis.monteCarlo;
    if (!mc || !mc.bins.length) return;

    const W = 780;
    const H = 260;
    const pad = { top: 22, right: 24, bottom: 40, left: 58 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const tolT = analysis.input.toleranceT;
    const xMin = Math.min(mc.minV, -tolT * 1.15);
    const xMax = Math.max(mc.maxV, tolT * 1.15);

    const uc = Math.max(analysis.combined.uc, 1e-6);
    const peakComb = M.normalPdf(analysis.normal.mean, analysis.normal.mean, uc);
    const peakBin = Math.max(...mc.bins.map((b) => b.density), 0);
    const yMax = Math.max(peakBin, peakComb, 1e-6) * 1.18;

    const xScale = (x) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
    const yScale = (y) => pad.top + ((yMax - y) / yMax) * plotH;

    const xTicks = niceTicks(xMin, xMax, 7);
    const yTicks = niceTicks(0, yMax, 4);

    const gridSvg = [
      ...yTicks.map((t) => {
        const y = yScale(t);
        return `<line x1="${pad.left}" y1="${y}" x2="${pad.left + plotW}" y2="${y}" stroke="#e2e8f0"/>
                <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b" font-family="monospace">${t.toFixed(1)}</text>`;
      }),
      ...xTicks.map((t) => {
        const x = xScale(t);
        return `<text x="${x}" y="${pad.top + plotH + 15}" text-anchor="middle" font-size="10" fill="#64748b" font-family="monospace">${fmtNum(t, 3)}</text>`;
      })
    ].join("");

    const barsSvg = mc.bins
      .map((b) => {
        const x0 = xScale(b.x0);
        const x1 = xScale(b.x1);
        const yTop = yScale(b.density);
        const inTol = Math.abs(b.mid) <= tolT;
        return `<rect x="${x0}" y="${yTop}" width="${Math.max(1, x1 - x0 - 1)}" height="${Math.max(0, pad.top + plotH - yTop)}" fill="${inTol ? "#0284c7" : "#dc2626"}" opacity="0.45" stroke="#ffffff" stroke-width="0.6"/>`;
      })
      .join("");

    // Analytical combined Normal curve overlay
    const pts = [];
    for (let i = 0; i <= 100; i++) {
      const xv = xMin + (i / 100) * (xMax - xMin);
      const yv = M.normalPdf(xv, analysis.normal.mean, uc);
      pts.push(`${xScale(xv).toFixed(1)},${yScale(yv).toFixed(1)}`);
    }

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `
      ${gridSvg}
      ${barsSvg}
      <polyline points="${pts.join(" ")}" fill="none" stroke="#0f172a" stroke-width="2" stroke-dasharray="5 3"/>
      <line x1="${xScale(-tolT)}" y1="${pad.top}" x2="${xScale(-tolT)}" y2="${pad.top + plotH}" stroke="#059669" stroke-width="1.6"/>
      <line x1="${xScale(tolT)}" y1="${pad.top}" x2="${xScale(tolT)}" y2="${pad.top + plotH}" stroke="#059669" stroke-width="1.6"/>
      <text x="${xScale(tolT) - 4}" y="${pad.top + 13}" text-anchor="end" font-size="10" font-weight="700" fill="#059669">+T</text>
      <text x="${xScale(-tolT) + 4}" y="${pad.top + 13}" text-anchor="start" font-size="10" font-weight="700" fill="#059669">-T</text>
      <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
      <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${pad.left + plotW}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
      <text x="${pad.left + plotW / 2}" y="${H - 5}" text-anchor="middle" font-size="10.5" fill="#475569" font-weight="600">Simulated Combined Error (${mc.trials.toLocaleString()} runs, ${unit})</text>
    `;
    container.appendChild(svg);
  }

  // 4. Module 3: Empirical CDF vs Uniform CDF vs Normal CDF (K-S Fit Chart)
  function renderCdfComparisonChart(container, analysis, unit) {
    if (!container) return;
    container.innerHTML = "";

    const sorted = analysis.stats.sortedErrors;
    if (!sorted.length) return;

    const W = 780;
    const H = 310;
    const pad = { top: 22, right: 24, bottom: 42, left: 56 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const meanN = analysis.normal.mean;
    const stdN = Math.max(analysis.normal.std, analysis.input.limitA / Math.sqrt(3), 1e-6);
    const fitA = analysis.uniform.fitA;
    const fitB = analysis.uniform.fitB;

    const xMin = Math.min(sorted[0], fitA, meanN - 2.8 * stdN);
    const xMax = Math.max(sorted[sorted.length - 1], fitB, meanN + 2.8 * stdN);

    const xScale = (x) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
    const yScale = (y) => pad.top + (1 - y) * plotH;

    const xTicks = niceTicks(xMin, xMax, 7);
    const yTicks = [0, 0.25, 0.5, 0.75, 1];

    const gridSvg = [
      ...yTicks.map((t) => {
        const y = yScale(t);
        return `<line x1="${pad.left}" y1="${y}" x2="${pad.left + plotW}" y2="${y}" stroke="#e2e8f0"/>
                <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748b" font-family="monospace">${t.toFixed(2)}</text>`;
      }),
      ...xTicks.map((t) => {
        const x = xScale(t);
        return `<line x1="${x}" y1="${pad.top}" x2="${x}" y2="${pad.top + plotH}" stroke="#f1f5f9"/>
                <text x="${x}" y="${pad.top + plotH + 16}" text-anchor="middle" font-size="10.5" fill="#64748b" font-family="monospace">${fmtNum(t, 3)}</text>`;
      })
    ].join("");

    // Empirical CDF Step Path
    const n = sorted.length;
    const empPts = [`${xScale(xMin).toFixed(1)},${yScale(0).toFixed(1)}`];
    for (let i = 0; i < n; i++) {
      const x = xScale(sorted[i]).toFixed(1);
      empPts.push(`${x},${yScale(i / n).toFixed(1)}`);
      empPts.push(`${x},${yScale((i + 1) / n).toFixed(1)}`);
    }
    empPts.push(`${xScale(xMax).toFixed(1)},${yScale(1).toFixed(1)}`);

    // Normal CDF Curve
    const normPts = [];
    const unifPts = [];
    for (let i = 0; i <= 120; i++) {
      const xv = xMin + (i / 120) * (xMax - xMin);
      normPts.push(`${xScale(xv).toFixed(1)},${yScale(M.normalCdf(xv, meanN, stdN)).toFixed(1)}`);
      unifPts.push(`${xScale(xv).toFixed(1)},${yScale(M.uniformCdf(xv, fitA, fitB)).toFixed(1)}`);
    }

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `
      ${gridSvg}
      <polyline points="${unifPts.join(" ")}" fill="none" stroke="#ea580c" stroke-width="2.4"/>
      <polyline points="${normPts.join(" ")}" fill="none" stroke="#0284c7" stroke-width="2.4"/>
      <polyline points="${empPts.join(" ")}" fill="none" stroke="#0f172a" stroke-width="2"/>
      <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
      <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${pad.left + plotW}" y2="${pad.top + plotH}" stroke="#94a3b8"/>
      <text x="${pad.left + plotW / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#475569" font-weight="600">Error e (${unit}) — Empirical vs Uniform vs Normal CDF</text>
      <text x="14" y="${pad.top + plotH / 2}" text-anchor="middle" font-size="11" fill="#475569" font-weight="600" transform="rotate(-90 14 ${pad.top + plotH / 2})">Cumulative Probability F(e)</text>
    `;
    container.appendChild(svg);

    attachHoverOverlay(container, svg, pad, plotW, plotH, xMin, xMax, (vx) => {
      const fN = M.normalCdf(vx, meanN, stdN);
      const fU = M.uniformCdf(vx, fitA, fitB);
      const emp = sorted.filter((v) => v <= vx).length / n;
      return `
        <div><strong>e = ${fmtNum(vx, 4)} ${unit}</strong></div>
        <div>Empirical Sₙ(e): ${(emp * 100).toFixed(1)}%</div>
        <div style="color:#fdba74;">Uniform CDF: ${(fU * 100).toFixed(1)}%</div>
        <div style="color:#7dd3fc;">Normal CDF: ${(fN * 100).toFixed(1)}%</div>
      `;
    });
  }

  global.ErrorLabCharts = {
    renderErrorScatterChart,
    renderPdfComparisonChart,
    renderMonteCarloChart,
    renderCdfComparisonChart
  };
})(window);
