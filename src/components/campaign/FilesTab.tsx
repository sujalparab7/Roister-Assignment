import { AlertCircle, FileSpreadsheet, FileText } from "lucide-react";
import { Campaign, ImportErrorRow } from "@/types/campaign";

export function FilesTab({
  campaign,
  importErrors,
}: {
  campaign: Campaign;
  importErrors: ImportErrorRow[];
}) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex items-start gap-3.5">
          <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Leads CSV</p>
            <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
              {campaign.csvFileName}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {campaign.csvRowCount.toLocaleString()} rows imported
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex items-start gap-3.5">
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">ICP Document</p>
            <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
              {campaign.icpFileName}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Used for prompt generation
            </p>
          </div>
        </div>
      </div>

      {/* Import Errors Log */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              CSV Parse Errors ({importErrors.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Malformed rows skipped during import
          </span>
        </div>

        {importErrors.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No parse errors recorded for this campaign.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/50">
                <th className="py-3 px-5 w-24">Row #</th>
                <th className="py-3 px-5">Error</th>
                <th className="py-3 px-5">Raw Content</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {importErrors.map((err) => (
                <tr key={err.id}>
                  <td className="py-3 px-5 font-mono text-xs text-slate-600">
                    {err.rowNumber}
                  </td>
                  <td className="py-3 px-5 text-slate-800">
                    {err.errorMessage}
                  </td>
                  <td className="py-3 px-5 font-mono text-xs text-slate-500 truncate max-w-xs">
                    {err.rawRow}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
