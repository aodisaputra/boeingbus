import "dotenv/config"
import { prisma } from "../prisma/prisma"
import { runAutoScheduleGeneration } from "../lib/schedule-auto"

async function main() {
  const result = await runAutoScheduleGeneration()
  console.log("[schedule-auto] Selesai:", result)

  if (result.failed > 0) {
    process.exitCode = 1
  }
}

main()
  .catch((error) => {
    console.error("[schedule-auto] Gagal:", error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {})
  })
