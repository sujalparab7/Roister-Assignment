"use client";

import { useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { Campaign } from "@/types/campaign";

export function PromptsTab({
  campaign,
  onUpdated,
}: {
  campaign: Campaign;
  onUpdated?: (c: Campaign) => void;
}) {
  const [companyPrompt, setCompanyPrompt] = useState(campaign.companyFitPrompt);
  const [titlePrompt, setTitlePrompt] = useState(campaign.titleFitPrompt);
  const [savingField, setSavingField] = useState<string | null>(null);
  const [savedField, setSavedField] = useState<string | null>(null);

  const handleSave = async (field: "company" | "title") => {
    setSavingField(field);
    try {
      const payload =
        field === "company"
          ? { companyFitPrompt: companyPrompt }
          : { titleFitPrompt: titlePrompt };
      const res = await fetch(`/api/campaigns/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated?.(data.campaign);
        setSavedField(field);
        setTimeout(() => setSavedField(null), 2000);
      }
    } finally {
      setSavingField(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Company-Fit Prompt Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Company-Fit Prompt
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Auto-generated from {campaign.icpFileName || "ICP"}. Edit to
              refine company qualification criteria.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {savedField === "company" && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )}
            <button
              type="button"
              disabled={savingField === "company"}
              onClick={() => handleSave("company")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Save Prompt
            </button>
          </div>
        </div>
        <textarea
          rows={6}
          value={companyPrompt}
          onChange={(e) => setCompanyPrompt(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-800 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
        />
      </div>

      {/* Title-Fit Prompt Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Title-Fit Prompt
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Auto-generated from {campaign.icpFileName || "ICP"}. Edit to
              refine target decision-maker titles.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {savedField === "title" && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )}
            <button
              type="button"
              disabled={savingField === "title"}
              onClick={() => handleSave("title")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Save Prompt
            </button>
          </div>
        </div>
        <textarea
          rows={5}
          value={titlePrompt}
          onChange={(e) => setTitlePrompt(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-800 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
        />
      </div>
    </div>
  );
}
