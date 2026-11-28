import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "E-Ticket",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function TicketLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
