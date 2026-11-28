export const DASHBOARD_ROUTES = new Set<string>([
  "/dasbor",
  "/dasbor/pengguna",
  "/dasbor/peran",
  "/dasbor/bus",
  "/dasbor/jadwal",
  "/dasbor/fasilitas",
  "/dasbor/kota",
  "/dasbor/pemesanan",
  "/dasbor/log-aktivitas",
  "/dasbor/pengaturan",
  "/dasbor/keamanan",
  "/dasbor/verifikasi-tiket",
]);

export function normalizePathname(pathname: string): string {
  if (pathname.length > 1) {
    return pathname.replace(/\/+$/, "");
  }
  return pathname || "/";
}

const DYNAMIC_DASHBOARD_ROUTES = [
  /^\/dasbor\/jadwal\/[^/]+$/,
  /^\/dasbor\/pemesanan\/[^/]+$/,
  /^\/dasbor\/pemesanan\/[^/]+\/tiket\/[^/]+$/,
  /^\/dasbor\/bus\/[^/]+\/kursi$/,
  /^\/dasbor\/verifikasi-tiket\/jadwal\/[^/]+$/,
  /^\/dasbor\/verifikasi-tiket\/jadwal\/[^/]+\/pemesanan\/[^/]+$/,
];

export function isRegisteredDashboardPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return (
    DASHBOARD_ROUTES.has(normalized) ||
    DYNAMIC_DASHBOARD_ROUTES.some((pattern) => pattern.test(normalized))
  );
}
