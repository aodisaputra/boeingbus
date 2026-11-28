"use client";

import { SessionProvider } from "next-auth/react";
import { ServerActivityIndicator, Toaster } from "@/components";

export default function Providers({
  children,
  session,
}: {
  children: React.ReactNode
  session: any
}) {
  return (
    <SessionProvider session={session}>
      <Toaster />
      <ServerActivityIndicator />
      {children}
    </SessionProvider>
  );
}