import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { refundBooking } from "@/lib/refund";
import { logActivity } from "@/lib/activity-log";
import { userActor } from "@/lib/audit-actor";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const reasonCode = String(body?.reasonCode || "").trim();
  const reasonNote = String(body?.reasonNote || "").trim();

  const result = await refundBooking({
    bookingId: id,
    reasonCode,
    reasonNote,
    actor: userActor(session.user.id),
  });

  if (result.code < 300) {
    await logActivity({
      userId: session.user.id,
      action: "REFUND",
      description: `Permintaan refund booking ${id}.`,
    });
  }

  return NextResponse.json(
    { message: result.message, data: result.data },
    { status: result.code }
  );
}
