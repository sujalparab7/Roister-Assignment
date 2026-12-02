"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Pause, Play } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { CampaignStatusBadge } from "@/components/StatusBadge";
import { OverviewSummary } from "@/components/campaign/OverviewSummary";
import { PromptsTab } from "@/components/campaign/PromptsTab";
import { FilesTab } from "@/components/campaign/FilesTab";
import { LeadsTab } from "@/components/campaign/LeadsTab";
import { Campaign, ImportErrorRow } from "@/types/campaign";

type TabKey = "overview" | "prompts" | "files" | "leads";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "prompts", label: "Prompts" },
  { key: "files", label: "Files" },
  { key: "leads", label: "Leads" },
];

function CampaignDetailContent() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [importErrors, setImportErrors] = useState<ImportErrorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const processingRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/campaigns/${campaignId}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Campaign not found");
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setCampaign(data.campaign);
        setImportErrors(data.importErrors || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load campaign");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [campaignId]);

  const campaignStatus = campaign?.status;

  // Resumable batch processing loop while campaign is in "processing" status
  useEffect(() => {
    if (campaignStatus !== "processing") return;
    if (processingRef.current) return;

    let cancelled = false;
    processingRef.current = true;

    const runLoop = async () => {
      while (!cancelled) {
        try {
          const res = await fetch(`/api/campaigns/${campaignId}/process-batch`, {
            method: "POST",
          });
          if (!res.ok) break;
          const data = await res.json();
          if (cancelled) break;
          if (data.campaign) {
            setCampaign(data.campaign);
          }
          if (
            data.done ||
            data.campaign?.status === "completed" ||
            data.campaign?.status === "paused"
          ) {
            break;
          }
        } catch {
          break;
        }
      }
      processingRef.current = false;
    };

    runLoop();

    return () => {
      cancelled = true;
      processingRef.current = false;
    };
  }, [campaignStatus, campaignId]);

  const togglePauseResume = async () => {
    if (!campaign) return;
    const nextStatus =
      campaign.status === "processing" ? "paused" : "processing";
    const res = await fetch(`/api/campaigns/${campaignId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setCampaign(data.campaign);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-8 text-sm text-slate-500">
        Loading campaign...
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="max-w-5xl mx-auto py-8 space-y-3">
        <p className="text-sm text-rose-600">{error || "Campaign not found"}</p>
        <Link href="/" className="text-sm text-blue-600 hover:underline">
          ← Back to Campaigns
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
            aria-label="Back to Campaigns"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">
            {campaign.name}
          </h1>
          <CampaignStatusBadge status={campaign.status} />
        </div>

        {(campaign.status === "processing" || campaign.status === "paused") && (
          <button
            type="button"
            onClick={togglePauseResume}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            {campaign.status === "processing" ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause Job
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Resume Job
              </>
            )}
          </button>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="border-b border-slate-200 mb-6 flex gap-6">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                isActive
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === "overview" && <OverviewSummary campaign={campaign} />}
      {activeTab === "prompts" && (
        <PromptsTab campaign={campaign} onUpdated={setCampaign} />
      )}
      {activeTab === "files" && (
        <FilesTab campaign={campaign} importErrors={importErrors} />
      )}
      {activeTab === "leads" && <LeadsTab campaignId={campaign.id} />}
    </div>
  );
}

export default function CampaignDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto py-8 text-sm text-slate-500">
          Loading campaign...
        </div>
      }
    >
      <CampaignDetailContent />
    </Suspense>
  );
}
