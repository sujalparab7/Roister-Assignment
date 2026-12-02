import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { campaigns, companies, leads, titleDecisions } from "@/db/schema";
import {
  getEmailDomain,
  isDomainMatch,
  isPersonalEmailDropped,
} from "@/lib/pipeline/cleaning";
import { scoreCompanyBatch, scoreTitleBatch } from "@/lib/pipeline/gemini";
import { mapDbCampaign } from "@/lib/pipeline/mapper";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: campaignId } = await context.params;
    const db = getDb();

    const [campaign] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, campaignId));

    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    if (campaign.status === "paused" || campaign.status === "completed") {
      return NextResponse.json({
        campaign: mapDbCampaign(campaign),
        done: campaign.status === "completed",
      });
    }

    // STAGE 1: Company Fit
    if (
      campaign.currentStage === "import" ||
      campaign.currentStage === "clean" ||
      campaign.currentStage === "company_fit"
    ) {
      const pendingCompanies = await db
        .select()
        .from(companies)
        .where(
          and(
            eq(companies.campaignId, campaignId),
            eq(companies.fitStatus, "pending")
          )
        )
        .limit(20);

      if (pendingCompanies.length > 0) {
        const results = await scoreCompanyBatch(
          pendingCompanies.map((c) => ({
            id: c.id,
            name: c.name,
            domain: c.normalizedDomain,
            industry: c.industry,
            employeeCount: c.employeeCount,
            location: c.location,
            description: c.description.slice(0, 400),
          })),
          campaign.companyFitPrompt
        );

        const resultMap = new Map(results.map((r) => [r.id, r]));
        let fitLeadDelta = 0;
        let noFitLeadDelta = 0;

        for (const comp of pendingCompanies) {
          const decision = resultMap.get(comp.id);
          const fit = decision?.fit === "fit" ? "fit" : "no_fit";
          const reason = decision?.reason || "";

          await db
            .update(companies)
            .set({ fitStatus: fit, fitReason: reason })
            .where(eq(companies.id, comp.id));

          const updatedLeads = await db
            .update(leads)
            .set({
              companyFit: fit,
              companyId: comp.id,
            })
            .where(
              and(
                eq(leads.campaignId, campaignId),
                eq(leads.companyKey, comp.companyKey)
              )
            )
            .returning({ id: leads.id });

          if (fit === "fit") fitLeadDelta += updatedLeads.length;
          else noFitLeadDelta += updatedLeads.length;
        }

        const [{ remaining }] = await db
          .select({ remaining: sql<number>`count(*)::int` })
          .from(companies)
          .where(
            and(
              eq(companies.campaignId, campaignId),
              eq(companies.fitStatus, "pending")
            )
          );

        const nextStage = remaining === 0 ? "title_fit" : "company_fit";
        const [updated] = await db
          .update(campaigns)
          .set({
            companiesScored: sql`${campaigns.companiesScored} + ${pendingCompanies.length}`,
            companyFit: sql`${campaigns.companyFit} + ${fitLeadDelta}`,
            companyNoFit: sql`${campaigns.companyNoFit} + ${noFitLeadDelta}`,
            currentStage: nextStage,
            progressPct: remaining === 0 ? 55 : 40,
            updatedAt: new Date(),
          })
          .where(eq(campaigns.id, campaignId))
          .returning();

        return NextResponse.json({
          campaign: mapDbCampaign(updated),
          done: false,
        });
      }

      // No pending companies left -> advance to title_fit
      const [updated] = await db
        .update(campaigns)
        .set({
          currentStage: "title_fit",
          progressPct: 55,
          updatedAt: new Date(),
        })
        .where(eq(campaigns.id, campaignId))
        .returning();

      return NextResponse.json({
        campaign: mapDbCampaign(updated),
        done: false,
      });
    }

    // STAGE 2: Title Fit (only for leads that passed Company Fit)
    if (campaign.currentStage === "title_fit") {
      // Find pending titles that belong to leads with companyFit === "fit"
      const fitLeadTitles = await db
        .selectDistinct({ normalizedTitle: leads.normalizedTitle })
        .from(leads)
        .where(
          and(
            eq(leads.campaignId, campaignId),
            eq(leads.companyFit, "fit"),
            eq(leads.titleFit, "pending")
          )
        )
        .limit(35);

      if (fitLeadTitles.length > 0) {
        const titleKeys = fitLeadTitles.map((t) => t.normalizedTitle);
        const titleRows = await db
          .select()
          .from(titleDecisions)
          .where(
            and(
              eq(titleDecisions.campaignId, campaignId),
              inArray(titleDecisions.normalizedTitle, titleKeys)
            )
          );

        const pendingTitles = titleRows.filter((t) => t.fitStatus === "pending");
        const alreadyScored = titleRows.filter((t) => t.fitStatus !== "pending");

        let fitLeadDelta = 0;
        let noFitLeadDelta = 0;

        // Apply any already-scored titles
        for (const t of alreadyScored) {
          const updatedLeads = await db
            .update(leads)
            .set({ titleFit: t.fitStatus })
            .where(
              and(
                eq(leads.campaignId, campaignId),
                eq(leads.companyFit, "fit"),
                eq(leads.normalizedTitle, t.normalizedTitle),
                eq(leads.titleFit, "pending")
              )
            )
            .returning({ id: leads.id });
          if (t.fitStatus === "fit") fitLeadDelta += updatedLeads.length;
          else noFitLeadDelta += updatedLeads.length;
        }

        // Score pending titles with Gemini
        if (pendingTitles.length > 0) {
          const results = await scoreTitleBatch(
            pendingTitles.map((t) => ({ id: t.id, title: t.rawTitle })),
            campaign.titleFitPrompt
          );
          const resultMap = new Map(results.map((r) => [r.id, r]));

          for (const t of pendingTitles) {
            const decision = resultMap.get(t.id);
            const fit = decision?.fit === "fit" ? "fit" : "no_fit";
            const reason = decision?.reason || "";

            await db
              .update(titleDecisions)
              .set({ fitStatus: fit, fitReason: reason })
              .where(eq(titleDecisions.id, t.id));

            const updatedLeads = await db
              .update(leads)
              .set({ titleFit: fit })
              .where(
                and(
                  eq(leads.campaignId, campaignId),
                  eq(leads.companyFit, "fit"),
                  eq(leads.normalizedTitle, t.normalizedTitle)
                )
              )
              .returning({ id: leads.id });

            if (fit === "fit") fitLeadDelta += updatedLeads.length;
            else noFitLeadDelta += updatedLeads.length;
          }
        }

        const [updated] = await db
          .update(campaigns)
          .set({
            titlesScored: sql`${campaigns.titlesScored} + ${fitLeadDelta + noFitLeadDelta}`,
            titleFit: sql`${campaigns.titleFit} + ${fitLeadDelta}`,
            titleNoFit: sql`${campaigns.titleNoFit} + ${noFitLeadDelta}`,
            progressPct: 75,
            updatedAt: new Date(),
          })
          .where(eq(campaigns.id, campaignId))
          .returning();

        return NextResponse.json({
          campaign: mapDbCampaign(updated),
          done: false,
        });
      }

      // No pending titles left -> advance to finalize
      const [updated] = await db
        .update(campaigns)
        .set({
          currentStage: "finalize",
          progressPct: 85,
          updatedAt: new Date(),
        })
        .where(eq(campaigns.id, campaignId))
        .returning();

      return NextResponse.json({
        campaign: mapDbCampaign(updated),
        done: false,
      });
    }

    // STAGE 3: Post-Fit Data Checks & Finalize
    const batchLeads = await db
      .select()
      .from(leads)
      .where(
        and(
          eq(leads.campaignId, campaignId),
          eq(leads.postChecksDone, false)
        )
      )
      .limit(500);

    if (batchLeads.length > 0) {
      let personalEmailDrops = 0;
      let domainMismatchDrops = 0;
      let qualifiedCount = 0;

      const qualifiedIds: string[] = [];
      const personalDropIds: string[] = [];
      const domainDropIds: string[] = [];
      const fitDropIds: string[] = [];

      for (const lead of batchLeads) {
        if (lead.companyFit !== "fit" || lead.titleFit !== "fit") {
          fitDropIds.push(lead.id);
          continue;
        }

        const emailDomain = getEmailDomain(lead.email);
        if (isPersonalEmailDropped(emailDomain, lead.companyDomain)) {
          personalDropIds.push(lead.id);
          personalEmailDrops++;
          continue;
        }

        if (!isDomainMatch(emailDomain, lead.companyDomain)) {
          domainDropIds.push(lead.id);
          domainMismatchDrops++;
          continue;
        }

        qualifiedIds.push(lead.id);
        qualifiedCount++;
      }

      if (fitDropIds.length > 0) {
        await db
          .update(leads)
          .set({ postChecksDone: true, isQualified: false })
          .where(inArray(leads.id, fitDropIds));
      }
      if (personalDropIds.length > 0) {
        await db
          .update(leads)
          .set({
            postChecksDone: true,
            isQualified: false,
            dropReason: "Personal email",
          })
          .where(inArray(leads.id, personalDropIds));
      }
      if (domainDropIds.length > 0) {
        await db
          .update(leads)
          .set({
            postChecksDone: true,
            isQualified: false,
            dropReason: "Domain mismatch",
          })
          .where(inArray(leads.id, domainDropIds));
      }
      if (qualifiedIds.length > 0) {
        await db
          .update(leads)
          .set({
            postChecksDone: true,
            isQualified: true,
            dropReason: null,
          })
          .where(inArray(leads.id, qualifiedIds));
      }

      const [{ remaining }] = await db
        .select({ remaining: sql<number>`count(*)::int` })
        .from(leads)
        .where(
          and(
            eq(leads.campaignId, campaignId),
            eq(leads.postChecksDone, false)
          )
        );

      const isDone = remaining === 0;
      const [updated] = await db
        .update(campaigns)
        .set({
          droppedPersonalEmail: sql`${campaigns.droppedPersonalEmail} + ${personalEmailDrops}`,
          droppedDomainMismatch: sql`${campaigns.droppedDomainMismatch} + ${domainMismatchDrops}`,
          finalQualified: sql`${campaigns.finalQualified} + ${qualifiedCount}`,
          status: isDone ? "completed" : "processing",
          progressPct: isDone ? 100 : 92,
          updatedAt: new Date(),
        })
        .where(eq(campaigns.id, campaignId))
        .returning();

      return NextResponse.json({
        campaign: mapDbCampaign(updated),
        done: isDone,
      });
    }

    // All done
    const [completed] = await db
      .update(campaigns)
      .set({
        status: "completed",
        currentStage: "finalize",
        progressPct: 100,
        updatedAt: new Date(),
      })
      .where(eq(campaigns.id, campaignId))
      .returning();

    return NextResponse.json({
      campaign: mapDbCampaign(completed),
      done: true,
    });
  } catch (error) {
    console.error("POST /api/campaigns/[id]/process-batch error:", error);
    return NextResponse.json(
      { error: "Batch processing failed" },
      { status: 500 }
    );
  }
}
