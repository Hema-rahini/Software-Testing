/* ==========================================================================
   Sample Datasets & Engineering Measurement Presets
   ========================================================================== */
(function (global) {
  "use strict";

  const PRESETS = {
    caliper: {
      id: "caliper",
      name: "Digital Caliper (PPT Worked Example)",
      badge: "Uniform Dominates (~95% Var)",
      description:
        "10 repeated caliper length readings around 25.00 mm (s = 0.02 mm) with digital resolution limit ±0.05 mm and specification tolerance ±0.10 mm.",
      readings: [24.97, 24.98, 24.98, 24.99, 25.00, 25.00, 25.01, 25.02, 25.02, 25.03],
      referenceMode: "manual",
      referenceValue: 25.00,
      limitA: 0.05,
      toleranceT: 0.10,
      coverageK: 2,
      unit: "mm"
    },
    cncShaft: {
      id: "cncShaft",
      name: "CNC Turned Shaft (Normal Scatter)",
      badge: "Normal Fits Best",
      description:
        "24 micrometer diameter readings (target 50.000 mm) dominated by random tool vibration and thermal scatter, with fine resolution ±0.002 mm and tolerance ±0.025 mm.",
      readings: [
        49.992, 50.004, 49.998, 50.001, 50.007, 49.995, 50.000, 50.002,
        49.999, 50.006, 49.997, 50.003, 50.001, 49.996, 50.005, 50.000,
        49.998, 50.002, 50.011, 49.993, 50.001, 49.999, 50.003, 49.997
      ],
      referenceMode: "manual",
      referenceValue: 50.000,
      limitA: 0.002,
      toleranceT: 0.025,
      coverageK: 2,
      unit: "mm"
    },
    quantization: {
      id: "quantization",
      name: "ADC Voltage Quantization (Uniform Fit)",
      badge: "Uniform Fits Best",
      description:
        "20 rounded sensor readings against 5.000 V reference where ±0.050 V quantization/rounding spreads errors evenly across the interval.",
      readings: [
        4.953, 4.958, 4.963, 4.969, 4.974, 4.979, 4.985, 4.990, 4.995, 5.001,
        5.006, 5.011, 5.016, 5.022, 5.027, 5.032, 5.037, 5.043, 5.047, 5.049
      ],
      referenceMode: "manual",
      referenceValue: 5.000,
      limitA: 0.050,
      toleranceT: 0.060,
      coverageK: 2,
      unit: "V"
    },
    outlierFail: {
      id: "outlierFail",
      name: "Pressure Gauge with Outlier & Tight Spec",
      badge: "Outlier Flag + Fail Demo",
      description:
        "14 readings around 100.0 kPa containing a gross reading error (104.8 kPa) and broad scatter exceeding ±0.65 kPa tolerance.",
      readings: [
        99.4, 100.2, 100.9, 99.1, 100.5, 101.1, 98.9,
        100.3, 99.6, 101.3, 99.8, 100.7, 99.2, 104.8
      ],
      referenceMode: "manual",
      referenceValue: 100.0,
      limitA: 0.5,
      toleranceT: 0.65,
      coverageK: 2,
      unit: "kPa"
    }
  };

  global.ErrorLabPresets = PRESETS;
})(window);
