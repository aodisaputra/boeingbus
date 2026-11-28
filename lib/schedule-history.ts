import { prisma } from "@/prisma/prisma";
import {
  HistoryAction,
  Prisma,
  ScheduleAvailability,
} from "@/lib/generated/prisma/client";
import { AuditActor, systemActor } from "./audit-actor";

export async function recordScheduleHistory({
  scheduleId,
  action,
  actor = systemActor(),
  notes,
  availabilityStatus,
  txClient,
}: {
  scheduleId: string;
  action: HistoryAction;
  actor?: AuditActor;
  notes?: string | null;
  availabilityStatus?: ScheduleAvailability | null;
  txClient?: Prisma.TransactionClient;
}) {
  const db = txClient || prisma;
  return db.scheduleHistory.create({
    data: {
      scheduleId,
      action,
      actorId: actor.actorId,
      actorType: actor.actorType,
      notes: notes || null,
      availabilityStatus: availabilityStatus || null,
    },
  });
}
