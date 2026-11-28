import type { NextConfig } from "next";

const redirects = [
  { source: "/schedules", destination: "/jadwal" },
  { source: "/schedules/:id", destination: "/jadwal/:id" },
  { source: "/ticket", destination: "/tiket" },
  { source: "/ticket/verification", destination: "/tiket/verifikasi" },
  { source: "/signin", destination: "/masuk" },
  { source: "/setup-totp", destination: "/aktivasi-totp" },
  { source: "/settings", destination: "/dasbor/pengaturan" },
  { source: "/dashboard", destination: "/dasbor" },
  { source: "/dashboard/users", destination: "/dasbor/pengguna" },
  { source: "/dashboard/roles", destination: "/dasbor/peran" },
  { source: "/dashboard/buses", destination: "/dasbor/bus" },
  { source: "/dashboard/buses/:id/seats", destination: "/dasbor/bus/:id/kursi" },
  { source: "/dashboard/schedules", destination: "/dasbor/jadwal" },
  { source: "/dashboard/facilities", destination: "/dasbor/fasilitas" },
  { source: "/dashboard/cities", destination: "/dasbor/kota" },
  { source: "/dashboard/bookings", destination: "/dasbor/pemesanan" },
  { source: "/dashboard/bookings/:id", destination: "/dasbor/pemesanan/:id" },
  {
    source: "/dashboard/bookings/:id/ticket/:ticketId",
    destination: "/dasbor/pemesanan/:id/tiket/:ticketId",
  },
  {
    source: "/dashboard/bookings/:id/tickets/:ticketId",
    destination: "/dasbor/pemesanan/:id/tiket/:ticketId",
  },
  { source: "/dashboard/activity-logs", destination: "/dasbor/log-aktivitas" },
  { source: "/dashboard/settings", destination: "/dasbor/pengaturan" },
  { source: "/dashboard/security", destination: "/dasbor/keamanan" },
  {
    source: "/dashboard/ticket-verification",
    destination: "/dasbor/verifikasi-tiket",
  },
  {
    source: "/dashboard/ticket-verification/schedules/:id",
    destination: "/dasbor/verifikasi-tiket/jadwal/:id",
  },
  {
    source: "/dashboard/ticket-verification/schedules/:id/bookings/:bookingId",
    destination: "/dasbor/verifikasi-tiket/jadwal/:id/pemesanan/:bookingId",
  },
];

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  async redirects() {
    return redirects.map((redirect) => ({ ...redirect, permanent: true }));
  },
};

export default nextConfig;
