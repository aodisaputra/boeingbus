import { redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import MonitoringDashboard from "@/components/dashboard/MonitoringDashboard"

export default async function Dashboard() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    redirect("/masuk")
  }

  if (session.user.role === "STAFF") {
    redirect("/dasbor/verifikasi-tiket")
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    redirect("/masuk")
  }

  return <MonitoringDashboard />
}
