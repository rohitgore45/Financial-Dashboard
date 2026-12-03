/**
 * Main Application Controller
 * Coordinates UI state, real-time recalculations, LocalStorage sync,
 * theme switching, notifications, and active-tab scoped rendering.
 */
(function (root) {
  'use strict';

  const FinDash = root.FinDash;
  const {
    Utils,
    CostOfCapital,
    CapitalBudgeting,
    WorkingCapital,
    Sustainability,
    Storage,
    Charts,
    Reports
  } = FinDash;

  const state = {
    project: null,
    settings: null,
    activeTab: 'overview',
    editingSourceIndex: null,
    computed: {
      wacc: null,
      cb: null,
      wc: null,
      sust: null
    }
  };

  let saveTimer = null;
  const counterFrames = new WeakMap();

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (state.project) {
        Storage.saveProject(state.project);
      }
    }, 150);
  }

  function showToast(message) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 2800);
  }

  function resolveNumberLocale() {
    if (state.settings.currency !== 'INR') {
      return (Utils.CURRENCIES[state.settings.currency] || Utils.CURRENCIES.USD).locale;
    }
    return state.settings.numberFormat === 'INTL' ? 'en-US' : 'en-IN';
  }

  function fmtCur(val, decimals = 0) {
    return Utils.formatCurrency(val, {
      currency: state.settings.currency,
      decimals,
      numberLocale: resolveNumberLocale()
    });
  }

  function fmtNum(val, decimals = 2) {
    return Utils.formatNumber(val, decimals, resolveNumberLocale());
  }

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', resolved);
    const icon = document.getElementById('themeToggleIcon');
    if (icon) {
      icon.className = resolved === 'light' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    }
    const setTheme = document.getElementById('setTheme');
    if (setTheme) setTheme.value = resolved;
  }

  function animateNumericValue(el, targetVal, formatter, duration = 360) {
    if (!el) return;
    if (counterFrames.has(el)) {
      cancelAnimationFrame(counterFrames.get(el));
      counterFrames.delete(el);
    }
    if (targetVal === null || targetVal === undefined || !Number.isFinite(targetVal)) {
      el.textContent = formatter(targetVal);
      el.dataset.numVal = '';
      return;
    }
    const startVal = Number.isFinite(Number(el.dataset.numVal)) && el.dataset.numVal !== ''
      ? Number(el.dataset.numVal)
      : 0;
    if (startVal === targetVal) {
      el.textContent = formatter(targetVal);
      return;
    }
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (targetVal - startVal) * eased;
      el.textContent = formatter(current);
      if (progress < 1) {
        counterFrames.set(el, requestAnimationFrame(tick));
      } else {
        el.dataset.numVal = String(targetVal);
        el.textContent = formatter(targetVal);
        counterFrames.delete(el);
      }
    };
    counterFrames.set(el, requestAnimationFrame(tick));
  }

  function recalculateAll() {
    const p = state.project;
    const wacc = CostOfCapital.calculateWACC(p.costOfCapital.sources);

    if (p.capitalBudgeting.syncDiscountWithWacc && wacc.valid && wacc.waccPercent !== null) {
      p.capitalBudgeting.discountRate = Utils.roundTo(wacc.waccPercent, 2);
    }

    const cb = CapitalBudgeting.analyzeProject(p.capitalBudgeting);
    const wc = WorkingCapital.analyzeWorkingCapital(p.workingCapital, state.settings.currency);
    const sust = Sustainability.evaluateSustainability(p.sustainability, {
      waccResult: wacc,
      wcResult: wc,
      cbResult: cb
    });

    state.computed = { wacc, cb, wc, sust };
  }

  function renderActiveTab(options = {}) {
    const { animate = false, skipTableRebuild = false } = options;
    recalculateAll();
    renderTopbar();
    renderNotifications();

    switch (state.activeTab) {
      case 'overview':
        renderOverview(animate);
        break;
      case 'cost-of-capital':
        renderCostOfCapital(skipTableRebuild);
        break;
      case 'capital-budgeting':
        renderCapitalBudgeting(skipTableRebuild);
        break;
      case 'working-capital':
        renderWorkingCapital();
        break;
      case 'sustainability':
        renderSustainability();
        break;
      case 'projects':
        renderSavedProjects();
        break;
      case 'reports':
        renderReports();
        break;
      case 'settings':
        renderSettings();
        break;
      default:
        break;
    }
    renderActiveTabCharts();
  }

  function renderAll(animate = true) {
    renderActiveTab({ animate, skipTableRebuild: false });
  }

  function renderActiveTabCharts() {
    const { wacc, cb, wc } = state.computed;
    if (state.activeTab === 'overview') {
      Charts.renderOverviewCharts(state, { wacc, cb, wc });
    } else if (state.activeTab === 'cost-of-capital') {
      Charts.renderCostOfCapitalCharts(state, wacc);
    } else if (state.activeTab === 'capital-budgeting') {
      Charts.renderCapitalBudgetingCharts(state, cb);
    } else if (state.activeTab === 'working-capital') {
      Charts.renderWorkingCapitalCharts(state, wc);
    }
  }

  function renderTopbar() {
    const p = state.project;
    const s = state.settings;
    document.getElementById('topbarProjectName').textContent = p.profile.businessName || 'Untitled Business';
    const demoBadge = document.getElementById('topbarDemoBadge');
    demoBadge.style.display = p.isDemo ? 'inline-flex' : 'none';
    demoBadge.textContent = 'Hypothetical Sample';

    document.getElementById('topbarCurrencySelect').value = s.currency;
    document.getElementById('topbarUserName').textContent = s.userName || 'Analyst';
    document.getElementById('topbarUserRole').textContent = s.userRole || 'Financial Analyst';
    const initials = (s.userName || 'FA')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
    document.getElementById('topbarUserAvatar').textContent = initials || 'FA';
  }

  function renderNotifications() {
    const { wacc, cb, wc } = state.computed;
    const alerts = [];

    if (!wacc.valid) {
      alerts.push({ type: 'danger', text: 'Cost of Capital contains incomplete or invalid inputs.' });
    } else if (wacc.waccPercent > 14) {
      alerts.push({ type: 'warn', text: `WACC is elevated at ${wacc.waccPercent.toFixed(2)}%. Review capital mix.` });
    }

    if (cb.valid) {
      if (cb.npv < 0) {
        alerts.push({ type: 'danger', text: `Capital project NPV is negative (${fmtCur(cb.npv)}).` });
      } else {
        alerts.push({ type: 'success', text: `Capital project generates positive NPV of ${fmtCur(cb.npv)}.` });
      }
      if (!cb.irr.valid) {
        alerts.push({ type: 'warn', text: `IRR unavailable: ${cb.irr.reason}` });
      }
    } else {
      alerts.push({ type: 'danger', text: 'Capital Budgeting contains missing or invalid inputs.' });
    }

    if (wc.netWorkingCapital < 0) {
      alerts.push({ type: 'danger', text: `Negative Net Working Capital (${fmtCur(wc.netWorkingCapital)}). Liquidity risk detected.` });
    }
    if (wc.warnings.length > 0) {
      alerts.push({ type: 'warn', text: wc.warnings[0] });
    }

    if (alerts.length === 0) {
      alerts.push({ type: 'success', text: 'All financial modules are valid and within healthy thresholds.' });
    }

    document.getElementById('notifCountBadge').textContent = String(alerts.length);
    document.getElementById('notifList').innerHTML = alerts
      .map((a) => `<div class="notif-item ${a.type}">${Utils.escapeHtml(a.text)}</div>`)
      .join('');
  }

  // =========================================================
  // TAB 1: OVERVIEW
  // =========================================================
  function renderOverview(animate = false) {
    const p = state.project;
    const { wacc, cb, wc } = state.computed;

    const kpiInv = document.getElementById('kpiInvestment');
    const kpiWacc = document.getElementById('kpiWacc');
    const kpiNpv = document.getElementById('kpiNpv');
    const kpiIrr = document.getElementById('kpiIrr');
    const kpiNwc = document.getElementById('kpiNwc');

    if (animate) {
      animateNumericValue(kpiInv, Number(p.capitalBudgeting.initialInvestment), (v) => fmtCur(v));
      animateNumericValue(kpiWacc, wacc.waccPercent, (v) => Utils.formatPercent(v));
      animateNumericValue(kpiNpv, cb.valid ? cb.npv : null, (v) => fmtCur(v));
      animateNumericValue(kpiIrr, cb.irr.valid ? cb.irr.irrPercent : null, (v) => (v !== null ? Utils.formatPercent(v) : 'N/A'));
      animateNumericValue(kpiNwc, wc.netWorkingCapital, (v) => fmtCur(v));
    } else {
      kpiInv.textContent = fmtCur(Number(p.capitalBudgeting.initialInvestment));
      kpiWacc.textContent = wacc.waccPercent !== null ? Utils.formatPercent(wacc.waccPercent) : '—';
      kpiNpv.textContent = cb.valid ? fmtCur(cb.npv) : '—';
      kpiIrr.textContent = cb.irr.valid ? Utils.formatPercent(cb.irr.irrPercent) : 'N/A';
      kpiNwc.textContent = fmtCur(wc.netWorkingCapital);
    }

    document.getElementById('kpiDurationLabel').textContent = `${p.capitalBudgeting.duration}-Year Horizon`;
    document.getElementById('kpiCapMixMeta').textContent = wacc.valid
      ? `${wacc.equityWeight.toFixed(0)}% Eq / ${wacc.preferenceWeight.toFixed(0)}% Pref / ${wacc.debtWeight.toFixed(0)}% Debt`
      : 'Check inputs';
    document.getElementById('kpiPiMeta').textContent = cb.pi !== null ? `PI: ${cb.pi.toFixed(2)}x` : 'PI: —';
    document.getElementById('kpiIrrHurdleMeta').textContent = `Hurdle: ${Utils.formatPercent(Number(p.capitalBudgeting.discountRate))}`;
    document.getElementById('kpiCurrentRatioMeta').textContent = wc.currentRatio.ratio !== null
      ? `Current Ratio: ${wc.currentRatio.ratio.toFixed(2)}x`
      : 'CR: N/A';

    const feasEl = document.getElementById('kpiFeasibility');
    feasEl.textContent = cb.feasibility ? cb.feasibility.rating : 'Incomplete';
    document.getElementById('kpiFeasibilityScore').textContent = cb.feasibility
      ? `${cb.feasibility.passedCount}/${cb.feasibility.totalCriteria} Criteria Pass`
      : '—';

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = val ?? '';
    };
    setVal('profBusinessName', p.profile.businessName);
    setVal('profBusinessType', p.profile.businessType);
    setVal('profIndustry', p.profile.industry);
    setVal('profLocation', p.profile.location);
    setVal('profDuration', p.profile.projectDuration);
    setVal('profInitialInvestment', p.profile.initialInvestment);
    setVal('profDescription', p.profile.description);

    const demoNotice = document.getElementById('profileDemoNotice');
    if (demoNotice) demoNotice.style.display = p.isDemo ? 'inline-flex' : 'none';
  }

  // =========================================================
  // TAB 2: COST OF CAPITAL
  // =========================================================
  function renderSourceTypeOptions(selectedType = null) {
    const cat = document.getElementById('srcCategorySelect').value;
    const typeSelect = document.getElementById('srcTypeSelect');
    const types = CostOfCapital.SOURCE_CATEGORIES[cat] || [];
    typeSelect.innerHTML = types.map((t) => `<option value="${t}">${t}</option>`).join('');
    if (selectedType && types.includes(selectedType)) {
      typeSelect.value = selectedType;
    }
    renderDynamicSourceFields();
  }

  function renderDynamicSourceFields(prefill = null) {
    const cat = document.getElementById('srcCategorySelect').value;
    const sourceType = document.getElementById('srcTypeSelect').value;
    const container = document.getElementById('srcDynamicFields');
    const badge = document.getElementById('sourceFormulaBadge');

    if (cat === 'Equity') {
      const isRetained = sourceType === 'Retained Earnings';
      badge.textContent = isRetained ? 'Ke = (D1 / P0) + g' : 'Ke = [D1 / (P0 - F)] + g';
      container.innerHTML = `
        <div class="form-group">
          <label for="fldP0">Current Market Price (P₀)</label>
          <input id="fldP0" type="number" min="0.01" step="1" value="${prefill ? (prefill.marketPrice ?? 100) : 100}" />
        </div>
        <div class="form-group">
          <label for="fldD1">Expected Dividend (D₁)</label>
          <input id="fldD1" type="number" min="0" step="0.5" value="${prefill ? (prefill.expectedDividend ?? 10) : 10}" />
        </div>
        <div class="form-group">
          <label for="fldG">Growth Rate (g %)</label>
          <input id="fldG" type="number" min="-50" max="100" step="0.25" value="${prefill ? (prefill.growthRate ?? 5) : 5}" />
        </div>
        <div class="form-group">
          <label for="fldF">Issue / Flotation Cost (F) <span class="field-hint">${isRetained ? '0 for Retained' : 'Optional'}</span></label>
          <input id="fldF" type="number" min="0" step="0.5" value="${isRetained ? 0 : (prefill ? (prefill.flotationCost ?? 0) : 0)}" ${isRetained ? 'disabled' : ''} />
        </div>
      `;
    } else if (cat === 'Preference') {
      const isRed = sourceType === 'Redeemable Preference Shares';
      badge.textContent = isRed ? 'Kp ≈ [Dp + (RV - NP)/n] / [(RV + NP)/2]' : 'Kp = Dp / (P0 - F)';
      container.innerHTML = `
        <div class="form-group">
          <label for="fldDp">Annual Preference Dividend (Dp)</label>
          <input id="fldDp" type="number" min="0" step="0.5" value="${prefill ? (prefill.annualDividend ?? 11) : 11}" />
        </div>
        <div class="form-group">
          <label for="fldPrefP0">Current Market / Issue Price (P₀)</label>
          <input id="fldPrefP0" type="number" min="0.01" step="1" value="${prefill ? (prefill.marketPrice ?? 100) : 100}" />
        </div>
        <div class="form-group">
          <label for="fldPrefF">Issue Cost (F) <span class="field-hint">Optional</span></label>
          <input id="fldPrefF" type="number" min="0" step="0.5" value="${prefill ? (prefill.flotationCost ?? 2) : 2}" />
        </div>
        ${isRed ? `
        <div class="form-group">
          <label for="fldPrefRv">Redemption Value (RV)</label>
          <input id="fldPrefRv" type="number" min="1" step="1" value="${prefill ? (prefill.redemptionValue ?? 105) : 105}" />
        </div>
        <div class="form-group">
          <label for="fldPrefN">Maturity Period (Years)</label>
          <input id="fldPrefN" type="number" min="1" max="50" step="1" value="${prefill ? (prefill.maturityPeriod ?? 5) : 5}" />
        </div>` : ''}
      `;
    } else {
      const isBondOrDeb = sourceType === 'Debentures' || sourceType === 'Bonds';
      const defaultFv = isBondOrDeb ? 1000 : (Number(document.getElementById('srcAmountInput').value) || 200000);
      badge.textContent = isBondOrDeb
        ? 'Kd(pre) ≈ [I + (RV-NP)/n] / [(RV+NP)/2]; Kd = Kd(pre)×(1-t)'
        : 'Kd = Kd (Before Tax) × (1 - Tax Rate)';
      container.innerHTML = `
        <div class="form-group">
          <label for="fldDebtRate">Annual Interest Rate (%)</label>
          <input id="fldDebtRate" type="number" min="0" max="100" step="0.25" value="${prefill ? (prefill.interestRate ?? 11) : 11}" />
        </div>
        <div class="form-group">
          <label for="fldDebtTax">Corporate Tax Rate (%)</label>
          <input id="fldDebtTax" type="number" min="0" max="100" step="0.5" value="${prefill ? (prefill.taxRate ?? 25) : 25}" />
        </div>
        <div class="form-group">
          <label for="fldDebtFv">Face Value</label>
          <input id="fldDebtFv" type="number" min="1" step="10" value="${prefill ? (prefill.faceValue ?? defaultFv) : defaultFv}" />
        </div>
        <div class="form-group">
          <label for="fldDebtMv">Market Value <span class="field-hint">Optional</span></label>
          <input id="fldDebtMv" type="number" min="1" step="10" placeholder="Leave blank if at par" value="${prefill && prefill.marketValue !== undefined && prefill.marketValue !== null ? prefill.marketValue : ''}" />
        </div>
        <div class="form-group">
          <label for="fldDebtF">Issue Cost <span class="field-hint">Optional</span></label>
          <input id="fldDebtF" type="number" min="0" step="1" value="${prefill ? (prefill.issueCost ?? 0) : 0}" />
        </div>
        <div class="form-group">
          <label for="fldDebtN">Maturity Period (Yrs) <span class="field-hint">For Redeemable Debt</span></label>
          <input id="fldDebtN" type="number" min="0" max="50" step="1" value="${prefill ? (prefill.maturityPeriod ?? (isBondOrDeb ? 5 : 0)) : (isBondOrDeb ? 5 : 0)}" />
        </div>
        ${isBondOrDeb ? `
        <div class="form-group">
          <label for="fldDebtRv">Redemption Value (RV) <span class="field-hint">Optional</span></label>
          <input id="fldDebtRv" type="number" min="1" step="10" value="${prefill ? (prefill.redemptionValue ?? 1000) : 1000}" />
        </div>` : ''}
      `;
    }

    container.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('input', updateSourceLivePreview);
    });
    updateSourceLivePreview();
  }

  function readDraftSourceFromForm() {
    const category = document.getElementById('srcCategorySelect').value;
    const sourceType = document.getElementById('srcTypeSelect').value;
    const amountRaw = document.getElementById('srcAmountInput').value;

    const draft = {
      id: state.editingSourceIndex !== null
        ? state.project.costOfCapital.sources[state.editingSourceIndex].id
        : Storage.generateId('src'),
      category,
      sourceType,
      amount: amountRaw === '' ? '' : Number(amountRaw)
    };

    const numOrEmpty = (id) => {
      const el = document.getElementById(id);
      if (!el || el.value === '') return '';
      return Number(el.value);
    };

    if (category === 'Equity') {
      draft.marketPrice = numOrEmpty('fldP0');
      draft.expectedDividend = numOrEmpty('fldD1');
      draft.growthRate = numOrEmpty('fldG');
      draft.flotationCost = numOrEmpty('fldF') === '' ? 0 : numOrEmpty('fldF');
    } else if (category === 'Preference') {
      draft.annualDividend = numOrEmpty('fldDp');
      draft.marketPrice = numOrEmpty('fldPrefP0');
      draft.flotationCost = numOrEmpty('fldPrefF') === '' ? 0 : numOrEmpty('fldPrefF');
      draft.isRedeemable = sourceType === 'Redeemable Preference Shares';
      if (draft.isRedeemable) {
        draft.redemptionValue = numOrEmpty('fldPrefRv');
        draft.maturityPeriod = numOrEmpty('fldPrefN');
      }
    } else {
      draft.interestRate = numOrEmpty('fldDebtRate');
      draft.taxRate = numOrEmpty('fldDebtTax');
      draft.faceValue = numOrEmpty('fldDebtFv');
      draft.marketValue = numOrEmpty('fldDebtMv');
      draft.issueCost = numOrEmpty('fldDebtF') === '' ? 0 : numOrEmpty('fldDebtF');
      draft.maturityPeriod = numOrEmpty('fldDebtN') === '' ? 0 : numOrEmpty('fldDebtN');
      draft.isRedeemable = Number(draft.maturityPeriod) > 0 && (sourceType === 'Debentures' || sourceType === 'Bonds');
      const rvEl = document.getElementById('fldDebtRv');
      draft.redemptionValue = rvEl && rvEl.value !== '' ? Number(rvEl.value) : draft.faceValue;
    }
    return draft;
  }

  function updateSourceLivePreview() {
    const draft = readDraftSourceFromForm();
    const res = CostOfCapital.computeSourceCost(draft);
    const el = document.getElementById('srcLivePreview');
    if (!el) return;
    if (res.valid) {
      el.className = 'badge badge-success';
      el.textContent = `Estimated Component Cost: ${Utils.formatPercent(res.costPercent)}${res.isApproximate ? ' (Approximate Yield)' : ''}`;
    } else {
      el.className = 'badge badge-danger';
      el.textContent = res.errors[0] || 'Invalid input';
    }
  }

  function setSourceEditMode(index = null) {
    state.editingSourceIndex = index;
    const title = document.getElementById('sourceFormTitle');
    const commitBtn = document.getElementById('btnCommitCapitalSource');
    const cancelBtn = document.getElementById('btnCancelSourceEdit');

    if (index === null) {
      title.textContent = 'Add Source of Finance';
      commitBtn.innerHTML = '<i class="fa-solid fa-circle-plus"></i> Add to Capital Structure';
      cancelBtn.style.display = 'none';
      return;
    }

    const src = state.project.costOfCapital.sources[index];
    if (!src) return;
    title.textContent = `Edit Financing Source — ${src.sourceType}`;
    commitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Update Financing Source';
    cancelBtn.style.display = 'inline-flex';

    document.getElementById('srcCategorySelect').value = src.category || CostOfCapital.getCategoryForSource(src.sourceType);
    renderSourceTypeOptions(src.sourceType);
    document.getElementById('srcAmountInput').value = src.amount;
    renderDynamicSourceFields(src);
    document.getElementById('sourceFormCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderCostOfCapital(skipTableRebuild = false) {
    const { wacc } = state.computed;
    const errBox = document.getElementById('waccErrors');
    if (wacc.errors.length > 0) {
      errBox.style.display = 'block';
      errBox.innerHTML = `<strong>Validation Issues:</strong><ul style="margin:6px 0 0 18px;">${wacc.errors.map((e) => `<li>${Utils.escapeHtml(e)}</li>`).join('')}</ul>`;
    } else {
      errBox.style.display = 'none';
    }

    const tbody = document.getElementById('capitalStructureBody');
    if (skipTableRebuild && tbody.children.length === wacc.rows.length) {
      wacc.rows.forEach((row, idx) => {
        const tr = tbody.children[idx];
        if (!tr) return;
        tr.querySelector('.cap-weight-cell').textContent = Utils.formatPercent(row.weightPercent);
        tr.querySelector('.cap-cost-cell').innerHTML = `${row.costPercent !== null ? Utils.formatPercent(row.costPercent) : '—'}${row.isApproximate ? ' <span title="Approximate redeemable yield">*</span>' : ''}`;
        tr.querySelector('.cap-weighted-cell').innerHTML = `<strong>${row.weightedCostPercent !== null ? Utils.formatPercent(row.weightedCostPercent) : '—'}</strong>`;
      });
    } else {
      tbody.innerHTML = wacc.rows.map((row, idx) => `
        <tr>
          <td><strong>${Utils.escapeHtml(row.sourceType)}</strong></td>
          <td><span class="badge ${row.category === 'Equity' ? 'badge-info' : row.category === 'Preference' ? 'badge-warning' : 'badge-success'}">${row.category}</span></td>
          <td class="num">
            <input type="number" class="inline-input cap-amount-input" data-index="${idx}" min="0" step="1000" value="${row.amount}" aria-label="${Utils.escapeHtml(row.sourceType)} Amount" />
          </td>
          <td class="num cap-weight-cell">${Utils.formatPercent(row.weightPercent)}</td>
          <td class="num cap-cost-cell">${row.costPercent !== null ? Utils.formatPercent(row.costPercent) : '—'}${row.isApproximate ? ' <span title="Approximate redeemable yield">*</span>' : ''}</td>
          <td class="num cap-weighted-cell"><strong>${row.weightedCostPercent !== null ? Utils.formatPercent(row.weightedCostPercent) : '—'}</strong></td>
          <td><span class="formula-chip" style="margin:0;">${Utils.escapeHtml(row.formula)}</span></td>
          <td>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-sm btn-outline cap-edit-btn" data-index="${idx}" title="Edit Parameters">
                <i class="fa-solid fa-pen"></i>
              </button>
              <button class="btn btn-sm btn-danger cap-delete-btn" data-index="${idx}" title="Delete Source">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.cap-amount-input').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const i = Number(e.target.dataset.index);
          const raw = e.target.value;
          const val = raw === '' ? '' : Number(raw);
          e.target.classList.toggle('input-error', val === '' || !Number.isFinite(val) || val < 0);
          state.project.costOfCapital.sources[i].amount = val;
          state.project.isDemo = false;
          scheduleSave();
          renderActiveTab({ skipTableRebuild: true });
        });
      });

      tbody.querySelectorAll('.cap-edit-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          setSourceEditMode(Number(e.currentTarget.dataset.index));
        });
      });

      tbody.querySelectorAll('.cap-delete-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const i = Number(e.currentTarget.dataset.index);
          state.project.costOfCapital.sources.splice(i, 1);
          if (state.editingSourceIndex === i) setSourceEditMode(null);
          else if (state.editingSourceIndex !== null && state.editingSourceIndex > i) state.editingSourceIndex -= 1;
          state.project.isDemo = false;
          scheduleSave();
          renderAll(false);
          showToast('Financing source removed.');
        });
      });
    }

    document.getElementById('capitalStructureFoot').innerHTML = `
      <tr>
        <th colspan="2">Total Capital Structure</th>
        <th class="num">${fmtCur(wacc.totalCapital)}</th>
        <th class="num">${wacc.totalCapital > 0 ? '100.00%' : '0.00%'}</th>
        <th class="num">—</th>
        <th class="num">${wacc.waccPercent !== null ? Utils.formatPercent(wacc.waccPercent) : '—'}</th>
        <th colspan="2">Final WACC</th>
      </tr>
    `;

    document.getElementById('waccTotalCapital').textContent = fmtCur(wacc.totalCapital);
    document.getElementById('waccFinalPercent').textContent = wacc.waccPercent !== null ? Utils.formatPercent(wacc.waccPercent) : '—';
    document.getElementById('waccEqSummary').textContent = `${Utils.formatPercent(wacc.equityWeight, 1)} | ${Utils.formatPercent(wacc.costOfEquity)}`;
    document.getElementById('waccPrefSummary').textContent = `${Utils.formatPercent(wacc.preferenceWeight, 1)} | ${Utils.formatPercent(wacc.costOfPreference)}`;
    document.getElementById('waccDebtSummary').textContent = `${Utils.formatPercent(wacc.debtWeight, 1)} | ${Utils.formatPercent(wacc.costOfDebt)}`;

    const interp = wacc.interpretation;
    const interpBox = document.getElementById('waccInterpretationBox');
    interpBox.className = `alert-box ${interp.badge}`;
    interpBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <strong>Financial Interpretation: ${Utils.escapeHtml(interp.level)}</strong>
        <span class="badge badge-${interp.badge}">${Utils.escapeHtml(interp.level)}</span>
      </div>
      <p style="margin:0 0 8px;">${Utils.escapeHtml(interp.summary)}</p>
      ${interp.points.length > 0 ? `<ul style="margin:0 0 0 18px;">${interp.points.map((pt) => `<li>${Utils.escapeHtml(pt)}</li>`).join('')}</ul>` : ''}
    `;
  }

  // =========================================================
  // TAB 3: CAPITAL BUDGETING
  // =========================================================
  function syncCashFlowArrayLength(duration) {
    const arr = state.project.capitalBudgeting.cashFlows;
    const fallback = arr.length > 0 ? arr[arr.length - 1] : { inflow: 200000, opex: 40000 };
    while (arr.length < duration) {
      arr.push({ inflow: fallback.inflow, opex: fallback.opex });
    }
    if (arr.length > duration) {
      arr.length = duration;
    }
  }

  function renderCapitalBudgeting(skipTableRebuild = false) {
    const cbData = state.project.capitalBudgeting;
    const cb = state.computed.cb;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = val ?? '';
    };
    setVal('cbProjectName', cbData.projectName);
    setVal('cbInitialInvestment', cbData.initialInvestment);
    setVal('cbDuration', cbData.duration);
    setVal('cbDiscountRate', cbData.discountRate);
    setVal('cbSalvageValue', cbData.salvageValue);
    setVal('cbAcceptablePayback', cbData.acceptablePayback);
    setVal('cbRequiredArr', cbData.requiredARR);

    const syncBadge = document.getElementById('cbSyncWaccBadge');
    if (syncBadge) {
      syncBadge.textContent = cbData.syncDiscountWithWacc ? 'Synced with WACC' : 'Custom rate';
    }

    const errBox = document.getElementById('cbErrors');
    if (cb.errors && cb.errors.length > 0) {
      errBox.style.display = 'block';
      errBox.innerHTML = `<strong>Validation Errors:</strong><ul style="margin:6px 0 0 18px;">${cb.errors.map((e) => `<li>${Utils.escapeHtml(e)}</li>`).join('')}</ul>`;
    } else {
      errBox.style.display = 'none';
    }

    const tbody = document.getElementById('cbCashFlowBody');
    const duration = Math.min(20, Math.max(1, Math.round(Number(cbData.duration) || 1)));
    syncCashFlowArrayLength(duration);

    if (skipTableRebuild && tbody.children.length === duration) {
      for (let idx = 0; idx < duration; idx++) {
        const tr = tbody.children[idx];
        const calcRow = cb.valid && cb.yearlyTable[idx] ? cb.yearlyTable[idx] : null;
        tr.querySelector('.cb-salvage-cell').textContent = calcRow ? fmtCur(calcRow.salvage) : '—';
        tr.querySelector('.cb-netcf-cell').innerHTML = `<strong>${calcRow ? fmtCur(calcRow.netCashFlow) : '—'}</strong>`;
        tr.querySelector('.cb-df-cell').textContent = calcRow ? calcRow.discountFactor.toFixed(4) : '—';
        tr.querySelector('.cb-pv-cell').textContent = calcRow ? fmtCur(calcRow.presentValue) : '—';
        tr.querySelector('.cb-cumcf-cell').textContent = calcRow ? fmtCur(calcRow.cumulativeCashFlow) : '—';
        tr.querySelector('.cb-cumdcf-cell').textContent = calcRow ? fmtCur(calcRow.cumulativeDiscountedCashFlow) : '—';
      }
    } else {
      tbody.innerHTML = cbData.cashFlows.map((row, idx) => {
        const calcRow = cb.valid && cb.yearlyTable[idx] ? cb.yearlyTable[idx] : null;
        return `
          <tr>
            <td><strong>Year ${idx + 1}</strong></td>
            <td class="num"><input type="number" class="inline-input cb-cf-inflow" data-index="${idx}" step="1000" value="${row.inflow}" /></td>
            <td class="num"><input type="number" class="inline-input cb-cf-opex" data-index="${idx}" min="0" step="1000" value="${row.opex}" /></td>
            <td class="num cb-salvage-cell">${calcRow ? fmtCur(calcRow.salvage) : '—'}</td>
            <td class="num cb-netcf-cell"><strong>${calcRow ? fmtCur(calcRow.netCashFlow) : '—'}</strong></td>
            <td class="num cb-df-cell">${calcRow ? calcRow.discountFactor.toFixed(4) : '—'}</td>
            <td class="num cb-pv-cell">${calcRow ? fmtCur(calcRow.presentValue) : '—'}</td>
            <td class="num cb-cumcf-cell">${calcRow ? fmtCur(calcRow.cumulativeCashFlow) : '—'}</td>
            <td class="num cb-cumdcf-cell">${calcRow ? fmtCur(calcRow.cumulativeDiscountedCashFlow) : '—'}</td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('.cb-cf-inflow').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const i = Number(e.target.dataset.index);
          const raw = e.target.value;
          const val = raw === '' ? '' : Number(raw);
          e.target.classList.toggle('input-error', val === '' || !Number.isFinite(val));
          state.project.capitalBudgeting.cashFlows[i].inflow = val;
          state.project.isDemo = false;
          scheduleSave();
          renderActiveTab({ skipTableRebuild: true });
        });
      });

      tbody.querySelectorAll('.cb-cf-opex').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const i = Number(e.target.dataset.index);
          const raw = e.target.value;
          const val = raw === '' ? 0 : Number(raw);
          e.target.classList.toggle('input-error', !Number.isFinite(val) || val < 0);
          state.project.capitalBudgeting.cashFlows[i].opex = val;
          state.project.isDemo = false;
          scheduleSave();
          renderActiveTab({ skipTableRebuild: true });
        });
      });
    }

    document.getElementById('cbCashFlowFoot').innerHTML = cb.valid ? `
      <tr>
        <th>Total</th>
        <th class="num">${fmtCur(cb.totalInflows)}</th>
        <th class="num">${fmtCur(cb.totalOpex)}</th>
        <th class="num">${fmtCur(cb.salvageValue)}</th>
        <th class="num">${fmtCur(cb.totalNetCashFlow)}</th>
        <th class="num">—</th>
        <th class="num">${fmtCur(cb.totalPV)}</th>
        <th class="num" colspan="2">NPV = ${fmtCur(cb.npv)}</th>
      </tr>
    ` : '';

    document.getElementById('cbValPayback').textContent = cb.payback ? cb.payback.formatted : '—';
    document.getElementById('cbMetaPayback').textContent = cb.payback && cb.payback.recovered
      ? `${cb.payback.years.toFixed(2)} yrs (Target ≤ ${cb.acceptablePayback} yrs)`
      : 'Outlay not recovered';

    document.getElementById('cbValArr').textContent = cb.arr && cb.arr.valid ? Utils.formatPercent(cb.arr.arrPercent) : '—';
    document.getElementById('cbMetaArr').textContent = cb.arr && cb.arr.valid
      ? `Avg Profit: ${fmtCur(cb.arr.avgAccountingProfit)} / Avg Inv: ${fmtCur(cb.arr.avgInvestment)}`
      : 'Check inputs';

    document.getElementById('cbValDiscPayback').textContent = cb.discountedPayback ? cb.discountedPayback.formatted : '—';
    document.getElementById('cbMetaDiscPayback').textContent = cb.discountedPayback && cb.discountedPayback.recovered
      ? `${cb.discountedPayback.years.toFixed(2)} yrs @ ${cb.discountRate}%`
      : 'Not recovered (discounted)';

    document.getElementById('cbValNpv').textContent = cb.valid ? fmtCur(cb.npv) : '—';
    document.getElementById('cbMetaNpv').textContent = cb.valid ? `Total PV: ${fmtCur(cb.totalPV)}` : '—';

    document.getElementById('cbValIrr').textContent = cb.irr && cb.irr.valid ? Utils.formatPercent(cb.irr.irrPercent) : 'N/A';
    document.getElementById('cbMetaIrr').textContent = cb.irr ? (cb.irr.reason || `Method: ${cb.irr.method}`) : '—';

    document.getElementById('cbValPi').textContent = cb.pi !== null ? `${cb.pi.toFixed(2)}x` : '—';
    document.getElementById('cbMetaPi').textContent = cb.pi !== null
      ? (cb.pi > 1 ? 'Value accretive (> 1.00)' : 'Below breakeven (< 1.00)')
      : '—';

    const badge = document.getElementById('cbFeasibilityBadge');
    const summaryBox = document.getElementById('cbFeasibilitySummary');
    const conflictsBox = document.getElementById('cbConflictsBox');
    const feasBody = document.getElementById('cbFeasibilityTableBody');

    if (cb.feasibility) {
      const f = cb.feasibility;
      badge.className = `badge badge-${f.badge}`;
      badge.textContent = `${f.rating} (${f.passedCount}/${f.totalCriteria})`;
      summaryBox.className = `alert-box ${f.badge}`;
      summaryBox.innerHTML = `<strong>Recommendation: ${Utils.escapeHtml(f.rating)}</strong> — ${Utils.escapeHtml(f.summary)}`;

      if (f.conflicts.length > 0) {
        conflictsBox.style.display = 'block';
        conflictsBox.innerHTML = `<strong>Conflicting or Special Observations:</strong><ul style="margin:6px 0 0 18px;">${f.conflicts.map((c) => `<li>${Utils.escapeHtml(c)}</li>`).join('')}</ul>`;
      } else {
        conflictsBox.style.display = 'none';
      }

      feasBody.innerHTML = f.criteria.map((c) => {
        let actualStr = 'N/A';
        if (c.actual !== null) {
          if (c.metric.includes('NPV')) actualStr = fmtCur(c.actual);
          else if (c.metric.includes('IRR') || c.metric.includes('ARR')) actualStr = Utils.formatPercent(c.actual);
          else if (c.metric.includes('Index')) actualStr = `${c.actual.toFixed(2)}x`;
          else actualStr = `${c.actual.toFixed(2)} yrs`;
        }
        const bCls = c.status === 'Accept' ? 'badge-success' : c.status === 'Reject' ? 'badge-danger' : 'badge-warning';
        return `
          <tr>
            <td><strong>${Utils.escapeHtml(c.metric)}</strong></td>
            <td>${Utils.escapeHtml(c.rule)}</td>
            <td class="num">${actualStr}</td>
            <td><span class="badge ${bCls}">${c.status}</span></td>
          </tr>
        `;
      }).join('');
    } else {
      badge.className = 'badge badge-warning';
      badge.textContent = 'Incomplete';
      summaryBox.className = 'alert-box warning';
      summaryBox.innerHTML = 'Provide valid project cash flows to evaluate feasibility.';
      conflictsBox.style.display = 'none';
      feasBody.innerHTML = '';
    }
  }

  // =========================================================
  // TAB 4: WORKING CAPITAL
  // =========================================================
  const WC_BINDINGS = [
    ['wcRawMaterial', 'currentAssets', 'rawMaterial'],
    ['wcWip', 'currentAssets', 'wip'],
    ['wcFinishedGoods', 'currentAssets', 'finishedGoods'],
    ['wcReceivables', 'currentAssets', 'receivables'],
    ['wcCashBank', 'currentAssets', 'cashAndBank'],
    ['wcOtherAssets', 'currentAssets', 'otherAssets'],
    ['wcTradePayables', 'currentLiabilities', 'tradePayables'],
    ['wcOutstandingExp', 'currentLiabilities', 'outstandingExpenses'],
    ['wcShortTermLoans', 'currentLiabilities', 'shortTermLoans'],
    ['wcOtherLiab', 'currentLiabilities', 'otherLiabilities'],
    ['wcOpRmCons', 'operations', 'annualRawMaterialConsumption'],
    ['wcOpProdCost', 'operations', 'annualProductionCost'],
    ['wcOpCogs', 'operations', 'annualCOGS'],
    ['wcOpCreditSales', 'operations', 'annualCreditSales'],
    ['wcOpCreditPurchases', 'operations', 'annualCreditPurchases'],
    ['wcOpAvgRm', 'operations', 'avgRawMaterial'],
    ['wcOpAvgWip', 'operations', 'avgWIP'],
    ['wcOpAvgFg', 'operations', 'avgFinishedGoods'],
    ['wcOpAvgRec', 'operations', 'avgReceivables'],
    ['wcOpAvgPay', 'operations', 'avgPayables'],
    ['wcOpDays', 'operations', 'operatingDays']
  ];

  function renderWorkingCapital() {
    const wcData = state.project.workingCapital;
    const wc = state.computed.wc;

    WC_BINDINGS.forEach(([elId, group, key]) => {
      const el = document.getElementById(elId);
      if (el && document.activeElement !== el) {
        el.value = wcData[group][key] ?? '';
        el.classList.remove('input-error');
      }
    });

    const warnBox = document.getElementById('wcWarningsBox');
    const allMsgs = [...wc.errors, ...wc.warnings];
    if (allMsgs.length > 0) {
      warnBox.style.display = 'block';
      warnBox.className = wc.errors.length > 0 ? 'alert-box danger' : 'alert-box warning';
      warnBox.innerHTML = `<strong>Notices &amp; Division Guards:</strong><ul style="margin:6px 0 0 18px;">${allMsgs.map((w) => `<li>${Utils.escapeHtml(w)}</li>`).join('')}</ul>`;
    } else {
      warnBox.style.display = 'none';
    }

    document.getElementById('wcValGross').textContent = fmtCur(wc.grossWorkingCapital);
    document.getElementById('wcValNet').textContent = fmtCur(wc.netWorkingCapital);
    document.getElementById('wcValRatio').textContent = wc.currentRatio.ratio !== null ? `${wc.currentRatio.ratio.toFixed(2)}x` : 'N/A';
    document.getElementById('wcMetaRatio').textContent = wc.currentRatio.status;

    const inv = wc.inventoryPeriods;
    document.getElementById('wcValInvDays').textContent = inv.totalInventoryDays !== null ? `${fmtNum(inv.totalInventoryDays, 1)} days` : 'N/A';
    document.getElementById('wcMetaInvBreakdown').textContent = `RM: ${inv.rawMaterialDays ?? '—'}d | WIP: ${inv.wipDays ?? '—'}d | FG: ${inv.finishedGoodsDays ?? '—'}d`;

    document.getElementById('wcValDebDays').textContent = wc.debtorsDays !== null ? `${fmtNum(wc.debtorsDays, 1)} days` : 'N/A';
    document.getElementById('wcValCredDays').textContent = wc.creditorsDays !== null ? `${fmtNum(wc.creditorsDays, 1)} days` : 'N/A';
    document.getElementById('wcValCcc').textContent = wc.cashConversionCycle !== null ? `${fmtNum(wc.cashConversionCycle, 1)} days` : 'N/A';

    document.getElementById('wcRecommendationsList').innerHTML = wc.recommendations
      .map((rec) => `
        <div class="rec-card ${rec.severity}">
          <h4>${Utils.escapeHtml(rec.title)}</h4>
          <p>${Utils.escapeHtml(rec.detail)}</p>
        </div>
      `)
      .join('');
  }

  // =========================================================
  // TAB 5: SUSTAINABILITY
  // =========================================================
  function renderSustainability() {
    const sust = state.computed.sust;
    const checkedMap = state.project.sustainability || {};

    document.getElementById('sustScoreValue').textContent = `${sust.scorePercent}%`;
    document.getElementById('sustCompletedText').textContent = `${sust.completedCount} / ${sust.totalCount} actions completed`;
    document.getElementById('sustScoreBar').style.width = `${sust.scorePercent}%`;

    const badge = document.getElementById('sustTierBadge');
    badge.className = `badge badge-${sust.badge}`;
    badge.textContent = sust.tier;

    document.getElementById('sustPillarBreakdown').innerHTML = sust.pillarScores
      .map((p) => `
        <div style="padding:10px 12px; border-radius:10px; background:var(--bg-input); border:1px solid var(--border-subtle);">
          <div style="font-size:0.78rem; color:var(--text-muted); font-weight:600;">${Utils.escapeHtml(p.name)}</div>
          <div style="font-size:1.15rem; font-weight:700; margin:3px 0;">${p.scorePercent}%</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">${p.completed}/${p.total} completed</div>
        </div>
      `)
      .join('');

    const insightsHtml = [
      ...sust.dynamicInsights.map((ins) => `
        <div class="rec-card ${ins.type}">
          <h4>Financial Link Insight</h4>
          <p>${Utils.escapeHtml(ins.text)}</p>
        </div>
      `),
      ...sust.priorityActions.map((act) => `
        <div class="rec-card">
          <h4>Next Recommended Action: ${Utils.escapeHtml(act.title)}</h4>
          <p>${Utils.escapeHtml(act.description)}</p>
        </div>
      `)
    ].join('');
    document.getElementById('sustInsightsList').innerHTML = insightsHtml || '<div class="rec-card success"><h4>All Actions Completed</h4><p>All self-assessment items are checked.</p></div>';

    const pillars = [
      'Financial Sustainability',
      'Environmental Sustainability',
      'Responsible Business Practices'
    ];
    const container = document.getElementById('sustChecklistContainer');
    container.innerHTML = pillars.map((pillar) => {
      const items = Sustainability.CHECKLIST_ITEMS.filter((i) => i.pillar === pillar);
      return `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${Utils.escapeHtml(pillar)}</h3>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${items.map((item) => `
              <label class="checklist-item">
                <input type="checkbox" class="sust-check" data-id="${item.id}" ${checkedMap[item.id] ? 'checked' : ''} />
                <div>
                  <strong>${Utils.escapeHtml(item.title)}</strong>
                  <span>${Utils.escapeHtml(item.description)}</span>
                </div>
              </label>
            `).join('')}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.sust-check').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        state.project.sustainability[e.target.dataset.id] = e.target.checked;
        scheduleSave();
        renderActiveTab();
      });
    });
  }

  // =========================================================
  // TAB 6: SAVED PROJECTS
  // =========================================================
  function renderSavedProjects() {
    const projects = Storage.listProjects();
    const activeId = state.project.id;
    const grid = document.getElementById('savedProjectsGrid');

    grid.innerHTML = projects.map((proj) => {
      const isActive = proj.id === activeId;
      const updated = new Date(proj.updatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
      return `
        <div class="card project-card ${isActive ? 'active-project' : ''}">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
              <span class="badge ${isActive ? 'badge-success' : 'badge-info'}">${isActive ? 'Active Project' : Utils.escapeHtml(proj.profile.businessType)}</span>
              ${proj.isDemo ? '<span class="badge badge-warning">Sample Data</span>' : ''}
            </div>
            <h3 style="margin:0 0 4px;">${Utils.escapeHtml(proj.profile.businessName)}</h3>
            <p style="margin:0 0 10px; font-size:0.82rem; color:var(--text-muted);">${Utils.escapeHtml(proj.profile.industry)} &bull; ${Utils.escapeHtml(proj.profile.location)}</p>
            <div style="font-size:0.82rem; color:var(--text-secondary);">
              <div><strong>Investment:</strong> ${fmtCur(proj.capitalBudgeting.initialInvestment)}</div>
              <div><strong>Duration:</strong> ${proj.capitalBudgeting.duration} Years</div>
              <div><strong>Last Updated:</strong> ${Utils.escapeHtml(updated)}</div>
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button class="btn btn-sm btn-primary proj-load-btn" data-id="${proj.id}" ${isActive ? 'disabled' : ''}>
              <i class="fa-solid fa-folder-open"></i> ${isActive ? 'Loaded' : 'Load'}
            </button>
            <button class="btn btn-sm btn-outline proj-edit-btn" data-id="${proj.id}">
              <i class="fa-solid fa-pen-to-square"></i> Edit
            </button>
            <button class="btn btn-sm btn-outline proj-dup-btn" data-id="${proj.id}">
              <i class="fa-regular fa-copy"></i> Duplicate
            </button>
            <button class="btn btn-sm btn-danger proj-del-btn" data-id="${proj.id}">
              <i class="fa-solid fa-trash"></i> Delete
            </button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.proj-load-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        Storage.setActiveProjectId(e.currentTarget.dataset.id);
        state.project = Storage.getActiveProject();
        state.editingSourceIndex = null;
        renderAll(true);
        showToast(`Loaded "${state.project.profile.businessName}"`);
      });
    });

    grid.querySelectorAll('.proj-edit-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        Storage.setActiveProjectId(e.currentTarget.dataset.id);
        state.project = Storage.getActiveProject();
        state.editingSourceIndex = null;
        switchTab('overview');
        document.getElementById('profBusinessName').focus();
        showToast(`Editing "${state.project.profile.businessName}"`);
      });
    });

    grid.querySelectorAll('.proj-dup-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const copy = Storage.duplicateProject(e.currentTarget.dataset.id);
        if (copy) {
          state.project = copy;
          state.editingSourceIndex = null;
          renderAll(true);
          showToast(`Duplicated as "${copy.profile.businessName}"`);
        }
      });
    });

    grid.querySelectorAll('.proj-del-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const res = Storage.deleteProject(e.currentTarget.dataset.id);
        if (!res.ok) {
          showToast(res.reason);
          return;
        }
        state.project = Storage.getActiveProject();
        state.editingSourceIndex = null;
        renderAll(true);
        showToast('Project deleted.');
      });
    });
  }

  // =========================================================
  // TAB 7 & 8: REPORTS & SETTINGS
  // =========================================================
  function renderReports() {
    const container = document.getElementById('reportPreviewContainer');
    if (container) {
      container.innerHTML = Reports.buildReportHTML(state.project, state.computed, state.settings);
    }
  }

  function renderSettings() {
    const s = state.settings;
    document.getElementById('setTheme').value = s.theme;
    document.getElementById('setCurrency').value = s.currency;
    document.getElementById('setNumberFormat').value = s.numberFormat;
    const uName = document.getElementById('setUserName');
    if (uName && document.activeElement !== uName) uName.value = s.userName;
    const uRole = document.getElementById('setUserRole');
    if (uRole && document.activeElement !== uRole) uRole.value = s.userRole;
  }

  // =========================================================
  // EVENT BINDINGS & NAVIGATION
  // =========================================================
  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabId}`);
    });
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
    renderActiveTab({ animate: false, skipTableRebuild: false });
  }

  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('open');
    });
    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    });

    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      const next = state.settings.theme === 'dark' ? 'light' : 'dark';
      state.settings = Storage.saveSettings({ ...state.settings, theme: next });
      applyTheme(next);
      renderActiveTabCharts();
    });

    document.getElementById('topbarCurrencySelect').addEventListener('change', (e) => {
      state.settings = Storage.saveSettings({ ...state.settings, currency: e.target.value });
      renderAll(false);
      showToast(`Currency updated to ${e.target.value}`);
    });

    const notifDropdown = document.getElementById('notifDropdown');
    document.getElementById('notifToggleBtn').addEventListener('click', () => {
      notifDropdown.classList.toggle('open');
    });
    document.getElementById('closeNotifBtn').addEventListener('click', () => {
      notifDropdown.classList.remove('open');
    });

    document.getElementById('btnLoadSampleData').addEventListener('click', () => {
      state.project = Storage.loadTemplate('startup');
      state.editingSourceIndex = null;
      renderAll(true);
      showToast('Loaded hypothetical sample data: EcoPack Solutions');
    });
    document.getElementById('btnLoadTemplateStartup').addEventListener('click', () => {
      state.project = Storage.loadTemplate('startup');
      state.editingSourceIndex = null;
      renderAll(true);
      showToast('Loaded Startup Template: EcoPack Solutions');
    });
    document.getElementById('btnLoadTemplateSME').addEventListener('click', () => {
      state.project = Storage.loadTemplate('sme');
      state.editingSourceIndex = null;
      renderAll(true);
      showToast('Loaded Indian SME Template: Sharma Family Foods');
    });
    document.getElementById('btnQuickSave').addEventListener('click', () => {
      state.project = Storage.saveProject(state.project);
      showToast(`Saved "${state.project.profile.businessName}" to LocalStorage.`);
    });

    // Business Profile inputs
    const profileBindings = [
      ['profBusinessName', 'businessName'],
      ['profBusinessType', 'businessType'],
      ['profIndustry', 'industry'],
      ['profLocation', 'location'],
      ['profDescription', 'description']
    ];
    profileBindings.forEach(([id, key]) => {
      document.getElementById(id).addEventListener('input', (e) => {
        state.project.profile[key] = e.target.value;
        state.project.isDemo = false;
        scheduleSave();
        renderTopbar();
      });
    });

    document.getElementById('profDuration').addEventListener('input', (e) => {
      const raw = Number(e.target.value);
      const valid = Number.isFinite(raw) && raw >= 1 && raw <= 20;
      e.target.classList.toggle('input-error', !valid);
      if (!valid) return;
      const dur = Math.round(raw);
      state.project.profile.projectDuration = dur;
      state.project.capitalBudgeting.duration = dur;
      syncCashFlowArrayLength(dur);
      state.project.isDemo = false;
      scheduleSave();
      renderActiveTab({ animate: false });
    });

    document.getElementById('profInitialInvestment').addEventListener('input', (e) => {
      const raw = e.target.value;
      const val = raw === '' ? '' : Number(raw);
      e.target.classList.toggle('input-error', val === '' || !Number.isFinite(val) || val <= 0);
      state.project.profile.initialInvestment = val;
      state.project.capitalBudgeting.initialInvestment = val;
      state.project.isDemo = false;
      scheduleSave();
      renderActiveTab({ animate: false });
    });

    // Cost of Capital form events
    document.getElementById('srcCategorySelect').addEventListener('change', () => renderSourceTypeOptions());
    document.getElementById('srcTypeSelect').addEventListener('change', () => {
      renderDynamicSourceFields();
    });
    document.getElementById('srcAmountInput').addEventListener('input', () => {
      const cat = document.getElementById('srcCategorySelect').value;
      const st = document.getElementById('srcTypeSelect').value;
      if (cat === 'Debt' && st !== 'Debentures' && st !== 'Bonds') {
        const fv = document.getElementById('fldDebtFv');
        if (fv && document.activeElement !== fv) {
          fv.value = document.getElementById('srcAmountInput').value || 100;
        }
      }
      updateSourceLivePreview();
    });

    document.getElementById('btnCommitCapitalSource').addEventListener('click', () => {
      const draft = readDraftSourceFromForm();
      const check = CostOfCapital.computeSourceCost(draft);
      if (!check.valid) {
        showToast(check.errors[0] || 'Fix invalid source inputs before saving.');
        return;
      }
      if (state.editingSourceIndex !== null) {
        state.project.costOfCapital.sources[state.editingSourceIndex] = draft;
        setSourceEditMode(null);
        showToast(`Updated ${draft.sourceType}.`);
      } else {
        state.project.costOfCapital.sources.push(draft);
        showToast(`Added ${draft.sourceType} to Capital Structure.`);
      }
      state.project.isDemo = false;
      scheduleSave();
      renderAll(false);
    });

    document.getElementById('btnCancelSourceEdit').addEventListener('click', () => {
      setSourceEditMode(null);
      renderDynamicSourceFields();
    });

    document.getElementById('btnAddCapitalSource').addEventListener('click', () => {
      setSourceEditMode(null);
      document.getElementById('sourceFormCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      document.getElementById('srcAmountInput').focus();
    });

    // Capital Budgeting inputs (real-time via 'input')
    document.getElementById('cbProjectName').addEventListener('input', (e) => {
      state.project.capitalBudgeting.projectName = e.target.value;
      scheduleSave();
    });

    document.getElementById('cbInitialInvestment').addEventListener('input', (e) => {
      const raw = e.target.value;
      const val = raw === '' ? '' : Number(raw);
      e.target.classList.toggle('input-error', val === '' || !Number.isFinite(val) || val <= 0);
      state.project.capitalBudgeting.initialInvestment = val;
      state.project.profile.initialInvestment = val;
      state.project.isDemo = false;
      scheduleSave();
      renderActiveTab({ skipTableRebuild: true });
    });

    document.getElementById('cbDuration').addEventListener('input', (e) => {
      const raw = Number(e.target.value);
      const valid = Number.isFinite(raw) && raw >= 1 && raw <= 20;
      e.target.classList.toggle('input-error', !valid);
      if (!valid) return;
      const dur = Math.round(raw);
      state.project.capitalBudgeting.duration = dur;
      state.project.profile.projectDuration = dur;
      syncCashFlowArrayLength(dur);
      state.project.isDemo = false;
      scheduleSave();
      renderActiveTab({ skipTableRebuild: false });
    });

    document.getElementById('cbDiscountRate').addEventListener('input', (e) => {
      const raw = e.target.value;
      const val = raw === '' ? '' : Number(raw);
      e.target.classList.toggle('input-error', val === '' || !Number.isFinite(val) || val < 0 || val > 200);
      state.project.capitalBudgeting.discountRate = val;
      state.project.capitalBudgeting.syncDiscountWithWacc = false;
      state.project.isDemo = false;
      scheduleSave();
      renderActiveTab({ skipTableRebuild: true });
    });

    document.getElementById('cbSalvageValue').addEventListener('input', (e) => {
      const raw = e.target.value;
      const val = raw === '' ? 0 : Number(raw);
      e.target.classList.toggle('input-error', !Number.isFinite(val) || val < 0);
      state.project.capitalBudgeting.salvageValue = val;
      scheduleSave();
      renderActiveTab({ skipTableRebuild: true });
    });

    document.getElementById('cbAcceptablePayback').addEventListener('input', (e) => {
      const raw = e.target.value;
      const val = raw === '' ? '' : Number(raw);
      e.target.classList.toggle('input-error', val !== '' && (!Number.isFinite(val) || val < 0.5 || val > 20));
      state.project.capitalBudgeting.acceptablePayback = val;
      scheduleSave();
      renderActiveTab({ skipTableRebuild: true });
    });

    document.getElementById('cbRequiredArr').addEventListener('input', (e) => {
      const raw = e.target.value;
      const val = raw === '' ? '' : Number(raw);
      e.target.classList.toggle('input-error', val !== '' && (!Number.isFinite(val) || val < 0 || val > 200));
      state.project.capitalBudgeting.requiredARR = val;
      scheduleSave();
      renderActiveTab({ skipTableRebuild: true });
    });

    document.getElementById('btnSyncWaccToDiscount').addEventListener('click', () => {
      const wacc = state.computed.wacc;
      if (!wacc || !wacc.valid || wacc.waccPercent === null) {
        showToast('Calculate a valid WACC in Module 1 first.');
        return;
      }
      state.project.capitalBudgeting.syncDiscountWithWacc = true;
      state.project.capitalBudgeting.discountRate = Utils.roundTo(wacc.waccPercent, 2);
      scheduleSave();
      renderActiveTab({ skipTableRebuild: true });
      showToast(`Discount rate synced to WACC (${state.project.capitalBudgeting.discountRate}%).`);
    });

    document.getElementById('btnFillUniformCf').addEventListener('click', () => {
      const first = state.project.capitalBudgeting.cashFlows[0];
      if (!first) return;
      state.project.capitalBudgeting.cashFlows = state.project.capitalBudgeting.cashFlows.map(() => ({
        inflow: first.inflow,
        opex: first.opex
      }));
      scheduleSave();
      renderActiveTab({ skipTableRebuild: false });
      showToast('Copied Year 1 inflows & expenses across all years.');
    });

    // Working Capital inputs (real-time via 'input')
    WC_BINDINGS.forEach(([elId, group, key]) => {
      document.getElementById(elId).addEventListener('input', (e) => {
        const raw = e.target.value;
        const val = raw === '' ? '' : Number(raw);
        const invalid = key === 'operatingDays'
          ? (val === '' || !Number.isFinite(val) || val < 1 || val > 366)
          : (val !== '' && (!Number.isFinite(val) || val < 0));
        e.target.classList.toggle('input-error', invalid);
        state.project.workingCapital[group][key] = val;
        state.project.isDemo = false;
        scheduleSave();
        renderActiveTab();
      });
    });

    document.getElementById('btnSyncWcAverages').addEventListener('click', () => {
      const ca = state.project.workingCapital.currentAssets;
      const cl = state.project.workingCapital.currentLiabilities;
      const ops = state.project.workingCapital.operations;
      ops.avgRawMaterial = ca.rawMaterial || 0;
      ops.avgWIP = ca.wip || 0;
      ops.avgFinishedGoods = ca.finishedGoods || 0;
      ops.avgReceivables = ca.receivables || 0;
      ops.avgPayables = cl.tradePayables || 0;
      scheduleSave();
      renderActiveTab();
      showToast('Average balances synced from Current Assets & Trade Payables.');
    });

    // Saved Projects actions
    document.getElementById('btnNewProject').addEventListener('click', () => {
      const name = window.prompt('Enter name for your new business financial project:', 'My Venture Plan');
      if (!name || !name.trim()) return;
      state.project = Storage.createProject(name.trim());
      state.editingSourceIndex = null;
      renderAll(true);
      showToast(`Created "${state.project.profile.businessName}".`);
    });

    const handleReset = () => {
      if (!window.confirm('Reset all projects and calculations back to the two hypothetical sample projects?')) return;
      state.project = Storage.resetAllData();
      state.editingSourceIndex = null;
      renderAll(true);
      showToast('Reset to demonstration defaults.');
    };
    document.getElementById('btnResetAllProjects').addEventListener('click', handleReset);
    document.getElementById('btnSettingsReset').addEventListener('click', handleReset);

    // Reports & Export
    document.getElementById('btnExportPDF').addEventListener('click', () => {
      const res = Reports.exportPDF(state.project, state.computed, state.settings);
      showToast(res.usedPrintFallback ? 'Opened print dialog to save as PDF.' : 'PDF report downloaded.');
    });
    document.getElementById('btnExportCSV').addEventListener('click', () => {
      Reports.exportCSV(state.project, state.computed, state.settings);
      showToast('Excel-compatible CSV report downloaded.');
    });
    document.getElementById('btnPrintReport').addEventListener('click', () => {
      Reports.printReport();
    });

    // Settings
    document.getElementById('setTheme').addEventListener('change', (e) => {
      state.settings = Storage.saveSettings({ ...state.settings, theme: e.target.value });
      applyTheme(e.target.value);
      renderActiveTabCharts();
    });
    document.getElementById('setCurrency').addEventListener('change', (e) => {
      state.settings = Storage.saveSettings({ ...state.settings, currency: e.target.value });
      renderAll(false);
    });
    document.getElementById('setNumberFormat').addEventListener('change', (e) => {
      state.settings = Storage.saveSettings({ ...state.settings, numberFormat: e.target.value });
      renderAll(false);
    });
    document.getElementById('setUserName').addEventListener('input', (e) => {
      state.settings = Storage.saveSettings({ ...state.settings, userName: e.target.value });
      renderTopbar();
    });
    document.getElementById('setUserRole').addEventListener('input', (e) => {
      state.settings = Storage.saveSettings({ ...state.settings, userRole: e.target.value });
      renderTopbar();
    });

    document.getElementById('btnExportBackupJson').addEventListener('click', () => {
      const payload = JSON.stringify({
        exportedAt: new Date().toISOString(),
        projects: Storage.listProjects(),
        settings: state.settings
      }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'financial-dashboard-backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Exported JSON backup.');
    });

    document.getElementById('inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
            showToast('Invalid backup JSON format.');
            return;
          }
          parsed.projects.forEach((p) => Storage.saveProject(p));
          state.project = Storage.getActiveProject();
          state.editingSourceIndex = null;
          renderAll(true);
          showToast(`Imported ${parsed.projects.length} project(s).`);
        } catch (_) {
          showToast('Could not parse JSON backup file.');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });
  }

  function init() {
    state.settings = Storage.getSettings();
    state.project = Storage.getActiveProject();
    applyTheme(state.settings.theme);
    renderSourceTypeOptions();
    bindEvents();
    renderAll(true);

    setTimeout(() => {
      const loader = document.getElementById('appLoader');
      if (loader) loader.classList.add('hidden');
    }, 220);
  }

  document.addEventListener('DOMContentLoaded', init);
}(typeof globalThis !== 'undefined' ? globalThis : this));
