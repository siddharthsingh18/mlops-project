# SCSE3040 MLOps Mini-Project — Group G145 Contribution Plan

**Project**: MP139 · Pharmacy Daily Sales (Patna)  
**Target Column**: `M01AB`  
**Group ID**: G145  

---

## 1. Member Contribution Template

Each member should fill in this template in their own words, detailing their specific contributions, files authored, and personal commit hashes from their authenticated GitHub account.

### Member 1: Siddharth Singh (S24CSEU0544 · @siddharthsingh18)
- **Assigned Area**: Pipeline Architecture, DVC Data Versioning, and CI/CD Automation.
- **Key Responsibilities**:
  - Maintained DVC pipeline DAG (`dvc.yaml`, `dvc.lock`) and tracked raw CSVs via `.dvc` files.
  - Hardened GitHub Actions CI workflow (`.github/workflows/ci.yml`) with Docker smoke test.
  - Implemented moving-block bootstrap in `src/compare_retrain.py` for autocorrelation-preserving inference.
- **Primary Commits**:
  - `2173823`: `feat: complete DVC data migration, moving-block bootstrap, handbook checklist, and findings sync`
  - `019fd56`: `docs(viva): add citations and design decisions; chore: align Makefile and ci workflow`
  - `5f6f470`: `feat: add root docs redirect, Makefile, docker-compose, CI artifact upload, and viva prep guide`

---

### Member 2: Sanyam Girdhar (S24CSEU0467 · @TODO)
- **Assigned Area**: Data Cleaning Contracts & Edge-Case Unit Testing.
- **Key Responsibilities** (In Member's Own Words):
  - *[TODO: Member to describe work on cleaning rules, handling corrupted Hour aggregation artifacts, and inference 1:1 row contract]*
- **Primary Commits**:
  - *[TODO: Member to list commit hashes authored from their GitHub account]*

---

### Member 3: Krishnanand Yadav (S24CSEU0657 · @TODO)
- **Assigned Area**: Containerization, Kubernetes Orchestration & Deployment Documentation.
- **Key Responsibilities** (In Member's Own Words):
  - *[TODO: Member to describe work on Dockerfile non-root execution, Kubernetes readiness/liveness probes, and operational guide in README.md]*
- **Primary Commits**:
  - *[TODO: Member to list commit hashes authored from their GitHub account]*

---

### Member 4: Akash Sharma (S24CSEU0625 · @TODO)
- **Assigned Area**: Data Profiling Audit, Drift Analysis & Viva Defense Verification.
- **Key Responsibilities** (In Member's Own Words):
  - *[TODO: Member to describe work on data quality profiling in reports/data_issues.md, Bonferroni drift audit, and viva technical documentation]*
- **Primary Commits**:
  - *[TODO: Member to list commit hashes authored from their GitHub account]*

---

## 2. Proposed Real Gaps & Task Distribution (One Per Member)

To ensure no teammate submits fake or superficial commits, the following 4 real, non-trivial engineering tasks address actual gaps identified in the current repository:

### Task 1 (Assigned to Siddharth Singh): DVC Remote & Cloud Storage Parity
- **The Gap**: `.dvc/config` currently points to local relative storage (`.dvc/storage`). A marker cloning the repo without local cache cannot run `dvc pull` unless cloud storage is connected.
- **The Task**: Connect DVC to DAGsHub or configured cloud storage, verify remote credentials using `dvc remote modify --local`, and verify `dvc pull` works on a completely clean directory.

### Task 2 (Assigned to Sanyam Girdhar): Data Cleaning Edge-Case Test Suite (`tests/test_clean.py`)
- **The Gap**: `src/clean.py` implements complex rules (mixed date parsing, negative sales clipping, 1:1 row preservation in inference mode), but current tests only check basic shapes.
- **The Task**: Author tests in `tests/test_clean.py` asserting:
  1. Negative sales values in inference mode are clipped to zero without dropping rows.
  2. Input DataFrames with injected `NaN`s in numeric columns maintain exact row counts.
  3. Corrupted `Hour` values (> 23) in inference mode are converted to `NaN` for median imputation.

### Task 3 (Assigned to Krishnanand Yadav): Operational Deployment & Orchestration Guide (`README.md`)
- **The Gap**: `README.md` lists commands to run Docker and Kubernetes, but lacks step-by-step instructions on checking probe status, viewing structured JSON logs, and testing `/model-info`.
- **The Task**: Add an "Operations & Deployment Runbook" section to `README.md` showing:
  1. How to run and verify the container with non-root security.
  2. How to test readiness (`GET /health`) returning 503 when the model is unloaded.
  3. Exact `kubectl` commands to inspect pod readiness and curl the service cluster IP.

### Task 4 (Assigned to Akash Sharma): Data Issues Profile Reconciliation (`reports/data_issues.md`)
- **The Gap**: `reports/data_issues.md` profiles `salesdaily.csv` (2,106 rows), but does not explicitly document the partition contract between `train.csv` (1,684 rows) and `later.csv` (422 rows), nor the exact empirical distribution of the 2 clipped target outliers.
- **The Task**: Expand `reports/data_issues.md` to:
  1. Formally document why `Hour=276` represents an upstream daily summation artifact ($0+1+...+23=276$).
  2. Detail the exact 99.9th percentile target cutoff ($16.34$) applied to `M01AB`.
  3. Verify all figures align 100% with `reports/clean_report.json` and `findings.yaml`.
