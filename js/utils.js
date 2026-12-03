/**
 * Shared formatting, validation, and mathematical utility functions
 * for the Business Financial Analysis & Planning Dashboard.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FinDash = root.FinDash || {};
    root.FinDash.Utils = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CURRENCIES = {
    INR: { code: 'INR', symbol: '₹', locale: 'en-IN', name: 'Indian Rupee (₹)' },
    USD: { code: 'USD', symbol: '$', locale: 'en-US', name: 'US Dollar ($)' },
    EUR: { code: 'EUR', symbol: '€', locale: 'en-IE', name: 'Euro (€)' },
    GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', name: 'British Pound (£)' }
  };

  /**
   * Rounds a number to a given number of decimal places using standard half-away-from-zero precision correction.
   * @param {number} value
   * @param {number} decimals
   * @returns {number}
   */
  function roundTo(value, decimals = 2) {
    if (!Number.isFinite(value)) return NaN;
    const factor = Math.pow(10, decimals);
    const rounded = Math.round((value + Number.EPSILON * Math.sign(value || 1)) * factor) / factor;
    return rounded === 0 ? 0 : rounded;
  }

  /**
   * Classifies a raw input value as missing, invalid, or valid number.
   * Clearly separates 0 from missing ('', null, undefined) and invalid (NaN, Infinity, non-numeric string).
   * @param {*} raw
   * @param {{ required?: boolean, allowNegative?: boolean, allowZero?: boolean, min?: number, max?: number, label?: string }} options
   * @returns {{ status: 'valid'|'missing'|'invalid', value: number|null, error: string|null }}
   */
  function validateNumber(raw, options = {}) {
    const {
      required = false,
      allowNegative = false,
      allowZero = true,
      min = null,
      max = null,
      label = 'Value'
    } = options;

    if (raw === '' || raw === null || raw === undefined) {
      if (required) {
        return { status: 'missing', value: null, error: `${label} is required.` };
      }
      return { status: 'missing', value: 0, error: null };
    }

    const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
    if (!Number.isFinite(num)) {
      return { status: 'invalid', value: null, error: `${label} must be a valid number.` };
    }

    if (!allowNegative && num < 0) {
      return { status: 'invalid', value: null, error: `${label} cannot be negative.` };
    }

    if (!allowZero && num === 0) {
      return { status: 'invalid', value: null, error: `${label} must be greater than zero (cannot divide by zero).` };
    }

    if (min !== null && num < min) {
      return { status: 'invalid', value: null, error: `${label} must be at least ${min}.` };
    }

    if (max !== null && num > max) {
      return { status: 'invalid', value: null, error: `${label} cannot exceed ${max}.` };
    }

    return { status: 'valid', value: num, error: null };
  }

  /**
   * Validates a percentage input (e.g., 0 to 100 or bounded range).
   */
  function validatePercentage(raw, options = {}) {
    const {
      required = false,
      min = 0,
      max = 100,
      label = 'Percentage'
    } = options;
    return validateNumber(raw, {
      required,
      allowNegative: min < 0,
      allowZero: true,
      min,
      max,
      label
    });
  }

  /**
   * Safe division that returns null instead of Infinity or NaN when denominator is 0.
   * @param {number} numerator
   * @param {number} denominator
   * @returns {number|null}
   */
  function safeDivide(numerator, denominator) {
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
      return null;
    }
    return numerator / denominator;
  }

  /**
   * Formats a monetary number in Indian Rupee formatting (e.g. ₹10,00,000) or selected currency.
   * @param {number|null|undefined} amount
   * @param {{ currency?: string, decimals?: number, compact?: boolean }} opts
   * @returns {string}
   */
  function formatCurrency(amount, opts = {}) {
    const { currency = 'INR', decimals = 0, compact = false, numberLocale = null } = opts;
    if (amount === null || amount === undefined || !Number.isFinite(amount)) {
      return '—';
    }
    const cfg = CURRENCIES[currency] || CURRENCIES.INR;
    const locale = numberLocale || cfg.locale;
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '-' : '';

    if (compact && currency === 'INR' && locale === 'en-IN') {
      if (abs >= 1e7) {
        return `${sign}${cfg.symbol}${roundTo(abs / 1e7, 2).toLocaleString('en-IN')} Cr`;
      }
      if (abs >= 1e5) {
        return `${sign}${cfg.symbol}${roundTo(abs / 1e5, 2).toLocaleString('en-IN')} L`;
      }
    }

    const formatted = abs.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return `${sign}${cfg.symbol}${formatted}`;
  }

  /**
   * Formats a plain number using Indian or specified locale grouping.
   */
  function formatNumber(value, decimals = 2, locale = 'en-IN') {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '—';
    }
    return value.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  /**
   * Formats a percentage value (already in percentage units, e.g., 12.5 -> "12.50%").
   */
  function formatPercent(value, decimals = 2) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '—';
    }
    return `${roundTo(value, decimals).toFixed(decimals)}%`;
  }

  /**
   * Converts fractional years into "X yrs Y mos" format.
   * @param {number|null} years
   * @returns {string}
   */
  function formatYearsMonths(years) {
    if (years === null || years === undefined || !Number.isFinite(years) || years < 0) {
      return 'Not Recovered';
    }
    let wholeYears = Math.floor(years);
    let months = Math.round((years - wholeYears) * 12);
    if (months === 12) {
      wholeYears += 1;
      months = 0;
    }
    const yrLabel = wholeYears === 1 ? 'year' : 'years';
    const moLabel = months === 1 ? 'month' : 'months';
    return `${wholeYears} ${yrLabel} ${months} ${moLabel}`;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  return {
    CURRENCIES,
    roundTo,
    validateNumber,
    validatePercentage,
    safeDivide,
    formatCurrency,
    formatNumber,
    formatPercent,
    formatYearsMonths,
    escapeHtml
  };
}));
