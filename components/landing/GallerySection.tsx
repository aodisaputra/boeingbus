"use client"

import Image from "next/image"
import { useState } from "react"
import { motion } from "motion/react"
import { Camera, LoaderCircle, Maximize2 } from "lucide-react"
import { LANDING_GALLERY, type GalleryBrand, type GalleryItem } from "@/data/landing"
import { Badge } from "@/components/shadcn/badge"
import { Card, CardContent } from "@/components/shadcn/card"
import Dialog from "@/components/custom/Dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs"

const BRANDS: { id: GalleryBrand; label: string; description: string }[] = [
  {
    id: "boeingbus",
    label: "BoeingBus",
    description: "Fasilitas armada untuk perjalanan tiket antarkota.",
  },
  {
    id: "maharitas",
    label: "Duta Maharitas",
    description: "Armada mitra untuk sewa bus dan perjalanan rombongan.",
  },
]

function GalleryGrid({
  brand,
  onPreview,
}: {
  brand: GalleryBrand
  onPreview: (item: GalleryItem) => void
}) {
  const items = LANDING_GALLERY.filter((item) => item.brand === brand)

  return (
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => (
        <motion.div
          key={item.src}
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35, delay: index * 0.04 }}
        >
          <Card
            role="button"
            tabIndex={0}
            onClick={() => onPreview(item)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onPreview(item)
              }
            }}
            className="group cursor-zoom-in overflow-hidden border-gray-200 bg-white transition hover:-translate-y-0.5 hover:border-green-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
          >
            <div className="relative aspect-[4/5] overflow-hidden bg-gray-100">
              <Image
                src={item.src}
                alt={item.alt}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              <div className="absolute left-3 top-3">
                <Badge variant={brand === "maharitas" ? "partner" : "default"}>
                  {brand === "maharitas" ? "Duta Maharitas" : "BoeingBus"}
                </Badge>
              </div>
              <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-700 opacity-0 shadow-sm transition group-hover:opacity-100">
                <Maximize2 className="h-3.5 w-3.5" />
              </span>
            </div>
            <CardContent className="p-3">
              <h3 className="line-clamp-1 text-xs font-semibold text-gray-900">{item.title}</h3>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-gray-500">
                {item.description}
              </p>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  )
}

export default function GallerySection() {
  const [active, setActive] = useState<GalleryItem | null>(null)
  const [imageLoading, setImageLoading] = useState(true)
  const [imageError, setImageError] = useState(false)

  function openPreview(item: GalleryItem) {
    setImageLoading(true)
    setImageError(false)
    setActive(item)
  }

  return (
    <div className="relative mx-auto max-w-6xl px-3 py-12 sm:px-4 sm:py-16 md:px-6">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-3 py-1.5 text-[11px] font-semibold text-green-800">
            <Camera className="h-3.5 w-3.5" />
            Galeri
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-black sm:text-4xl">
            Lihat armada dan fasilitasnya sebelum berangkat.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-gray-600">
            Kenali kenyamanan BoeingBus dan Duta Maharitas lewat foto fasilitas asli.
          </p>
        </div>
      </div>

      <Tabs defaultValue="boeingbus">
        <TabsList>
          {BRANDS.map((brand) => (
            <TabsTrigger key={brand.id} value={brand.id}>
              {brand.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {BRANDS.map((brand) => (
          <TabsContent key={brand.id} value={brand.id} className="mt-5">
            <p className="mb-4 text-xs text-gray-500">{brand.description}</p>
            <GalleryGrid brand={brand.id} onPreview={openPreview} />
          </TabsContent>
        ))}
      </Tabs>

      <Dialog
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.title || "Galeri"}
        subtitle={active?.description}
        maxWidth="3xl"
        bodyClassName="p-0"
      >
        {active && (
          <div>
            <div className="relative flex min-h-[240px] items-center justify-center bg-gray-50 p-3">
                <Image
                  src={active.src}
                  alt={active.alt}
                  width={1200}
                  height={1600}
                  onLoad={() => setImageLoading(false)}
                  onError={() => {
                    setImageLoading(false)
                    setImageError(true)
                  }}
                  className={`mx-auto max-h-[72vh] w-auto rounded-xl object-contain transition-opacity duration-300 ${
                    imageLoading ? "opacity-0" : "opacity-100"
                  }`}
                />
                {imageLoading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-gray-50 text-xs font-medium text-gray-500">
                    <LoaderCircle className="h-6 w-6 animate-spin text-green-700" />
                    Memuat gambar...
                  </div>
                )}
                {imageError && (
                  <p className="absolute inset-0 flex items-center justify-center rounded-xl bg-red-50 px-4 text-center text-xs font-medium text-red-700">
                    Gambar gagal dimuat. Silakan coba lagi.
                  </p>
                )}
              </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
