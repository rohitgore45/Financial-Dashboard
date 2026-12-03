/**
 * Module 1: Estimation of Cost of Capital
 * Implements Cost of Equity (Dividend Growth Model), Cost of Preference Capital,
 * Cost of Debt (Before-tax, After-tax & Redeemable Approximate Yield), and WACC.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const Utils = require('./utils.js');
    module.exports = factory(Utils);
  } else {
    root.FinDash = root.FinDash || {};
    root.FinDash.CostOfCapital = factory(root.FinDash.Utils);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Utils) {
  'use strict';

  const SOURCE_CATEGORIES = {
    Equity: ['Equity Shares', 'Retained Earnings', 'New Equity Issue'],
    Preference: ['Preference Shares', 'Redeemable Preference Shares', 'Irredeemable Preference Shares'],
    Debt: ['Bank Term Loan', 'Debentures', 'Bonds', 'Bank Overdraft', 'Other Borrowings']
  };

  function getCategoryForSource(sourceType) {
    for (const [category, types] of Object.entries(SOURCE_CATEGORIES)) {
      if (types.includes(sourceType)) return category;
    }
    return 'Equity';
  }

  /**
   * Calculates Cost of Equity using the Dividend Growth Model (Gordon Growth Model):
   * Ke = (D1 / (P0 - F)) + g  (reduces to Ke = (D1 / P0) + g when F = 0)
   *
   * @param {Object} params
   * @param {number} params.marketPrice Current Market Price (P0)
   * @param {number} params.expectedDividend Expected Dividend next year (D1)
   * @param {number} params.growthRate Annual dividend growth rate g (%)
   * @param {number} [params.flotationCost=0] Issue / Flotation Cost per share (F)
   * @returns {{ valid: boolean, costPercent: number|null, dividendYieldPercent: number|null, netProceeds: number|null, formula: string, errors: string[] }}
   */
  function calculateCostOfEquity(params) {
    const errors = [];
    const p0Check = Utils.validateNumber(params.marketPrice, {
      required: true, allowNegative: false, allowZero: false, label: 'Current Market Price (P0)'
    });
    const d1Check = Utils.validateNumber(params.expectedDividend, {
      required: true, allowNegative: false, allowZero: true, label: 'Expected Dividend (D1)'
    });
    const gCheck = Utils.validatePercentage(params.growthRate ?? 0, {
      required: false, min: -50, max: 100, label: 'Growth Rate (g)'
    });
    const fCheck = Utils.validateNumber(params.flotationCost ?? 0, {
      required: false, allowNegative: false, allowZero: true, label: 'Issue / Flotation Cost (F)'
    });

    [p0Check, d1Check, gCheck, fCheck].forEach((c) => {
      if (c.error) errors.push(c.error);
    });

    if (errors.length > 0) {
      return { valid: false, costPercent: null, dividendYieldPercent: null, netProceeds: null, formula: 'Ke = (D1 / P0) + g', errors };
    }

    const P0 = p0Check.value;
    const D1 = d1Check.value;
    const g = gCheck.value;
    const F = fCheck.value;
    const netProceeds = P0 - F;

    if (netProceeds <= 0) {
      errors.push('Net proceeds (Market Price - Flotation Cost) must be greater than zero.');
      return { valid: false, costPercent: null, dividendYieldPercent: null, netProceeds, formula: 'Ke = [D1 / (P0 - F)] + g', errors };
    }

    const dividendYieldPercent = (D1 / netProceeds) * 100;
    const costPercent = dividendYieldPercent + g;
    const formula = F > 0
      ? 'Ke = [D1 / (P0 - F)] + g'
      : 'Ke = (D1 / P0) + g';

    return {
      valid: true,
      costPercent: Utils.roundTo(costPercent, 4),
      dividendYieldPercent: Utils.roundTo(dividendYieldPercent, 4),
      netProceeds: Utils.roundTo(netProceeds, 2),
      formula,
      errors
    };
  }

  /**
   * Calculates Cost of Preference Capital:
   * - Irredeemable / Standard: Kp = Dp / (P0 - F)
   * - Redeemable (when isRedeemable && maturityPeriod > 0): Approximate yield:
   *   Kp = [Dp + (RV - NP) / n] / [(RV + NP) / 2]
   *
   * @param {Object} params
   * @returns {{ valid: boolean, costPercent: number|null, netProceeds: number|null, isApproximate: boolean, formula: string, errors: string[] }}
   */
  function calculateCostOfPreference(params) {
    const errors = [];
    const dpCheck = Utils.validateNumber(params.annualDividend, {
      required: true, allowNegative: false, allowZero: true, label: 'Annual Preference Dividend (Dp)'
    });
    const p0Check = Utils.validateNumber(params.marketPrice, {
      required: true, allowNegative: false, allowZero: false, label: 'Current Market Price (P0)'
    });
    const fCheck = Utils.validateNumber(params.flotationCost ?? 0, {
      required: false, allowNegative: false, allowZero: true, label: 'Issue Cost (F)'
    });

    [dpCheck, p0Check, fCheck].forEach((c) => {
      if (c.error) errors.push(c.error);
    });

    const isRedeemable = Boolean(params.isRedeemable);
    let nCheck = { value: 0, error: null };
    let rvCheck = { value: p0Check.value || 0, error: null };

    if (isRedeemable) {
      nCheck = Utils.validateNumber(params.maturityPeriod, {
        required: true, allowNegative: false, allowZero: false, min: 1, max: 50, label: 'Maturity Period (n)'
      });
      if (nCheck.error) errors.push(nCheck.error);
      if (params.redemptionValue !== undefined && params.redemptionValue !== '' && params.redemptionValue !== null) {
        rvCheck = Utils.validateNumber(params.redemptionValue, {
          required: false, allowNegative: false, allowZero: false, label: 'Redemption Value (RV)'
        });
        if (rvCheck.error) errors.push(rvCheck.error);
      }
    }

    if (errors.length > 0) {
      return {
        valid: false,
        costPercent: null,
        netProceeds: null,
        isApproximate: isRedeemable,
        formula: isRedeemable ? 'Kp ≈ [Dp + (RV - NP)/n] / [(RV + NP)/2]' : 'Kp = Dp / (P0 - F)',
        errors
      };
    }

    const Dp = dpCheck.value;
    const P0 = p0Check.value;
    const F = fCheck.value;
    const NP = P0 - F;

    if (NP <= 0) {
      errors.push('Net proceeds (P0 - Issue Cost) must be greater than zero.');
      return { valid: false, costPercent: null, netProceeds: NP, isApproximate: false, formula: 'Kp = Dp / (P0 - F)', errors };
    }

    if (isRedeemable) {
      const n = nCheck.value;
      const RV = (params.redemptionValue !== undefined && params.redemptionValue !== '' && params.redemptionValue !== null)
        ? rvCheck.value
        : P0;
      const avgValue = (RV + NP) / 2;
      if (avgValue <= 0) {
        errors.push('Average of Redemption Value and Net Proceeds must be positive.');
        return { valid: false, costPercent: null, netProceeds: NP, isApproximate: true, formula: 'Kp ≈ [Dp + (RV - NP)/n] / [(RV + NP)/2]', errors };
      }
      const kp = ((Dp + (RV - NP) / n) / avgValue) * 100;
      return {
        valid: true,
        costPercent: Utils.roundTo(kp, 4),
        netProceeds: Utils.roundTo(NP, 2),
        isApproximate: true,
        formula: 'Kp ≈ [Dp + (RV - NP) / n] / [(RV + NP) / 2] (Approximate Yield)',
        errors
      };
    }

    const kp = (Dp / NP) * 100;
    return {
      valid: true,
      costPercent: Utils.roundTo(kp, 4),
      netProceeds: Utils.roundTo(NP, 2),
      isApproximate: false,
      formula: 'Kp = Dp / (P0 - F)',
      errors
    };
  }

  /**
   * Calculates Before-Tax and After-Tax Cost of Debt:
   * - Irredeemable / Standard Loan:
   *     Kd (Before Tax) = Annual Interest / Net Proceeds (or Interest Rate if Face Value = Net Proceeds)
   *     Kd (After Tax) = Kd (Before Tax) * (1 - Tax Rate)
   * - Redeemable Debt (maturityPeriod > 0 and isRedeemable):
   *     Approximate YTM: Kd (Before Tax) ≈ [I + (RV - NP) / n] / [(RV + NP) / 2]
   *     Kd (After Tax) = Kd (Before Tax) * (1 - Tax Rate)
   *
   * @param {Object} params
   * @returns {{ valid: boolean, beforeTaxPercent: number|null, afterTaxPercent: number|null, annualInterest: number|null, netProceeds: number|null, isApproximate: boolean, formula: string, errors: string[] }}
   */
  function calculateCostOfDebt(params) {
    const errors = [];
    const rateCheck = Utils.validatePercentage(params.interestRate, {
      required: true, min: 0, max: 100, label: 'Annual Interest Rate'
    });
    const taxCheck = Utils.validatePercentage(params.taxRate ?? 0, {
      required: true, min: 0, max: 100, label: 'Tax Rate'
    });
    const fvCheck = Utils.validateNumber(params.faceValue ?? 100, {
      required: false, allowNegative: false, allowZero: false, label: 'Face Value'
    });
    const mvCheck = Utils.validateNumber(params.marketValue, {
      required: false, allowNegative: false, allowZero: false, label: 'Market Value'
    });
    const issueCheck = Utils.validateNumber(params.issueCost ?? 0, {
      required: false, allowNegative: false, allowZero: true, label: 'Issue Cost'
    });
    const maturityCheck = Utils.validateNumber(params.maturityPeriod, {
      required: false, allowNegative: false, allowZero: true, max: 100, label: 'Maturity Period'
    });
    const rvCheck = Utils.validateNumber(params.redemptionValue, {
      required: false, allowNegative: false, allowZero: false, label: 'Redemption Value'
    });

    [rateCheck, taxCheck, issueCheck, maturityCheck].forEach((c) => {
      if (c.error) errors.push(c.error);
    });
    if (params.faceValue !== '' && params.faceValue !== null && params.faceValue !== undefined && fvCheck.error) {
      errors.push(fvCheck.error);
    }
    if (params.marketValue !== '' && params.marketValue !== null && params.marketValue !== undefined && mvCheck.error) {
      errors.push(mvCheck.error);
    }
    if (params.redemptionValue !== '' && params.redemptionValue !== null && params.redemptionValue !== undefined && rvCheck.error) {
      errors.push(rvCheck.error);
    }

    if (errors.length > 0) {
      return {
        valid: false,
        beforeTaxPercent: null,
        afterTaxPercent: null,
        annualInterest: null,
        netProceeds: null,
        isApproximate: false,
        formula: 'Kd = Kd (Before Tax) × (1 - t)',
        errors
      };
    }

    const r = rateCheck.value;
    const t = taxCheck.value / 100;
    const FV = (params.faceValue !== '' && params.faceValue !== null && params.faceValue !== undefined) ? fvCheck.value : 100;
    const hasMV = params.marketValue !== '' && params.marketValue !== null && params.marketValue !== undefined && mvCheck.value > 0;
    const basePrice = hasMV ? mvCheck.value : FV;
    const F = issueCheck.value;
    const NP = basePrice - F;
    const n = maturityCheck.value || 0;
    const isRedeemable = Boolean(params.isRedeemable) && n > 0;

    if (NP <= 0) {
      errors.push('Net proceeds (Market/Face Value - Issue Cost) must be greater than zero.');
      return {
        valid: false,
        beforeTaxPercent: null,
        afterTaxPercent: null,
        annualInterest: null,
        netProceeds: NP,
        isApproximate: isRedeemable,
        formula: 'Kd = Kd (Before Tax) × (1 - t)',
        errors
      };
    }

    const annualInterest = FV * (r / 100);
    let beforeTaxPercent;
    let formula;

    if (isRedeemable) {
      const RV = (params.redemptionValue !== '' && params.redemptionValue !== null && params.redemptionValue !== undefined && rvCheck.value > 0)
        ? rvCheck.value
        : FV;
      const avgCap = (RV + NP) / 2;
      if (avgCap <= 0) {
        errors.push('Average of Redemption Value and Net Proceeds must be positive.');
        return { valid: false, beforeTaxPercent: null, afterTaxPercent: null, annualInterest, netProceeds: NP, isApproximate: true, formula: '', errors };
      }
      beforeTaxPercent = ((annualInterest + (RV - NP) / n) / avgCap) * 100;
      formula = 'Kd(pre-tax) ≈ [I + (RV - NP)/n] / [(RV + NP)/2]; Kd = Kd(pre-tax) × (1 - t) [Approximate Yield]';
    } else if (hasMV || F > 0) {
      beforeTaxPercent = (annualInterest / NP) * 100;
      formula = 'Kd(pre-tax) = Annual Interest / Net Proceeds; Kd = Kd(pre-tax) × (1 - t)';
    } else {
      beforeTaxPercent = r;
      formula = 'Kd = Kd (Before Tax) × (1 - Tax Rate)';
    }

    const afterTaxPercent = beforeTaxPercent * (1 - t);

    return {
      valid: true,
      beforeTaxPercent: Utils.roundTo(beforeTaxPercent, 4),
      afterTaxPercent: Utils.roundTo(afterTaxPercent, 4),
      annualInterest: Utils.roundTo(annualInterest, 2),
      netProceeds: Utils.roundTo(NP, 2),
      isApproximate: isRedeemable,
      formula,
      errors
    };
  }

  /**
   * Computes individual cost for any source object.
   */
  function computeSourceCost(source) {
    const category = source.category || getCategoryForSource(source.sourceType);
    const amountCheck = Utils.validateNumber(source.amount, {
      required: true, allowNegative: false, allowZero: true, label: `${source.sourceType || category} Amount`
    });
    const errors = [];
    if (amountCheck.error) errors.push(amountCheck.error);

    let calc;
    if (category === 'Equity') {
      calc = calculateCostOfEquity({
        marketPrice: source.marketPrice,
        expectedDividend: source.expectedDividend,
        growthRate: source.growthRate,
        flotationCost: source.sourceType === 'Retained Earnings' ? 0 : (source.flotationCost ?? 0)
      });
    } else if (category === 'Preference') {
      calc = calculateCostOfPreference({
        annualDividend: source.annualDividend,
        marketPrice: source.marketPrice,
        flotationCost: source.flotationCost ?? 0,
        isRedeemable: source.sourceType === 'Redeemable Preference Shares' || Boolean(source.isRedeemable),
        maturityPeriod: source.maturityPeriod,
        redemptionValue: source.redemptionValue
      });
    } else {
      calc = calculateCostOfDebt({
        interestRate: source.interestRate,
        faceValue: source.faceValue ?? source.amount,
        marketValue: source.marketValue,
        taxRate: source.taxRate,
        issueCost: source.issueCost ?? 0,
        maturityPeriod: source.maturityPeriod ?? 0,
        redemptionValue: source.redemptionValue,
        isRedeemable: Boolean(source.isRedeemable) || ((source.sourceType === 'Debentures' || source.sourceType === 'Bonds') && Number(source.maturityPeriod) > 0)
      });
    }

    if (!calc.valid) {
      errors.push(...calc.errors);
    }

    const costPercent = category === 'Debt' ? calc.afterTaxPercent : calc.costPercent;
    return {
      ...source,
      category,
      amount: amountCheck.value !== null ? amountCheck.value : 0,
      costPercent,
      beforeTaxCostPercent: category === 'Debt' ? calc.beforeTaxPercent : costPercent,
      isApproximate: Boolean(calc.isApproximate),
      formula: calc.formula,
      valid: errors.length === 0 && costPercent !== null,
      errors
    };
  }

  /**
   * Calculates Weighted Average Cost of Capital (WACC):
   * WACC = (We × Ke) + (Wp × Kp) + (Wd × Kd)
   *
   * @param {Array<Object>} sources
   * @returns {Object}
   */
  function calculateWACC(sources) {
    if (!Array.isArray(sources) || sources.length === 0) {
      return {
        valid: false,
        totalCapital: 0,
        equityAmount: 0,
        preferenceAmount: 0,
        debtAmount: 0,
        equityWeight: 0,
        preferenceWeight: 0,
        debtWeight: 0,
        costOfEquity: null,
        costOfPreference: null,
        costOfDebt: null,
        waccPercent: null,
        rows: [],
        errors: ['Add at least one source of finance to calculate WACC.']
      };
    }

    const computedRows = sources.map(computeSourceCost);
    const allErrors = [];
    computedRows.forEach((row, idx) => {
      if (!row.valid) {
        row.errors.forEach((err) => allErrors.push(`Row ${idx + 1} (${row.sourceType || row.category}): ${err}`));
      }
    });

    const totalCapital = computedRows.reduce((sum, r) => sum + (Number.isFinite(r.amount) ? r.amount : 0), 0);
    if (totalCapital <= 0) {
      allErrors.push('Total Capital must be greater than zero to compute capital weights.');
    }

    const rowsWithWeights = computedRows.map((r) => {
      const weight = totalCapital > 0 ? r.amount / totalCapital : 0;
      const weightedCost = r.costPercent !== null ? weight * r.costPercent : null;
      return {
        ...r,
        weight,
        weightPercent: Utils.roundTo(weight * 100, 2),
        weightedCostPercent: weightedCost !== null ? Utils.roundTo(weightedCost, 4) : null
      };
    });

    const sumCat = (cat) => rowsWithWeights.filter((r) => r.category === cat);
    const calcCatSummary = (cat) => {
      const catRows = sumCat(cat);
      const amount = catRows.reduce((s, r) => s + r.amount, 0);
      const weight = totalCapital > 0 ? amount / totalCapital : 0;
      let avgCost = null;
      if (amount > 0 && catRows.every((r) => r.costPercent !== null)) {
        const weightedSum = catRows.reduce((s, r) => s + (r.amount / amount) * r.costPercent, 0);
        avgCost = Utils.roundTo(weightedSum, 4);
      } else if (catRows.length > 0 && amount === 0 && catRows.every((r) => r.costPercent !== null)) {
        avgCost = Utils.roundTo(catRows.reduce((s, r) => s + r.costPercent, 0) / catRows.length, 4);
      }
      return { amount, weight, weightPercent: Utils.roundTo(weight * 100, 2), avgCost };
    };

    const eq = calcCatSummary('Equity');
    const pref = calcCatSummary('Preference');
    const debt = calcCatSummary('Debt');

    let waccPercent = null;
    const valid = allErrors.length === 0 && totalCapital > 0;
    if (totalCapital > 0 && rowsWithWeights.every((r) => r.costPercent !== null)) {
      const rawWacc =
        (eq.weight * (eq.avgCost || 0)) +
        (pref.weight * (pref.avgCost || 0)) +
        (debt.weight * (debt.avgCost || 0));
      waccPercent = Utils.roundTo(rawWacc, 4);
    }

    const result = {
      valid,
      totalCapital: Utils.roundTo(totalCapital, 2),
      equityAmount: Utils.roundTo(eq.amount, 2),
      preferenceAmount: Utils.roundTo(pref.amount, 2),
      debtAmount: Utils.roundTo(debt.amount, 2),
      equityWeight: eq.weightPercent,
      preferenceWeight: pref.weightPercent,
      debtWeight: debt.weightPercent,
      costOfEquity: eq.avgCost,
      costOfPreference: pref.avgCost,
      costOfDebt: debt.avgCost,
      waccPercent,
      rows: rowsWithWeights,
      errors: allErrors
    };

    result.interpretation = interpretWACC(result);
    return result;
  }

  /**
   * Generates academic & managerial interpretation of the WACC result.
   */
  function interpretWACC(waccResult) {
    if (!waccResult || waccResult.waccPercent === null) {
      return {
        level: 'Incomplete',
        badge: 'warning',
        summary: 'Enter valid capital amounts and cost parameters to generate a WACC interpretation.',
        points: []
      };
    }

    const wacc = waccResult.waccPercent;
    const debtRatio = waccResult.debtWeight;
    const equityRatio = waccResult.equityWeight;
    let level, badge, summary;

    if (wacc < 10) {
      level = 'Low Cost of Capital';
      badge = 'success';
      summary = `Your WACC of ${wacc.toFixed(2)}% is relatively low, giving the business a lower hurdle rate for new investments and stronger NPV potential.`;
    } else if (wacc <= 14) {
      level = 'Moderate Cost of Capital';
      badge = 'info';
      summary = `Your WACC of ${wacc.toFixed(2)}% sits in a balanced range typical for growing Indian SMEs and mid-stage ventures. New projects must earn above ${wacc.toFixed(2)}% to create value.`;
    } else {
      level = 'High Cost of Capital';
      badge = 'danger';
      summary = `Your WACC of ${wacc.toFixed(2)}% is elevated, meaning investors and lenders require high returns. Only high-margin projects exceeding ${wacc.toFixed(2)}% will generate positive NPV.`;
    }

    const points = [];
    if (debtRatio === 0) {
      points.push('100% equity/preference financing means no debt tax-shield benefit. Introducing moderate low-cost term debt can lower overall WACC.');
    } else if (debtRatio > 60) {
      points.push(`Debt represents ${debtRatio.toFixed(1)}% of total capital. High financial leverage increases fixed interest obligations and bankruptcy risk, which may raise equity investors' required return.`);
    } else {
      points.push(`Debt accounts for ${debtRatio.toFixed(1)}% and Equity accounts for ${equityRatio.toFixed(1)}% of capital, providing tax-shield benefits without excessive leverage stress.`);
    }

    if (waccResult.costOfDebt !== null && waccResult.costOfEquity !== null && waccResult.costOfDebt < waccResult.costOfEquity) {
      points.push(`After-tax Cost of Debt (${waccResult.costOfDebt.toFixed(2)}%) is cheaper than Cost of Equity (${waccResult.costOfEquity.toFixed(2)}%) due to interest tax deductibility.`);
    }

    return { level, badge, summary, points };
  }

  return {
    SOURCE_CATEGORIES,
    getCategoryForSource,
    calculateCostOfEquity,
    calculateCostOfPreference,
    calculateCostOfDebt,
    computeSourceCost,
    calculateWACC,
    interpretWACC
  };
}));
