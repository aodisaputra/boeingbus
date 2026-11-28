import { prisma } from "@/prisma/prisma";
import { ActivityAction, ActorType, Prisma } from "@/lib/generated/prisma/client";

export async function logActivity({
  userId,
  actorType,
  action,
  description,
  txClient,
}: {
  userId?: string | null;
  actorType?: ActorType;
  action: ActivityAction;
  description: string;
  txClient?: Prisma.TransactionClient;
}) {
  const db = txClient || prisma;

  try {
    return await db.activityLog.create({
      data: {
        userId: userId || null,
        actorType: actorType || (userId ? ActorType.USER : ActorType.SYSTEM),
        action,
        description,
      },
    });
  } catch (error) {
    console.error("Gagal mencatat activity log:", error);
    return null;
  }
}
