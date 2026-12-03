const test = require('node:test');
const assert = require('node:assert/strict');

const Utils = require('../js/utils.js');
const CostOfCapital = require('../js/cost-of-capital.js');
const CapitalBudgeting = require('../js/capital-budgeting.js');
const WorkingCapital = require('../js/working-capital.js');
const Sustainability = require('../js/sustainability.js');
const Storage = require('../js/storage.js');

test('Utils: Indian Rupee formatting and missing/zero/invalid validation', () => {
  assert.equal(Utils.formatCurrency(1000000), '₹10,00,000');
  assert.equal(Utils.formatCurrency(-250000), '-₹2,50,000');
  assert.equal(Utils.formatCurrency(12345678, { compact: true }), '₹1.23 Cr');
  assert.equal(Utils.formatYearsMonths(2.5), '2 years 6 months');
  assert.equal(Utils.formatYearsMonths(1.99), '2 years 0 months');

  const missing = Utils.validateNumber('', { required: true, label: 'Test' });
  assert.equal(missing.status, 'missing');
  assert.ok(missing.error.includes('required'));

  const zero = Utils.validateNumber(0, { required: true, allowZero: true, label: 'Test' });
  assert.equal(zero.status, 'valid');
  assert.equal(zero.value, 0);

  const zeroDisallowed = Utils.validateNumber(0, { required: true, allowZero: false, label: 'Test' });
  assert.equal(zeroDisallowed.status, 'invalid');

  const neg = Utils.validateNumber(-5, { allowNegative: false, label: 'Test' });
  assert.equal(neg.status, 'invalid');
});

test('Module 1: Cost of Equity, Preference (Irredeemable & Redeemable), Debt & WACC', () => {
  // 1. Ke = (D1 / P0) + g = (12 / 150) + 6% = 8% + 6% = 14.00%
  const ke1 = CostOfCapital.calculateCostOfEquity({
    marketPrice: 150, expectedDividend: 12, growthRate: 6, flotationCost: 0
  });
  assert.equal(ke1.valid, true);
  assert.equal(ke1.costPercent, 14);

  // 2. New Equity with flotation: Ke = [10 / (100 - 5)] + 5% = 10.5263% + 5% = 15.5263%
  const ke2 = CostOfCapital.calculateCostOfEquity({
    marketPrice: 100, expectedDividend: 10, growthRate: 5, flotationCost: 5
  });
  assert.equal(ke2.valid, true);
  assert.equal(ke2.costPercent, 15.5263);

  // 3. Irredeemable Preference: Kp = 11 / (100 - 2) = 11.2245%
  const kp1 = CostOfCapital.calculateCostOfPreference({
    annualDividend: 11, marketPrice: 100, flotationCost: 2, isRedeemable: false
  });
  assert.equal(kp1.valid, true);
  assert.equal(kp1.costPercent, 11.2245);

  // 4. Redeemable Preference (Approx): Dp=10, P0=100, F=4 (NP=96), RV=104, n=4
  // Kp ≈ [10 + (104 - 96)/4] / [(104 + 96)/2] = (10 + 2) / 100 = 12.00%
  const kp2 = CostOfCapital.calculateCostOfPreference({
    annualDividend: 10, marketPrice: 100, flotationCost: 4, redemptionValue: 104, maturityPeriod: 4, isRedeemable: true
  });
  assert.equal(kp2.valid, true);
  assert.equal(kp2.isApproximate, true);
  assert.equal(kp2.costPercent, 12);

  // 5. Irredeemable Debt: 12% interest, 25% tax -> 9.00%
  const kd1 = CostOfCapital.calculateCostOfDebt({
    interestRate: 12, faceValue: 400000, taxRate: 25, issueCost: 0, isRedeemable: false
  });
  assert.equal(kd1.valid, true);
  assert.equal(kd1.beforeTaxPercent, 12);
  assert.equal(kd1.afterTaxPercent, 9);

  // 6. Redeemable Debentures (Approx): FV=1000, rate=10% (I=100), MV=960, F=10 (NP=950), RV=1000, n=5, tax=30%
  // Kd(pre) ≈ [100 + (1000 - 950)/5] / [(1000 + 950)/2] = 110 / 975 = 11.2821%; After-tax = 7.8974%
  const kd2 = CostOfCapital.calculateCostOfDebt({
    interestRate: 10, faceValue: 1000, marketValue: 960, redemptionValue: 1000, issueCost: 10, maturityPeriod: 5, taxRate: 30, isRedeemable: true
  });
  assert.equal(kd2.valid, true);
  assert.equal(kd2.isApproximate, true);
  assert.equal(kd2.beforeTaxPercent, 11.2821);
  assert.equal(kd2.afterTaxPercent, 7.8974);

  // Invalid negative redemptionValue rejected
  const kdBadRv = CostOfCapital.calculateCostOfDebt({
    interestRate: 10, faceValue: 1000, redemptionValue: -500, maturityPeriod: 5, taxRate: 30, isRedeemable: true
  });
  assert.equal(kdBadRv.valid, false);

  // 7. Full 3-category WACC:
  // Equity: 5,00,000 @ 14% (We=0.5); Preference: 2,00,000 @ 12% (Wp=0.2); Debt: 3,00,000 @ 9% (Wd=0.3)
  // WACC = (0.5 * 14) + (0.2 * 12) + (0.3 * 9) = 7.0 + 2.4 + 2.7 = 12.10%
  const wacc = CostOfCapital.calculateWACC([
    { sourceType: 'Equity Shares', category: 'Equity', amount: 500000, marketPrice: 150, expectedDividend: 12, growthRate: 6, flotationCost: 0 },
    { sourceType: 'Redeemable Preference Shares', category: 'Preference', amount: 200000, annualDividend: 10, marketPrice: 100, flotationCost: 4, redemptionValue: 104, maturityPeriod: 4, isRedeemable: true },
    { sourceType: 'Bank Term Loan', category: 'Debt', amount: 300000, interestRate: 12, faceValue: 300000, taxRate: 25, issueCost: 0 }
  ]);
  assert.equal(wacc.valid, true);
  assert.equal(wacc.totalCapital, 1000000);
  assert.equal(wacc.equityWeight, 50);
  assert.equal(wacc.preferenceWeight, 20);
  assert.equal(wacc.debtWeight, 30);
  assert.equal(wacc.waccPercent, 12.1);
});

test('Module 2: Capital Budgeting manual textbook cases, salvage ARR & IRR edge cases', () => {
  // Case A: Uniform annuity
  // I0 = 1,00,000; 4 yrs of 40,000 inflow, 0 opex, 0 salvage, 10% rate
  // Payback = 2.5 yrs (2 years 6 months)
  // Discounted cash flows @ 10%: 36363.64, 33057.85, 30052.59, 27320.54 -> Total PV = 1,26,794.62; NPV = +26,794.62; PI = 1.2679
  // Discounted Payback: after Yr 3 cum DCF = 99474.08 - 100000 = -525.92; Yr 4 PV = 27320.54 -> 3 + 525.92/27320.54 = 3.0193 yrs (3 years 0 months)
  // ARR: Dep = 25,000; Avg Profit = 15,000; Avg Inv = 50,000 -> ARR = 30.00%
  // IRR ≈ 21.86%
  const res = CapitalBudgeting.analyzeProject({
    projectName: 'Textbook Case A',
    initialInvestment: 100000,
    duration: 4,
    discountRate: 10,
    salvageValue: 0,
    acceptablePayback: 3,
    requiredARR: 20,
    cashFlows: [
      { inflow: 40000, opex: 0 },
      { inflow: 40000, opex: 0 },
      { inflow: 40000, opex: 0 },
      { inflow: 40000, opex: 0 }
    ]
  });

  assert.equal(res.valid, true);
  assert.equal(res.payback.years, 2.5);
  assert.equal(res.payback.formatted, '2 years 6 months');
  assert.ok(Math.abs(res.discountedPayback.years - 3.0193) < 0.005);
  assert.ok(Math.abs(res.npv - 26794.62) < 0.05);
  assert.ok(Math.abs(res.pi - 1.2679) < 0.001);
  assert.equal(res.arr.arrPercent, 30);
  assert.equal(res.irr.valid, true);
  assert.ok(Math.abs(res.irr.irrPercent - 21.86) < 0.05);
  assert.equal(res.feasibility.rating, 'Highly Feasible');

  // Case B: Uneven flows with OpEx & Salvage Value
  // I0 = 1,00,000; Salvage = 20,000; n = 4; Annual Depreciation = (100000 - 20000)/4 = 20,000
  // Operating inflows - opex = [30,000, 30,000, 30,000, 30,000] -> Avg Profit = 30,000 - 20,000 = 10,000
  // Avg Investment = (100,000 + 20,000) / 2 = 60,000 -> ARR = 10,000 / 60,000 = 16.67%
  const resSalvage = CapitalBudgeting.analyzeProject({
    projectName: 'Salvage ARR Test',
    initialInvestment: 100000,
    duration: 4,
    discountRate: 10,
    salvageValue: 20000,
    acceptablePayback: '', // blank optional -> should fall back to ceil(4/2) = 2, NOT 0!
    requiredARR: '', // blank optional -> should fall back to 15%
    cashFlows: [
      { inflow: 50000, opex: 20000 },
      { inflow: 50000, opex: 20000 },
      { inflow: 50000, opex: 20000 },
      { inflow: 50000, opex: 20000 }
    ]
  });
  assert.equal(resSalvage.valid, true);
  assert.equal(resSalvage.acceptablePayback, 2);
  assert.equal(resSalvage.requiredARR, 15);
  assert.equal(resSalvage.arr.annualDepreciation, 20000);
  assert.equal(resSalvage.arr.avgAccountingProfit, 10000);
  assert.equal(resSalvage.arr.avgInvestment, 60000);
  assert.equal(resSalvage.arr.arrPercent, 16.67);

  // Case C: IRR edge cases
  // Negative IRR: I0 = 100,000, CF = [20k, 20k, 20k] -> IRR ≈ -21.75%
  const negIrr = CapitalBudgeting.calculateIRR(100000, [20000, 20000, 20000]);
  assert.equal(negIrr.valid, true);
  assert.ok(Math.abs(negIrr.irrPercent - (-21.75)) < 0.1);

  // Zero IRR: I0 = 100,000, CF = [50k, 50k] -> IRR = 0.00%
  const zeroIrr = CapitalBudgeting.calculateIRR(100000, [50000, 50000]);
  assert.equal(zeroIrr.valid, true);
  assert.equal(zeroIrr.irrPercent, 0);

  // Extreme positive IRR: I0 = 1,000, CF = [10,000] -> IRR = 900.00%
  const highIrr = CapitalBudgeting.calculateIRR(1000, [10000]);
  assert.equal(highIrr.valid, true);
  assert.equal(highIrr.irrPercent, 900);

  // Unsolvable IRR: [-100, +180, -100] has discriminant < 0 -> no real IRR
  const noRealIrr = CapitalBudgeting.calculateIRR(100, [180, -100]);
  assert.equal(noRealIrr.valid, false);
  assert.equal(noRealIrr.irrPercent, null);

  // All negative inflows -> no real IRR
  const allNegIrr = CapitalBudgeting.calculateIRR(100000, [-10000, 0, -5000]);
  assert.equal(allNegIrr.valid, false);
});

test('Module 3: Working Capital Holding Periods, CCC & Zero-Denominator Guards', () => {
  const wc = WorkingCapital.analyzeWorkingCapital({
    currentAssets: {
      rawMaterial: 100000,
      wip: 50000,
      finishedGoods: 150000,
      receivables: 200000,
      cashAndBank: 80000,
      otherAssets: 20000
    },
    currentLiabilities: {
      tradePayables: 120000,
      outstandingExpenses: 30000,
      shortTermLoans: 100000,
      otherLiabilities: 50000
    },
    operations: {
      annualRawMaterialConsumption: 730000,
      annualProductionCost: 1825000,
      annualCOGS: 2190000,
      annualCreditSales: 3650000,
      annualCreditPurchases: 1460000,
      avgRawMaterial: 100000,
      avgWIP: 50000,
      avgFinishedGoods: 150000,
      avgReceivables: 200000,
      avgPayables: 120000,
      operatingDays: 365
    }
  });

  assert.equal(wc.valid, true);
  assert.equal(wc.grossWorkingCapital, 600000);
  assert.equal(wc.totalCurrentLiabilities, 300000);
  assert.equal(wc.netWorkingCapital, 300000);
  assert.equal(wc.currentRatio.ratio, 2);
  assert.equal(wc.inventoryPeriods.rawMaterialDays, 50);
  assert.equal(wc.inventoryPeriods.wipDays, 10);
  assert.equal(wc.inventoryPeriods.finishedGoodsDays, 25);
  assert.equal(wc.inventoryPeriods.totalInventoryDays, 85);
  assert.equal(wc.debtorsDays, 20);
  assert.equal(wc.creditorsDays, 30);
  assert.equal(wc.cashConversionCycle, 75);

  // Zero-denominator guards & negative NWC recommendation
  const zeroDenom = WorkingCapital.analyzeWorkingCapital({
    currentAssets: { rawMaterial: 50000 },
    currentLiabilities: { tradePayables: 90000 },
    operations: { avgReceivables: 50000, annualCreditSales: 0, operatingDays: 365 }
  });
  assert.equal(zeroDenom.netWorkingCapital, -40000);
  assert.equal(zeroDenom.debtorsDays, null);
  assert.equal(zeroDenom.cashConversionCycle, null);
  assert.ok(zeroDenom.recommendations.some((r) => r.title.includes('Negative Net Working Capital')));
});

test('Storage CRUD, Shared Project State & Sample Templates', () => {
  // Simulate browser LocalStorage in Node
  const storeMap = new Map();
  global.window = {
    localStorage: {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, String(v)),
      removeItem: (k) => storeMap.delete(k)
    }
  };

  const initialList = Storage.listProjects();
  assert.equal(initialList.length, 2);

  // Create, edit, save, duplicate, delete, reload
  const created = Storage.createProject('Audit Test Venture');
  assert.equal(created.profile.businessName, 'Audit Test Venture');
  assert.equal(Storage.listProjects().length, 3);

  created.profile.initialInvestment = 750000;
  created.capitalBudgeting.initialInvestment = 750000;
  Storage.saveProject(created);

  // Simulate reload via getActiveProject
  const reloaded = Storage.getActiveProject();
  assert.equal(reloaded.profile.initialInvestment, 750000);
  assert.equal(reloaded.capitalBudgeting.initialInvestment, 750000);

  const dup = Storage.duplicateProject(reloaded.id);
  assert.ok(dup.profile.businessName.includes('(Copy)'));
  assert.equal(Storage.listProjects().length, 4);

  const delRes = Storage.deleteProject(dup.id);
  assert.equal(delRes.ok, true);
  assert.equal(Storage.listProjects().length, 3);

  // Verify EcoPack & Sharma sample templates calculate cleanly
  const eco = Storage.createStartupTemplate('test_eco');
  const ecoWacc = CostOfCapital.calculateWACC(eco.costOfCapital.sources);
  const ecoCb = CapitalBudgeting.analyzeProject({ ...eco.capitalBudgeting, discountRate: ecoWacc.waccPercent });
  const ecoWc = WorkingCapital.analyzeWorkingCapital(eco.workingCapital);
  assert.equal(ecoWacc.waccPercent, 12.6);
  assert.equal(ecoCb.valid, true);
  assert.equal(ecoWc.valid, true);

  const sharma = Storage.createSMETemplate('test_sharma');
  const sharmaWacc = CostOfCapital.calculateWACC(sharma.costOfCapital.sources);
  const sharmaCb = CapitalBudgeting.analyzeProject({ ...sharma.capitalBudgeting, discountRate: sharmaWacc.waccPercent });
  const sharmaWc = WorkingCapital.analyzeWorkingCapital(sharma.workingCapital);
  const sharmaSust = Sustainability.evaluateSustainability(sharma.sustainability, {
    waccResult: sharmaWacc, wcResult: sharmaWc, cbResult: sharmaCb
  });
  assert.equal(sharmaWacc.valid, true);
  assert.equal(sharmaCb.valid, true);
  assert.equal(sharmaWc.valid, true);
  assert.ok(sharmaSust.disclaimer.includes('NOT a certified ESG'));

  delete global.window;
});
