# roister — Lead List Qualification

A full-stack B2B lead qualification and data-cleaning pipeline built for the **roister Full-Stack Engineering Intern** assignment.

Upload a **Leads CSV** (including large 50,000+ row lists) and an **Ideal Customer Profile (ICP) PDF**, automatically generate editable Company-Fit and Title-Fit prompts using Gemini, score leads against your ICP, apply post-fit email/domain/name cleaning checks, and export the final qualified list.

---

## Tech Stack

* **Framework:** Next.js 16 (App Router) + TypeScript + Tailwind CSS
* **Database & ORM:** PostgreSQL (Neon Serverless) + Drizzle ORM
* **LLM:** Google Gemini API (`@google/genai`) with structured JSON schema outputs
* **Parsing:** `PapaParse` (client-side streaming CSV parse) & `unpdf` (server-side ICP PDF text extraction)
* **Deployment:** Vercel + Neon

---

## Application Architecture & Large-Dataset Handling

### 1. Resumable, Batch-Checkpointed Pipeline
Serverless functions (such as Vercel) have per-request execution timeouts and payload size limits. To process tens of thousands of leads reliably without timeouts or browser memory crashes:
* **Chunked CSV Ingestion (`POST /api/campaigns/[id]/leads/import`):** CSV files are parsed client-side with `PapaParse` and uploaded in 1,000-row chunks. Each chunk runs preprocessing checks (blank email, malformed email, duplicate email) and bulk-inserts valid rows into Neon PostgreSQL in 500-row SQL batches with `ON CONFLICT DO NOTHING`.
* **DB-Checkpointed Batch Runner (`POST /api/campaigns/[id]/process-batch`):** Scoring and post-fit checks execute in idempotent, resumable stages (`import` → `clean` → `company_fit` → `title_fit` → `finalize`). Progress and all 14 reporting counters are persisted in PostgreSQL after every batch, enabling **Pause / Resume** and automatic recovery from the last completed batch if interrupted.

### 2. Company & Title Deduplication (5x–20x LLM Speedup)
* **Company Fit:** Before calling Gemini, leads are grouped by normalized company domain/name into a deduplicated `companies` table. Each unique company is scored **once** per campaign (in batches of 20) and mapped back to all matching leads.
* **Title Fit:** Only leads that pass `company_fit` proceed to `title_fit`. Job titles are normalized and deduplicated in `title_decisions`, so identical titles (e.g. `CTO`, `VP of Engineering`) are scored **once** per campaign (in batches of 35) and applied across all matching leads.
* **Model Resilience:** Calls to Gemini (`src/lib/pipeline/gemini.ts`) use structured JSON schemas and automatic fallback across Gemini models if a model experiences transient `503` high-demand errors.

### 3. Indexed Pagination & Streaming Export
* **Results Table (`GET /api/campaigns/[id]/leads`):** Uses indexed PostgreSQL queries (`LIMIT`/`OFFSET` with composite indexes on `campaign_id`, `is_qualified`, `company_fit`, `title_fit`) so the UI stays fast even with 50,000+ rows.
* **CSV Export (`GET /api/campaigns/[id]/export`):** Streams qualified leads directly from PostgreSQL in 2,000-row cursors using a `ReadableStream`, avoiding in-memory buffering.

---

## Qualification Pipeline Rules

1. **Preprocessing:** Drops blank emails, malformed emails, and duplicate emails (both intra-chunk and cross-chunk); logs unparseable CSV rows to `import_errors` without halting import.
2. **ICP Prompt Generation:** Extracts text from the uploaded ICP PDF and generates editable **Company-Fit** and **Title-Fit** prompts.
3. **Company Fit & Title Fit:** Evaluates unique companies and job titles against the prompts (`fit` / `no_fit`).
4. **Post-Fit Data Checks:**
   * **Personal Email Filter:** Drops public mailbox providers (`gmail.com`, `yahoo.com`, `outlook.com`, `icloud.com`, `proton.me`, etc.) unless the company domain matches the email provider.
   * **Email Domain Matching:** Verifies email domain belongs to the company, allowing reasonable TLD/subdomain variations (e.g., `pat@acme.io` vs `acme.com`).
   * **Name & Company Cleaning:** Strips person prefixes (`Dr`, `Prof`, `Professor`, `Mr`, `Mrs`, `Ms`, `Miss`, `Sir`), emojis/symbols (applying the first-word rule when stripped), and company suffixes/headlines (`Inc`, `Ltd`, `Pte Ltd`, `LLC`, `LLP`, `- Powered by AI`, parenthetical full names).

---

## Local Setup Instructions

### Prerequisites
* Node.js 20+
* A [Neon PostgreSQL](https://neon.tech) database
* A [Google Gemini API](https://aistudio.google.com) key

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/sujalparab7/Roister-Assignment.git
   cd Roister-Assignment
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
   Required variables:
   * `DATABASE_URL` — Neon PostgreSQL connection string
   * `GEMINI_API_KEY` — Google Gemini API key
   * `GEMINI_MODEL` — Optional (defaults to `gemini-3.5-flash-lite`)

4. **Push the database schema to Neon**
   ```bash
   npx drizzle-kit push
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.
