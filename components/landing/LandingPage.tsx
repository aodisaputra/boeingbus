"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Headphones,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  ExternalLink,
  Navigation,
} from "lucide-react";
import { toast } from "sonner";
import { useFetch } from "@/hooks/useFetch";
import { Footer, Navbar } from "@/components";
import { buildWhatsAppUrl } from "@/utils/whatsapp";
import { LANDING_CONTACTS, LANDING_FAQS, LANDING_WA_MESSAGES } from "@/data/landing";
import { dateKeyWITA, tomorrowWITA } from "@/lib/wita-date";
import { useMinBookingDate } from "@/hooks/useWitaDate";
import GallerySection from "./GallerySection";
import SectionGlow from "./SectionGlow";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Calendar as CalendarPicker } from "@/components/shadcn/calendar";
import { Label } from "@/components/shadcn/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover";
import SearchableSelect from "@/components/shadcn/searchable-select";

type City = { id: string; name: string };
type Schedule = {
  id: string;
  departureTime: string;
  arrivalTime: string;
  price: number;
  seat_available: number;
  departureCity: City;
  arrivalCity: City;
  bus: { name: string };
};

type ApiResponse<T> = { data: T; total: number };

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.5 },
};

const BOEING_WHATSAPP =
  buildWhatsAppUrl(
    LANDING_CONTACTS.boeingbus.whatsapp,
    LANDING_WA_MESSAGES.boeingbus.general
  ) || "#";
const MAHARITAS_WHATSAPP =
  buildWhatsAppUrl(
    LANDING_CONTACTS.maharitas.whatsapp,
    LANDING_WA_MESSAGES.maharitas.general
  ) || "#";
const CTA_MOTION = {
  whileHover: { y: -2, scale: 1.02 },
  whileTap: { scale: 0.97 },
  transition: { type: "spring" as const, stiffness: 420, damping: 24 },
};

export default function LandingPage() {
  const router = useRouter();
  const [fromCity, setFromCity] = useState("");
  const [toCity, setToCity] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [dateOpen, setDateOpen] = useState(false);
  const minDate = useMinBookingDate();

  const { data: cityRes, loading: loadingCities } =
    useFetch<ApiResponse<City[]>>("/api/cities");
  const { data: scheduleRes } = useFetch<ApiResponse<Schedule[]>>(
    "/api/schedules",
    { limit: 100 }
  );
  const cities = cityRes?.data ?? [];
  const schedules = scheduleRes?.data ?? [];

  const primaryWhatsAppUrl = BOEING_WHATSAPP;

  const popularRoutes = useMemo(() => {
    const map = new Map<
      string,
      { from: City; to: City; minPrice: number; departures: number }
    >();

    for (const schedule of schedules) {
      if (!schedule.departureCity?.id || !schedule.arrivalCity?.id) continue;
      const key = `${schedule.departureCity.id}-${schedule.arrivalCity.id}`;
      const existing = map.get(key);
      if (existing) {
        existing.minPrice = Math.min(existing.minPrice, schedule.price);
        existing.departures += 1;
      } else {
        map.set(key, {
          from: schedule.departureCity,
          to: schedule.arrivalCity,
          minPrice: schedule.price,
          departures: 1,
        });
      }
    }

    return Array.from(map.values())
      .sort((a, b) => b.departures - a.departures)
      .slice(0, 4);
  }, [schedules]);

  function handleSearch(event?: React.FormEvent) {
    event?.preventDefault();

    if (!fromCity || !toCity) {
      toast.error("Pilih kota asal dan kota tujuan terlebih dahulu.");
      return;
    }

    if (fromCity === toCity) {
      toast.error("Kota asal dan tujuan tidak boleh sama.");
      return;
    }

    if (departureDate && departureDate < tomorrowWITA()) {
      toast.error(
        "Pemesanan untuk hari ini sudah ditutup. Silakan pilih tanggal mulai besok."
      );
      return;
    }

    const params = new URLSearchParams({ from: fromCity, to: toCity });
    if (departureDate) params.set("date", departureDate);
    router.push(`/jadwal?${params.toString()}`);
  }

  function resetSearch() {
    setFromCity("");
    setToCity("");
    setDepartureDate("");
    setDateOpen(false);
  }

  const bookingSteps = [
    {
      icon: Search,
      title: "Cari Jadwal",
      text: "Pilih kota asal, tujuan, dan tanggal. Lihat jadwal yang paling tepat dengan tujuan.",
    },
    {
      icon: Users,
      title: "Isi Data",
      text: "Pilih kursi, lengkapi nama dan kontak penumpang. Bisa untuk satu orang atau rombongan.",
    },
    {
      icon: CreditCard,
      title: "Pilih Metode Pembayaran",
      text: "Pilih metode pembayaran yang tersedia.",
    },
    {
      icon: Ticket,
      title: "Simpan Tiket",
      text: "Tiket diterbitkan setelah pembayaran berhasil. Simpan agar mudah dibuka.",
    },
    {
      icon: UserCheck,
      title: "Tunjukkan ke Kernet",
      text: "Sebelum berangkat, tunjukkan tiket kepada Kernet.",
    },
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-gray-900">
      <Navbar />

      <main className="min-h-screen">
        {/* HERO */}
        <section
          id="beranda"
          className="relative isolate overflow-hidden border-y border-gray-200 bg-gradient-to-b from-green-50/60 via-white to-white"
        >
          <SectionGlow variant="mixed" />

          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-3 py-10 sm:px-4 sm:py-14 md:px-6 lg:grid-cols-2 lg:py-20">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="relative z-10"
            >
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-green-200 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-green-800 shadow-sm backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" />
                Tiket bus antarkota yang lebih jelas dan tenang
              </div>

              <h1 className="max-w-2xl text-3xl font-semibold leading-[1.1] tracking-tight text-black min-[380px]:text-4xl sm:text-5xl lg:text-6xl">
                Pesan tiket bus antarkota{" "}
                <span className="bg-gradient-to-tr from-green-600 to-green-900 bg-clip-text text-transparent">
                  tanpa ribet.
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-relaxed text-gray-600 sm:text-base">
                BoeingBus membantu Anda mencari jadwal, mengisi data, dan menerima
                tiket dalam satu alur. Tiket yang sudah terbit cukup ditunjukkan
                kepada Kernet saat keberangkatan.
              </p>

              {/* TITIK KUMPUL - DI ATAS TOMBOL */}
              <div className="mt-6 border-y border-gray-200 py-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-green-700" />

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-gray-500">
                      Titik Kumpul Keberangkatan
                    </p>

                    <h3 className="mt-1 text-sm font-semibold text-gray-900 sm:text-base">
                      Terminal Bus Batu Ampar
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      -1.219700, 116.856665
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <a
                        href="https://www.google.com/maps/search/?api=1&query=-1.219700%2C116.856665"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-green-300 hover:bg-green-50"
                      >
                        <MapPin className="h-3.5 w-3.5 bg-white text-green-700" />
                        Lihat Lokasi
                        <ExternalLink className="h-3 w-3" />
                      </a>

                      <a
                        href="https://www.google.com/maps/dir/?api=1&destination=-1.219700%2C116.856665"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-green-700 transition hover:text-green-900"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Petunjuk Arah
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
              {/* END TITIK KUMPUL */}

              {/* TOMBOL CTA */}
              <div className="mt-5 flex flex-col gap-2 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:items-center min-[420px]:gap-3">
                <motion.a
                  {...CTA_MOTION}
                  href="#cari-jadwal"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-gray-800 min-[420px]:w-auto"
                >
                  <Search className="h-4 w-4" />
                  Cari Jadwal
                </motion.a>

                <motion.a
                  {...CTA_MOTION}
                  href={primaryWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-800 transition hover:border-green-300 hover:bg-green-50 min-[420px]:w-auto"
                >
                  <Headphones className="h-4 w-4 text-green-700" />
                  Tanya Operator
                </motion.a>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="relative"
            >
              <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-green-600/15 via-transparent to-red-400/10 blur-2xl" />

              <div className="relative overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl shadow-green-900/10">
                <Image
                  src="/assets/images/bb_unit.jpeg"
                  alt="Armada E-Boeing BoeingBus berwarna hijau"
                  width={1280}
                  height={960}
                  priority
                  className="h-[240px] w-full object-cover min-[380px]:h-[300px] sm:h-[380px] lg:h-[460px]"
                />

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent p-5 text-white">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70">
                    Armada BoeingBus
                  </p>
                  <p className="mt-1 text-lg font-semibold">E-Boeing</p>
                  <p className="text-xs text-white/80">
                    Nyaman untuk perjalanan antarkota bersama keluarga.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SEARCH */}
        <section id="cari-jadwal" className="relative z-20 mx-auto -mt-12 max-w-6xl px-3 sm:px-4 md:px-6">
          <motion.form
            {...fadeUp}
            onSubmit={handleSearch}
            className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="relative grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1fr_0.9fr_auto]">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                  <MapPin className="h-3.5 w-3.5 text-green-700" />
                  Kota Asal
                </Label>
                <SearchableSelect
                  value={fromCity}
                  options={cities.map((city) => ({ value: city.id, label: city.name }))}
                  onChange={setFromCity}
                  placeholder="Pilih kota asal"
                  searchPlaceholder="Cari kota asal..."
                  disabled={loadingCities}
                  loading={loadingCities}
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                  <Route className="h-3.5 w-3.5 text-green-700" />
                  Kota Tujuan
                </Label>
                <SearchableSelect
                  value={toCity}
                  options={cities.map((city) => ({ value: city.id, label: city.name }))}
                  onChange={setToCity}
                  placeholder="Pilih kota tujuan"
                  searchPlaceholder="Cari kota tujuan..."
                  disabled={loadingCities}
                  loading={loadingCities}
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                  <Calendar className="h-3.5 w-3.5 text-green-700" />
                  Tanggal
                </Label>
                <Popover open={dateOpen} onOpenChange={setDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 w-full justify-start rounded-xl px-3.5 font-normal"
                    >
                      <Calendar className="h-4 w-4 text-green-700" />
                      {departureDate
                        ? new Date(`${departureDate}T12:00:00+08:00`).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "Pilih tanggal"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-2" align="start">
                    <CalendarPicker
                      mode="single"
                      selected={departureDate ? new Date(`${departureDate}T12:00:00+08:00`) : undefined}
                      onSelect={(date) => {
                        setDepartureDate(date ? dateKeyWITA(date) : "")
                        setDateOpen(false)
                      }}
                      disabled={minDate ? { before: minDate } : undefined}
                    />
                    {departureDate && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2 w-full"
                        onClick={() => {
                          setDepartureDate("")
                          setDateOpen(false)
                        }}
                      >
                        Hapus tanggal
                      </Button>
                    )}
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex items-end gap-2">
                <Button type="submit" className="h-11 flex-1 px-5 text-sm">
                  <Search className="h-4 w-4" />
                  Cari Bus
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={resetSearch}
                  className="h-11 w-11"
                  aria-label="Reset pencarian"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                <ArrowRightLeft className="h-3.5 w-3.5 text-green-700" />
                Pilih rute, cek jadwal, lalu lanjutkan ke data penumpang.
              </span>
              <span>Waktu keberangkatan menggunakan WITA.</span>
              <span>
                Pemesanan ditutup pada hari keberangkatan (00.00 WITA).
              </span>
            </div>
          </motion.form>
        </section>

        {/* POPULAR ROUTES */}
        {popularRoutes.length > 0 && (
          <section className="relative mx-auto max-w-6xl overflow-hidden px-3 py-10 sm:px-4 sm:py-12 md:px-6">
            <motion.div {...fadeUp} className="relative mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-700">
                  Jadwal
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-black">
                  Rute yang sedang aktif
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Data diambil langsung dari jadwal yang tersedia di sistem.
                </p>
              </div>
              <Link
                href="/jadwal"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700 hover:text-green-800"
              >
                Lihat semua jadwal
                <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>

            <div className="relative grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
              {popularRoutes.map((route) => (
                <motion.div key={`${route.from.id}-${route.to.id}`} {...fadeUp}>
                  <Link
                    href={`/jadwal?from=${route.from.id}&to=${route.to.id}`}
                    className="group block min-w-0 rounded-2xl border border-gray-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-green-300 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-gray-900 sm:text-sm">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-green-700" />
                        <span className="truncate">{route.from.name}</span>
                      </div>
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 text-gray-300 group-hover:text-green-600" />
                    </div>
                    <p className="mt-1 truncate pl-5 text-xs text-gray-600 sm:text-sm">{route.to.name}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-gray-100 pt-2.5 text-[10px] sm:text-[11px]">
                      <span className="text-gray-500">{route.departures} jadwal</span>
                      <span className="font-semibold text-green-700">
                        Mulai Rp {route.minPrice.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* ABOUT & CONTACT BOEINGBUS */}
        <section id="tentang" className="relative overflow-hidden border-y border-gray-100 bg-black py-16 text-white">
          <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-8 px-3 sm:px-4 md:px-6 lg:grid-cols-2 lg:items-center">
            <motion.div {...fadeUp}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-400">
                Tentang BoeingBus
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">
                PT. Boeing Transport Nusantara
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-gray-300">
                BoeingBus melayani perjalanan bus antarkota dengan alur pemesanan
                yang jelas dan bantuan operator saat Anda membutuhkannya. Tiket
                diterbitkan setelah pemesanan dikonfirmasi dan siap ditunjukkan
                kepada Kernet sebelum berangkat.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <motion.a
                  {...CTA_MOTION}
                  href={primaryWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp BoeingBus
                </motion.a>
                <motion.a
                  {...CTA_MOTION}
                  href={LANDING_CONTACTS.boeingbus.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <Instagram className="h-4 w-4" />
                  Instagram
                </motion.a>
              </div>
            </motion.div>

            <motion.div id="kontak" {...fadeUp} className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-green-900/20 p-6 backdrop-blur">
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
                  <p className="text-gray-300">
                    10 Jl. Soekarno Hatta, Gn. Samarinda, Kec. Balikpapan Utara,
                    Kota Balikpapan, Kalimantan Timur
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
                  <div>
                    <p className="font-medium text-white">Kontak Operator</p>
                    <p className="mt-1 text-gray-400">
                      {LANDING_CONTACTS.boeingbus.whatsapp}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Ticket className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
                  <p className="text-gray-300">
                    Tiket diterbitkan setelah pemesanan dikonfirmasi. Jika tiket
                    belum diterima, silahkan hubungi operator.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* GALLERY */}
        <section id="galeri" className="relative overflow-hidden border-b border-gray-100 bg-gray-50/50">
          <div className="relative">
            <GallerySection />
          </div>
        </section>

        {/* DUTA MAHARITAS */}
        <section id="maharitas" className="relative overflow-hidden border-y border-white/10 bg-black py-16 text-white">
          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-3 sm:px-4 md:px-6 lg:grid-cols-2 lg:gap-12">
            <motion.div {...fadeUp}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-red-400">
                Sewa Bus & Rombongan
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">
                Duta Maharitas siap menemani perjalanan bersama.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-gray-300">
                Duta Maharitas adalah mitra armada BoeingBus untuk kebutuhan sewa bus,
                perjalanan keluarga, komunitas, perusahaan, dan acara. Konsultasikan
                jumlah penumpang, rute, dan jadwal agar tim dapat menyiapkan pilihan
                yang paling sesuai.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {["Sewa Rombongan", "Antarkota", "Konsultasi Armada"].map((item) => (
                  <Badge key={item} variant="outline" className="border-white/15 bg-white/[0.06] text-gray-200">
                    {item}
                  </Badge>
                ))}
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <motion.a
                  {...CTA_MOTION}
                  href={MAHARITAS_WHATSAPP}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Duta Maharitas
                </motion.a>
                <motion.a
                  {...CTA_MOTION}
                  href={LANDING_CONTACTS.maharitas.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <Instagram className="h-4 w-4" />
                  Instagram
                </motion.a>
              </div>
            </motion.div>

            <motion.div {...fadeUp} className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] shadow-2xl">
              <div className="relative h-80 overflow-hidden sm:h-[430px]">
                <Image
                  src="/assets/images/mhb_unit.jpeg"
                  alt="Armada Duta Maharitas berwarna merah"
                  width={724}
                  height={1024}
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute left-4 top-4 rounded-full bg-red-600 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                  Duta Maharitas
                </span>
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70">
                    Armada Mitra
                  </p>
                  <p className="mt-1 text-xl font-semibold">Duta Maharitas</p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* HOW TO BOOK */}
        <section id="cara-pesan" className="relative overflow-hidden border-y border-gray-100 bg-gray-50/60 py-16">
          <div className="relative mx-auto max-w-6xl px-3 sm:px-4 md:px-6">
            <motion.div {...fadeUp} className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-700">
                Cara Pesan
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-black sm:text-4xl">
                Lima langkah, tiket siap dibawa berangkat.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-gray-600">
                Alurnya dibuat sederhana agar Anda tetap tenang, baik saat memesan
                sendiri maupun dibantu operator.
              </p>
            </motion.div>

            <div className="mt-8 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-5">
              {bookingSteps.map((step, index) => (
                <motion.div
                  key={step.title}
                  {...fadeUp}
                  className={`relative rounded-2xl border border-gray-200 bg-white p-4 shadow-sm ${
                    index === bookingSteps.length - 1 ? "min-[420px]:col-span-2 lg:col-span-1" : ""
                  }`}
                >
                  <span className="absolute right-4 top-4 font-mono text-2xl font-bold text-gray-200">
                    0{index + 1}
                  </span>
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-green-700 text-white shadow-sm">
                    <step.icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-xs font-semibold text-gray-900 sm:text-sm">{step.title}</h3>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500 sm:text-xs">{step.text}</p>
                </motion.div>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-xs text-green-900">
              <span className="font-semibold">Catatan penting:</span> pemesanan
              ditutup pada hari keberangkatan, jadi pesan paling lambat H-1
              pukul 23.59 WITA. Tiket diterbitkan setelah pemesanan dikonfirmasi
              dan ditunjukkan kepada Kernet.
            </div>
          </div>
        </section>

        {/* WHY */}
        <section className="relative mx-auto max-w-6xl overflow-hidden px-4 py-16 md:px-6">
          <div className="relative grid grid-cols-1 gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <motion.div {...fadeUp}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-700">
                Kenapa BoeingBus
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-black sm:text-4xl">
                Perjalanan yang lebih tenang dari awal hingga sampai tujuan.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-gray-600">
                Kami menjaga alur pemesanan tetap jelas: cari jadwal, isi data,
                simpan tiket, lalu tunjukkan tiket ke Kernet. Jika ada
                yang belum jelas, operator siap membantu.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <motion.a
                  {...CTA_MOTION}
                  href="#cari-jadwal"
                  className="inline-flex items-center gap-2 rounded-xl bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
                >
                  Pesan Tiket
                  <ArrowRight className="h-4 w-4" />
                </motion.a>
                <motion.a
                  {...CTA_MOTION}
                  href={primaryWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-800 transition hover:bg-gray-50"
                >
                  Tanya Operator
                </motion.a>
              </div>
            </motion.div>

            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
              {[
                { icon: ShieldCheck, title: "Aman", text: "Data pemesanan diproses melalui sistem yang terlindungi." },
                { icon: Clock, title: "Jelas", text: "Status pemesanan dan batas waktu ditampilkan transparan." },
                { icon: CheckCircle2, title: "Terarah", text: "Panduan pemesanan dan tiket tersedia di setiap langkah." },
                { icon: Headphones, title: "Terbantu", text: "Operator siap membantu sebelum Anda berangkat." },
              ].map((item) => (
                <motion.div
                  key={item.title}
                  {...fadeUp}
                  className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
                >
                  <item.icon className="h-4 w-4 text-green-700" />
                  <p className="mt-2 text-xs font-semibold text-gray-900 sm:text-sm">{item.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-gray-500 sm:text-xs">{item.text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="relative overflow-hidden border-y border-gray-100 bg-gray-50/60 py-12 sm:py-16">
          <div className="relative mx-auto max-w-4xl px-3 sm:px-4 md:px-6">
            <motion.div {...fadeUp} className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-700">
                FAQ
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-black sm:text-3xl">
                Pertanyaan yang sering diajukan
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Informasi singkat sebelum Anda memesan tiket BoeingBus.
              </p>
            </motion.div>

            <div className="mt-8 space-y-3">
              {LANDING_FAQS.map((faq) => (
                <motion.details
                  key={faq.q}
                  {...fadeUp}
                  className="group rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-gray-800">
                    {faq.q}
                    <span className="text-gray-400 transition group-open:rotate-180">
                      <ArrowRight className="h-4 w-4 rotate-90" />
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-gray-500">{faq.a}</p>
                </motion.details>
              ))}
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="mx-auto max-w-6xl px-3 pb-16 pt-12 sm:px-4 sm:pb-20 sm:pt-16 md:px-6">
          <motion.div
            {...fadeUp}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-tr from-green-700 via-green-800 to-green-950 px-4 py-8 text-white shadow-xl sm:px-6 sm:py-10 md:px-10"
          >
            <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
            <div className="absolute -bottom-14 left-10 h-44 w-44 rounded-full bg-emerald-300/20 blur-3xl" />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-200">
                  Siap Berangkat?
                </p>
                <h2 className="mt-2 max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl">
                  Temukan jadwal dan amankan kursi Anda.
                </h2>
                <p className="mt-2 max-w-lg text-sm text-green-100/80">
                  Pesan langsung dari website atau hubungi operator jika membutuhkan
                  bantuan. Tiket Anda siap setelah pemesanan dikonfirmasi.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <motion.a
                  {...CTA_MOTION}
                  href="#cari-jadwal"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-green-900 transition hover:bg-green-50"
                >
                  Cari Jadwal
                  <ArrowRight className="h-4 w-4" />
                </motion.a>
                <motion.a
                  {...CTA_MOTION}
                  href={primaryWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  WhatsApp
                </motion.a>
              </div>
            </div>
          </motion.div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
