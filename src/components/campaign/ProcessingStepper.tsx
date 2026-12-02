import { Check } from "lucide-react";
import { Campaign, PipelineStage } from "@/types/campaign";

const STAGES: { key: PipelineStage; label: string }[] = [
  { key: "import", label: "Import" },
  { key: "clean", label: "Clean" },
  { key: "company_fit", label: "Company Fit" },
  { key: "title_fit", label: "Title Fit" },
  { key: "finalize", label: "Finalize" },
];

export function ProcessingStepper({ campaign }: { campaign: Campaign }) {
  const currentIdx = STAGES.findIndex((s) => s.key === campaign.currentStage);

  return (
    <div className="space-y-5">
      {/* Stepper + Progress Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-6">
        <div className="flex items-center justify-between relative mb-6">
          {STAGES.map((stage, idx) => {
            const isCompleted =
              campaign.status === "completed" || idx < currentIdx;
            const isCurrent =
              campaign.status !== "completed" && idx === currentIdx;

            return (
              <div
                key={stage.key}
                className="flex flex-col items-center flex-1 relative z-10"
              >
                {/* Connector line */}
                {idx < STAGES.length - 1 && (
                  <div
                    className={`absolute top-4 left-1/2 w-full h-0.5 -z-10 ${
                      idx < currentIdx || campaign.status === "completed"
                        ? "bg-blue-600"
                        : "bg-slate-200"
                    }`}
                  />
                )}

                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold border-2 transition-colors ${
                    isCompleted
                      ? "bg-blue-600 border-blue-600 text-white"
                      : isCurrent
                      ? "bg-white border-blue-600 text-blue-600 ring-4 ring-blue-50"
                      : "bg-white border-slate-300 text-slate-400"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  ) : isCurrent ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </div>
                <span
                  className={`mt-2 text-xs font-medium ${
                    isCompleted || isCurrent
                      ? "text-slate-900"
                      : "text-slate-400"
                  }`}
                >
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">
              {campaign.status === "paused"
                ? "Processing paused"
                : "Processing leads..."}
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {campaign.progressPct}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                campaign.status === "paused" ? "bg-amber-500" : "bg-blue-600"
              }`}
              style={{ width: `${campaign.progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4 Live Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Leads Imported"
          value={campaign.stats.totalImported}
        />
        <StatCard
          label="After Cleaning"
          value={campaign.stats.afterCleaning}
        />
        <StatCard
          label="Companies Scored"
          value={campaign.stats.companiesScored}
        />
        <StatCard label="Titles Scored" value={campaign.stats.titlesScored} />
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
        {value.toLocaleString()}
      </p>
    </div>
  );
}
