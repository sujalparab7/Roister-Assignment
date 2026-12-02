"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { CampaignStatusBadge } from "@/components/StatusBadge";
import { Campaign } from "@/types/campaign";

export default function CampaignsDashboardPage() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/campaigns")
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to load campaigns");
        }
        return res.json();
      })
      .then((data) => {
        if (active) setCampaigns(data.campaigns || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (id: string) => {
    setOpenMenuId(null);
    const res = await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
    if (res.ok) {
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Campaigns</h1>
        <Link
          href="/campaigns/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Create Campaign
        </Link>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          {error}. Make sure <code className="font-mono">DATABASE_URL</code> is
          configured in <code className="font-mono">.env</code> and the schema
          is pushed.
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-visible">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-3.5 px-5">Campaign Name</th>
              <th className="py-3.5 px-5">Leads</th>
              <th className="py-3.5 px-5">Status</th>
              <th className="py-3.5 px-5">Created</th>
              <th className="py-3.5 px-5 w-12 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-12 text-center text-slate-500 text-sm"
                >
                  Loading campaigns...
                </td>
              </tr>
            ) : campaigns.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-12 text-center text-slate-500 text-sm"
                >
                  No campaigns yet. Click{" "}
                  <span className="font-medium text-slate-700">
                    + Create Campaign
                  </span>{" "}
                  to get started.
                </td>
              </tr>
            ) : (
              campaigns.map((campaign) => (
                <tr
                  key={campaign.id}
                  onClick={() => router.push(`/campaigns/${campaign.id}`)}
                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                >
                  <td className="py-4 px-5 font-medium text-slate-900">
                    {campaign.name}
                  </td>
                  <td className="py-4 px-5 text-slate-600 tabular-nums">
                    {campaign.stats.totalImported.toLocaleString()}
                  </td>
                  <td className="py-4 px-5">
                    <CampaignStatusBadge status={campaign.status} />
                  </td>
                  <td className="py-4 px-5 text-slate-500">
                    {campaign.createdAt}
                  </td>
                  <td
                    className="py-4 px-5 text-right relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId(
                          openMenuId === campaign.id ? null : campaign.id
                        )
                      }
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      aria-label="Campaign actions"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    {openMenuId === campaign.id && (
                      <div className="absolute right-5 top-11 z-20 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-left">
                        <Link
                          href={`/campaigns/${campaign.id}`}
                          className="block px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          View Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(campaign.id)}
                          className="w-full text-left px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          Delete Campaign
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
