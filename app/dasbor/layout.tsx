// next
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"

// components (custom)
import DashboardShell from "@/components/dashboard/DashboardShell"

// option
import { authOptions } from "@/lib/auth"

export default async function Dashboard({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect("/masuk");
  }

  return (
    <main className="flex min-h-screen min-w-0 overflow-x-clip">
      <DashboardShell>{children}</DashboardShell>
    </main>
  );
}