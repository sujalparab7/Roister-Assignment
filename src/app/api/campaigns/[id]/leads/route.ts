import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { leads } from "@/db/schema";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: campaignId } = await context.params;
    const { searchParams } = new URL(request.url);
    const companyFit = searchParams.get("companyFit") || "all";
    const titleFit = searchParams.get("titleFit") || "all";
    const status = searchParams.get("status") || "all";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));
    const offset = (page - 1) * limit;

    const conditions = [eq(leads.campaignId, campaignId)];
    if (companyFit !== "all") {
      conditions.push(eq(leads.companyFit, companyFit));
    }
    if (titleFit !== "all") {
      conditions.push(eq(leads.titleFit, titleFit));
    }
    if (status === "qualified") {
      conditions.push(eq(leads.isQualified, true));
    } else if (status === "dropped") {
      conditions.push(eq(leads.isQualified, false));
    }

    const whereClause = and(...conditions);
    const db = getDb();

    const [{ total }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(leads)
      .where(whereClause);

    const rows = await db
      .select({
        id: leads.id,
        campaignId: leads.campaignId,
        email: leads.email,
        firstName: leads.firstName,
        cleanedFirstName: leads.cleanedFirstName,
        lastName: leads.lastName,
        companyName: leads.rawCompanyName,
        cleanedCompanyName: leads.cleanedCompanyName,
        companyDomain: leads.companyDomain,
        jobTitle: leads.jobTitle,
        companyFit: leads.companyFit,
        titleFit: leads.titleFit,
        dropReason: leads.dropReason,
        isQualified: leads.isQualified,
      })
      .from(leads)
      .where(whereClause)
      .limit(limit)
      .offset(offset);

    return NextResponse.json({
      leads: rows,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error("GET /api/campaigns/[id]/leads error:", error);
    return NextResponse.json(
      { error: "Failed to load leads" },
      { status: 500 }
    );
  }
}
