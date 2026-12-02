import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  campaigns,
  companies,
  importErrors,
  leads,
  titleDecisions,
} from "@/db/schema";
import {
  cleanCompanyName,
  cleanFirstName,
  extractLeadFields,
  isValidEmailFormat,
  normalizeTitle,
} from "@/lib/pipeline/cleaning";
import { mapDbCampaign } from "@/lib/pipeline/mapper";

interface ImportPayload {
  rows: Record<string, string>[];
  parseErrors?: { rowNumber: number; rawRow: string; errorMessage: string }[];
  isFinalChunk?: boolean;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: campaignId } = await context.params;
    const body = (await request.json()) as ImportPayload;
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const parseErrors = Array.isArray(body.parseErrors) ? body.parseErrors : [];
    const isFinalChunk = Boolean(body.isFinalChunk);

    const db = getDb();
    const [campaign] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, campaignId));

    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    if (parseErrors.length > 0) {
      await db.insert(importErrors).values(
        parseErrors.map((e) => ({
          campaignId,
          rowNumber: e.rowNumber,
          rawRow: String(e.rawRow || "").slice(0, 1000),
          errorMessage: String(e.errorMessage || "Parse error"),
        }))
      );
    }

    let blankCount = 0;
    let malformedCount = 0;
    let duplicateInChunkCount = 0;

    const seenInChunk = new Set<string>();
    const validLeads: (typeof leads.$inferInsert)[] = [];
    const companyMap = new Map<string, typeof companies.$inferInsert>();
    const titleMap = new Map<string, typeof titleDecisions.$inferInsert>();

    for (const rawRow of rows) {
      const f = extractLeadFields(rawRow);
      if (!f.email) {
        blankCount++;
        continue;
      }
      if (!isValidEmailFormat(f.email)) {
        malformedCount++;
        continue;
      }
      if (seenInChunk.has(f.email)) {
        duplicateInChunkCount++;
        continue;
      }
      seenInChunk.add(f.email);

      const cleanedComp = cleanCompanyName(f.companyName);
      const companyKey =
        f.companyDomain ||
        (cleanedComp || f.companyName || "unknown").toLowerCase();
      const normTitle = normalizeTitle(f.jobTitle || "unknown");

      if (!companyMap.has(companyKey)) {
        companyMap.set(companyKey, {
          campaignId,
          companyKey,
          normalizedDomain: f.companyDomain,
          name: f.companyName,
          cleanedName: cleanedComp || f.companyName,
          industry: f.industry,
          employeeCount: f.employeeCount,
          location: f.location,
          description: f.description,
          fitStatus: "pending",
        });
      }

      if (!titleMap.has(normTitle)) {
        titleMap.set(normTitle, {
          campaignId,
          normalizedTitle: normTitle,
          rawTitle: f.jobTitle || "Unknown",
          fitStatus: "pending",
        });
      }

      validLeads.push({
        campaignId,
        companyKey,
        email: f.email,
        firstName: f.firstName,
        cleanedFirstName: cleanFirstName(f.firstName),
        lastName: f.lastName,
        jobTitle: f.jobTitle,
        normalizedTitle: normTitle,
        rawCompanyName: f.companyName,
        cleanedCompanyName: cleanedComp || f.companyName,
        companyDomain: f.companyDomain,
        companyFit: "pending",
        titleFit: "pending",
        postChecksDone: false,
        isQualified: false,
        rawData: rawRow,
      });
    }

    // Bulk insert companies (deduplicated per campaign)
    const companyRows = Array.from(companyMap.values());
    for (let i = 0; i < companyRows.length; i += 500) {
      await db
        .insert(companies)
        .values(companyRows.slice(i, i + 500))
        .onConflictDoNothing({
          target: [companies.campaignId, companies.companyKey],
        });
    }

    // Bulk insert unique titles
    const titleRows = Array.from(titleMap.values());
    for (let i = 0; i < titleRows.length; i += 500) {
      await db
        .insert(titleDecisions)
        .values(titleRows.slice(i, i + 500))
        .onConflictDoNothing({
          target: [titleDecisions.campaignId, titleDecisions.normalizedTitle],
        });
    }

    // Bulk insert leads and count cross-chunk duplicates
    let insertedCount = 0;
    for (let i = 0; i < validLeads.length; i += 500) {
      const batch = validLeads.slice(i, i + 500);
      const inserted = await db
        .insert(leads)
        .values(batch)
        .onConflictDoNothing({
          target: [leads.campaignId, leads.email],
        })
        .returning({ id: leads.id });
      insertedCount += inserted.length;
    }

    const dbDuplicateCount = validLeads.length - insertedCount;
    const totalDuplicates = duplicateInChunkCount + dbDuplicateCount;
    const totalChunkRows = rows.length + parseErrors.length;

    const [updated] = await db
      .update(campaigns)
      .set({
        totalImported: sql`${campaigns.totalImported} + ${totalChunkRows}`,
        droppedBlankEmail: sql`${campaigns.droppedBlankEmail} + ${blankCount}`,
        droppedMalformedEmail: sql`${campaigns.droppedMalformedEmail} + ${malformedCount}`,
        droppedDuplicateEmail: sql`${campaigns.droppedDuplicateEmail} + ${totalDuplicates}`,
        afterCleaning: sql`${campaigns.afterCleaning} + ${insertedCount}`,
        currentStage: isFinalChunk ? "company_fit" : "import",
        progressPct: isFinalChunk ? 20 : 12,
        updatedAt: new Date(),
      })
      .where(eq(campaigns.id, campaignId))
      .returning();

    return NextResponse.json({
      campaign: mapDbCampaign(updated),
      insertedCount,
    });
  } catch (error) {
    console.error("POST /api/campaigns/[id]/leads/import error:", error);
    return NextResponse.json(
      { error: "Failed to import leads chunk" },
      { status: 500 }
    );
  }
}
