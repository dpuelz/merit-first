# Merit First — interactive simulation

Interactive companion to *Merit First: Simulating UATX Admissions at America's Top Universities* (Puelz & Claude, 2026).

**Live site:** https://www.davidpuelz.com/merit-first/

The page re-runs the paper's model in the browser: each school's applicant pool (IPEDS 2024 applicants, admits, SAT percentiles and entering-class race mix), the calibrated skew-normal score model, and the merit-first rule (admit everyone at or above an SAT threshold; lottery among qualifiers when they outnumber seats). Every assumption can be changed and every chart updates.

- `engine.js` — port of the Python simulation (reproduces the paper's tables to within 0.001 percentage points)
- `data.js` — aggregate inputs exported from the replication code (`code/site/export_site_data.py`)
- `app.js` — figures (plain SVG, no dependencies)
