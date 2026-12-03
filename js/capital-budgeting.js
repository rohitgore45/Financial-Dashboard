/**
 * Module 2: Capital Budgeting
 * Implements Payback Period, Accounting Rate of Return (ARR), Discounted Payback Period,
 * Net Present Value (NPV), Internal Rate of Return (IRR), Profitability Index (PI),
 * and Multi-Criteria Project Feasibility Analysis.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const Utils = require('./utils.js');
    module.exports = factory(Utils);
  } else {
    root.FinDash = root.FinDash || {};
    root.FinDash.CapitalBudgeting = factory(root.FinDash.Utils);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Utils) {
  'use strict';

  /**
   * 1. Payback Period (years & months)
   * Finds the exact fractional year when cumulative net cash flow turns >= 0.
   */
  function calculatePaybackPeriod(initialInvestment, netCashFlows) {
    if (!Number.isFinite(initialInvestment) || initialInvestment <= 0 || !Array.isArray(netCashFlows) || netCashFlows.length === 0) {
      return { recovered: false, years: null, formatted: 'N/A', nonConventional: false };
    }

    let cumulative = -initialInvestment;
    let paybackYears = null;
    let recovered = false;
    let droppedBelowAfterRecovery = false;

    for (let i = 0; i < netCashFlows.length; i++) {
      const cf = netCashFlows[i];
      const prevCumulative = cumulative;
      cumulative += cf;

      if (!recovered && cumulative >= 0 && cf > 0) {
        const fraction = Math.abs(prevCumulative) / cf;
        paybackYears = Utils.roundTo(i + fraction, 4);
        recovered = true;
      } else if (recovered && cumulative < 0) {
        droppedBelowAfterRecovery = true;
      }
    }

    return {
      recovered,
      years: paybackYears,
      formatted: recovered ? Utils.formatYearsMonths(paybackYears) : `Not recovered within ${netCashFlows.length} years`,
      nonConventional: droppedBelowAfterRecovery
    };
  }

  /**
   * 2. Accounting Rate of Return (ARR)
   * Uses Straight-Line Depreciation:
   *   Annual Depreciation = (Initial Investment - Salvage Value) / Duration
   *   Average Annual Accounting Profit = Average Operating Net Cash Flow - Annual Depreciation
   *   Average Investment = (Initial Investment + Salvage Value) / 2
   *   ARR = (Average Annual Accounting Profit / Average Investment) * 100
   */
  function calculateARR({ initialInvestment, salvageValue = 0, operatingNetCashFlows }) {
    if (!Number.isFinite(initialInvestment) || initialInvestment <= 0 || !Array.isArray(operatingNetCashFlows) || operatingNetCashFlows.length === 0) {
      return {
        valid: false,
        arrPercent: null,
        annualDepreciation: null,
        avgAccountingProfit: null,
        avgInvestment: null,
        assumption: 'Average Investment = (Initial Investment + Salvage Value) / 2; Straight-line depreciation applied.'
      };
    }

    const n = operatingNetCashFlows.length;
    const sv = Number.isFinite(salvageValue) && salvageValue >= 0 ? salvageValue : 0;
    const annualDepreciation = (initialInvestment - sv) / n;
    const totalOperatingCF = operatingNetCashFlows.reduce((s, v) => s + v, 0);
    const avgOperatingCF = totalOperatingCF / n;
    const avgAccountingProfit = avgOperatingCF - annualDepreciation;
    const avgInvestment = (initialInvestment + sv) / 2;

    if (avgInvestment <= 0) {
      return {
        valid: false,
        arrPercent: null,
        annualDepreciation: Utils.roundTo(annualDepreciation, 2),
        avgAccountingProfit: Utils.roundTo(avgAccountingProfit, 2),
        avgInvestment: 0,
        assumption: 'Average Investment must be positive.'
      };
    }

    const arrPercent = (avgAccountingProfit / avgInvestment) * 100;
    return {
      valid: true,
      arrPercent: Utils.roundTo(arrPercent, 2),
      annualDepreciation: Utils.roundTo(annualDepreciation, 2),
      avgAccountingProfit: Utils.roundTo(avgAccountingProfit, 2),
      avgInvestment: Utils.roundTo(avgInvestment, 2),
      assumption: 'Straight-line depreciation = (Initial Investment - Salvage Value) / n; Average Investment = (Initial Investment + Salvage Value) / 2.'
    };
  }

  /**
   * 3. Discounted Payback Period
   */
  function calculateDiscountedPaybackPeriod(initialInvestment, discountedCashFlows) {
    return calculatePaybackPeriod(initialInvestment, discountedCashFlows);
  }

  /**
   * 4. Net Present Value (NPV)
   * NPV = Σ [CFt / (1 + r)^t] - Initial Investment
   */
  function calculateNPV(initialInvestment, netCashFlows, discountRatePercent) {
    if (!Number.isFinite(initialInvestment) || initialInvestment < 0 || !Number.isFinite(discountRatePercent) || discountRatePercent <= -100) {
      return { valid: false, npv: null, totalPV: null, presentValues: [], discountFactors: [] };
    }

    const r = discountRatePercent / 100;
    const presentValues = [];
    const discountFactors = [];
    let totalPV = 0;

    for (let t = 1; t <= netCashFlows.length; t++) {
      const df = 1 / Math.pow(1 + r, t);
      const pv = netCashFlows[t - 1] * df;
      discountFactors.push(Utils.roundTo(df, 6));
      presentValues.push(Utils.roundTo(pv, 2));
      totalPV += pv;
    }

    const npv = totalPV - initialInvestment;
    return {
      valid: true,
      npv: Utils.roundTo(npv, 2),
      totalPV: Utils.roundTo(totalPV, 2),
      presentValues,
      discountFactors
    };
  }

  /**
   * Helper: Evaluate NPV at rate r (decimal) for cash flow array [CF0, CF1, ..., CFn]
   */
  function npvAtRate(cashFlows, r) {
    let sum = 0;
    for (let t = 0; t < cashFlows.length; t++) {
      sum += cashFlows[t] / Math.pow(1 + r, t);
    }
    return sum;
  }

  /**
   * Helper: Derivative d(NPV)/dr for Newton-Raphson
   */
  function dNpvAtRate(cashFlows, r) {
    let sum = 0;
    for (let t = 1; t < cashFlows.length; t++) {
      sum -= (t * cashFlows[t]) / Math.pow(1 + r, t + 1);
    }
    return sum;
  }

  /**
   * 5. Internal Rate of Return (IRR)
   * Uses Newton-Raphson with bounded Bisection fallback.
   * Handles zero/negative cash flows, multiple sign changes, and unsolvable cases cleanly.
   */
  function calculateIRR(initialInvestment, netCashFlows) {
    if (!Number.isFinite(initialInvestment) || initialInvestment <= 0 || !Array.isArray(netCashFlows) || netCashFlows.length === 0) {
      return {
        valid: false,
        irrPercent: null,
        method: 'Newton-Raphson / Bisection',
        multipleSignChanges: false,
        reason: 'Initial investment must be positive and yearly cash flows must be provided.'
      };
    }

    const stream = [-initialInvestment, ...netCashFlows];
    // Count sign changes ignoring exact zeros
    const nonZeroSigns = stream.filter((v) => Math.abs(v) > 1e-9).map((v) => Math.sign(v));
    let signChanges = 0;
    for (let i = 1; i < nonZeroSigns.length; i++) {
      if (nonZeroSigns[i] !== nonZeroSigns[i - 1]) signChanges++;
    }

    if (signChanges === 0) {
      return {
        valid: false,
        irrPercent: null,
        method: 'Newton-Raphson / Bisection',
        multipleSignChanges: false,
        reason: 'Cash flows never turn positive; no real IRR exists.'
      };
    }

    const totalInflows = netCashFlows.reduce((s, v) => s + v, 0);
    if (totalInflows <= 0 && netCashFlows.every((v) => v <= 0)) {
      return {
        valid: false,
        irrPercent: null,
        method: 'Newton-Raphson / Bisection',
        multipleSignChanges: false,
        reason: 'All future cash inflows are zero or negative; IRR cannot be calculated.'
      };
    }

    const multipleSignChanges = signChanges > 1;
    const tol = 1e-7;

    // Attempt Newton-Raphson from a few sensible guesses
    const guesses = [0.12, 0.05, 0.25, -0.1, 0.5];
    for (const guess of guesses) {
      let r = guess;
      let converged = false;
      for (let iter = 0; iter < 100; iter++) {
        if (r <= -0.999) break;
        const f = npvAtRate(stream, r);
        if (Math.abs(f) < tol) {
          converged = true;
          break;
        }
        const df = dNpvAtRate(stream, r);
        if (!Number.isFinite(df) || Math.abs(df) < 1e-12) break;
        const nextR = r - f / df;
        if (!Number.isFinite(nextR) || nextR <= -0.999 || nextR > 10) break;
        if (Math.abs(nextR - r) < 1e-8 && Math.abs(npvAtRate(stream, nextR)) < 1e-3) {
          r = nextR;
          converged = true;
          break;
        }
        r = nextR;
      }
      if (converged && r > -0.999 && r <= 10) {
        return {
          valid: true,
          irrPercent: Utils.roundTo(r * 100, 2),
          method: 'Newton-Raphson',
          multipleSignChanges,
          reason: multipleSignChanges
            ? 'Multiple sign changes detected in cash flows; multiple IRRs may exist. Prefer NPV for decision making.'
            : null
        };
      }
    }

    // Fallback: Scan for a sign-change bracket in [-0.99, 10.0] and bisect
    const grid = [];
    for (let x = -0.99; x <= 10.0001; x += 0.05) {
      grid.push(Utils.roundTo(x, 4));
    }
    let bracket = null;
    for (let i = 0; i < grid.length - 1; i++) {
      const a = grid[i];
      const b = grid[i + 1];
      const fa = npvAtRate(stream, a);
      const fb = npvAtRate(stream, b);
      if (fa === 0) {
        return {
          valid: true,
          irrPercent: Utils.roundTo(a * 100, 2),
          method: 'Bisection',
          multipleSignChanges,
          reason: multipleSignChanges ? 'Multiple sign changes detected; prefer NPV.' : null
        };
      }
      if (fa * fb < 0) {
        bracket = [a, b];
        if (a >= -0.5) break; // prefer realistic positive/near-zero root first
      }
    }

    if (bracket) {
      let [low, high] = bracket;
      let fLow = npvAtRate(stream, low);
      for (let iter = 0; iter < 120; iter++) {
        const mid = (low + high) / 2;
        const fMid = npvAtRate(stream, mid);
        if (Math.abs(fMid) < tol || (high - low) / 2 < 1e-8) {
          return {
            valid: true,
            irrPercent: Utils.roundTo(mid * 100, 2),
            method: 'Bisection',
            multipleSignChanges,
            reason: multipleSignChanges
              ? 'Multiple sign changes detected in cash flows; multiple IRRs may exist. Prefer NPV.'
              : null
          };
        }
        if (fLow * fMid <= 0) {
          high = mid;
        } else {
          low = mid;
          fLow = fMid;
        }
      }
    }

    return {
      valid: false,
      irrPercent: null,
      method: 'Newton-Raphson / Bisection',
      multipleSignChanges,
      reason: 'IRR could not be reliably converged within (-99%, +1000%). Evaluate using NPV instead.'
    };
  }

  /**
   * 6. Profitability Index (PI)
   * PI = Present Value of Future Cash Inflows / Initial Investment
   */
  function calculateProfitabilityIndex(totalPV, initialInvestment) {
    if (!Number.isFinite(totalPV) || !Number.isFinite(initialInvestment) || initialInvestment <= 0) {
      return null;
    }
    return Utils.roundTo(totalPV / initialInvestment, 4);
  }

  /**
   * Evaluates all 6 criteria and returns a nuanced, multi-metric feasibility recommendation.
   */
  function evaluateFeasibility({
    npv,
    irr,
    pi,
    payback,
    discountedPayback,
    arr,
    discountRate,
    duration,
    acceptablePayback,
    requiredARR
  }) {
    const criteria = [
      {
        metric: 'Net Present Value (NPV)',
        rule: 'NPV > 0',
        actual: npv !== null ? npv : null,
        passed: npv !== null ? npv > 0 : false,
        status: npv === null ? 'N/A' : (npv > 0 ? 'Accept' : 'Reject')
      },
      {
        metric: 'Internal Rate of Return (IRR)',
        rule: `IRR > ${discountRate.toFixed(2)}%`,
        actual: irr.valid ? irr.irrPercent : null,
        passed: irr.valid ? irr.irrPercent > discountRate : false,
        status: !irr.valid ? 'N/A' : (irr.irrPercent > discountRate ? 'Accept' : 'Reject')
      },
      {
        metric: 'Profitability Index (PI)',
        rule: 'PI > 1.00',
        actual: pi,
        passed: pi !== null ? pi > 1 : false,
        status: pi === null ? 'N/A' : (pi > 1 ? 'Accept' : 'Reject')
      },
      {
        metric: 'Payback Period',
        rule: `Payback ≤ ${acceptablePayback} yrs`,
        actual: payback.years,
        passed: payback.recovered && payback.years <= acceptablePayback,
        status: payback.recovered && payback.years <= acceptablePayback ? 'Accept' : 'Reject'
      },
      {
        metric: 'Discounted Payback Period',
        rule: `Discounted Payback ≤ ${duration} yrs`,
        actual: discountedPayback.years,
        passed: discountedPayback.recovered && discountedPayback.years <= duration,
        status: discountedPayback.recovered && discountedPayback.years <= duration ? 'Accept' : 'Reject'
      },
      {
        metric: 'Accounting Rate of Return (ARR)',
        rule: `ARR ≥ ${requiredARR.toFixed(1)}%`,
        actual: arr.valid ? arr.arrPercent : null,
        passed: arr.valid ? arr.arrPercent >= requiredARR : false,
        status: !arr.valid ? 'N/A' : (arr.arrPercent >= requiredARR ? 'Accept' : 'Reject')
      }
    ];

    const passedCount = criteria.filter((c) => c.passed).length;
    const conflicts = [];

    const npvAccept = npv !== null && npv > 0;
    const irrAccept = irr.valid && irr.irrPercent > discountRate;
    const paybackAccept = payback.recovered && payback.years <= acceptablePayback;
    const arrAccept = arr.valid && arr.arrPercent >= requiredARR;

    if (irr.multipleSignChanges) {
      conflicts.push('Non-conventional cash flows (multiple sign changes) detected — IRR may yield multiple roots; rely primarily on NPV and PI.');
    }
    if (payback.nonConventional || discountedPayback.nonConventional) {
      conflicts.push('Cumulative cash flows dipped negative again after initial payback recovery due to subsequent negative cash flows.');
    }
    if (npvAccept && !paybackAccept) {
      conflicts.push(`NPV is positive, but Payback (${payback.formatted}) exceeds your ${acceptablePayback}-year liquidity target. Cash inflows are back-loaded.`);
    }
    if (!npvAccept && paybackAccept) {
      conflicts.push('Payback meets your target horizon, yet NPV is negative — inflows after payback are insufficient to cover the time value of money.');
    }
    if (npvAccept && !arrAccept && arr.valid) {
      conflicts.push(`Discounted cash flow metrics (NPV/PI) support acceptance, while accounting profit (ARR ${arr.arrPercent.toFixed(2)}%) falls below the ${requiredARR.toFixed(1)}% hurdle due to depreciation charges.`);
    }
    if (!npvAccept && arrAccept && arr.valid) {
      conflicts.push(`ARR (${arr.arrPercent.toFixed(2)}%) looks attractive, but NPV is negative because ARR ignores the time value of money.`);
    }
    if (irr.valid && ((npvAccept && !irrAccept) || (!npvAccept && irrAccept))) {
      conflicts.push('NPV and IRR signals diverge due to unconventional cash flow timing. Academic finance prioritizes NPV for wealth maximization.');
    }
    if (!irr.valid && npv !== null) {
      conflicts.push(`IRR could not be computed (${irr.reason}). Evaluation relies on NPV, PI, and Payback metrics.`);
    }

    let rating, badge, summary;
    if (passedCount >= 5 && npvAccept && (irrAccept || !irr.valid)) {
      rating = 'Highly Feasible';
      badge = 'success';
      summary = `Strong financial viability: ${passedCount} of 6 capital budgeting criteria pass, creating net shareholder wealth (NPV > 0, PI > 1) with timely recovery.`;
    } else if (npvAccept && conflicts.length > 0 && passedCount <= 3) {
      rating = 'Requires Further Analysis';
      badge = 'warning';
      summary = `Mixed signals (${passedCount}/6 criteria pass): Discounted value creation (NPV > 0) conflicts with liquidity or accounting thresholds. Review assumptions carefully.`;
    } else if (passedCount >= 3 && npvAccept) {
      rating = 'Feasible';
      badge = 'info';
      summary = `Financially acceptable (${passedCount}/6 criteria pass): The project earns above the ${discountRate.toFixed(2)}% discount rate and generates positive NPV.`;
    } else if (passedCount >= 3 && !npvAccept) {
      rating = 'Requires Further Analysis';
      badge = 'warning';
      summary = `Conflicting metrics (${passedCount}/6 criteria pass): Non-discounted measures look favorable, but NPV is negative at ${discountRate.toFixed(2)}%. Re-examine cash flow timing or cost of capital.`;
    } else {
      rating = 'Not Feasible';
      badge = 'danger';
      summary = `Financially unviable under current assumptions (${passedCount}/6 criteria pass): Expected returns do not adequately compensate for risk and initial outlay.`;
    }

    return {
      rating,
      badge,
      passedCount,
      totalCriteria: criteria.length,
      summary,
      conflicts,
      criteria
    };
  }

  /**
   * Master calculation function for Capital Budgeting Module.
   */
  function analyzeProject(input) {
    const errors = [];
    const invCheck = Utils.validateNumber(input.initialInvestment, {
      required: true, allowNegative: false, allowZero: false, label: 'Initial Investment'
    });
    const durCheck = Utils.validateNumber(input.duration, {
      required: true, allowNegative: false, allowZero: false, min: 1, max: 20, label: 'Project Duration (Years)'
    });
    const rateCheck = Utils.validatePercentage(input.discountRate, {
      required: true, min: 0, max: 200, label: 'Required Rate of Return / Discount Rate'
    });
    const salvageCheck = Utils.validateNumber(input.salvageValue ?? 0, {
      required: false, allowNegative: false, allowZero: true, label: 'Salvage Value'
    });
    const paybackLimitCheck = Utils.validateNumber(input.acceptablePayback ?? 3, {
      required: false, allowNegative: false, allowZero: false, min: 0.5, max: 20, label: 'Acceptable Payback Period'
    });
    const reqArrCheck = Utils.validatePercentage(input.requiredARR ?? 15, {
      required: false, min: 0, max: 200, label: 'Required ARR'
    });

    [invCheck, durCheck, rateCheck, salvageCheck, paybackLimitCheck, reqArrCheck].forEach((c) => {
      if (c.error) errors.push(c.error);
    });

    const duration = durCheck.value ? Math.round(durCheck.value) : 0;
    const rawFlows = Array.isArray(input.cashFlows) ? input.cashFlows : [];
    const yearlyInputRows = [];

    for (let i = 0; i < duration; i++) {
      const row = rawFlows[i] || {};
      const inflowVal = Utils.validateNumber(row.inflow, {
        required: true, allowNegative: true, allowZero: true, label: `Year ${i + 1} Cash Inflow`
      });
      const opexVal = Utils.validateNumber(row.opex ?? 0, {
        required: false, allowNegative: false, allowZero: true, label: `Year ${i + 1} Operating Expense`
      });
      if (inflowVal.error) errors.push(inflowVal.error);
      if (opexVal.error) errors.push(opexVal.error);
      yearlyInputRows.push({
        year: i + 1,
        inflow: inflowVal.value ?? 0,
        opex: opexVal.value ?? 0
      });
    }

    if (errors.length > 0 || duration <= 0) {
      return {
        valid: false,
        errors,
        projectName: input.projectName || 'Untitled Project',
        initialInvestment: invCheck.value,
        duration,
        discountRate: rateCheck.value,
        salvageValue: salvageCheck.value ?? 0,
        yearlyTable: [],
        npv: null,
        totalPV: null,
        irr: { valid: false, irrPercent: null, reason: 'Invalid inputs.' },
        pi: null,
        payback: { recovered: false, years: null, formatted: 'N/A' },
        discountedPayback: { recovered: false, years: null, formatted: 'N/A' },
        arr: { valid: false, arrPercent: null },
        feasibility: null
      };
    }

    const initialInvestment = invCheck.value;
    const discountRate = rateCheck.value;
    const salvageValue = salvageCheck.status === 'valid' ? salvageCheck.value : 0;
    const acceptablePayback = paybackLimitCheck.status === 'valid' ? paybackLimitCheck.value : Math.ceil(duration / 2);
    const requiredARR = reqArrCheck.status === 'valid' ? reqArrCheck.value : 15;

    const operatingNetCashFlows = yearlyInputRows.map((r) => r.inflow - r.opex);
    const netCashFlows = operatingNetCashFlows.map((cf, idx) =>
      idx === duration - 1 ? cf + salvageValue : cf
    );

    const npvResult = calculateNPV(initialInvestment, netCashFlows, discountRate);
    const payback = calculatePaybackPeriod(initialInvestment, netCashFlows);
    const discountedPayback = calculateDiscountedPaybackPeriod(initialInvestment, npvResult.presentValues);
    const arr = calculateARR({ initialInvestment, salvageValue, operatingNetCashFlows });
    const irr = calculateIRR(initialInvestment, netCashFlows);
    const pi = calculateProfitabilityIndex(npvResult.totalPV, initialInvestment);

    let cumCF = -initialInvestment;
    let cumDCF = -initialInvestment;
    const yearlyTable = yearlyInputRows.map((row, idx) => {
      const sv = idx === duration - 1 ? salvageValue : 0;
      const netCF = netCashFlows[idx];
      const df = npvResult.discountFactors[idx];
      const pv = npvResult.presentValues[idx];
      cumCF += netCF;
      cumDCF += pv;
      return {
        year: row.year,
        inflow: Utils.roundTo(row.inflow, 2),
        opex: Utils.roundTo(row.opex, 2),
        salvage: Utils.roundTo(sv, 2),
        netCashFlow: Utils.roundTo(netCF, 2),
        discountFactor: df,
        presentValue: pv,
        cumulativeCashFlow: Utils.roundTo(cumCF, 2),
        cumulativeDiscountedCashFlow: Utils.roundTo(cumDCF, 2)
      };
    });

    const feasibility = evaluateFeasibility({
      npv: npvResult.npv,
      irr,
      pi,
      payback,
      discountedPayback,
      arr,
      discountRate,
      duration,
      acceptablePayback,
      requiredARR
    });

    return {
      valid: true,
      errors: [],
      projectName: input.projectName || 'Capital Project',
      initialInvestment,
      duration,
      discountRate,
      salvageValue,
      acceptablePayback,
      requiredARR,
      totalInflows: Utils.roundTo(yearlyInputRows.reduce((s, r) => s + r.inflow, 0), 2),
      totalOpex: Utils.roundTo(yearlyInputRows.reduce((s, r) => s + r.opex, 0), 2),
      totalNetCashFlow: Utils.roundTo(netCashFlows.reduce((s, v) => s + v, 0), 2),
      yearlyTable,
      npv: npvResult.npv,
      totalPV: npvResult.totalPV,
      irr,
      pi,
      payback,
      discountedPayback,
      arr,
      feasibility
    };
  }

  return {
    calculatePaybackPeriod,
    calculateARR,
    calculateDiscountedPaybackPeriod,
    calculateNPV,
    calculateIRR,
    calculateProfitabilityIndex,
    evaluateFeasibility,
    analyzeProject
  };
}));
