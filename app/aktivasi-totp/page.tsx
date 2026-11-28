import SetupTotpClient from "@/components/custom/SetupTotpClient"

export const metadata = {
  title: "Aktivasi TOTP — BoeingBus",
  robots: { index: false, follow: false },
}

export default async function SetupTotpPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams
  return <SetupTotpClient token={token || ""} />
}
