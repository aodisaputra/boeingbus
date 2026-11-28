export const HISTORY_ACTOR_SELECT = {
  id: true,
  name: true,
  fullName: true,
  email: true,
  role: { select: { code: true } },
} as const
