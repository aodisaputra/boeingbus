import { runSeeds } from "./all.seed"

runSeeds()
  .catch((error) => {
    console.error("Seeding failed:", error)
    process.exit(1)
  })