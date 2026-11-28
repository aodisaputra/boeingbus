"use client"

import { useState } from "react"
import { ShieldCheck, UserRound } from "lucide-react"
import { motion } from "motion/react"
import AccountSettings from "./AccountSettings"
import InfoField from "./InfoField"
import SettingsCard from "./SettingsCard"
import TwoFactorSettings from "./TwoFactorSettings"
import { Badge } from "@/components/shadcn/badge"

type Tab = "profile" | "security"

const TABS: {
  id: Tab
  label: string
  description: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  {
    id: "profile",
    label: "Profil",
    description: "Nama tampilan dan kontak",
    icon: UserRound,
  },
  {
    id: "security",
    label: "2FA & Keamanan",
    description: "Password, 2FA, dan status akun",
    icon: ShieldCheck,
  },
]

export default function SettingsTabs({
  userId,
  initialFullName,
  initialPhone,
  username,
  email,
  roleName,
  isVerified,
}: {
  userId: string
  initialFullName: string
  initialPhone: string | null
  username: string
  email: string | null
  roleName: string
  isVerified: boolean
}) {
  const [tab, setTab] = useState<Tab>("profile")

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
      <aside>
        <div className="rounded-2xl border border-gray-200 bg-white p-2 shadow-sm">
          {TABS.map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition ${
                  active
                    ? "border-green-200 bg-green-50 text-green-800 shadow-sm"
                    : "border-transparent text-gray-600 hover:border-gray-200 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="mt-0.5 block text-[11px] text-gray-400">
                    {item.description}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </aside>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="space-y-5"
      >
        {tab === "profile" && (
          <AccountSettings
            section="profile"
            userId={userId}
            initialFullName={initialFullName}
            initialPhone={initialPhone}
            username={username}
            email={email}
            roleName={roleName}
          />
        )}

        {tab === "security" && (
          <>
            <SettingsCard
              icon={<UserRound className="h-5 w-5" />}
              title="Status Akun"
              description="Informasi akun dan status verifikasi."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InfoField label="Username" value={username} />
                <InfoField label="Role" value={roleName} />
                <InfoField label="Email" value={email || "-"} />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                    Status Verifikasi
                  </p>
                  <Badge
                    variant="outline"
                    className={`mt-1 ${
                      isVerified
                        ? "border-green-200 bg-green-50 text-green-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {isVerified ? "Terverifikasi" : "Belum Terverifikasi"}
                  </Badge>
                </div>
              </div>
            </SettingsCard>

            <AccountSettings
              section="password"
              userId={userId}
              initialFullName={initialFullName}
              initialPhone={initialPhone}
              username={username}
              email={email}
              roleName={roleName}
            />

            <TwoFactorSettings />

          </>
        )}
      </motion.div>

    </div>
  )
}
