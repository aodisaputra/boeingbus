import { ActorType } from "@/lib/generated/prisma/client"

export type AuditActor = {
  actorId: string | null
  actorType: ActorType
}

export const systemActor = (): AuditActor => ({
  actorId: null,
  actorType: ActorType.SYSTEM,
})

export const passengerActor = (): AuditActor => ({
  actorId: null,
  actorType: ActorType.PASSENGER,
})

export const gatewayActor = (): AuditActor => ({
  actorId: null,
  actorType: ActorType.GATEWAY,
})

export const userActor = (userId: string): AuditActor => ({
  actorId: userId,
  actorType: ActorType.USER,
})
