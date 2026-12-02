"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { FitBadge } from "@/components/StatusBadge";
import { Lead } from "@/types/campaign";

const PAGE_SIZE = 50;

export function LeadsTab({ campaignId }: { campaignId: string }) {
  const [companyFitFilter, setCompanyFitFilter] = useState<string>("all");
  const [titleFitFilter, setTitleFitFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      companyFit: companyFitFilter,
      titleFit: titleFitFilter,
      status: statusFilter,
      page: String(page),
      limit: String(PAGE_SIZE),
    });

    fetch(`/api/campaigns/${campaignId}/leads?${qs.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setLeads(data.leads || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [campaignId, companyFitFilter, titleFitFilter, statusFilter, page]);

  const allOnPageSelected =
    leads.length > 0 && leads.every((l) => selectedIds.has(l.id));

  const toggleAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        leads.forEach((l) => next.delete(l.id));
      } else {
        leads.forEach((l) => next.add(l.id));
      }
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startItem = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="space-y-4">
      {/* Filter Bar + Export CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={companyFitFilter}
            onChange={(e) => {
              setCompanyFitFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">Company Fit: All</option>
            <option value="fit">Company Fit: Fit</option>
            <option value="no_fit">Company Fit: No Fit</option>
          </select>

          <select
            value={titleFitFilter}
            onChange={(e) => {
              setTitleFitFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">Title Fit: All</option>
            <option value="fit">Title Fit: Fit</option>
            <option value="no_fit">Title Fit: No Fit</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">Status: All</option>
            <option value="qualified">Status: Qualified</option>
            <option value="dropped">Status: Dropped</option>
          </select>
        </div>

        <a
          href={`/api/campaigns/${campaignId}/export`}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </a>
      </div>

      {/* Results Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-3 px-4 w-10">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={toggleAllOnPage}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  aria-label="Select all leads on page"
                />
              </th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">First Name</th>
              <th className="py-3 px-4">Company</th>
              <th className="py-3 px-4">Company Fit</th>
              <th className="py-3 px-4">Title Fit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-sm text-slate-500"
                >
                  Loading leads...
                </td>
              </tr>
            ) : leads.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-sm text-slate-500"
                >
                  No leads match the selected filters.
                </td>
              </tr>
            ) : (
              leads.map((lead) => (
                <tr
                  key={lead.id}
                  className="hover:bg-slate-50/70 transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(lead.id)}
                      onChange={() => toggleOne(lead.id)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      aria-label={`Select ${lead.email}`}
                    />
                  </td>
                  <td className="py-3.5 px-4 text-slate-900 font-medium">
                    {lead.email}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">
                    {lead.cleanedFirstName || lead.firstName}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">
                    {lead.cleanedCompanyName || lead.companyName}
                  </td>
                  <td className="py-3.5 px-4">
                    <FitBadge decision={lead.companyFit} />
                  </td>
                  <td className="py-3.5 px-4">
                    <FitBadge decision={lead.titleFit} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2.5 py-1 text-slate-700 font-medium">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <span className="tabular-nums">
          {startItem}-{endItem} of {total.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
