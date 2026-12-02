"use client";

import { useState } from "react";
import { Check } from "lucide-react";

export default function SettingsPage() {
  const [model, setModel] = useState("gemini-3.8-flash");
  const [batchSize, setBatchSize] = useState("25");
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold text-slate-900 mb-6">Settings</h1>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-6 space-y-5"
      >
        <div>
          <label
            htmlFor="llm-model"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Gemini Model
          </label>
          <select
            id="llm-model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="gemini-3.8-flash">
              gemini-3.8-flash (Recommended — fast & cost-effective)
            </option>
            <option value="gemini-3.7-flash">
              gemini-3.7-flash (Fast fallback)
            </option>
            <option value="gemini-3.1-flash-lite">
              gemini-3.1-flash-lite (Ultra-fast, high throughput)
            </option>
            <option value="gemini-2.5-pro">
              gemini-2.5-pro (Higher reasoning accuracy)
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="batch-size"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            LLM Scoring Batch Size
          </label>
          <input
            id="batch-size"
            type="number"
            min={5}
            max={100}
            value={batchSize}
            onChange={(e) => setBatchSize(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
          <p className="text-xs text-slate-500 mt-1">
            Number of unique companies or titles evaluated per Gemini API call.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
