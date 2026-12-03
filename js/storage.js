/**
 * Storage, Project Management & Hypothetical Demonstration Templates
 * Handles LocalStorage persistence for multi-project financial planning.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FinDash = root.FinDash || {};
    root.FinDash.Storage = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEYS = {
    PROJECTS: 'findash_projects_v1',
    ACTIVE_ID: 'findash_active_project_v1',
    SETTINGS: 'findash_settings_v1'
  };

  function generateId(prefix = 'proj') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getDefaultSettings() {
    return {
      theme: 'dark',
      currency: 'INR',
      numberFormat: 'IN',
      operatingDays: 365,
      defaultAcceptablePayback: 3.5,
      defaultRequiredARR: 15,
      userName: 'Aarav Mehta',
      userRole: 'Financial Analyst'
    };
  }

  /**
   * Sample Project 1: Indian Startup — EcoPack Solutions (Hypothetical Demonstration Data)
   */
  function createStartupTemplate(customId) {
    return {
      id: customId || generateId('ecopack'),
      isDemo: true,
      demoLabel: 'Hypothetical Demonstration Data — Indian Startup',
      templateType: 'startup',
      updatedAt: new Date().toISOString(),
      profile: {
        businessName: 'EcoPack Solutions',
        businessType: 'Manufacturing Startup',
        industry: 'Sustainable Packaging',
        location: 'Pune, Maharashtra',
        description: 'Hypothetical startup producing biodegradable corrugated and bagasse-based food packaging for D2C and QSR brands across India.',
        projectDuration: 5,
        initialInvestment: 1000000
      },
      costOfCapital: {
        sources: [
          {
            id: 'src_eq_1',
            sourceType: 'Equity Shares',
            category: 'Equity',
            amount: 600000,
            marketPrice: 100,
            expectedDividend: 10,
            growthRate: 5,
            flotationCost: 0
          },
          {
            id: 'src_debt_1',
            sourceType: 'Bank Term Loan',
            category: 'Debt',
            amount: 400000,
            interestRate: 12,
            faceValue: 400000,
            marketValue: '',
            taxRate: 25,
            issueCost: 0,
            maturityPeriod: 5,
            isRedeemable: false
          }
        ]
      },
      capitalBudgeting: {
        projectName: 'Biodegradable Molding Line Expansion',
        initialInvestment: 1000000,
        duration: 5,
        discountRate: 12.6,
        syncDiscountWithWacc: true,
        salvageValue: 100000,
        acceptablePayback: 3.5,
        requiredARR: 18,
        cashFlows: [
          { inflow: 320000, opex: 80000 },
          { inflow: 410000, opex: 95000 },
          { inflow: 510000, opex: 110000 },
          { inflow: 580000, opex: 120000 },
          { inflow: 640000, opex: 130000 }
        ]
      },
      workingCapital: {
        currentAssets: {
          rawMaterial: 145000,
          wip: 65000,
          finishedGoods: 115000,
          receivables: 210000,
          cashAndBank: 125000,
          otherAssets: 35000
        },
        currentLiabilities: {
          tradePayables: 135000,
          outstandingExpenses: 42000,
          shortTermLoans: 80000,
          otherLiabilities: 28000
        },
        operations: {
          annualRawMaterialConsumption: 1180000,
          annualProductionCost: 1620000,
          annualCOGS: 1750000,
          annualCreditSales: 2200000,
          annualCreditPurchases: 1120000,
          avgRawMaterial: 135000,
          avgWIP: 60000,
          avgFinishedGoods: 110000,
          avgReceivables: 195000,
          avgPayables: 125000,
          operatingDays: 365
        }
      },
      sustainability: {
        fin_opex: true,
        fin_reserves: true,
        fin_cap_mix: true,
        fin_receivables: false,
        fin_inventory: true,
        env_renewable: false,
        env_paper: true,
        env_waste: true,
        env_efficiency: true,
        env_recycling: true,
        resp_reporting: true,
        resp_suppliers: true,
        resp_welfare: true,
        resp_wages: true,
        resp_borrowing: true,
        resp_compliance: true
      }
    };
  }

  /**
   * Sample Project 2: Indian SME — Sharma Family Foods (Hypothetical Demonstration Data)
   */
  function createSMETemplate(customId) {
    return {
      id: customId || generateId('sharma'),
      isDemo: true,
      demoLabel: 'Hypothetical Demonstration Data — Indian Family SME',
      templateType: 'sme',
      updatedAt: new Date().toISOString(),
      profile: {
        businessName: 'Sharma Family Foods',
        businessType: 'Family-Owned SME',
        industry: 'Food Processing',
        location: 'Indore, Madhya Pradesh',
        description: 'Hypothetical second-generation Indian spice, namkeen, and ready-to-cook food processing SME upgrading automated packaging and cold-storage.',
        projectDuration: 6,
        initialInvestment: 2500000
      },
      costOfCapital: {
        sources: [
          {
            id: 'src_sme_eq',
            sourceType: 'Equity Shares',
            category: 'Equity',
            amount: 1200000,
            marketPrice: 200,
            expectedDividend: 18,
            growthRate: 6,
            flotationCost: 0
          },
          {
            id: 'src_sme_ret',
            sourceType: 'Retained Earnings',
            category: 'Equity',
            amount: 300000,
            marketPrice: 200,
            expectedDividend: 18,
            growthRate: 6,
            flotationCost: 0
          },
          {
            id: 'src_sme_pref',
            sourceType: 'Preference Shares',
            category: 'Preference',
            amount: 250000,
            annualDividend: 11,
            marketPrice: 100,
            flotationCost: 2,
            isRedeemable: false
          },
          {
            id: 'src_sme_deb',
            sourceType: 'Debentures',
            category: 'Debt',
            amount: 750000,
            interestRate: 10.5,
            faceValue: 1000,
            marketValue: 980,
            redemptionValue: 1000,
            taxRate: 25,
            issueCost: 20,
            maturityPeriod: 6,
            isRedeemable: true
          }
        ]
      },
      capitalBudgeting: {
        projectName: 'Automated Spice Roasting & Packaging Plant',
        initialInvestment: 2500000,
        duration: 6,
        discountRate: 12.88,
        syncDiscountWithWacc: true,
        salvageValue: 300000,
        acceptablePayback: 4.0,
        requiredARR: 16,
        cashFlows: [
          { inflow: 780000, opex: 220000 },
          { inflow: 920000, opex: 250000 },
          { inflow: 1060000, opex: 280000 },
          { inflow: 1150000, opex: 300000 },
          { inflow: 1220000, opex: 315000 },
          { inflow: 1280000, opex: 330000 }
        ]
      },
      workingCapital: {
        currentAssets: {
          rawMaterial: 420000,
          wip: 140000,
          finishedGoods: 360000,
          receivables: 680000,
          cashAndBank: 240000,
          otherAssets: 85000
        },
        currentLiabilities: {
          tradePayables: 390000,
          outstandingExpenses: 115000,
          shortTermLoans: 275000,
          otherLiabilities: 65000
        },
        operations: {
          annualRawMaterialConsumption: 3200000,
          annualProductionCost: 4400000,
          annualCOGS: 4850000,
          annualCreditSales: 5600000,
          annualCreditPurchases: 3050000,
          avgRawMaterial: 400000,
          avgWIP: 135000,
          avgFinishedGoods: 345000,
          avgReceivables: 650000,
          avgPayables: 375000,
          operatingDays: 365
        }
      },
      sustainability: {
        fin_opex: true,
        fin_reserves: true,
        fin_cap_mix: true,
        fin_receivables: false,
        fin_inventory: false,
        env_renewable: true,
        env_paper: false,
        env_waste: true,
        env_efficiency: false,
        env_recycling: true,
        resp_reporting: true,
        resp_suppliers: true,
        resp_welfare: true,
        resp_wages: true,
        resp_borrowing: true,
        resp_compliance: true
      }
    };
  }

  /**
   * Blank / custom starter project for creating a fresh plan.
   */
  function createBlankProject(name = 'New Business Plan') {
    return {
      id: generateId('proj'),
      isDemo: false,
      demoLabel: '',
      templateType: 'custom',
      updatedAt: new Date().toISOString(),
      profile: {
        businessName: name,
        businessType: 'Startup / SME',
        industry: 'Technology & Services',
        location: 'Bengaluru, Karnataka',
        description: 'Custom financial analysis and capital planning project.',
        projectDuration: 5,
        initialInvestment: 500000
      },
      costOfCapital: {
        sources: [
          {
            id: generateId('src'),
            sourceType: 'Equity Shares',
            category: 'Equity',
            amount: 350000,
            marketPrice: 100,
            expectedDividend: 8,
            growthRate: 5,
            flotationCost: 0
          },
          {
            id: generateId('src'),
            sourceType: 'Bank Term Loan',
            category: 'Debt',
            amount: 150000,
            interestRate: 11,
            faceValue: 150000,
            marketValue: '',
            taxRate: 25,
            issueCost: 0,
            maturityPeriod: 5,
            isRedeemable: false
          }
        ]
      },
      capitalBudgeting: {
        projectName: `${name} — Investment Plan`,
        initialInvestment: 500000,
        duration: 5,
        discountRate: 11.58,
        syncDiscountWithWacc: true,
        salvageValue: 50000,
        acceptablePayback: 3.5,
        requiredARR: 15,
        cashFlows: [
          { inflow: 180000, opex: 40000 },
          { inflow: 220000, opex: 45000 },
          { inflow: 260000, opex: 50000 },
          { inflow: 290000, opex: 55000 },
          { inflow: 310000, opex: 60000 }
        ]
      },
      workingCapital: {
        currentAssets: {
          rawMaterial: 60000,
          wip: 25000,
          finishedGoods: 45000,
          receivables: 90000,
          cashAndBank: 70000,
          otherAssets: 15000
        },
        currentLiabilities: {
          tradePayables: 55000,
          outstandingExpenses: 20000,
          shortTermLoans: 30000,
          otherLiabilities: 10000
        },
        operations: {
          annualRawMaterialConsumption: 500000,
          annualProductionCost: 750000,
          annualCOGS: 820000,
          annualCreditSales: 1100000,
          annualCreditPurchases: 480000,
          avgRawMaterial: 55000,
          avgWIP: 22000,
          avgFinishedGoods: 42000,
          avgReceivables: 85000,
          avgPayables: 52000,
          operatingDays: 365
        }
      },
      sustainability: {}
    };
  }

  let memoryFallback = {};
  function getStore() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch (_) {
      // ignore sandboxed storage error
    }
    return {
      getItem: (k) => (k in memoryFallback ? memoryFallback[k] : null),
      setItem: (k, v) => { memoryFallback[k] = String(v); },
      removeItem: (k) => { delete memoryFallback[k]; }
    };
  }

  function ensureInitialized() {
    const store = getStore();
    const raw = store.getItem(STORAGE_KEYS.PROJECTS);
    let projects = [];
    if (raw) {
      try {
        projects = JSON.parse(raw);
      } catch (_) {
        projects = [];
      }
    }
    if (!Array.isArray(projects) || projects.length === 0) {
      const p1 = createStartupTemplate('demo_ecopack');
      const p2 = createSMETemplate('demo_sharma');
      projects = [p1, p2];
      store.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
      store.setItem(STORAGE_KEYS.ACTIVE_ID, p1.id);
    }
    if (!store.getItem(STORAGE_KEYS.ACTIVE_ID)) {
      store.setItem(STORAGE_KEYS.ACTIVE_ID, projects[0].id);
    }
    return projects;
  }

  function listProjects() {
    return ensureInitialized();
  }

  function getActiveProjectId() {
    ensureInitialized();
    return getStore().getItem(STORAGE_KEYS.ACTIVE_ID);
  }

  function setActiveProjectId(id) {
    getStore().setItem(STORAGE_KEYS.ACTIVE_ID, id);
  }

  function getActiveProject() {
    const projects = ensureInitialized();
    const activeId = getActiveProjectId();
    return deepClone(projects.find((p) => p.id === activeId) || projects[0]);
  }

  function saveProject(project) {
    const projects = ensureInitialized();
    const updated = deepClone(project);
    updated.updatedAt = new Date().toISOString();
    const idx = projects.findIndex((p) => p.id === updated.id);
    if (idx >= 0) {
      projects[idx] = updated;
    } else {
      projects.unshift(updated);
    }
    getStore().setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
    getStore().setItem(STORAGE_KEYS.ACTIVE_ID, updated.id);
    return deepClone(updated);
  }

  function createProject(name) {
    const proj = createBlankProject(name);
    return saveProject(proj);
  }

  function duplicateProject(id) {
    const projects = ensureInitialized();
    const source = projects.find((p) => p.id === id);
    if (!source) return null;
    const copy = deepClone(source);
    copy.id = generateId('proj');
    copy.isDemo = false;
    copy.demoLabel = '';
    copy.profile.businessName = `${source.profile.businessName} (Copy)`;
    return saveProject(copy);
  }

  function deleteProject(id) {
    let projects = ensureInitialized();
    if (projects.length <= 1) {
      return { ok: false, reason: 'At least one project must remain. Create or load another project before deleting this one.' };
    }
    projects = projects.filter((p) => p.id !== id);
    getStore().setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
    if (getActiveProjectId() === id) {
      setActiveProjectId(projects[0].id);
    }
    return { ok: true, activeProject: deepClone(projects[0]) };
  }

  function loadTemplate(templateName) {
    const template = templateName === 'sme'
      ? createSMETemplate()
      : createStartupTemplate();
    return saveProject(template);
  }

  function resetAllData() {
    const store = getStore();
    store.removeItem(STORAGE_KEYS.PROJECTS);
    store.removeItem(STORAGE_KEYS.ACTIVE_ID);
    return getActiveProject();
  }

  function getSettings() {
    const raw = getStore().getItem(STORAGE_KEYS.SETTINGS);
    const defaults = getDefaultSettings();
    if (!raw) return defaults;
    try {
      return { ...defaults, ...JSON.parse(raw) };
    } catch (_) {
      return defaults;
    }
  }

  function saveSettings(settings) {
    const merged = { ...getDefaultSettings(), ...settings };
    getStore().setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
    return merged;
  }

  return {
    generateId,
    deepClone,
    getDefaultSettings,
    createStartupTemplate,
    createSMETemplate,
    createBlankProject,
    listProjects,
    getActiveProjectId,
    setActiveProjectId,
    getActiveProject,
    saveProject,
    createProject,
    duplicateProject,
    deleteProject,
    loadTemplate,
    resetAllData,
    getSettings,
    saveSettings
  };
}));
