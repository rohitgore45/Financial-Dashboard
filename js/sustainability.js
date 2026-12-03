/**
 * Business Sustainability Module
 * Evaluates Financial Sustainability, Environmental Sustainability, and Responsible Business Practices
 * via an interactive checklist and dynamic financial health integration.
 * Note: Self-assessment tool only — not a certified ESG rating.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const Utils = require('./utils.js');
    module.exports = factory(Utils);
  } else {
    root.FinDash = root.FinDash || {};
    root.FinDash.Sustainability = factory(root.FinDash.Utils);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Utils) {
  'use strict';

  const CHECKLIST_ITEMS = [
    // Financial Sustainability
    {
      id: 'fin_opex',
      pillar: 'Financial Sustainability',
      title: 'Reduce unnecessary operational expenses',
      description: 'Conduct quarterly expense audits and eliminate non-value-adding overheads.',
      weight: 8
    },
    {
      id: 'fin_reserves',
      pillar: 'Financial Sustainability',
      title: 'Maintain sufficient cash reserves',
      description: 'Hold at least 3–6 months of fixed operating expenses in liquid cash or bank reserves.',
      weight: 8
    },
    {
      id: 'fin_cap_mix',
      pillar: 'Financial Sustainability',
      title: 'Optimize debt and equity financing',
      description: 'Balance tax-shield benefits of debt against solvency risk to minimize WACC.',
      weight: 8
    },
    {
      id: 'fin_receivables',
      pillar: 'Financial Sustainability',
      title: 'Improve collection of receivables',
      description: 'Enforce clear credit limits, digital invoicing, and proactive follow-ups on overdue accounts.',
      weight: 7
    },
    {
      id: 'fin_inventory',
      pillar: 'Financial Sustainability',
      title: 'Control inventory costs',
      description: 'Minimize dead stock and holding costs using EOQ, JIT, or reorder-level controls.',
      weight: 7
    },

    // Environmental Sustainability
    {
      id: 'env_renewable',
      pillar: 'Environmental Sustainability',
      title: 'Use renewable energy where practical',
      description: 'Adopt rooftop solar, green power tariffs, or solar water heating for facilities.',
      weight: 7
    },
    {
      id: 'env_paper',
      pillar: 'Environmental Sustainability',
      title: 'Reduce paper consumption',
      description: 'Digitize invoices, GST records, payroll, and internal approvals.',
      weight: 5
    },
    {
      id: 'env_waste',
      pillar: 'Environmental Sustainability',
      title: 'Minimize production waste',
      description: 'Track material scrap rates and optimize batch cutting, packaging, or processing yields.',
      weight: 7
    },
    {
      id: 'env_efficiency',
      pillar: 'Environmental Sustainability',
      title: 'Use energy-efficient equipment',
      description: 'Upgrade to BEE 5-star motors, LED lighting, and variable frequency drives.',
      weight: 6
    },
    {
      id: 'env_recycling',
      pillar: 'Environmental Sustainability',
      title: 'Implement recycling practices',
      description: 'Segregate packaging, water, and process byproducts for reuse or certified recycling.',
      weight: 6
    },

    // Responsible Business Practices
    {
      id: 'resp_reporting',
      pillar: 'Responsible Business Practices',
      title: 'Transparent financial reporting',
      description: 'Maintain accurate books, timely GST/tax filings, and clear stakeholder disclosures.',
      weight: 7
    },
    {
      id: 'resp_suppliers',
      pillar: 'Responsible Business Practices',
      title: 'Ethical supplier selection',
      description: 'Vet vendors for fair labor, safety compliance, and environmental standards.',
      weight: 5
    },
    {
      id: 'resp_welfare',
      pillar: 'Responsible Business Practices',
      title: 'Employee welfare & workplace safety',
      description: 'Provide safe working conditions, ESI/PF coverage, and skill training.',
      weight: 6
    },
    {
      id: 'resp_wages',
      pillar: 'Responsible Business Practices',
      title: 'Fair wages & timely compensation',
      description: 'Ensure living wages equal to or above statutory minimums paid on schedule.',
      weight: 5
    },
    {
      id: 'resp_borrowing',
      pillar: 'Responsible Business Practices',
      title: 'Responsible borrowing',
      description: 'Avoid predatory short-term credit and match loan tenures to asset life.',
      weight: 4
    },
    {
      id: 'resp_compliance',
      pillar: 'Responsible Business Practices',
      title: 'Compliance with applicable financial regulations',
      description: 'Adhere to Companies Act / MSME norms, TDS, GST, and environmental clearances.',
      weight: 4
    }
  ];

  /**
   * Calculates self-assessment sustainability score and pillar breakdown.
   * @param {Object.<string, boolean>} checkedMap
   * @param {{ waccResult?: Object, wcResult?: Object, cbResult?: Object }} [financialContext]
   */
  function evaluateSustainability(checkedMap = {}, financialContext = {}) {
    const pillars = {
      'Financial Sustainability': { earned: 0, max: 0, completed: 0, total: 0 },
      'Environmental Sustainability': { earned: 0, max: 0, completed: 0, total: 0 },
      'Responsible Business Practices': { earned: 0, max: 0, completed: 0, total: 0 }
    };

    let totalEarned = 0;
    let totalMax = 0;
    let completedCount = 0;

    CHECKLIST_ITEMS.forEach((item) => {
      const done = Boolean(checkedMap[item.id]);
      const p = pillars[item.pillar];
      p.max += item.weight;
      p.total += 1;
      totalMax += item.weight;
      if (done) {
        p.earned += item.weight;
        p.completed += 1;
        totalEarned += item.weight;
        completedCount += 1;
      }
    });

    const scorePercent = totalMax > 0 ? Utils.roundTo((totalEarned / totalMax) * 100, 1) : 0;

    const pillarScores = Object.entries(pillars).map(([name, data]) => ({
      name,
      completed: data.completed,
      total: data.total,
      scorePercent: data.max > 0 ? Utils.roundTo((data.earned / data.max) * 100, 1) : 0
    }));

    let tier, badge;
    if (scorePercent >= 80) {
      tier = 'Strong Self-Assessed Readiness';
      badge = 'success';
    } else if (scorePercent >= 55) {
      tier = 'Developing Sustainability Practices';
      badge = 'info';
    } else if (scorePercent >= 30) {
      tier = 'Early Stage Adoption';
      badge = 'warning';
    } else {
      tier = 'Needs Immediate Attention';
      badge = 'danger';
    }

    // Dynamic recommendations combining checklist gaps & financial health
    const dynamicInsights = [];
    const { waccResult, wcResult, cbResult } = financialContext;

    if (waccResult && waccResult.debtWeight > 60) {
      dynamicInsights.push({
        type: 'warning',
        text: `Capital structure is ${waccResult.debtWeight.toFixed(1)}% debt. Review responsible borrowing and debt-equity balance to lower financial distress risk.`
      });
    }
    if (wcResult && wcResult.netWorkingCapital < 0) {
      dynamicInsights.push({
        type: 'danger',
        text: 'Negative Net Working Capital signals short-term liquidity stress. Prioritize cash reserve building and faster receivable collection.'
      });
    }
    if (wcResult && wcResult.debtorsDays !== null && wcResult.debtorsDays > 45) {
      dynamicInsights.push({
        type: 'warning',
        text: `Debtors collection takes ${wcResult.debtorsDays.toFixed(1)} days. Tightening receivable management will directly improve financial sustainability.`
      });
    }
    if (cbResult && cbResult.valid && cbResult.npv > 0) {
      dynamicInsights.push({
        type: 'success',
        text: 'Capital project generates positive NPV, creating surplus capacity to reinvest in energy-efficient equipment and employee welfare.'
      });
    }

    const unchecked = CHECKLIST_ITEMS.filter((item) => !checkedMap[item.id]).slice(0, 4);

    return {
      disclaimer: 'Self-Assessment Only: This score reflects your internal checklist responses and is NOT a certified ESG or credit rating.',
      scorePercent,
      completedCount,
      totalCount: CHECKLIST_ITEMS.length,
      tier,
      badge,
      pillarScores,
      dynamicInsights,
      priorityActions: unchecked
    };
  }

  return {
    CHECKLIST_ITEMS,
    evaluateSustainability
  };
}));
