/* ==========================================================================
   Engineering Measurement Error Analysis — Mathematical & Statistical Engine
   Pure client-side computation for Module 1, Module 2, and Module 3.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ErrorLabMath = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // High-precision erf approximation (Abramowitz & Stegun 7.1.26, max err ~1.5e-7)
  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;
    const t = 1.0 / (1.0 + p * ax);
    const y =
      1.0 -
      (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) *
        Math.exp(-ax * ax);
    return sign * y;
  }

  function normalPdf(x, mean, std) {
    if (std <= 0) return x === mean ? Infinity : 0;
    const z = (x - mean) / std;
    return Math.exp(-0.5 * z * z) / (std * Math.sqrt(2 * Math.PI));
  }

  function normalCdf(x, mean, std) {
    if (std <= 0) return x < mean ? 0 : 1;
    return 0.5 * (1 + erf((x - mean) / (std * Math.SQRT2)));
  }

  function uniformPdf(x, a, b) {
    if (b <= a) return 0;
    return x >= a && x <= b ? 1 / (b - a) : 0;
  }

  function uniformCdf(x, a, b) {
    if (b <= a) return x < a ? 0 : 1;
    if (x <= a) return 0;
    if (x >= b) return 1;
    return (x - a) / (b - a);
  }

  function quantile(sorted, p) {
    if (!sorted.length) return 0;
    const pos = (sorted.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  }

  // Parse raw text into clean numeric array and track invalid tokens
  function parseReadingsText(rawText) {
    const tokens = String(rawText || "")
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const values = [];
    const invalidTokens = [];
    for (const tok of tokens) {
      const num = Number(tok);
      if (Number.isFinite(num)) {
        values.push(num);
      } else {
        invalidTokens.push(tok);
      }
    }
    return { values, invalidTokens };
  }

  // Detect potential gross outliers via Tukey IQR fences (plus z-score fallback when IQR == 0)
  function detectOutliers(values) {
    const n = values.length;
    if (n < 4) {
      return values.map(() => ({ isOutlier: false, reason: "" }));
    }
    const sorted = [...values].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;

    if (iqr > 1e-12) {
      const lower = q1 - 1.5 * iqr;
      const upper = q3 + 1.5 * iqr;
      return values.map((v) => {
        if (v < lower || v > upper) {
          return {
            isOutlier: true,
            reason: v < lower ? "Below IQR fence" : "Above IQR fence"
          };
        }
        return { isOutlier: false, reason: "" };
      });
    }

    // Fallback: median + MAD or std dev check
    const mean = values.reduce((s, v) => s + v, 0) / n;
    const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1));
    return values.map((v) => {
      if (sd > 0 && Math.abs(v - mean) > 2.8 * sd) {
        return { isOutlier: true, reason: "|z| > 2.8" };
      }
      return { isOutlier: false, reason: "" };
    });
  }

  // Kolmogorov-Smirnov 1-sample goodness-of-fit test
  function ksTest(sortedSample, cdfFn) {
    const n = sortedSample.length;
    if (n === 0) {
      return { D: 1, pValue: 0, rmse: 1, maxAtX: 0 };
    }
    let dPlus = 0;
    let dMinus = 0;
    let maxAtX = sortedSample[0];
    let maxD = 0;
    let sqErrSum = 0;

    for (let i = 0; i < n; i++) {
      const x = sortedSample[i];
      const fTheo = cdfFn(x);
      const empHigh = (i + 1) / n;
      const empLow = i / n;
      const dp = empHigh - fTheo;
      const dm = fTheo - empLow;
      if (dp > dPlus) dPlus = dp;
      if (dm > dMinus) dMinus = dm;
      const localMax = Math.max(dp, dm);
      if (localMax > maxD) {
        maxD = localMax;
        maxAtX = x;
      }
      const empMid = (i + 0.5) / n;
      sqErrSum += (empMid - fTheo) ** 2;
    }

    const D = Math.max(dPlus, dMinus);
    const sqrtN = Math.sqrt(n);
    const lambda = (sqrtN + 0.12 + 0.11 / sqrtN) * D;

    let pValue = 1;
    if (lambda > 0) {
      let sum = 0;
      for (let j = 1; j <= 100; j++) {
        const term = Math.exp(-2 * j * j * lambda * lambda);
        sum += (j % 2 === 1 ? 1 : -1) * term;
        if (term < 1e-12) break;
      }
      pValue = Math.max(0, Math.min(1, 2 * sum));
    }

    return {
      D,
      pValue,
      rmse: Math.sqrt(sqErrSum / n),
      maxAtX
    };
  }

  // Mulberry32 deterministic PRNG for reproducible Monte Carlo runs if seed supplied
  function createRng(seed) {
    let t = (seed >>> 0) || 123456789;
    return function () {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function runMonteCarlo({
    meanError,
    uA,
    sampleStd,
    limitA,
    toleranceT,
    trials = 10000,
    seed = 42
  }) {
    const N = Math.max(500, Math.min(50000, Math.round(trials)));
    const rng = createRng(seed);

    const combinedMeanSamples = new Float64Array(N);
    const singleReadingSamples = new Float64Array(N);
    let withinT_combined = 0;
    let withinT_single = 0;
    let sumC = 0;
    let sumSqC = 0;

    for (let i = 0; i < N; i += 2) {
      // Box-Muller for Normal draws
      let u1 = rng();
      while (u1 <= 1e-12) u1 = rng();
      const u2 = rng();
      const mag = Math.sqrt(-2 * Math.log(u1));
      const z0 = mag * Math.cos(2 * Math.PI * u2);
      const z1 = mag * Math.sin(2 * Math.PI * u2);

      // Pair 1
      const unif1 = (rng() * 2 - 1) * limitA;
      const comb1 = meanError + z0 * uA + unif1;
      const sing1 = meanError + z0 * sampleStd + unif1;
      combinedMeanSamples[i] = comb1;
      singleReadingSamples[i] = sing1;
      if (Math.abs(comb1) <= toleranceT) withinT_combined++;
      if (Math.abs(sing1) <= toleranceT) withinT_single++;
      sumC += comb1;
      sumSqC += comb1 * comb1;

      if (i + 1 < N) {
        const unif2 = (rng() * 2 - 1) * limitA;
        const comb2 = meanError + z1 * uA + unif2;
        const sing2 = meanError + z1 * sampleStd + unif2;
        combinedMeanSamples[i + 1] = comb2;
        singleReadingSamples[i + 1] = sing2;
        if (Math.abs(comb2) <= toleranceT) withinT_combined++;
        if (Math.abs(sing2) <= toleranceT) withinT_single++;
        sumC += comb2;
        sumSqC += comb2 * comb2;
      }
    }

    const simMean = sumC / N;
    const simStd = Math.sqrt(Math.max(0, sumSqC / N - simMean * simMean));

    const sortedCombined = Array.from(combinedMeanSamples).sort((a, b) => a - b);
    const p2_5 = quantile(sortedCombined, 0.025);
    const p97_5 = quantile(sortedCombined, 0.975);

    // Build 32 histogram bins for combined uncertainty distribution
    const minV = sortedCombined[0];
    const maxV = sortedCombined[N - 1];
    const binCount = 32;
    const span = Math.max(maxV - minV, 1e-9);
    const binWidth = span / binCount;
    const bins = Array.from({ length: binCount }, (_, idx) => ({
      x0: minV + idx * binWidth,
      x1: minV + (idx + 1) * binWidth,
      mid: minV + (idx + 0.5) * binWidth,
      count: 0,
      density: 0
    }));

    for (let i = 0; i < N; i++) {
      const idx = Math.min(
        binCount - 1,
        Math.max(0, Math.floor((combinedMeanSamples[i] - minV) / binWidth))
      );
      bins[idx].count++;
    }
    for (const b of bins) {
      b.density = b.count / (N * binWidth);
    }

    return {
      trials: N,
      simMean,
      simStd,
      p2_5,
      p97_5,
      halfWidth95: (p97_5 - p2_5) / 2,
      pWithinT_combined: withinT_combined / N,
      pWithinT_single: withinT_single / N,
      bins,
      minV,
      maxV
    };
  }

  // Full 3-Module Analysis Pipeline
  function analyzeSystem({
    readings = [],
    excludedIndices = new Set(),
    referenceMode = "manual",
    referenceValue = 0,
    limitA = 0.05,
    toleranceT = 0.1,
    coverageK = 2,
    mcTrials = 10000,
    mcSeed = 42
  }) {
    const safeLimitA = Math.max(1e-9, Math.abs(Number(limitA) || 0.05));
    const safeTolT = Math.max(1e-9, Math.abs(Number(toleranceT) || 0.1));
    const safeK = Math.max(0.5, Number(coverageK) || 2);

    // Module 1: Outlier scan across all readings, then filter active clean readings
    const outlierFlags = detectOutliers(readings);
    const activeReadings = [];
    const readingRows = readings.map((val, idx) => {
      const flag = outlierFlags[idx] || { isOutlier: false, reason: "" };
      const excluded = excludedIndices.has(idx);
      if (!excluded) activeReadings.push(val);
      return {
        index: idx + 1,
        idx,
        value: val,
        isOutlier: flag.isOutlier,
        outlierReason: flag.reason,
        excluded
      };
    });

    const n = activeReadings.length;
    const meanX = n > 0 ? activeReadings.reduce((s, v) => s + v, 0) / n : 0;
    const effectiveRef =
      referenceMode === "sampleMean" ? meanX : Number(referenceValue) || 0;

    // Populate e_i = x_i - reference
    for (const row of readingRows) {
      row.error = row.value - effectiveRef;
      row.withinLimitA = Math.abs(row.error) <= safeLimitA + 1e-12;
      row.withinTolT = Math.abs(row.error) <= safeTolT + 1e-12;
    }

    const errors = activeReadings.map((v) => v - effectiveRef);
    const sortedErrors = [...errors].sort((a, b) => a - b);

    const meanE = n > 0 ? errors.reduce((s, v) => s + v, 0) / n : 0;
    const varianceE =
      n > 1
        ? errors.reduce((s, v) => s + (v - meanE) ** 2, 0) / (n - 1)
        : 0;
    const stdE = Math.sqrt(varianceE);

    const minE = n > 0 ? sortedErrors[0] : 0;
    const maxE = n > 0 ? sortedErrors[n - 1] : 0;

    // Module 2: Uniform & Normal Models
    // 2A. Instrument Bound Uniform [-a, +a] (GUM Type B)
    const uB = safeLimitA / Math.sqrt(3);

    // 2B. Data-Fitted Uniform using Method of Moments [mu - sqrt(3)*s, mu + sqrt(3)*s]
    // (fallback to [-a, +a] if stdE == 0)
    const halfSpanMoM = stdE > 1e-12 ? Math.sqrt(3) * stdE : safeLimitA;
    const fitUnifA = meanE - halfSpanMoM;
    const fitUnifB = meanE + halfSpanMoM;
    const fitUnifStd = (fitUnifB - fitUnifA) / Math.sqrt(12);

    // Tolerance probabilities P(-T <= e <= T)
    const pTolUniformBound =
      uniformCdf(safeTolT, -safeLimitA, safeLimitA) -
      uniformCdf(-safeTolT, -safeLimitA, safeLimitA);

    const pTolUniformFit =
      uniformCdf(safeTolT, fitUnifA, fitUnifB) -
      uniformCdf(-safeTolT, fitUnifA, fitUnifB);

    // 2C. Normal Model (xbar_e, s)
    const uA = n > 0 ? stdE / Math.sqrt(n) : 0;
    const pTolNormal =
      stdE > 1e-12
        ? normalCdf(safeTolT, meanE, stdE) - normalCdf(-safeTolT, meanE, stdE)
        : Math.abs(meanE) <= safeTolT
        ? 1
        : 0;

    // Within +/- 2 sigma checks
    const normWithin2Sigma = 0.9544997361036416; // erf(sqrt(2)) ~ 95.45%
    const empWithin2Sigma =
      n > 0 && stdE > 1e-12
        ? errors.filter((e) => Math.abs(e - meanE) <= 2 * stdE).length / n
        : 1;

    // Module 3: Combined Uncertainty, Monte Carlo & Model Selection
    const uc = Math.sqrt(uA * uA + uB * uB);
    const expandedU = safeK * uc;

    const varTotal = uc * uc;
    const varShareUniform = varTotal > 0 ? (uB * uB) / varTotal : 0;
    const varShareNormal = varTotal > 0 ? (uA * uA) / varTotal : 0;

    // P(within tolerance) under Combined Normal approximation N(meanE, uc^2)
    const pTolCombined =
      uc > 1e-12
        ? normalCdf(safeTolT, meanE, uc) - normalCdf(-safeTolT, meanE, uc)
        : Math.abs(meanE) <= safeTolT
        ? 1
        : 0;

    // Monte Carlo validation
    const monteCarlo = runMonteCarlo({
      meanError: meanE,
      uA,
      sampleStd: stdE,
      limitA: safeLimitA,
      toleranceT: safeTolT,
      trials: mcTrials,
      seed: mcSeed
    });

    // Kolmogorov-Smirnov Goodness-of-Fit
    const ksUniform = ksTest(sortedErrors, (x) =>
      uniformCdf(x, fitUnifA, fitUnifB)
    );
    const ksNormal = ksTest(sortedErrors, (x) =>
      normalCdf(x, meanE, stdE > 1e-12 ? stdE : safeLimitA / Math.sqrt(3))
    );

    // Model Ranking & Justification
    let recommendedModel = "Normal";
    let recommendationReason = "";
    const allWithinBounds = errors.every((e) => Math.abs(e) <= safeLimitA + 1e-12);

    if (n < 5) {
      recommendedModel = "Uniform";
      recommendationReason =
        "Small sample size (n < 5): Uniform distribution over instrument bounds ±a is recommended per GUM when limited readings exist.";
    } else if (ksUniform.D < ksNormal.D - 0.01) {
      recommendedModel = "Uniform";
      recommendationReason = `Uniform achieves a lower Kolmogorov–Smirnov deviation (D = ${ksUniform.D.toFixed(
        4
      )} vs ${ksNormal.D.toFixed(
        4
      )}), indicating bounded/quantized error behavior across the interval.`;
    } else if (ksNormal.D <= ksUniform.D) {
      recommendedModel = "Normal";
      recommendationReason = `Normal achieves a better K–S fit (D = ${ksNormal.D.toFixed(
        4
      )} vs ${ksUniform.D.toFixed(
        4
      )}), capturing central clustering and random scatter.`;
    } else {
      recommendedModel = varShareUniform > 0.7 && allWithinBounds ? "Uniform" : "Normal";
      recommendationReason =
        "Both models perform similarly on K–S distance; selection reflects dominant variance source and boundedness.";
    }

    // Pass / Marginal / Fail Decision
    const guardBandPeak = Math.abs(meanE) + expandedU;
    const empWithinT =
      n > 0 ? errors.filter((e) => Math.abs(e) <= safeTolT + 1e-12).length / n : 0;

    let verdict = "PASS";
    let verdictSummary = "";
    if (n === 0) {
      verdict = "FAIL";
      verdictSummary = "No active readings available to evaluate.";
    } else if (guardBandPeak <= safeTolT && monteCarlo.pWithinT_combined >= 0.95) {
      verdict = "PASS";
      verdictSummary = `Measurement meets ±${safeTolT} tolerance with guard-band |ē| + U = ${guardBandPeak.toFixed(
        4
      )} ≤ ${safeTolT} and ${(monteCarlo.pWithinT_combined * 100).toFixed(
        2
      )}% simulated conformance.`;
    } else if (Math.abs(meanE) <= safeTolT && monteCarlo.pWithinT_combined >= 0.80) {
      verdict = "MARGINAL";
      verdictSummary = `Mean error is inside tolerance, but expanded uncertainty guard-band (|ē| + U = ${guardBandPeak.toFixed(
        4
      )}) approaches or exceeds ±${safeTolT}.`;
    } else {
      verdict = "FAIL";
      verdictSummary = `Error or uncertainty exceeds specification tolerance ±${safeTolT} (|ē| + U = ${guardBandPeak.toFixed(
        4
      )}, P(within T) = ${(monteCarlo.pWithinT_combined * 100).toFixed(1)}%).`;
    }

    return {
      input: {
        totalCount: readings.length,
        activeCount: n,
        excludedCount: readings.length - n,
        outlierCount: readingRows.filter((r) => r.isOutlier).length,
        referenceMode,
        effectiveRef,
        limitA: safeLimitA,
        toleranceT: safeTolT,
        coverageK: safeK
      },
      readingRows,
      stats: {
        meanX,
        meanE,
        varianceE,
        stdE,
        minE,
        maxE,
        rangeE: maxE - minE,
        empWithinT,
        empWithin2Sigma,
        sortedErrors
      },
      uniform: {
        boundA: -safeLimitA,
        boundB: safeLimitA,
        uB,
        fitA: fitUnifA,
        fitB: fitUnifB,
        fitMean: meanE,
        fitStd: fitUnifStd,
        fitVar: fitUnifStd * fitUnifStd,
        pWithinT_bound: pTolUniformBound,
        pWithinT_fit: pTolUniformFit
      },
      normal: {
        mean: meanE,
        std: stdE,
        variance: varianceE,
        uA,
        pWithinT: pTolNormal,
        within2Sigma: normWithin2Sigma
      },
      combined: {
        uA,
        uB,
        uc,
        expandedU,
        varShareUniform,
        varShareNormal,
        pWithinT: pTolCombined,
        guardBandPeak
      },
      goodnessOfFit: {
        uniform: ksUniform,
        normal: ksNormal,
        recommendedModel,
        recommendationReason
      },
      monteCarlo,
      verdict: {
        status: verdict,
        summary: verdictSummary
      }
    };
  }

  return {
    erf,
    normalPdf,
    normalCdf,
    uniformPdf,
    uniformCdf,
    parseReadingsText,
    detectOutliers,
    ksTest,
    runMonteCarlo,
    analyzeSystem
  };
});
