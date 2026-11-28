import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import SettingsTabs from "@/components/custom/SettingsTabs"
import { Badge } from "@/components/shadcn/badge"

export const metadata = {
  title: "Pengaturan Akun — BoeingBus",
  description: "Kelola profil, reset password, 2FA, dan keamanan akun.",
}

export default async function DashboardSettingsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect("/masuk")

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      fullName: true,
      email: true,
      phoneNumber: true,
      isVerified: true,
      role: { select: { name: true, code: true } },
    },
  })

  if (!user) redirect("/masuk")

  const displayName = user.fullName || user.name
  const initial = displayName.charAt(0).toUpperCase()

  return (
    <section className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="h-20 bg-gradient-to-r from-green-900 via-green-700 to-green-500" />
        <div className="px-5 pb-5">
          <div className="-mt-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-green-50 text-xl font-bold text-green-700 shadow-sm">
                {initial}
              </div>
              <div className="min-w-0 pb-4">
                <h1 className="truncate text-2xl font-semibold text-white">
                  {displayName}
                </h1>
                <p className="mt-0.5 truncate text-sm text-gray-500">
                  @{user.name}
                  {user.email ? ` · ${user.email}` : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700">
                {user.role.name}
              </Badge>
              <Badge
                variant="outline"
                className={
                  user.isVerified
                    ? "border-green-200 bg-green-50 text-green-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }
              >
                {user.isVerified ? "Terverifikasi" : "Belum Terverifikasi"}
              </Badge>
            </div>
          </div>
          <p className="mt-4 text-xs text-gray-500">
            Kelola profil, reset password, 2FA, dan keamanan akun dari satu tempat.
          </p>
        </div>
      </div>

      <SettingsTabs
        userId={session.user.id}
        initialFullName={user.fullName || user.name}
        initialPhone={user.phoneNumber}
        username={user.name}
        email={user.email}
        roleName={user.role.name}
        isVerified={user.isVerified}
      />
    </section>
  )
}
