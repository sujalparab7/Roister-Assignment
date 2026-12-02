import { campaigns } from "@/db/schema";
import { Campaign, CampaignStatus, PipelineStage } from "@/types/campaign";

type DbCampaign = typeof campaigns.$inferSelect;

export function mapDbCampaign(row: DbCampaign): Campaign {
  return {
    id: row.id,
    name: row.name,
    status: row.status as CampaignStatus,
    currentStage: row.currentStage as PipelineStage,
    progressPct: row.progressPct,
    createdAt: row.createdAt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    csvFileName: row.csvFileName,
    csvRowCount: row.csvRowCount,
    icpFileName: row.icpFileName,
    companyFitPrompt: row.companyFitPrompt,
    titleFitPrompt: row.titleFitPrompt,
    stats: {
      totalImported: row.totalImported,
      droppedBlankEmail: row.droppedBlankEmail,
      droppedMalformedEmail: row.droppedMalformedEmail,
      droppedDuplicateEmail: row.droppedDuplicateEmail,
      afterCleaning: row.afterCleaning,
      companiesScored: row.companiesScored,
      companyFit: row.companyFit,
      companyNoFit: row.companyNoFit,
      titlesScored: row.titlesScored,
      titleFit: row.titleFit,
      titleNoFit: row.titleNoFit,
      droppedPersonalEmail: row.droppedPersonalEmail,
      droppedDomainMismatch: row.droppedDomainMismatch,
      finalQualified: row.finalQualified,
    },
  };
}
