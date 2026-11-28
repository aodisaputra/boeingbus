import "./globals.css";
import type { Metadata } from "next";
import Providers from "./providers";
import { getServerSession } from "next-auth"
import { Toaster } from "@/components"
import { authOptions } from "@/lib/auth"

export const metadata: Metadata = {
  title: "Boeing Bus",
  description: "Mau reservasi bus untuk berpergian? pesan sekarang disini!",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions);

  return (
    <html lang="id">
      <body>
        <Providers session={session}>
          {children}
        </Providers>
      </body>
    </html>
  )
}