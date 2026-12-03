/**
 * Module 3: Working Capital Estimation
 * Implements Gross & Net Working Capital, Current Ratio,
 * Inventory Holding Periods (RM, WIP, FG), Debtors Collection Period,
 * Creditors Payment Period, Cash Conversion Cycle (CCC), and customized recommendations.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const Utils = require('./utils.js');
    module.exports = factory(Utils);
  } else {
    root.FinDash = root.FinDash || {};
    root.FinDash.WorkingCapital = factory(root.FinDash.Utils);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Utils) {
  'use strict';

  /**
   * 1. Gross Working Capital = Total Current Assets
   */
  function calculateGrossWorkingCapital(currentAssets) {
    const items = [
      currentAssets.rawMaterial || 0,
      currentAssets.wip || 0,
      currentAssets.finishedGoods || 0,
      currentAssets.receivables || 0,
      currentAssets.cashAndBank || 0,
      currentAssets.otherAssets || 0
    ];
    return Utils.roundTo(items.reduce((s, v) => s + v, 0), 2);
  }

  /**
   * Total Current Liabilities
   */
  function calculateTotalCurrentLiabilities(currentLiabilities) {
    const items = [
      currentLiabilities.tradePayables || 0,
      currentLiabilities.outstandingExpenses || 0,
      currentLiabilities.shortTermLoans || 0,
      currentLiabilities.otherLiabilities || 0
    ];
    return Utils.roundTo(items.reduce((s, v) => s + v, 0), 2);
  }

  /**
   * 2. Net Working Capital = Current Assets - Current Liabilities
   */
  function calculateNetWorkingCapital(totalCurrentAssets, totalCurrentLiabilities) {
    return Utils.roundTo(totalCurrentAssets - totalCurrentLiabilities, 2);
  }

  /**
   * 3. Current Ratio = Current Assets / Current Liabilities
   */
  function calculateCurrentRatio(totalCurrentAssets, totalCurrentLiabilities) {
    if (totalCurrentLiabilities === 0) {
      return {
        ratio: null,
        status: totalCurrentAssets > 0 ? 'No Current Liabilities' : 'N/A',
        warning: totalCurrentAssets > 0 ? 'Current Liabilities are ₹0; Current Ratio is undefined (division by zero).' : null
      };
    }
    const ratio = Utils.roundTo(totalCurrentAssets / totalCurrentLiabilities, 2);
    let status = 'Optimal';
    if (ratio < 1.0) status = 'Critical (< 1.0)';
    else if (ratio < 1.33) status = 'Tight (1.0 - 1.33)';
    else if (ratio > 3.0) status = 'Excess Liquidity (> 3.0)';
    return { ratio, status, warning: null };
  }

  /**
   * Helper for holding/collection/payment period in days.
   */
  function computePeriodDays(averageBalance, annualFlow, operatingDays, label) {
    if (averageBalance === 0 && annualFlow === 0) {
      return { days: 0, warning: null };
    }
    if (annualFlow <= 0) {
      return {
        days: null,
        warning: `${label}: Annual denominator is zero, cannot divide by zero.`
      };
    }
    return {
      days: Utils.roundTo((averageBalance / annualFlow) * operatingDays, 2),
      warning: null
    };
  }

  /**
   * 4. Inventory Holding Periods (RM, WIP, FG, and Total)
   */
  function calculateInventoryHoldingPeriods(ops) {
    const days = ops.operatingDays || 365;
    const rm = computePeriodDays(ops.avgRawMaterial || 0, ops.annualRawMaterialConsumption || 0, days, 'Raw Material Holding Period');
    const wip = computePeriodDays(ops.avgWIP || 0, ops.annualProductionCost || 0, days, 'WIP Holding Period');
    const fg = computePeriodDays(ops.avgFinishedGoods || 0, ops.annualCOGS || 0, days, 'Finished Goods Holding Period');

    const warnings = [rm.warning, wip.warning, fg.warning].filter(Boolean);
    const allValid = rm.days !== null && wip.days !== null && fg.days !== null;
    const totalInventoryDays = allValid ? Utils.roundTo(rm.days + wip.days + fg.days, 2) : null;

    return {
      rawMaterialDays: rm.days,
      wipDays: wip.days,
      finishedGoodsDays: fg.days,
      totalInventoryDays,
      warnings
    };
  }

  /**
   * 5. Debtors Collection Period = (Average Trade Receivables / Annual Credit Sales) × Operating Days
   */
  function calculateDebtorsCollectionPeriod(avgReceivables, annualCreditSales, operatingDays = 365) {
    return computePeriodDays(avgReceivables || 0, annualCreditSales || 0, operatingDays, 'Debtors Collection Period');
  }

  /**
   * 6. Creditors Payment Period = (Average Trade Payables / Annual Credit Purchases) × Operating Days
   */
  function calculateCreditorsPaymentPeriod(avgPayables, annualCreditPurchases, operatingDays = 365) {
    return computePeriodDays(avgPayables || 0, annualCreditPurchases || 0, operatingDays, 'Creditors Payment Period');
  }

  /**
   * 7. Cash Conversion Cycle (CCC) = Inventory Holding Period + Debtors Collection Period - Creditors Payment Period
   */
  function calculateCashConversionCycle(totalInventoryDays, debtorsDays, creditorsDays) {
    if (totalInventoryDays === null || debtorsDays === null || creditorsDays === null) {
      return null;
    }
    return Utils.roundTo(totalInventoryDays + debtorsDays - creditorsDays, 2);
  }

  /**
   * Generates customized, data-driven working capital recommendations.
   */
  function generateRecommendations(result, currency = 'INR') {
    const recs = [];
    const {
      netWorkingCapital,
      currentRatio,
      inventoryPeriods,
      debtorsDays,
      creditorsDays,
      cashConversionCycle,
      totalCurrentAssets
    } = result;

    if (netWorkingCapital < 0) {
      recs.push({
        severity: 'danger',
        title: 'Negative Net Working Capital Alert',
        detail: `Net Working Capital is ${Utils.formatCurrency(netWorkingCapital, { currency })}. Current liabilities exceed current assets, creating short-term liquidity and solvency strain. Review short-term borrowings and consider converting short-term debt into longer-term financing.`
      });
    } else if (netWorkingCapital > 0) {
      recs.push({
        severity: 'success',
        title: 'Positive Working Capital Cushion',
        detail: `Net Working Capital stands at ${Utils.formatCurrency(netWorkingCapital, { currency })}, providing a positive liquidity buffer for day-to-day operations.`
      });
    }

    if (currentRatio.ratio !== null) {
      if (currentRatio.ratio < 1.33) {
        recs.push({
          severity: currentRatio.ratio < 1.0 ? 'danger' : 'warning',
          title: `Low Current Ratio (${currentRatio.ratio.toFixed(2)}x)`,
          detail: `Current Ratio of ${currentRatio.ratio.toFixed(2)}x is below the conservative Indian banking benchmark of 1.33x. Strengthen liquid current assets, retain earnings, or reduce short-term obligations.`
        });
      } else if (currentRatio.ratio > 3.0) {
        recs.push({
          severity: 'info',
          title: `Excess Liquidity Detected (${currentRatio.ratio.toFixed(2)}x)`,
          detail: `Current Ratio of ${currentRatio.ratio.toFixed(2)}x indicates potentially idle cash or excess inventory/receivables that could be deployed into higher-yielding growth investments.`
        });
      }
    }

    if (inventoryPeriods.totalInventoryDays !== null && inventoryPeriods.totalInventoryDays > 60) {
      recs.push({
        severity: 'warning',
        title: `High Inventory Holding Period (${inventoryPeriods.totalInventoryDays.toFixed(1)} days)`,
        detail: `Capital remains tied up in stock for ${inventoryPeriods.totalInventoryDays.toFixed(1)} days (RM: ${(inventoryPeriods.rawMaterialDays || 0).toFixed(1)}d, WIP: ${(inventoryPeriods.wipDays || 0).toFixed(1)}d, FG: ${(inventoryPeriods.finishedGoodsDays || 0).toFixed(1)}d). Implement Just-in-Time (JIT) procurement, ABC inventory control, and faster production scheduling.`
      });
    }

    if (debtorsDays !== null && debtorsDays > 45) {
      recs.push({
        severity: 'warning',
        title: `Extended Debtors Collection Period (${debtorsDays.toFixed(1)} days)`,
        detail: `Customers take an average of ${debtorsDays.toFixed(1)} days to pay. Tighten credit screening, introduce early-payment discounts (e.g., 2/10 net 30), and automate overdue invoice follow-ups.`
      });
    }

    if (creditorsDays !== null && creditorsDays > 0 && creditorsDays < 30 && totalCurrentAssets > 0) {
      recs.push({
        severity: 'info',
        title: `Short Creditors Payment Period (${creditorsDays.toFixed(1)} days)`,
        detail: `Suppliers are being paid within ${creditorsDays.toFixed(1)} days. Negotiate extended supplier credit terms (45–60 days) to utilize spontaneous interest-free trade credit and reduce working capital loan needs.`
      });
    }

    if (cashConversionCycle !== null) {
      if (cashConversionCycle > 75) {
        recs.push({
          severity: 'warning',
          title: `Long Cash Conversion Cycle (${cashConversionCycle.toFixed(1)} days)`,
          detail: `Your business takes ${cashConversionCycle.toFixed(1)} days to convert cash invested in raw materials back into cash from sales. Focusing on faster receivable collection and leaner finished-goods stock will free up cash.`
        });
      } else if (cashConversionCycle <= 0) {
        recs.push({
          severity: 'success',
          title: `Negative Cash Conversion Cycle (${cashConversionCycle.toFixed(1)} days)`,
          detail: `Supplier credit (${(creditorsDays || 0).toFixed(1)} days) exceeds combined inventory and receivables cycles, allowing operations to self-finance working capital.`
        });
      } else {
        recs.push({
          severity: 'success',
          title: `Healthy Cash Conversion Cycle (${cashConversionCycle.toFixed(1)} days)`,
          detail: `A ${cashConversionCycle.toFixed(1)}-day cycle reflects balanced inventory velocity, receivables collection, and supplier credit utilization.`
        });
      }
    }

    return recs;
  }

  /**
   * Master calculation function for Working Capital Module.
   */
  function analyzeWorkingCapital(input, currency = 'INR') {
    const errors = [];
    const warnings = [];

    const caFields = [
      ['rawMaterial', 'Raw Material Inventory'],
      ['wip', 'Work-in-Progress (WIP)'],
      ['finishedGoods', 'Finished Goods Inventory'],
      ['receivables', 'Trade Receivables'],
      ['cashAndBank', 'Cash and Bank Balance'],
      ['otherAssets', 'Other Current Assets']
    ];

    const clFields = [
      ['tradePayables', 'Trade Payables'],
      ['outstandingExpenses', 'Outstanding Expenses'],
      ['shortTermLoans', 'Short-Term Loans'],
      ['otherLiabilities', 'Other Current Liabilities']
    ];

    const opsFields = [
      ['annualRawMaterialConsumption', 'Annual Raw Material Consumption'],
      ['annualProductionCost', 'Annual Production Cost'],
      ['annualCOGS', 'Annual Cost of Goods Sold (COGS)'],
      ['annualCreditSales', 'Annual Credit Sales'],
      ['annualCreditPurchases', 'Annual Credit Purchases'],
      ['avgRawMaterial', 'Average Raw Material Inventory'],
      ['avgWIP', 'Average WIP Inventory'],
      ['avgFinishedGoods', 'Average Finished Goods Inventory'],
      ['avgReceivables', 'Average Trade Receivables'],
      ['avgPayables', 'Average Trade Payables']
    ];

    const currentAssets = {};
    caFields.forEach(([key, label]) => {
      const check = Utils.validateNumber(input.currentAssets?.[key] ?? 0, { allowNegative: false, allowZero: true, label });
      if (check.error) errors.push(check.error);
      currentAssets[key] = check.value ?? 0;
    });

    const currentLiabilities = {};
    clFields.forEach(([key, label]) => {
      const check = Utils.validateNumber(input.currentLiabilities?.[key] ?? 0, { allowNegative: false, allowZero: true, label });
      if (check.error) errors.push(check.error);
      currentLiabilities[key] = check.value ?? 0;
    });

    const operations = {};
    opsFields.forEach(([key, label]) => {
      const check = Utils.validateNumber(input.operations?.[key] ?? 0, { allowNegative: false, allowZero: true, label });
      if (check.error) errors.push(check.error);
      operations[key] = check.value ?? 0;
    });

    const daysCheck = Utils.validateNumber(input.operations?.operatingDays ?? 365, {
      required: true, allowNegative: false, allowZero: false, min: 1, max: 366, label: 'Number of Operating Days'
    });
    if (daysCheck.error) errors.push(daysCheck.error);
    operations.operatingDays = daysCheck.value ?? 365;

    const grossWorkingCapital = calculateGrossWorkingCapital(currentAssets);
    const totalCurrentLiabilities = calculateTotalCurrentLiabilities(currentLiabilities);
    const netWorkingCapital = calculateNetWorkingCapital(grossWorkingCapital, totalCurrentLiabilities);
    const currentRatio = calculateCurrentRatio(grossWorkingCapital, totalCurrentLiabilities);
    if (currentRatio.warning) warnings.push(currentRatio.warning);

    const inventoryPeriods = calculateInventoryHoldingPeriods(operations);
    warnings.push(...inventoryPeriods.warnings);

    const debtors = calculateDebtorsCollectionPeriod(operations.avgReceivables, operations.annualCreditSales, operations.operatingDays);
    if (debtors.warning) warnings.push(debtors.warning);

    const creditors = calculateCreditorsPaymentPeriod(operations.avgPayables, operations.annualCreditPurchases, operations.operatingDays);
    if (creditors.warning) warnings.push(creditors.warning);

    const cashConversionCycle = calculateCashConversionCycle(
      inventoryPeriods.totalInventoryDays,
      debtors.days,
      creditors.days
    );

    const totalInventoryValue = Utils.roundTo(
      currentAssets.rawMaterial + currentAssets.wip + currentAssets.finishedGoods,
      2
    );

    const result = {
      valid: errors.length === 0,
      errors,
      warnings,
      currentAssets,
      currentLiabilities,
      operations,
      grossWorkingCapital,
      totalCurrentLiabilities,
      netWorkingCapital,
      currentRatio,
      totalInventoryValue,
      inventoryPeriods,
      debtorsDays: debtors.days,
      creditorsDays: creditors.days,
      cashConversionCycle
    };

    result.recommendations = generateRecommendations(result, currency);
    return result;
  }

  return {
    calculateGrossWorkingCapital,
    calculateTotalCurrentLiabilities,
    calculateNetWorkingCapital,
    calculateCurrentRatio,
    calculateInventoryHoldingPeriods,
    calculateDebtorsCollectionPeriod,
    calculateCreditorsPaymentPeriod,
    calculateCashConversionCycle,
    generateRecommendations,
    analyzeWorkingCapital
  };
}));
