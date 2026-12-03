/**
 * Chart.js Visualization Manager
 * Renders all Overview, Cost of Capital, Capital Budgeting, and Working Capital charts
 * with theme awareness (Dark / Light), Indian currency tooltips, and clean lifecycle management.
 */
(function (root) {
  'use strict';

  const FinDash = (root.FinDash = root.FinDash || {});
  const Utils = FinDash.Utils;
  const instances = {};

  function getThemePalette() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      text: isLight ? '#334155' : '#cbd5e1',
      muted: isLight ? '#64748b' : '#94a3b8',
      grid: isLight ? 'rgba(148, 163, 184, 0.22)' : 'rgba(148, 163, 184, 0.12)',
      tooltipBg: isLight ? 'rgba(15, 23, 42, 0.94)' : 'rgba(15, 23, 42, 0.96)',
      colors: {
        navy: '#3b82f6',
        purple: '#8b5cf6',
        cyan: '#06b6d4',
        green: '#10b981',
        amber: '#f59e0b',
        rose: '#f43f5e',
        indigo: '#6366f1'
      }
    };
  }

  function destroyChart(id) {
    if (instances[id]) {
      instances[id].destroy();
      delete instances[id];
    }
  }

  function renderChart(canvasId, config) {
    if (typeof root.Chart === 'undefined') return null;
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    destroyChart(canvasId);
    const ctx = canvas.getContext('2d');
    instances[canvasId] = new root.Chart(ctx, config);
    return instances[canvasId];
  }

  function baseOptions(currency, numberLocale, opts = {}) {
    const pal = getThemePalette();
    const isPercent = Boolean(opts.isPercent);
    const isDays = Boolean(opts.isDays);
    const hideAxes = Boolean(opts.hideAxes);

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 480 },
      plugins: {
        legend: {
          position: opts.legendPosition || 'top',
          labels: {
            color: pal.text,
            usePointStyle: true,
            padding: 14,
            font: { family: "'Plus Jakarta Sans', 'Inter', sans-serif", size: 12 }
          }
        },
        tooltip: {
          backgroundColor: pal.tooltipBg,
          titleColor: '#f8fafc',
          bodyColor: '#e2e8f0',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label(context) {
              const label = context.dataset.label || context.label || '';
              const raw = typeof context.parsed === 'object' && context.parsed !== null
                ? (context.parsed.y !== undefined ? context.parsed.y : context.parsed.r)
                : context.parsed;
              if (isPercent) return `${label}: ${Utils.formatPercent(raw, 2)}`;
              if (isDays) return `${label}: ${Utils.formatNumber(raw, 1)} days`;
              return `${label}: ${Utils.formatCurrency(raw, { currency, numberLocale })}`;
            }
          }
        }
      }
    };

    if (!hideAxes) {
      options.scales = {
        x: {
          ticks: { color: pal.muted, font: { size: 11 } },
          grid: { color: pal.grid }
        },
        y: {
          ticks: {
            color: pal.muted,
            font: { size: 11 },
            callback(val) {
              if (isPercent) return `${val}%`;
              if (isDays) return `${val}d`;
              return Utils.formatCurrency(val, { currency, compact: true, numberLocale });
            }
          },
          grid: { color: pal.grid }
        }
      };
    }

    return options;
  }

  function renderOverviewCharts(state, computed) {
    const { currency, numberLocale } = state.settings;
    const pal = getThemePalette();
    const { cb, wacc, wc } = computed;
    const years = cb.valid ? cb.yearlyTable.map((r) => `Yr ${r.year}`) : [];

    // 1. Revenue vs Expenses
    renderChart('overviewRevenueExpenseChart', {
      type: 'bar',
      data: {
        labels: years,
        datasets: [
          {
            label: 'Cash Inflow / Revenue',
            data: cb.valid ? cb.yearlyTable.map((r) => r.inflow) : [],
            backgroundColor: 'rgba(6, 182, 212, 0.78)',
            borderColor: pal.colors.cyan,
            borderRadius: 6
          },
          {
            label: 'Operating Expenses',
            data: cb.valid ? cb.yearlyTable.map((r) => r.opex) : [],
            backgroundColor: 'rgba(139, 92, 246, 0.72)',
            borderColor: pal.colors.purple,
            borderRadius: 6
          }
        ]
      },
      options: baseOptions(currency, numberLocale)
    });

    // 2. Cash Flow Projection
    renderChart('overviewCashFlowChart', {
      type: 'line',
      data: {
        labels: years,
        datasets: [
          {
            label: 'Net Cash Flow',
            data: cb.valid ? cb.yearlyTable.map((r) => r.netCashFlow) : [],
            borderColor: pal.colors.green,
            backgroundColor: 'rgba(16, 185, 129, 0.16)',
            fill: true,
            tension: 0.35,
            pointRadius: 4
          },
          {
            label: 'Discounted Cash Flow (PV)',
            data: cb.valid ? cb.yearlyTable.map((r) => r.presentValue) : [],
            borderColor: pal.colors.cyan,
            backgroundColor: 'rgba(6, 182, 212, 0.08)',
            borderDash: [5, 5],
            tension: 0.35,
            pointRadius: 4
          }
        ]
      },
      options: baseOptions(currency, numberLocale)
    });

    // 3. Capital Structure Doughnut
    renderChart('overviewCapitalStructureChart', {
      type: 'doughnut',
      data: {
        labels: ['Equity Capital', 'Preference Capital', 'Debt Capital'],
        datasets: [{
          label: 'Capital Amount',
          data: [wacc.equityAmount || 0, wacc.preferenceAmount || 0, wacc.debtAmount || 0],
          backgroundColor: [pal.colors.cyan, pal.colors.purple, pal.colors.green],
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        ...baseOptions(currency, numberLocale, { hideAxes: true, legendPosition: 'bottom' }),
        cutout: '64%'
      }
    });

    // 4. Working Capital Distribution Pie
    const ca = wc.currentAssets;
    const totalInv = ca.rawMaterial + ca.wip + ca.finishedGoods;
    renderChart('overviewWorkingCapitalChart', {
      type: 'pie',
      data: {
        labels: ['Inventory (RM+WIP+FG)', 'Trade Receivables', 'Cash & Bank', 'Other Current Assets'],
        datasets: [{
          label: 'Current Assets',
          data: [totalInv, ca.receivables, ca.cashAndBank, ca.otherAssets],
          backgroundColor: [pal.colors.purple, pal.colors.cyan, pal.colors.green, pal.colors.amber],
          borderWidth: 0,
          hoverOffset: 6
        }]
      },
      options: baseOptions(currency, numberLocale, { hideAxes: true, legendPosition: 'bottom' })
    });

    // 5. Investment Returns Bar
    renderChart('overviewInvestmentReturnsChart', {
      type: 'bar',
      data: {
        labels: ['Initial Investment', 'Total Net Cash Flows', 'Total Present Value', 'Net Present Value (NPV)'],
        datasets: [{
          label: 'Amount',
          data: cb.valid
            ? [cb.initialInvestment, cb.totalNetCashFlow, cb.totalPV, cb.npv]
            : [0, 0, 0, 0],
          backgroundColor: [
            'rgba(244, 63, 94, 0.75)',
            'rgba(139, 92, 246, 0.78)',
            'rgba(6, 182, 212, 0.8)',
            cb.valid && cb.npv >= 0 ? 'rgba(16, 185, 129, 0.85)' : 'rgba(244, 63, 94, 0.85)'
          ],
          borderRadius: 8
        }]
      },
      options: baseOptions(currency, numberLocale)
    });
  }

  function renderCostOfCapitalCharts(state, wacc) {
    const { currency, numberLocale } = state.settings;
    const pal = getThemePalette();

    const labels = wacc.rows.length > 0
      ? wacc.rows.map((r) => `${r.sourceType} (${r.weightPercent.toFixed(1)}%)`)
      : ['No Sources'];
    const data = wacc.rows.length > 0 ? wacc.rows.map((r) => r.amount) : [1];
    const palette = [pal.colors.cyan, pal.colors.purple, pal.colors.green, pal.colors.navy, pal.colors.amber, pal.colors.indigo];

    renderChart('waccDoughnutChart', {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          label: 'Capital Mix',
          data,
          backgroundColor: wacc.rows.length > 0 ? labels.map((_, i) => palette[i % palette.length]) : ['#475569'],
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        ...baseOptions(currency, numberLocale, { hideAxes: true, legendPosition: 'bottom' }),
        cutout: '66%'
      }
    });
  }

  function renderCapitalBudgetingCharts(state, cb) {
    const { currency, numberLocale } = state.settings;
    const pal = getThemePalette();
    const years = cb.valid ? cb.yearlyTable.map((r) => `Year ${r.year}`) : [];

    // 1. Annual Cash Flow Chart
    renderChart('cbAnnualCashFlowChart', {
      type: 'bar',
      data: {
        labels: years,
        datasets: [
          {
            label: 'Cash Inflow',
            data: cb.valid ? cb.yearlyTable.map((r) => r.inflow) : [],
            backgroundColor: 'rgba(6, 182, 212, 0.78)',
            borderRadius: 6
          },
          {
            label: 'Operating Expenses',
            data: cb.valid ? cb.yearlyTable.map((r) => r.opex) : [],
            backgroundColor: 'rgba(244, 63, 94, 0.65)',
            borderRadius: 6
          },
          {
            label: 'Net Cash Flow',
            data: cb.valid ? cb.yearlyTable.map((r) => r.netCashFlow) : [],
            backgroundColor: 'rgba(16, 185, 129, 0.82)',
            borderRadius: 6
          }
        ]
      },
      options: baseOptions(currency, numberLocale)
    });

    // 2. Discounted Cash Flow Chart
    renderChart('cbDiscountedCashFlowChart', {
      type: 'bar',
      data: {
        labels: years,
        datasets: [
          {
            label: 'Nominal Net Cash Flow',
            data: cb.valid ? cb.yearlyTable.map((r) => r.netCashFlow) : [],
            backgroundColor: 'rgba(139, 92, 246, 0.72)',
            borderRadius: 6
          },
          {
            label: 'Present Value (Discounted)',
            data: cb.valid ? cb.yearlyTable.map((r) => r.presentValue) : [],
            backgroundColor: 'rgba(6, 182, 212, 0.85)',
            borderRadius: 6
          }
        ]
      },
      options: baseOptions(currency, numberLocale)
    });

    // 3. NPV Analysis Chart
    renderChart('cbNpvAnalysisChart', {
      type: 'bar',
      data: {
        labels: ['Total PV of Inflows', 'Initial Investment', 'Net Present Value (NPV)'],
        datasets: [{
          label: 'Valuation Breakdown',
          data: cb.valid ? [cb.totalPV, cb.initialInvestment, cb.npv] : [0, 0, 0],
          backgroundColor: [
            'rgba(6, 182, 212, 0.82)',
            'rgba(244, 63, 94, 0.76)',
            cb.valid && cb.npv >= 0 ? 'rgba(16, 185, 129, 0.85)' : 'rgba(244, 63, 94, 0.85)'
          ],
          borderRadius: 8
        }]
      },
      options: baseOptions(currency, numberLocale)
    });

    // 4. Investment Recovery Chart (Year 0 to N)
    const recoveryLabels = cb.valid ? ['Year 0', ...years] : ['Year 0'];
    const cumNominal = cb.valid ? [-cb.initialInvestment, ...cb.yearlyTable.map((r) => r.cumulativeCashFlow)] : [0];
    const cumDiscounted = cb.valid ? [-cb.initialInvestment, ...cb.yearlyTable.map((r) => r.cumulativeDiscountedCashFlow)] : [0];

    renderChart('cbInvestmentRecoveryChart', {
      type: 'line',
      data: {
        labels: recoveryLabels,
        datasets: [
          {
            label: 'Cumulative Cash Flow',
            data: cumNominal,
            borderColor: pal.colors.green,
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            fill: true,
            tension: 0.25,
            pointRadius: 4
          },
          {
            label: 'Cumulative Discounted Cash Flow',
            data: cumDiscounted,
            borderColor: pal.colors.cyan,
            backgroundColor: 'rgba(6, 182, 212, 0.08)',
            fill: false,
            tension: 0.25,
            pointRadius: 4
          },
          {
            label: 'Break-Even (₹0)',
            data: recoveryLabels.map(() => 0),
            borderColor: 'rgba(245, 158, 11, 0.7)',
            borderDash: [6, 4],
            pointRadius: 0
          }
        ]
      },
      options: baseOptions(currency, numberLocale)
    });

    // 5. Project Performance Summary (Rates Comparison)
    renderChart('cbPerformanceSummaryChart', {
      type: 'bar',
      data: {
        labels: ['Discount Rate (Hurdle)', 'Internal Rate of Return (IRR)', 'Accounting Rate of Return (ARR)', 'Required ARR'],
        datasets: [{
          label: 'Rate (%)',
          data: cb.valid
            ? [
                cb.discountRate,
                cb.irr.valid ? cb.irr.irrPercent : 0,
                cb.arr.valid ? cb.arr.arrPercent : 0,
                cb.requiredARR
              ]
            : [0, 0, 0, 0],
          backgroundColor: [
            'rgba(148, 163, 184, 0.65)',
            'rgba(16, 185, 129, 0.85)',
            'rgba(6, 182, 212, 0.82)',
            'rgba(139, 92, 246, 0.72)'
          ],
          borderRadius: 8
        }]
      },
      options: baseOptions(currency, numberLocale, { isPercent: true })
    });
  }

  function renderWorkingCapitalCharts(state, wc) {
    const { currency, numberLocale } = state.settings;
    const pal = getThemePalette();
    const ca = wc.currentAssets;
    const cl = wc.currentLiabilities;

    // 1. Current Assets vs Current Liabilities
    renderChart('wcAssetsVsLiabilitiesChart', {
      type: 'bar',
      data: {
        labels: ['Gross Current Assets', 'Total Current Liabilities', 'Net Working Capital'],
        datasets: [{
          label: 'Amount',
          data: [wc.grossWorkingCapital, wc.totalCurrentLiabilities, wc.netWorkingCapital],
          backgroundColor: [
            'rgba(6, 182, 212, 0.82)',
            'rgba(244, 63, 94, 0.75)',
            wc.netWorkingCapital >= 0 ? 'rgba(16, 185, 129, 0.85)' : 'rgba(244, 63, 94, 0.88)'
          ],
          borderRadius: 8
        }]
      },
      options: baseOptions(currency, numberLocale)
    });

    // 2. Inventory Distribution
    renderChart('wcInventoryDistChart', {
      type: 'doughnut',
      data: {
        labels: ['Raw Material', 'Work-in-Progress (WIP)', 'Finished Goods'],
        datasets: [{
          label: 'Inventory Value',
          data: [ca.rawMaterial, ca.wip, ca.finishedGoods],
          backgroundColor: [pal.colors.navy, pal.colors.purple, pal.colors.cyan],
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        ...baseOptions(currency, numberLocale, { hideAxes: true, legendPosition: 'bottom' }),
        cutout: '62%'
      }
    });

    // 3. Cash Conversion Cycle (Days)
    const invDays = wc.inventoryPeriods.totalInventoryDays ?? 0;
    const debDays = wc.debtorsDays ?? 0;
    const credDays = wc.creditorsDays ?? 0;
    const netCCC = wc.cashConversionCycle ?? 0;

    renderChart('wcCccChart', {
      type: 'bar',
      data: {
        labels: ['Inventory Holding (+)', 'Debtors Collection (+)', 'Creditors Payment (-)', 'Net Cash Cycle'],
        datasets: [{
          label: 'Days',
          data: [invDays, debDays, -credDays, netCCC],
          backgroundColor: [
            'rgba(139, 92, 246, 0.8)',
            'rgba(6, 182, 212, 0.82)',
            'rgba(16, 185, 129, 0.78)',
            netCCC > 75 ? 'rgba(245, 158, 11, 0.85)' : 'rgba(59, 130, 246, 0.85)'
          ],
          borderRadius: 8
        }]
      },
      options: baseOptions(currency, numberLocale, { isDays: true })
    });

    // 4. Working Capital Composition (Detailed Assets & Liabilities)
    renderChart('wcCompositionChart', {
      type: 'bar',
      data: {
        labels: ['Inventory', 'Receivables', 'Cash & Bank', 'Other CA', 'Trade Payables', 'Short-Term Debt & Exp'],
        datasets: [{
          label: 'Balance',
          data: [
            wc.totalInventoryValue,
            ca.receivables,
            ca.cashAndBank,
            ca.otherAssets,
            -cl.tradePayables,
            -(cl.outstandingExpenses + cl.shortTermLoans + cl.otherLiabilities)
          ],
          backgroundColor: [
            'rgba(139, 92, 246, 0.8)',
            'rgba(6, 182, 212, 0.8)',
            'rgba(16, 185, 129, 0.8)',
            'rgba(59, 130, 246, 0.75)',
            'rgba(245, 158, 11, 0.8)',
            'rgba(244, 63, 94, 0.78)'
          ],
          borderRadius: 6
        }]
      },
      options: baseOptions(currency, numberLocale)
    });
  }

  function getChartImage(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || canvas.width === 0 || canvas.height === 0) return null;
    try {
      return canvas.toDataURL('image/png', 0.92);
    } catch (_) {
      return null;
    }
  }

  FinDash.Charts = {
    renderOverviewCharts,
    renderCostOfCapitalCharts,
    renderCapitalBudgetingCharts,
    renderWorkingCapitalCharts,
    getChartImage,
    destroyChart
  };
}(typeof globalThis !== 'undefined' ? globalThis : this));
