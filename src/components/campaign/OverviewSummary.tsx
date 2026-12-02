import { Campaign } from "@/types/campaign";
import { ProcessingStepper } from "./ProcessingStepper";

export function OverviewSummary({ campaign }: { campaign: Campaign }) {
  const { stats } = campaign;

  if (campaign.status === "processing" || campaign.status === "paused") {
    return <ProcessingStepper campaign={campaign} />;
  }

  const breakdownRows = [
    { label: "Blank emails (dropped)", value: stats.droppedBlankEmail },
    { label: "Malformed emails (dropped)", value: stats.droppedMalformedEmail },
    { label: "Duplicate emails (dropped)", value: stats.droppedDuplicateEmail },
    { label: "Company no fit", value: stats.companyNoFit },
    { label: "Title no fit", value: stats.titleNoFit },
  ];

  return (
    <div className="space-y-4">
      {/* Row 1: 4 Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <SummaryCard label="Total Imported" value={stats.totalImported} />
        <SummaryCard label="After Cleaning" value={stats.afterCleaning} />
        <SummaryCard label="Company Fit" value={stats.companyFit} />
        <SummaryCard label="Title Fit" value={stats.titleFit} />
      </div>

      {/* Row 2: 3 Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SummaryCard
          label="Dropped - Personal Email"
          value={stats.droppedPersonalEmail}
        />
        <SummaryCard
          label="Dropped - Domain Mismatch"
          value={stats.droppedDomainMismatch}
        />
        <SummaryCard
          label="Final Qualified Leads"
          value={stats.finalQualified}
          highlight
        />
      </div>

      {/* Processing Breakdown Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Processing Breakdown
        </h2>
        <div className="divide-y divide-slate-100">
          {breakdownRows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <span className="text-slate-600">{row.label}</span>
              <span className="font-medium text-slate-900 tabular-nums">
                {row.value.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 shadow-xs ${
        highlight
          ? "bg-emerald-50/50 border-emerald-200"
          : "bg-white border-slate-200"
      }`}
    >
      <p
        className={`text-xs font-medium ${
          highlight ? "text-emerald-700" : "text-slate-500"
        }`}
      >
        {label}
      </p>
      <p
        className={`text-2xl font-semibold mt-1 tabular-nums ${
          highlight ? "text-emerald-900" : "text-slate-900"
        }`}
      >
        {value.toLocaleString()}
      </p>
    </div>
  );
}
