import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { campaigns, importErrors } from "@/db/schema";
import { mapDbCampaign } from "@/lib/pipeline/mapper";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const [campaign] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, id));

    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const errors = await db
      .select()
      .from(importErrors)
      .where(eq(importErrors.campaignId, id))
      .limit(100);

    return NextResponse.json({
      campaign: mapDbCampaign(campaign),
      importErrors: errors,
    });
  } catch (error) {
    console.error("GET /api/campaigns/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load campaign" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();

    const updates: Partial<typeof campaigns.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (typeof body.status === "string") {
      updates.status = body.status;
    }
    if (typeof body.companyFitPrompt === "string") {
      updates.companyFitPrompt = body.companyFitPrompt;
    }
    if (typeof body.titleFitPrompt === "string") {
      updates.titleFitPrompt = body.titleFitPrompt;
    }

    const [updated] = await db
      .update(campaigns)
      .set(updates)
      .where(eq(campaigns.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    return NextResponse.json({ campaign: mapDbCampaign(updated) });
  } catch (error) {
    console.error("PATCH /api/campaigns/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update campaign" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    await db.delete(campaigns).where(eq(campaigns.id, id));
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/campaigns/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete campaign" },
      { status: 500 }
    );
  }
}
