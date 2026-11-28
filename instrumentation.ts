export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { startScheduleAutoScheduler } = await import("./lib/schedule-auto")
  startScheduleAutoScheduler()
}
