"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { CloudUpload, FileText, X } from "lucide-react";
import { useRef, useState } from "react";

const IMPORT_CHUNK_SIZE = 1000;

export default function CreateCampaignPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [icpFile, setIcpFile] = useState<File | null>(null);
  const [csvDragActive, setCsvDragActive] = useState(false);
  const [icpDragActive, setIcpDragActive] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const csvInputRef = useRef<HTMLInputElement>(null);
  const icpInputRef = useRef<HTMLInputElement>(null);

  const parseCsvFile = (
    file: File
  ): Promise<{
    rows: Record<string, string>[];
    errors: { rowNumber: number; rawRow: string; errorMessage: string }[];
  }> => {
    return new Promise((resolve, reject) => {
      const rows: Record<string, string>[] = [];
      const errors: {
        rowNumber: number;
        rawRow: string;
        errorMessage: string;
      }[] = [];

      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          for (const err of results.errors) {
            errors.push({
              rowNumber: (err.row ?? 0) + 1,
              rawRow: "",
              errorMessage: err.message,
            });
          }
          for (const row of results.data) {
            rows.push(row);
          }
          resolve({ rows, errors });
        },
        error: (err) => reject(err),
      });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      setStatusText("Parsing CSV & extracting ICP...");
      let parsedRows: Record<string, string>[] = [];
      let parseErrors: {
        rowNumber: number;
        rawRow: string;
        errorMessage: string;
      }[] = [];

      if (csvFile) {
        const parsed = await parseCsvFile(csvFile);
        parsedRows = parsed.rows;
        parseErrors = parsed.errors;
      }

      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("csvFileName", csvFile?.name || "");
      formData.append("csvRowCount", String(parsedRows.length));
      if (icpFile) {
        formData.append("icpFile", icpFile);
      }

      setStatusText("Generating prompts from ICP...");
      const createRes = await fetch("/api/campaigns", {
        method: "POST",
        body: formData,
      });
      if (!createRes.ok) {
        const data = await createRes.json().catch(() => ({}));
        throw new Error(data.error || "Failed to create campaign");
      }
      const { campaign } = await createRes.json();

      // Upload CSV in chunks to handle 50,000+ rows smoothly
      if (parsedRows.length > 0 || parseErrors.length > 0) {
        const totalChunks = Math.max(
          1,
          Math.ceil(parsedRows.length / IMPORT_CHUNK_SIZE)
        );
        for (let i = 0; i < totalChunks; i++) {
          const chunkRows = parsedRows.slice(
            i * IMPORT_CHUNK_SIZE,
            (i + 1) * IMPORT_CHUNK_SIZE
          );
          const isFinalChunk = i === totalChunks - 1;
          setStatusText(
            `Importing leads (${Math.min(
              (i + 1) * IMPORT_CHUNK_SIZE,
              parsedRows.length
            ).toLocaleString()} / ${parsedRows.length.toLocaleString()})...`
          );

          const importRes = await fetch(
            `/api/campaigns/${campaign.id}/leads/import`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                rows: chunkRows,
                parseErrors: i === 0 ? parseErrors : [],
                isFinalChunk,
              }),
            }
          );

          if (!importRes.ok) {
            const data = await importRes.json().catch(() => ({}));
            throw new Error(data.error || "Failed to import leads chunk");
          }
        }
      }

      router.push(`/campaigns/${campaign.id}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong");
      setIsSubmitting(false);
      setStatusText("");
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold text-slate-900 mb-6">
        Create Campaign
      </h1>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-6 space-y-6"
      >
        {errorMsg && (
          <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Campaign Name */}
        <div>
          <label
            htmlFor="campaign-name"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Campaign Name
          </label>
          <input
            id="campaign-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Honeybadger - Tech Companies"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        {/* Upload Leads CSV */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Upload Leads CSV
          </label>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setCsvFile(file);
            }}
          />
          {csvFile ? (
            <div className="flex items-center justify-between px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {csvFile.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {(csvFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCsvFile(null);
                  if (csvInputRef.current) csvInputRef.current.value = "";
                }}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setCsvDragActive(true);
              }}
              onDragLeave={() => setCsvDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setCsvDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) setCsvFile(file);
              }}
              onClick={() => csvInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl py-8 px-4 text-center cursor-pointer transition-colors ${
                csvDragActive
                  ? "border-blue-500 bg-blue-50/40"
                  : "border-slate-200 hover:border-slate-300 bg-slate-50/40"
              }`}
            >
              <CloudUpload className="w-7 h-7 text-slate-400 mx-auto mb-2.5" />
              <p className="text-sm text-slate-600">
                Drag and drop your CSV here, or{" "}
                <span className="text-blue-600 font-medium hover:underline">
                  choose file
                </span>
              </p>
              <p className="text-xs text-slate-400 mt-1">
                CSV (up to ~50,000 rows)
              </p>
            </div>
          )}
        </div>

        {/* Upload ICP (PDF) */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Upload ICP (PDF)
          </label>
          <input
            ref={icpInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setIcpFile(file);
            }}
          />
          {icpFile ? (
            <div className="flex items-center justify-between px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {icpFile.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {(icpFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIcpFile(null);
                  if (icpInputRef.current) icpInputRef.current.value = "";
                }}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIcpDragActive(true);
              }}
              onDragLeave={() => setIcpDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIcpDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) setIcpFile(file);
              }}
              onClick={() => icpInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl py-8 px-4 text-center cursor-pointer transition-colors ${
                icpDragActive
                  ? "border-blue-500 bg-blue-50/40"
                  : "border-slate-200 hover:border-slate-300 bg-slate-50/40"
              }`}
            >
              <CloudUpload className="w-7 h-7 text-slate-400 mx-auto mb-2.5" />
              <p className="text-sm text-slate-600">
                Drag and drop your ICP here, or{" "}
                <span className="text-blue-600 font-medium hover:underline">
                  choose file
                </span>
              </p>
              <p className="text-xs text-slate-400 mt-1">
                PDF (ICP / Targeting Definition)
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500">{statusText}</span>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? "Creating..." : "Create Campaign"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
