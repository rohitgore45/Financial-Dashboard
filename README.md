# Business Financial Analysis & Planning Dashboard

A modern, interactive, client-side financial analysis and capital planning web application built with **HTML5, CSS3, ES6+ JavaScript, Chart.js, and LocalStorage**. Designed for finance students, startups, entrepreneurs, and Indian SMEs to analyze cost of capital, evaluate investment proposals, estimate working capital needs, assess business sustainability, and export executive reports.

---

## Features

1. **Dashboard Overview**
   - 6 real-time summary KPIs: Total Investment Required, WACC, NPV, IRR, Working Capital Requirement (NWC), and Multi-Metric Project Feasibility Status.
   - 5 interactive Chart.js visualizations: Revenue vs Expenses (Bar), Cash Flow Projection (Line), Capital Structure (Doughnut), Working Capital Distribution (Pie), and Investment Returns (Bar).
   - Shared Business Profile editor and two ready-to-load **hypothetical demonstration templates**:
     - **My Startup, My Numbers:** *EcoPack Solutions* (Sustainable Packaging Startup)
     - **Indian Family Business / SME:** *Sharma Family Foods* (Food Processing SME)

2. **Module 1: Estimation of Cost of Capital (`js/cost-of-capital.js`)**
   - Supports multiple financing sources across **Equity Capital** (Equity Shares, Retained Earnings, New Equity Issue), **Preference Capital** (Preference Shares, Redeemable & Irredeemable Preference Shares), and **Debt Capital** (Bank Term Loan, Debentures, Bonds, Bank Overdraft, Other Borrowings).
   - Real-time Cost of Equity ($K_e$), Cost of Preference ($K_p$), Before-Tax & After-Tax Cost of Debt ($K_d$), approximate yield-based calculation for redeemable debt/preference, editable Capital Structure table, animated Doughnut chart, and WACC interpretation.

3. **Module 2: Capital Budgeting (`js/capital-budgeting.js`)**
   - Dynamic 1–20 year cash flow schedule with gross inflows, optional operating expenses, salvage value, present value factors, and cumulative cash flows.
   - Computes all 6 major capital budgeting metrics:
     - **Payback Period** (years and months)
     - **Accounting Rate of Return (ARR)** (straight-line depreciation & average investment assumption)
     - **Discounted Payback Period**
     - **Net Present Value (NPV)**
     - **Internal Rate of Return (IRR)** (Newton-Raphson with bounded Bisection fallback & non-conventional cash flow detection)
     - **Profitability Index (PI)**
   - Multi-criteria feasibility evaluation (`Highly Feasible`, `Feasible`, `Not Feasible`, `Requires Further Analysis`) that highlights conflicting signals, plus 5 interactive charts and student-friendly explanations.

4. **Module 3: Working Capital Estimation (`js/working-capital.js`)**
   - Captures 6 Current Asset items, 4 Current Liability items, and full operational turnover inputs.
   - Computes Gross Working Capital, Net Working Capital, Current Ratio, Inventory Holding Periods (Raw Material, WIP, Finished Goods, Total), Debtors Collection Period, Creditors Payment Period, and Cash Conversion Cycle (CCC).
   - Division-by-zero protection, customized data-driven recommendations, and 4 interactive charts.

5. **Business Sustainability (`js/sustainability.js`)**
   - Interactive 16-item checklist across **Financial Sustainability**, **Environmental Sustainability**, and **Responsible Business Practices** with live financial integration insights.
   - Clearly labeled as an internal **self-assessment** tool (not a certified ESG rating).

6. **Saved Projects, Reports & Settings (`js/storage.js`, `js/reports.js`)**
   - Create, load, edit, duplicate, delete, backup (JSON), and reset projects via `localStorage`.
   - Default Dark Theme with Light Theme toggle, Indian Rupee (`₹`) default with `en-IN` grouping (`₹10,00,000`), plus multi-currency support.
   - 13-section executive report preview with **Download PDF** (`jsPDF` + print fallback), **Download Excel-compatible CSV** (UTF-8 BOM), and **Print Report**.

---

## Folder Structure

```text
Finance/
├── index.html                        # Application layout & 8 functional tabs
├── css/
│   └── style.css                     # Dark/Light glassmorphic responsive UI & print CSS
├── js/
│   ├── utils.js                      # INR formatting, strict validation, safe math
│   ├── cost-of-capital.js            # Module 1: Ke, Kp, Kd, and WACC engine
│   ├── capital-budgeting.js          # Module 2: Payback, ARR, NPV, IRR, PI & feasibility
│   ├── working-capital.js            # Module 3: NWC, Current Ratio, Holding Days & CCC
│   ├── sustainability.js             # Sustainability checklist & self-assessment scoring
│   ├── storage.js                    # LocalStorage CRUD & hypothetical sample templates
│   ├── charts.js                     # Chart.js visualization manager
│   ├── reports.js                    # 13-section report generator, PDF & CSV export
│   └── app.js                        # Main UI controller & real-time state sync
├── assets/
│   ├── logo.png                      # Application icon
│   └── logo.svg                      # Vector application logo
├── tests/
│   └── financial-calculations.test.js # Node.js unit tests for all financial formulas
├── README.md
└── .gitignore
```

---

## Financial Formulas Reference

### Cost of Capital
- **Cost of Equity (Dividend Growth Model):**
  $$K_e = \frac{D_1}{P_0 - F} + g$$
  *(reduces to $K_e = \frac{D_1}{P_0} + g$ when flotation cost $F = 0$)*
- **Cost of Preference Capital:**
  $$K_p = \frac{D_p}{P_0 - F}$$
  *(for redeemable preference shares, approximate yield: $K_p \approx \frac{D_p + (RV - NP)/n}{(RV + NP)/2}$)*
- **After-Tax Cost of Debt:**
  $$K_d = K_d(\text{Before Tax}) \times (1 - t)$$
  *(for redeemable debt, approximate pre-tax yield: $K_d(\text{pre-tax}) \approx \frac{I + (RV - NP)/n}{(RV + NP)/2}$)*
- **Weighted Average Cost of Capital:**
  $$\text{WACC} = (W_e \times K_e) + (W_p \times K_p) + (W_d \times K_d)$$

### Capital Budgeting
- **Net Present Value (NPV):** $\text{NPV} = \sum_{t=1}^{n} \frac{CF_t}{(1+r)^t} - CF_0$
- **Profitability Index (PI):** $\text{PI} = \frac{\sum_{t=1}^{n} CF_t / (1+r)^t}{CF_0}$
- **Accounting Rate of Return (ARR):** $\text{ARR} = \frac{\text{Average Annual Accounting Profit}}{\text{Average Investment}} \times 100$
  *(uses straight-line depreciation $(CF_0 - S)/n$ and Average Investment $= (CF_0 + S)/2$)*
- **Internal Rate of Return (IRR):** Discount rate $r$ satisfying $\text{NPV}(r) = 0$, solved via Newton-Raphson with Bisection fallback.

### Working Capital & Cash Conversion Cycle
- **Gross Working Capital:** $\text{Total Current Assets}$
- **Net Working Capital:** $\text{Current Assets} - \text{Current Liabilities}$
- **Current Ratio:** $\text{Current Assets} / \text{Current Liabilities}$
- **Holding / Turnover Periods (using $D = 365$ operating days by default):**
  - $\text{Raw Material Days} = \frac{\text{Avg. Raw Material}}{\text{Annual RM Consumption}} \times D$
  - $\text{WIP Days} = \frac{\text{Avg. WIP}}{\text{Annual Production Cost}} \times D$
  - $\text{Finished Goods Days} = \frac{\text{Avg. Finished Goods}}{\text{Annual COGS}} \times D$
  - $\text{Debtors Collection Days} = \frac{\text{Avg. Trade Receivables}}{\text{Annual Credit Sales}} \times D$
  - $\text{Creditors Payment Days} = \frac{\text{Avg. Trade Payables}}{\text{Annual Credit Purchases}} \times D$
- **Cash Conversion Cycle (CCC):** $\text{Inventory Days} + \text{Debtors Days} - \text{Creditors Days}$

---

## Getting Started & Running Tests

### Open the Application
Open `index.html` directly in any modern browser (Chrome, Edge, Firefox), or serve the folder with any static server:

```bash
npx serve .
```

### Run Unit Tests
Requires Node.js (v18+):

```bash
node --test tests/financial-calculations.test.js
```
