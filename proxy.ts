import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { isRegisteredDashboardPath, normalizePathname } from "@/data/routes";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const pathname = normalizePathname(req.nextUrl.pathname);

    const isStaff = token?.role === "STAFF";
    const staffAllowed =
      pathname === "/dasbor/pengaturan" ||
      pathname === "/dasbor/verifikasi-tiket" ||
      pathname.startsWith("/dasbor/verifikasi-tiket/");

    if (isStaff) {
      if (pathname === "/dasbor") {
        return NextResponse.redirect(
          new URL("/dasbor/verifikasi-tiket", req.url)
        );
      }

      if (!staffAllowed) {
        return NextResponse.redirect(
          new URL("/dasbor/verifikasi-tiket", req.url)
        );
      }
    }

    if (!isStaff && pathname.startsWith("/dasbor/verifikasi-tiket")) {
      return NextResponse.redirect(
        new URL(
          "/dasbor",
          req.url
        )
      );
    }

    if (
      token?.role === "OPT" &&
      (pathname.startsWith("/dasbor/pengguna") ||
        pathname.startsWith("/dasbor/peran"))
    ) {
      return NextResponse.redirect(new URL("/dasbor", req.url));
    }

    // Dashboard yang tidak terdaftar dikembalikan ke halaman utama dashboard
    if (!isRegisteredDashboardPath(pathname)) {
      return NextResponse.redirect(new URL("/dasbor", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      // Memvalidasi apakah pengguna sudah memiliki sesi login yang valid
      authorized: ({ token }) => {
        return Boolean(token?.id && token?.role);
      },
    },
    pages: {
      // Rute tujuan pengalihan jika pengguna belum terautentikasi
      signIn: "/masuk",
    },
  }
);

// Terapkan middleware pada seluruh rute /dashboard dan sub-ruternya
export const config = {
  matcher: [
    "/dasbor",
    "/dasbor/:path*",
  ],
};
