export const SIDEBAR_ITEMS = [
  {
    label: "Dasbor",
    roles: ["ADM", "OPT"],
    children: [
      {
        label: "Dasbor",
        path: "/dasbor",
        roles: ["ADM", "OPT"]
      },
    ]
  },
  {
    label: "Data Induk",
    roles: ["ADM", "OPT"],
    children: [
      {
        label: "Pengguna",
        path: "/dasbor/pengguna",
        roles: ["ADM"]
      },
      {
        label: "Peran",
        path: "/dasbor/peran",
        roles: ["ADM"]
      },
      {
        label: "Bus",
        path: "/dasbor/bus",
        roles: ["ADM", "OPT"]
      },
      {
        label: "Jadwal",
        path: "/dasbor/jadwal",
        roles: ["ADM", "OPT"]
      },
      {
        label: "Fasilitas",
        path: "/dasbor/fasilitas",
        roles: ["ADM", "OPT"]
      },
      {
        label: "Kota",
        path: "/dasbor/kota",
        roles: ["ADM", "OPT"]
      },
    ]
  },
  {
    label: "Operasional",
    roles: ["ADM", "OPT"],
    children: [
      {
        label: "Pemesanan",
        path: "/dasbor/pemesanan",
        roles: ["ADM", "OPT"]
      },
    ]
  },
  {
    label: "Log",
    roles: ["ADM", "OPT"],
    children: [
      {
        label: "Log Aktivitas",
        path: "/dasbor/log-aktivitas",
        roles: ["ADM", "OPT"]
      },
    ]
  },
  {
    label: "Operasional",
    roles: ["STAFF"],
    children: [
      {
        label: "Verifikasi Tiket",
        path: "/dasbor/verifikasi-tiket",
        roles: ["STAFF"]
      },
    ]
  },
];
