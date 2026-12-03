/**
 * Reports & Export Module
 * Generates full 13-section executive financial reports, Excel-compatible CSV exports,
 * PDF downloads (via jsPDF + fallback print), and print-ready views.
 */
(function (root) {
  'use strict';

  const FinDash = (root.FinDash = root.FinDash || {});
  const Utils = FinDash.Utils;

  function fmtCur(val, settings) {
    const numberLocale = settings.currency !== 'INR'
      ? (Utils.CURRENCIES[settings.currency] || Utils.CURRENCIES.USD).locale
      : (settings.numberFormat === 'INTL' ? 'en-US' : 'en-IN');
    return Utils.formatCurrency(val, {
      currency: settings.currency,
      numberLocale
    });
  }

  function buildSlug(name) {
    return (name || 'financial-report')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'financial-report';
  }

  function buildReportHTML(project, computed, settings) {
    const { wacc, cb, wc, sust } = computed;
    const prof = project.profile;
    const esc = Utils.escapeHtml;
    const today = new Date().toLocaleDateString('en-IN', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    const eqRows = wacc.rows.filter((r) => r.category === 'Equity');
    const prefRows = wacc.rows.filter((r) => r.category === 'Preference');
    const debtRows = wacc.rows.filter((r) => r.category === 'Debt');

    const sourceRowsHtml = wacc.rows.map((r) => `
      <tr>
        <td>${esc(r.sourceType)}</td>
        <td>${esc(r.category)}</td>
        <td class="num">${fmtCur(r.amount, settings)}</td>
        <td class="num">${Utils.formatPercent(r.weightPercent)}</td>
        <td class="num">${Utils.formatPercent(r.costPercent)}${r.isApproximate ? ' *' : ''}</td>
        <td class="num">${Utils.formatPercent(r.weightedCostPercent)}</td>
      </tr>
    `).join('');

    const cbRowsHtml = cb.valid ? cb.yearlyTable.map((r) => `
      <tr>
        <td>Year ${r.year}</td>
        <td class="num">${fmtCur(r.inflow, settings)}</td>
        <td class="num">${fmtCur(r.opex, settings)}</td>
        <td class="num">${fmtCur(r.salvage, settings)}</td>
        <td class="num">${fmtCur(r.netCashFlow, settings)}</td>
        <td class="num">${r.discountFactor.toFixed(4)}</td>
        <td class="num">${fmtCur(r.presentValue, settings)}</td>
        <td class="num">${fmtCur(r.cumulativeCashFlow, settings)}</td>
      </tr>
    `).join('') : '<tr><td colspan="8">Capital budgeting inputs incomplete.</td></tr>';

    const wcRecsHtml = wc.recommendations.map((rec) => `
      <li><strong>${esc(rec.title)}:</strong> ${esc(rec.detail)}</li>
    `).join('');

    const sustInsightsHtml = sust.dynamicInsights.length > 0
      ? sust.dynamicInsights.map((ins) => `<li>${esc(ins.text)}</li>`).join('')
      : '<li>Financial indicators align well with core sustainability benchmarks.</li>';

    return `
      <div class="report-sheet" id="printableReportSheet">
        <div class="report-sheet-header">
          <div>
            <div class="report-kicker">Business Financial Analysis &amp; Planning Report</div>
            <h2>${esc(prof.businessName)}</h2>
            <p class="report-meta">
              ${esc(prof.businessType)} &bull; ${esc(prof.industry)} &bull; ${esc(prof.location)}
            </p>
          </div>
          <div class="report-date-block">
            <div><strong>Generated:</strong> ${esc(today)}</div>
            <div><strong>Currency:</strong> ${esc(settings.currency)}</div>
            ${project.isDemo ? '<span class="badge badge-info">Hypothetical Sample Data</span>' : ''}
          </div>
        </div>

        <section class="report-section">
          <h3>1. Business Profile</h3>
          <div class="report-grid-2">
            <div><strong>Business Name:</strong> ${esc(prof.businessName)}</div>
            <div><strong>Business Type:</strong> ${esc(prof.businessType)}</div>
            <div><strong>Industry:</strong> ${esc(prof.industry)}</div>
            <div><strong>Location:</strong> ${esc(prof.location)}</div>
            <div><strong>Project Duration:</strong> ${prof.projectDuration} Years</div>
            <div><strong>Initial Investment:</strong> ${fmtCur(prof.initialInvestment, settings)}</div>
          </div>
          <p class="report-desc">${esc(prof.description)}</p>
        </section>

        <section class="report-section">
          <h3>2. Sources of Finance &amp; Capital Structure</h3>
          <table class="report-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Category</th>
                <th class="num">Amount</th>
                <th class="num">Weight</th>
                <th class="num">Cost (%)</th>
                <th class="num">Weighted Cost</th>
              </tr>
            </thead>
            <tbody>${sourceRowsHtml || '<tr><td colspan="6">No financing sources added.</td></tr>'}</tbody>
            <tfoot>
              <tr>
                <th colspan="2">Total Capital</th>
                <th class="num">${fmtCur(wacc.totalCapital, settings)}</th>
                <th class="num">100.00%</th>
                <th class="num">—</th>
                <th class="num">${Utils.formatPercent(wacc.waccPercent)}</th>
              </tr>
            </tfoot>
          </table>
          <p class="report-footnote">* Approximate yield-based formula used for redeemable instruments.</p>
        </section>

        <section class="report-section">
          <h3>3. Cost of Equity, 4. Cost of Preference &amp; 5. Cost of Debt</h3>
          <div class="report-grid-3">
            <div class="report-mini-card">
              <div class="mini-title">3. Cost of Equity (Ke)</div>
              <div class="mini-val">${Utils.formatPercent(wacc.costOfEquity)}</div>
              <div class="mini-sub">Weight: ${Utils.formatPercent(wacc.equityWeight)} (${eqRows.length} source${eqRows.length === 1 ? '' : 's'})</div>
              <div class="mini-formula">Ke = (D1 / (P0 - F)) + g</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">4. Cost of Preference (Kp)</div>
              <div class="mini-val">${Utils.formatPercent(wacc.costOfPreference)}</div>
              <div class="mini-sub">Weight: ${Utils.formatPercent(wacc.preferenceWeight)} (${prefRows.length} source${prefRows.length === 1 ? '' : 's'})</div>
              <div class="mini-formula">Kp = Dp / (P0 - F)</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">5. After-Tax Cost of Debt (Kd)</div>
              <div class="mini-val">${Utils.formatPercent(wacc.costOfDebt)}</div>
              <div class="mini-sub">Weight: ${Utils.formatPercent(wacc.debtWeight)} (${debtRows.length} source${debtRows.length === 1 ? '' : 's'})</div>
              <div class="mini-formula">Kd = Kd(pre-tax) × (1 - Tax Rate)</div>
            </div>
          </div>
        </section>

        <section class="report-section">
          <h3>6. Weighted Average Cost of Capital (WACC)</h3>
          <p>
            <strong>Final WACC:</strong> ${Utils.formatPercent(wacc.waccPercent)}
            &nbsp;|&nbsp; <strong>Formula:</strong> WACC = (We × Ke) + (Wp × Kp) + (Wd × Kd)
          </p>
          <p>${esc(wacc.interpretation.summary)}</p>
        </section>

        <section class="report-section">
          <h3>7. Capital Budgeting Analysis — ${esc(cb.projectName)}</h3>
          <table class="report-table">
            <thead>
              <tr>
                <th>Period</th>
                <th class="num">Cash Inflow</th>
                <th class="num">Op. Expenses</th>
                <th class="num">Salvage</th>
                <th class="num">Net Cash Flow</th>
                <th class="num">PV Factor</th>
                <th class="num">Present Value</th>
                <th class="num">Cumulative CF</th>
              </tr>
            </thead>
            <tbody>${cbRowsHtml}</tbody>
          </table>
        </section>

        <section class="report-section">
          <h3>8. NPV, IRR, ARR &amp; PI &nbsp;|&nbsp; 9. Payback Period</h3>
          <div class="report-grid-3">
            <div class="report-mini-card">
              <div class="mini-title">Net Present Value (NPV)</div>
              <div class="mini-val">${fmtCur(cb.npv, settings)}</div>
              <div class="mini-sub">Total PV: ${fmtCur(cb.totalPV, settings)}</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">Internal Rate of Return (IRR)</div>
              <div class="mini-val">${cb.irr.valid ? Utils.formatPercent(cb.irr.irrPercent) : 'N/A'}</div>
              <div class="mini-sub">Hurdle Rate: ${Utils.formatPercent(cb.discountRate)}</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">Profitability Index (PI)</div>
              <div class="mini-val">${cb.pi !== null ? cb.pi.toFixed(2) + 'x' : '—'}</div>
              <div class="mini-sub">ARR: ${cb.arr && cb.arr.valid ? Utils.formatPercent(cb.arr.arrPercent) : '—'}</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">9. Payback Period</div>
              <div class="mini-val">${esc(cb.payback.formatted)}</div>
              <div class="mini-sub">Target: ≤ ${cb.acceptablePayback || '—'} yrs</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">Discounted Payback</div>
              <div class="mini-val">${esc(cb.discountedPayback.formatted)}</div>
              <div class="mini-sub">Duration: ${cb.duration} yrs</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">Feasibility Verdict</div>
              <div class="mini-val">${cb.feasibility ? esc(cb.feasibility.rating) : '—'}</div>
              <div class="mini-sub">${cb.feasibility ? `${cb.feasibility.passedCount}/${cb.feasibility.totalCriteria} Criteria Met` : ''}</div>
            </div>
          </div>
          ${cb.feasibility ? `<p style="margin-top:10px;">${esc(cb.feasibility.summary)}</p>` : ''}
        </section>

        <section class="report-section">
          <h3>10. Working Capital Estimation</h3>
          <div class="report-grid-3">
            <div class="report-mini-card">
              <div class="mini-title">Gross Working Capital</div>
              <div class="mini-val">${fmtCur(wc.grossWorkingCapital, settings)}</div>
              <div class="mini-sub">Current Liabilities: ${fmtCur(wc.totalCurrentLiabilities, settings)}</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">Net Working Capital</div>
              <div class="mini-val">${fmtCur(wc.netWorkingCapital, settings)}</div>
              <div class="mini-sub">Current Ratio: ${wc.currentRatio.ratio !== null ? wc.currentRatio.ratio.toFixed(2) + 'x' : 'N/A'}</div>
            </div>
            <div class="report-mini-card">
              <div class="mini-title">Total Inventory</div>
              <div class="mini-val">${fmtCur(wc.totalInventoryValue, settings)}</div>
              <div class="mini-sub">Receivables: ${fmtCur(wc.currentAssets.receivables, settings)}</div>
            </div>
          </div>
        </section>

        <section class="report-section">
          <h3>11. Cash Conversion Cycle (CCC)</h3>
          <table class="report-table">
            <thead>
              <tr>
                <th>Component</th>
                <th class="num">Days (${wc.operations.operatingDays}-day basis)</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Raw Material Holding Period</td><td class="num">${wc.inventoryPeriods.rawMaterialDays ?? 'N/A'} days</td></tr>
              <tr><td>Work-in-Progress (WIP) Holding Period</td><td class="num">${wc.inventoryPeriods.wipDays ?? 'N/A'} days</td></tr>
              <tr><td>Finished Goods Holding Period</td><td class="num">${wc.inventoryPeriods.finishedGoodsDays ?? 'N/A'} days</td></tr>
              <tr><td><strong>Total Inventory Holding Period</strong></td><td class="num"><strong>${wc.inventoryPeriods.totalInventoryDays ?? 'N/A'} days</strong></td></tr>
              <tr><td>(+) Debtors Collection Period</td><td class="num">${wc.debtorsDays ?? 'N/A'} days</td></tr>
              <tr><td>(-) Creditors Payment Period</td><td class="num">${wc.creditorsDays ?? 'N/A'} days</td></tr>
              <tr><td><strong>Net Cash Conversion Cycle (CCC)</strong></td><td class="num"><strong>${wc.cashConversionCycle ?? 'N/A'} days</strong></td></tr>
            </tbody>
          </table>
          <ul class="report-list">${wcRecsHtml}</ul>
        </section>

        <section class="report-section">
          <h3>12. Business Sustainability Recommendations</h3>
          <p>
            <strong>Self-Assessment Score:</strong> ${sust.scorePercent}% (${sust.completedCount} of ${sust.totalCount} actions completed — <em>${esc(sust.tier)}</em>)
          </p>
          <p class="report-footnote">${esc(sust.disclaimer)}</p>
          <ul class="report-list">${sustInsightsHtml}</ul>
        </section>

        <section class="report-section">
          <h3>13. Final Financial Summary</h3>
          <p>
            For <strong>${esc(prof.businessName)}</strong>, total capital raised is <strong>${fmtCur(wacc.totalCapital, settings)}</strong>
            at a WACC of <strong>${Utils.formatPercent(wacc.waccPercent)}</strong>.
            The evaluated investment of <strong>${fmtCur(cb.initialInvestment, settings)}</strong> yields an NPV of
            <strong>${fmtCur(cb.npv, settings)}</strong>, IRR of <strong>${cb.irr.valid ? Utils.formatPercent(cb.irr.irrPercent) : 'N/A'}</strong>,
            and is rated <strong>${cb.feasibility ? esc(cb.feasibility.rating) : 'N/A'}</strong>.
            Net Working Capital stands at <strong>${fmtCur(wc.netWorkingCapital, settings)}</strong> with a Cash Conversion Cycle of
            <strong>${wc.cashConversionCycle !== null ? wc.cashConversionCycle + ' days' : 'N/A'}</strong>.
          </p>
        </section>
      </div>
    `;
  }

  function exportCSV(project, computed, settings) {
    const { wacc, cb, wc, sust } = computed;
    const prof = project.profile;
    const rows = [
      ['BUSINESS FINANCIAL ANALYSIS & PLANNING REPORT'],
      ['Generated On', new Date().toISOString().slice(0, 10)],
      ['Data Status', project.isDemo ? 'Hypothetical Demonstration Data' : 'User Financial Plan'],
      [],
      ['1. BUSINESS PROFILE'],
      ['Business Name', prof.businessName],
      ['Business Type', prof.businessType],
      ['Industry', prof.industry],
      ['Location', prof.location],
      ['Project Duration (Years)', prof.projectDuration],
      ['Initial Investment', prof.initialInvestment],
      ['Currency', settings.currency],
      [],
      ['2-6. COST OF CAPITAL & WACC'],
      ['Source', 'Category', 'Amount', 'Weight (%)', 'Cost (%)', 'Weighted Cost (%)'],
      ...wacc.rows.map((r) => [
        r.sourceType, r.category, r.amount, r.weightPercent, r.costPercent ?? '', r.weightedCostPercent ?? ''
      ]),
      ['Total Capital', '', wacc.totalCapital, '100.00', '', wacc.waccPercent ?? ''],
      ['Cost of Equity (Ke)', wacc.costOfEquity ?? ''],
      ['Cost of Preference (Kp)', wacc.costOfPreference ?? ''],
      ['After-Tax Cost of Debt (Kd)', wacc.costOfDebt ?? ''],
      ['Final WACC (%)', wacc.waccPercent ?? ''],
      [],
      ['7-9. CAPITAL BUDGETING ANALYSIS'],
      ['Project Name', cb.projectName],
      ['Initial Investment', cb.initialInvestment],
      ['Discount Rate (%)', cb.discountRate],
      ['Net Present Value (NPV)', cb.npv ?? ''],
      ['Total Present Value', cb.totalPV ?? ''],
      ['IRR (%)', cb.irr.valid ? cb.irr.irrPercent : 'N/A'],
      ['Profitability Index (PI)', cb.pi ?? ''],
      ['Accounting Rate of Return (ARR %)', cb.arr && cb.arr.valid ? cb.arr.arrPercent : ''],
      ['Payback Period', cb.payback.formatted],
      ['Discounted Payback Period', cb.discountedPayback.formatted],
      ['Feasibility Verdict', cb.feasibility ? cb.feasibility.rating : ''],
      [],
      ['Year', 'Cash Inflow', 'Operating Expense', 'Salvage Value', 'Net Cash Flow', 'Discount Factor', 'Present Value', 'Cumulative Cash Flow'],
      ...(cb.valid ? cb.yearlyTable.map((r) => [
        r.year, r.inflow, r.opex, r.salvage, r.netCashFlow, r.discountFactor, r.presentValue, r.cumulativeCashFlow
      ]) : []),
      [],
      ['10-11. WORKING CAPITAL & CASH CONVERSION CYCLE'],
      ['Gross Working Capital', wc.grossWorkingCapital],
      ['Total Current Liabilities', wc.totalCurrentLiabilities],
      ['Net Working Capital', wc.netWorkingCapital],
      ['Current Ratio', wc.currentRatio.ratio ?? 'N/A'],
      ['Raw Material Holding Period (days)', wc.inventoryPeriods.rawMaterialDays ?? 'N/A'],
      ['WIP Holding Period (days)', wc.inventoryPeriods.wipDays ?? 'N/A'],
      ['Finished Goods Holding Period (days)', wc.inventoryPeriods.finishedGoodsDays ?? 'N/A'],
      ['Total Inventory Holding Period (days)', wc.inventoryPeriods.totalInventoryDays ?? 'N/A'],
      ['Debtors Collection Period (days)', wc.debtorsDays ?? 'N/A'],
      ['Creditors Payment Period (days)', wc.creditorsDays ?? 'N/A'],
      ['Cash Conversion Cycle (days)', wc.cashConversionCycle ?? 'N/A'],
      [],
      ['12. BUSINESS SUSTAINABILITY SELF-ASSESSMENT (Not a certified ESG rating)'],
      ['Self-Assessment Score (%)', sust.scorePercent],
      ['Completed Actions', `${sust.completedCount} / ${sust.totalCount}`],
      ['Readiness Tier', sust.tier]
    ];

    const csvString = rows
      .map((row) =>
        row
          .map((cell) => {
            const s = cell === null || cell === undefined ? '' : String(cell);
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
          })
          .join(',')
      )
      .join('\r\n');

    const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = buildSlug(prof.businessName);
    a.href = url;
    a.download = `${safeName}-financial-report.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportPDF(project, computed, settings) {
    if (!root.jspdf || !root.jspdf.jsPDF) {
      // Offline / CDN-unavailable fallback: open native browser print dialog with print-ready stylesheet
      printReport();
      return { usedPrintFallback: true };
    }

    const { jsPDF } = root.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const { wacc, cb, wc, sust } = computed;
    const prof = project.profile;

    // jsPDF default Helvetica lacks non-ASCII currency glyphs; use ASCII-safe labels inside PDF text
    const pdfCur = (val) => fmtCur(val, settings)
      .replace(/₹/g, 'Rs. ')
      .replace(/€/g, 'EUR ')
      .replace(/£/g, 'GBP ');

    let y = 44;
    const margin = 40;
    const pageHeight = doc.internal.pageSize.getHeight();
    const checkPage = (needed = 60) => {
      if (y + needed > pageHeight - 40) {
        doc.addPage();
        y = 44;
      }
    };

    // Header banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 78, 'F');
    doc.setTextColor(56, 189, 248);
    doc.setFontSize(10);
    doc.text('BUSINESS FINANCIAL ANALYSIS & PLANNING REPORT', margin, 26);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text(prof.businessName || 'Financial Plan', margin, 48);
    doc.setFontSize(9.5);
    doc.setTextColor(203, 213, 225);
    doc.text(`${prof.businessType} | ${prof.industry} | ${prof.location}`, margin, 64);

    y = 102;
    doc.setTextColor(15, 23, 42);

    const addSectionTitle = (title) => {
      checkPage(45);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 58, 138);
      doc.text(title, margin, y);
      y += 6;
      doc.setDrawColor(203, 213, 225);
      doc.line(margin, y, 555, y);
      y += 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
    };

    const addLine = (text) => {
      checkPage(20);
      const wrapped = doc.splitTextToSize(text, 515);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13;
    };

    // 1. Business Profile
    addSectionTitle('1. Business Profile');
    addLine(`Initial Investment: ${pdfCur(prof.initialInvestment)}   |   Project Duration: ${prof.projectDuration} Years   |   Date: ${new Date().toLocaleDateString('en-IN')}`);
    addLine(prof.description || '');
    y += 6;

    // 2-6. Cost of Capital & WACC
    addSectionTitle('2-6. Sources of Finance & WACC Calculation');
    if (typeof doc.autoTable === 'function') {
      doc.autoTable({
        startY: y,
        margin: { left: margin, right: margin },
        headStyles: { fillColor: [30, 41, 59] },
        styles: { fontSize: 8.5 },
        head: [['Source', 'Category', 'Amount', 'Weight', 'Cost (%)', 'Weighted']],
        body: wacc.rows.map((r) => [
          r.sourceType, r.category, pdfCur(r.amount), `${r.weightPercent.toFixed(2)}%`,
          r.costPercent !== null ? `${r.costPercent.toFixed(2)}%` : 'N/A',
          r.weightedCostPercent !== null ? `${r.weightedCostPercent.toFixed(2)}%` : 'N/A'
        ])
      });
      y = doc.lastAutoTable.finalY + 14;
    }
    addLine(`Total Capital: ${pdfCur(wacc.totalCapital)} | Ke: ${Utils.formatPercent(wacc.costOfEquity)} | Kp: ${Utils.formatPercent(wacc.costOfPreference)} | Kd: ${Utils.formatPercent(wacc.costOfDebt)} | WACC: ${Utils.formatPercent(wacc.waccPercent)}`);
    addLine(wacc.interpretation.summary);
    y += 6;

    // 7-9. Capital Budgeting
    addSectionTitle(`7-9. Capital Budgeting — ${cb.projectName}`);
    addLine(`NPV: ${pdfCur(cb.npv)} | IRR: ${cb.irr.valid ? Utils.formatPercent(cb.irr.irrPercent) : 'N/A'} | PI: ${cb.pi !== null ? cb.pi.toFixed(2) + 'x' : 'N/A'} | ARR: ${cb.arr && cb.arr.valid ? Utils.formatPercent(cb.arr.arrPercent) : 'N/A'}`);
    addLine(`Payback Period: ${cb.payback.formatted} | Discounted Payback: ${cb.discountedPayback.formatted} | Verdict: ${cb.feasibility ? cb.feasibility.rating : 'N/A'}`);
    if (cb.valid && typeof doc.autoTable === 'function') {
      doc.autoTable({
        startY: y + 4,
        margin: { left: margin, right: margin },
        headStyles: { fillColor: [30, 41, 59] },
        styles: { fontSize: 8 },
        head: [['Year', 'Inflow', 'OpEx', 'Net CF', 'PV', 'Cumulative CF']],
        body: cb.yearlyTable.map((r) => [
          `Yr ${r.year}`, pdfCur(r.inflow), pdfCur(r.opex), pdfCur(r.netCashFlow), pdfCur(r.presentValue), pdfCur(r.cumulativeCashFlow)
        ])
      });
      y = doc.lastAutoTable.finalY + 14;
    }

    // 10-11. Working Capital
    addSectionTitle('10-11. Working Capital & Cash Conversion Cycle');
    addLine(`Gross Working Capital: ${pdfCur(wc.grossWorkingCapital)} | Current Liabilities: ${pdfCur(wc.totalCurrentLiabilities)} | Net Working Capital: ${pdfCur(wc.netWorkingCapital)} | Current Ratio: ${wc.currentRatio.ratio !== null ? wc.currentRatio.ratio.toFixed(2) + 'x' : 'N/A'}`);
    addLine(`Inventory Holding: ${wc.inventoryPeriods.totalInventoryDays ?? 'N/A'} days | Debtors Collection: ${wc.debtorsDays ?? 'N/A'} days | Creditors Payment: ${wc.creditorsDays ?? 'N/A'} days | Cash Conversion Cycle: ${wc.cashConversionCycle ?? 'N/A'} days`);
    y += 6;

    // 12-13. Sustainability & Summary
    addSectionTitle('12-13. Sustainability Self-Assessment & Final Summary');
    addLine(`Sustainability Self-Assessment Score: ${sust.scorePercent}% (${sust.completedCount}/${sust.totalCount} actions — ${sust.tier}). Note: Not a certified ESG rating.`);
    addLine(`Final Summary: Capital raised ${pdfCur(wacc.totalCapital)} at ${Utils.formatPercent(wacc.waccPercent)} WACC. Project NPV is ${pdfCur(cb.npv)} (${cb.feasibility ? cb.feasibility.rating : 'N/A'}) and Net Working Capital is ${pdfCur(wc.netWorkingCapital)}.`);

    // Embed chart snapshot if available and non-empty
    const chartImg = FinDash.Charts.getChartImage('overviewCapitalStructureChart') || FinDash.Charts.getChartImage('cbInvestmentRecoveryChart');
    if (chartImg) {
      try {
        checkPage(190);
        doc.addImage(chartImg, 'PNG', margin, y + 8, 250, 150);
      } catch (_) {
        // Skip image embedding if canvas image cannot be decoded
      }
    }

    const safeName = buildSlug(prof.businessName);
    doc.save(`${safeName}-financial-report.pdf`);
    return { usedPrintFallback: false };
  }

  function printReport() {
    window.print();
  }

  FinDash.Reports = {
    buildReportHTML,
    exportCSV,
    exportPDF,
    printReport
  };
}(typeof globalThis !== 'undefined' ? globalThis : this));
