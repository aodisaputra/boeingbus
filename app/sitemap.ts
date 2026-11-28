import type { MetadataRoute } from "next";
import { prisma } from "@/prisma/prisma";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/jadwal`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  try {
    const schedules = await prisma.schedule.findMany({
      where: { isActive: true },
      select: { id: true, updatedAt: true },
      orderBy: { departureTime: "asc" },
      take: 500,
    });

    return [
      ...staticRoutes,
      ...schedules.map((schedule) => ({
        url: `${siteUrl}/jadwal/${schedule.id}`,
        lastModified: schedule.updatedAt,
        changeFrequency: "daily" as const,
        priority: 0.7,
      })),
    ];
  } catch {
    return staticRoutes;
  }
}
