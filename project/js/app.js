/* ==========================================================================
   Application Controller — 3-Page Measurement Error Analyzer
   Page 1: Analyzer | Page 2: Formulas & Calculations | Page 3: Project Info
   ========================================================================== */
(function (global) {
  "use strict";

  const PRESETS = global.ErrorLabPresets;
  const M = global.ErrorLabMath;
  const Charts = global.ErrorLabCharts;

  const state = {
    presetId: "caliper",
    activeView: "analyzer",
    activeChart: "pdf",
    readingsText: "",
    excludedIndices: new Set(),
    referenceValue: 25.0,
    limitA: 0.05,
    toleranceT: 0.1,
    unit: "mm",
    lastAnalysis: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function fmt(v, d = 4) {
    return Number.isFinite(v) ? v.toFixed(d) : "—";
  }

  function pct(v, d = 1) {
    return Number.isFinite(v) ? (v * 100).toFixed(d) + "%" : "—";
  }

  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll(".tab-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.view === viewName)
    );
    document.querySelectorAll(".view-panel").forEach((p) =>
      p.classList.toggle("active", p.id === `view-${viewName}`)
    );
  }

  function populatePresets() {
    const sel = $("presetSelect");
    sel.innerHTML = "";
    Object.values(PRESETS).forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      sel.appendChild(opt);
    });
  }

  function loadPreset(id) {
    const p = PRESETS[id] || PRESETS.caliper;
    state.presetId = p.id;
    state.readingsText = p.readings.join(", ");
    state.excludedIndices = new Set();
    state.referenceValue = p.referenceValue;
    state.limitA = p.limitA;
    state.toleranceT = p.toleranceT;
    state.unit = p.unit;

    $("presetSelect").value = p.id;
    $("presetHint").textContent = p.badge;
    $("readingsInput").value = state.readingsText;
    $("refValueInput").value = state.referenceValue;
    $("limitAInput").value = state.limitA;
    $("toleranceTInput").value = state.toleranceT;
    $("unitInput").value = state.unit;

    recompute();
  }

  function recompute() {
    const parsed = M.parseReadingsText(state.readingsText);
    const a = M.analyzeSystem({
      readings: parsed.values,
      excludedIndices: state.excludedIndices,
      referenceMode: "manual",
      referenceValue: state.referenceValue,
      limitA: state.limitA,
      toleranceT: state.toleranceT,
      coverageK: 2,
      mcTrials: 10000,
      mcSeed: 42
    });
    state.lastAnalysis = a;

    $("parseStatus").textContent =
      parsed.invalidTokens.length > 0
        ? `${a.input.activeCount} active readings (${parsed.invalidTokens.length} invalid ignored)`
        : `${a.input.activeCount} readings (n = ${a.input.activeCount}) • Mean x̄ = ${fmt(a.stats.meanX, 3)} ${state.unit}`;

    const outlierBox = $("outlierActionBox");
    if (a.input.outlierCount > 0) {
      outlierBox.style.display = "block";
      $("outlierAlertText").textContent = `${a.input.outlierCount} unusual reading(s) detected (${a.input.excludedCount} removed).`;
    } else {
      outlierBox.style.display = "none";
    }

    renderResultBanner(a);
    renderChart(a);
    renderModelComparison(a);
    renderFormulaPage(a);
  }

  function renderResultBanner(a) {
    const u = state.unit;
    const banner = $("verdictBanner");
    banner.className = `result-hero ${a.verdict.status.toLowerCase()}`;
    $("verdictPill").textContent = a.verdict.status;

    const passChance = pct(a.monteCarlo.pWithinT_combined, 1);
    if (a.verdict.status === "PASS") {
      $("verdictTitle").textContent = `Safe — Within ±${a.input.toleranceT} ${u} Tolerance`;
    } else if (a.verdict.status === "MARGINAL") {
      $("verdictTitle").textContent = `Borderline — Close to ±${a.input.toleranceT} ${u} Limit`;
    } else {
      $("verdictTitle").textContent = `Fails — Exceeds ±${a.input.toleranceT} ${u} Tolerance`;
    }

    $("verdictDesc").textContent =
      `Estimated pass chance: ${passChance} • Recommended model: ${a.goodnessOfFit.recommendedModel}`;
    $("verdictReported").textContent =
      `${fmt(a.stats.meanX, 2)} ± ${fmt(a.combined.expandedU, 3)} ${u}`;
  }

  function renderChart(a) {
    const u = state.unit;
    const container = $("mainChartContainer");
    const legend = $("chartLegend");

    document.querySelectorAll(".chart-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.chart === state.activeChart);
    });

    if (state.activeChart === "pdf") {
      legend.innerHTML = `
        <span class="legend-item"><span class="dot" style="background:#ea580c;"></span> Uniform (Device Limit ±a)</span>
        <span class="legend-item"><span class="dot" style="background:#0284c7;"></span> Normal (Random Scatter)</span>
        <span class="legend-item"><span class="dot" style="background:#059669;"></span> Allowed Tolerance (±T)</span>
        <span class="legend-item"><span class="dot" style="background:#94a3b8;"></span> Your Data</span>
      `;
      Charts.renderPdfComparisonChart(
        container,
        a,
        {
          showHist: true,
          showUniformBound: true,
          showUniformFit: false,
          showNormal: true,
          showTolerance: true
        },
        u
      );
    } else if (state.activeChart === "scatter") {
      legend.innerHTML = `
        <span class="legend-item"><span class="dot" style="background:#0284c7;"></span> Normal Reading</span>
        <span class="legend-item"><span class="dot" style="background:#dc2626;"></span> Outlier</span>
        <span class="legend-item"><span class="dot" style="background:#ea580c;"></span> Limit ±a</span>
        <span class="legend-item"><span class="dot" style="background:#059669;"></span> Tolerance ±T</span>
      `;
      Charts.renderErrorScatterChart(container, a, u);
    } else {
      legend.innerHTML = `
        <span class="legend-item"><span class="dot" style="background:#0f172a;"></span> Actual Data</span>
        <span class="legend-item"><span class="dot" style="background:#ea580c;"></span> Uniform Fit</span>
        <span class="legend-item"><span class="dot" style="background:#0284c7;"></span> Normal Fit</span>
      `;
      Charts.renderCdfComparisonChart(container, a, u);
    }
  }

  function renderModelComparison(a) {
    const u = state.unit;
    const rec = a.goodnessOfFit.recommendedModel;

    $("tagUniformBest").style.display = rec === "Uniform" ? "inline-block" : "none";
    $("tagNormalBest").style.display = rec === "Normal" ? "inline-block" : "none";

    $("uSpread").textContent = `${fmt(a.uniform.uB, 4)} ${u}`;
    $("uPass").textContent = pct(a.uniform.pWithinT_bound, 1);

    $("nSpread").textContent = `${fmt(a.normal.std, 4)} ${u}`;
    $("nPass").textContent = pct(a.normal.pWithinT, 1);

    const pctU = (a.combined.varShareUniform * 100).toFixed(1);
    const pctN = (a.combined.varShareNormal * 100).toFixed(1);
    $("barLabelU").textContent = `Uniform (Device Limit): ${pctU}%`;
    $("barLabelN").textContent = `Normal (Random Scatter): ${pctN}%`;
    $("barFillU").style.width = `${pctU}%`;
    $("barFillU").textContent = Number(pctU) >= 15 ? `${pctU}%` : "";
    $("barFillN").style.width = `${pctN}%`;
    $("barFillN").textContent = Number(pctN) >= 15 ? `${pctN}%` : "";

    $("whyText").textContent =
      Number(pctU) >= 65
        ? `Most of the measurement error (${pctU}%) comes from the instrument's ±${a.input.limitA} ${u} limit.`
        : Number(pctN) >= 65
        ? `Most of the measurement error (${pctN}%) comes from random scatter across repeated readings.`
        : `Both the device limit (${pctU}%) and random scatter (${pctN}%) contribute noticeably.`;
  }

  function renderFormulaPage(a) {
    const u = state.unit;
    const presetName = (PRESETS[state.presetId] || PRESETS.caliper).name;
    $("formulaDatasetLabel").textContent = `Live values for: ${presetName}`;

    // 1. Symbol Keys Legend
    const keys = [
      { sym: "n", cls: "", name: "Number of Samples", val: `Current: ${a.input.activeCount}` },
      { sym: "x̄", cls: "n", name: "Mean Value (Average)", val: `Current: ${fmt(a.stats.meanX, 4)} ${u}` },
      { sym: "μ", cls: "", name: "True / Target Value", val: `Current: ${fmt(a.input.effectiveRef, 4)} ${u}` },
      { sym: "eᵢ", cls: "", name: "Error of Reading i", val: "Formula: xᵢ − μ" },
      { sym: "ē", cls: "n", name: "Mean Error", val: `Current: ${fmt(a.stats.meanE, 4)} ${u}` },
      { sym: "s", cls: "n", name: "Sample Std Deviation", val: `Current: ${fmt(a.stats.stdE, 4)} ${u}` },
      { sym: "±a", cls: "u", name: "Instrument Limit", val: `Current: ±${fmt(a.input.limitA, 4)} ${u}` },
      { sym: "±T", cls: "g", name: "Allowed Tolerance", val: `Current: ±${fmt(a.input.toleranceT, 4)} ${u}` },
      { sym: "u_B", cls: "u", name: "Uniform Uncertainty", val: `Current: ${fmt(a.combined.uB, 4)} ${u}` },
      { sym: "u_A", cls: "n", name: "Normal Uncertainty", val: `Current: ${fmt(a.combined.uA, 4)} ${u}` },
      { sym: "u_c", cls: "", name: "Combined Uncertainty", val: `Current: ${fmt(a.combined.uc, 4)} ${u}` },
      { sym: "U", cls: "g", name: "Expanded Uncertainty (k=2)", val: `Current: ±${fmt(a.combined.expandedU, 4)} ${u}` }
    ];

    $("symbolKeyGrid").innerHTML = keys
      .map(
        (k) => `
        <div class="key-item">
          <div class="key-sym ${k.cls}">${k.sym}</div>
          <div class="key-desc">
            <strong>${k.name}</strong>
            <span>${k.val}</span>
          </div>
        </div>
      `
      )
      .join("");

    // 2. Basic Stats Steps
    const activeRows = a.readingRows.filter((r) => !r.excluded);
    const sumX = activeRows.reduce((s, r) => s + r.value, 0);
    const sumSqDiff = activeRows.reduce((s, r) => s + (r.error - a.stats.meanE) ** 2, 0);
    const nVal = a.input.activeCount;

    $("basicCalcSteps").innerHTML = `
      <div class="calc-step">
        <div class="calc-step-label">1. Number of Samples (n)</div>
        <div class="calc-step-math">Count of active readings included in analysis</div>
        <div class="calc-step-result">n = ${nVal} samples</div>
      </div>
      <div class="calc-step">
        <div class="calc-step-label">2. Sample Mean Value (x̄) — Average of all readings</div>
        <div class="calc-step-math">x̄ = (Σ xᵢ) / n = ${fmt(sumX, 4)} / ${Math.max(1, nVal)}</div>
        <div class="calc-step-result">x̄ = ${fmt(a.stats.meanX, 4)} ${u} &nbsp;|&nbsp; Mean Error ē = x̄ − μ = ${fmt(a.stats.meanE, 4)} ${u}</div>
      </div>
      <div class="calc-step">
        <div class="calc-step-label">3. Sample Standard Deviation (s) — Spread of random scatter</div>
        <div class="calc-step-math">s = √[ Σ(eᵢ − ē)² / (n − 1) ] = √[ ${fmt(sumSqDiff, 6)} / ${Math.max(1, nVal - 1)} ]</div>
        <div class="calc-step-result">s = ${fmt(a.stats.stdE, 4)} ${u} &nbsp;|&nbsp; Variance s² = ${fmt(a.stats.varianceE, 6)} ${u}²</div>
      </div>
    `;

    // 3. Uniform Formula Steps
    const ratioTA = Math.min(1, a.input.toleranceT / a.input.limitA);
    $("uniformCalcSteps").innerHTML = `
      <div class="calc-step uniform">
        <div class="calc-step-label">1. Instrument Bounds [−a, +a]</div>
        <div class="calc-step-math">Interval = [−${fmt(a.input.limitA, 4)}, +${fmt(a.input.limitA, 4)}] ${u}</div>
        <div class="calc-step-result">Width (b − a) = ${fmt(2 * a.input.limitA, 4)} ${u}</div>
      </div>
      <div class="calc-step uniform">
        <div class="calc-step-label">2. Uniform Standard Deviation (u_B)</div>
        <div class="calc-step-math">u_B = a / √3 = (b − a) / √12 = ${fmt(a.input.limitA, 4)} / 1.7321</div>
        <div class="calc-step-result">u_B = ${fmt(a.combined.uB, 4)} ${u}</div>
      </div>
      <div class="calc-step uniform">
        <div class="calc-step-label">3. Data-Fitted Uniform Interval (Method of Moments)</div>
        <div class="calc-step-math">[ē − √3·s, ē + √3·s] = [${fmt(a.uniform.fitA, 4)}, ${fmt(a.uniform.fitB, 4)}] ${u}</div>
        <div class="calc-step-result">Fit Std Dev = ${fmt(a.uniform.fitStd, 4)} ${u}</div>
      </div>
      <div class="calc-step uniform">
        <div class="calc-step-label">4. Uniform Pass Probability P(|e| ≤ T)</div>
        <div class="calc-step-math">P = min(1, T / a) = min(1, ${fmt(a.input.toleranceT, 4)} / ${fmt(a.input.limitA, 4)}) = ${fmt(ratioTA, 4)}</div>
        <div class="calc-step-result">P(within ±T) = ${pct(a.uniform.pWithinT_bound, 2)}</div>
      </div>
    `;

    // 4. Normal Formula Steps
    const zUpper = a.normal.std > 1e-12 ? (a.input.toleranceT - a.normal.mean) / a.normal.std : 0;
    const zLower = a.normal.std > 1e-12 ? (-a.input.toleranceT - a.normal.mean) / a.normal.std : 0;
    $("normalCalcSteps").innerHTML = `
      <div class="calc-step normal">
        <div class="calc-step-label">1. Normal Parameters (Mean ē &amp; Std Dev s)</div>
        <div class="calc-step-math">μ̂ = ē = ${fmt(a.normal.mean, 4)} ${u}, &nbsp; σ̂ = s = ${fmt(a.normal.std, 4)} ${u}</div>
        <div class="calc-step-result">95.45% range (±2s) = [${fmt(a.normal.mean - 2 * a.normal.std, 4)}, ${fmt(a.normal.mean + 2 * a.normal.std, 4)}] ${u}</div>
      </div>
      <div class="calc-step normal">
        <div class="calc-step-label">2. Normal Standard Uncertainty (u_A)</div>
        <div class="calc-step-math">u_A = s / √n = ${fmt(a.normal.std, 4)} / √${Math.max(1, nVal)}</div>
        <div class="calc-step-result">u_A = ${fmt(a.combined.uA, 4)} ${u}</div>
      </div>
      <div class="calc-step normal">
        <div class="calc-step-label">3. Normal Z-Scores for Tolerance ±T</div>
        <div class="calc-step-math">z₁ = (−T − ē)/s = ${fmt(zLower, 2)}, &nbsp; z₂ = (+T − ē)/s = ${fmt(zUpper, 2)}</div>
        <div class="calc-step-result">P = Φ(z₂) − Φ(z₁)</div>
      </div>
      <div class="calc-step normal">
        <div class="calc-step-label">4. Normal Pass Probability P(|e| ≤ T)</div>
        <div class="calc-step-math">Area under bell curve between −${fmt(a.input.toleranceT, 4)} and +${fmt(a.input.toleranceT, 4)}</div>
        <div class="calc-step-result">P(within ±T) = ${pct(a.normal.pWithinT, 2)}</div>
      </div>
    `;

    // 5. Combined Uncertainty & Final Verdict Steps
    const shareU = (a.combined.varShareUniform * 100).toFixed(1);
    const shareN = (a.combined.varShareNormal * 100).toFixed(1);
    $("combinedCalcSteps").innerHTML = `
      <div class="row-2" style="gap:12px;">
        <div class="calc-step">
          <div class="calc-step-label">1. Combined Standard Uncertainty (u_c)</div>
          <div class="calc-step-math">u_c = √(u_A² + u_B²) = √(${fmt(a.combined.uA, 4)}² + ${fmt(a.combined.uB, 4)}²)</div>
          <div class="calc-step-result">u_c = ${fmt(a.combined.uc, 4)} ${u}</div>
        </div>
        <div class="calc-step pass">
          <div class="calc-step-label">2. Expanded Uncertainty (U) at 95% Confidence (k = 2)</div>
          <div class="calc-step-math">U = k · u_c = 2 × ${fmt(a.combined.uc, 4)}</div>
          <div class="calc-step-result">U = ±${fmt(a.combined.expandedU, 4)} ${u} &nbsp;→&nbsp; ${fmt(a.stats.meanX, 2)} ± ${fmt(a.combined.expandedU, 3)} ${u}</div>
        </div>
      </div>
      <div class="row-2" style="gap:12px;">
        <div class="calc-step">
          <div class="calc-step-label">3. Error Share (Variance Contribution)</div>
          <div class="calc-step-math">Uniform % = (u_B² / u_c²) × 100 &nbsp;|&nbsp; Normal % = (u_A² / u_c²) × 100</div>
          <div class="calc-step-result">Uniform: ${shareU}% &nbsp;|&nbsp; Normal: ${shareN}%</div>
        </div>
        <div class="calc-step">
          <div class="calc-step-label">4. Kolmogorov–Smirnov Fit &amp; Monte Carlo (10,000 runs)</div>
          <div class="calc-step-math">K–S Distance D: Uniform = ${a.goodnessOfFit.uniform.D.toFixed(4)} vs Normal = ${a.goodnessOfFit.normal.D.toFixed(4)}</div>
          <div class="calc-step-result">Best Model: ${a.goodnessOfFit.recommendedModel} &nbsp;|&nbsp; MC Pass: ${pct(a.monteCarlo.pWithinT_combined, 2)} (${a.verdict.status})</div>
        </div>
      </div>
    `;

    // 6. Reading-by-Reading Breakdown Table
    $("readingsTableBody").innerHTML = a.readingRows
      .map((r) => {
        const cls = r.excluded ? "excluded" : r.isOutlier ? "outlier" : "";
        const sqDiff = (r.error - a.stats.meanE) ** 2;
        const status = r.excluded
          ? "Removed"
          : r.isOutlier
          ? "Outlier"
          : r.withinTolT
          ? "Within ±T"
          : "Outside ±T";
        return `
          <tr class="${cls}">
            <td class="mono">${r.index}</td>
            <td class="mono">${fmt(r.value, 4)}</td>
            <td class="mono">${fmt(a.input.effectiveRef, 4)}</td>
            <td class="mono">${r.error >= 0 ? "+" : ""}${fmt(r.error, 4)}</td>
            <td class="mono">${r.excluded ? "—" : fmt(sqDiff, 6)}</td>
            <td>${status}</td>
            <td><input type="checkbox" data-idx="${r.idx}" ${r.excluded ? "" : "checked"} /></td>
          </tr>
        `;
      })
      .join("");
  }

  function bindEvents() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    $("btnGoToFormulas").addEventListener("click", () => {
      switchView("formulas");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.querySelectorAll(".chart-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeChart = btn.dataset.chart;
        if (state.lastAnalysis) renderChart(state.lastAnalysis);
      });
    });

    $("presetSelect").addEventListener("change", (e) => loadPreset(e.target.value));
    $("readingsInput").addEventListener("input", (e) => {
      state.readingsText = e.target.value;
      state.excludedIndices = new Set();
      recompute();
    });
    $("refValueInput").addEventListener("input", (e) => {
      state.referenceValue = Number(e.target.value) || 0;
      recompute();
    });
    $("limitAInput").addEventListener("input", (e) => {
      state.limitA = Math.max(1e-6, Math.abs(Number(e.target.value) || 0.05));
      recompute();
    });
    $("toleranceTInput").addEventListener("input", (e) => {
      state.toleranceT = Math.max(1e-6, Math.abs(Number(e.target.value) || 0.1));
      recompute();
    });
    $("unitInput").addEventListener("input", (e) => {
      state.unit = e.target.value.trim() || "mm";
      recompute();
    });

    $("readingsTableBody").addEventListener("change", (e) => {
      const idx = e.target.getAttribute("data-idx");
      if (idx === null) return;
      if (e.target.checked) state.excludedIndices.delete(Number(idx));
      else state.excludedIndices.add(Number(idx));
      recompute();
    });

    $("btnExcludeOutliers").addEventListener("click", () => {
      if (!state.lastAnalysis) return;
      state.lastAnalysis.readingRows.forEach((r) => {
        if (r.isOutlier) state.excludedIndices.add(r.idx);
      });
      recompute();
    });

    $("btnIncludeAll").addEventListener("click", () => {
      state.excludedIndices.clear();
      recompute();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    populatePresets();
    bindEvents();
    loadPreset("caliper");
  });
})(window);
