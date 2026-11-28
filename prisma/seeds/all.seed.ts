import { prisma, roleCode } from "@/prisma/prisma"
import bcrypt from "bcrypt"

// ----------------- Roles -----------------
async function seedRoles() {
  await prisma.role.createMany({
    data: [
      { name: "Administrator", code: roleCode.ADM },
      { name: "Operator", code: roleCode.OPT },
      { name: "Staff", code: roleCode.STAFF },
    ],
    skipDuplicates: true,
  })
}

// ----------------- Users -----------------
async function seedUsers() {
  const adminRole = await prisma.role.findUnique({ where: { code: roleCode.ADM } })
  const operatorRole = await prisma.role.findUnique({ where: { code: roleCode.OPT } })
  const staffRole = await prisma.role.findUnique({ where: { code: roleCode.STAFF } })

  if (!adminRole || !operatorRole || !staffRole) throw new Error("Roles not found. Run role seed first.")

  const passwordHash = await bcrypt.hash("123456", 10)

  await prisma.user.createMany({
    data: [
      {
        name: "admin",
        fullName: "Aodi",
        email: "aodirizky05@gmail.com",
        phoneNumber: "082100000001",
        password: passwordHash,
        roleId: adminRole.id,
      },
      {
        name: "operator",
        fullName: "Angel",
        email: "operator@boeingbus.com",
        phoneNumber: "082100000002",
        password: passwordHash,
        roleId: operatorRole.id,
      },
      {
        name: "staff",
        fullName: "Nurul",
        email: "staff@boeingbus.com",
        phoneNumber: "082100000003",
        password: passwordHash,
        roleId: staffRole.id,
      },
    ],
    skipDuplicates: true,
  })
}

// ----------------- Facilities -----------------
async function seedFacilities() {
  const facilities = ["AC", "Charging Port", "Speaker", "TV", "Overhead Storage Bin"]

  await prisma.facility.createMany({
    data: facilities.map((name) => ({ name })),
    skipDuplicates: true,
  })
}

// ----------------- Buses -----------------
async function seedBuses() {
  const ac = await prisma.facility.findUnique({ where: { name: "AC" } })
  const wifi = await prisma.facility.findUnique({ where: { name: "TV" } })
  const toilet = await prisma.facility.findUnique({ where: { name: "Charging Port" } })

  if (!ac || !wifi || !toilet) throw new Error("Facilities not found.")

  const bus1 = await prisma.bus.upsert({
    where: { name: "Boeing A4015" },
    update: {},
    create: {
      name: "Boeing A4015",
      seat_capacity: 40,
    },
  })

  const bus2 = await prisma.bus.upsert({
    where: { name: "Boeing A2B45" },
    update: {},
    create: {
      name: "Boeing A2B45",
      seat_capacity: 32,
    },
  })

  const busFacilities = [
    { busId: bus1.id, facilityId: ac.id },
    { busId: bus1.id, facilityId: wifi.id },
    { busId: bus1.id, facilityId: toilet.id },
    { busId: bus2.id, facilityId: ac.id },
    { busId: bus2.id, facilityId: wifi.id },
  ]

  await prisma.busFacility.createMany({ data: busFacilities, skipDuplicates: true })
}

// ----------------- Cities -----------------
async function seedCities() {
  const cities = ["Balikpapan", "Samarinda", "IKN", "Banjarmasin"]

  await prisma.city.createMany({ data: cities.map((name) => ({ name })), skipDuplicates: true })
}

// ----------------- Schedule Discounts -----------------
async function seedScheduleWeekdayDiscounts() {
  await prisma.scheduleWeekdayDiscount.createMany({
    data: [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => ({
      dayOfWeek,
      percent: 0,
    })),
    skipDuplicates: true,
  })
}

// ----------------- Runner -----------------
export async function runSeeds() {
  await seedRoles()
  await seedUsers()
  await seedFacilities()
  await seedBuses()
  await seedCities()
  await seedScheduleWeekdayDiscounts()

  console.log("✅ All seeds completed!")
}