
import "dotenv/config";

import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import {
  PrismaClient,
  RoleCode,
  BookingStatus,
  TicketStatus,
} from "@/lib/generated/prisma/client";

const adapter = new PrismaMariaDb({
  host: process.env.DATABASE_HOST!,
  port: Number(process.env.DATABASE_PORT),
  user: process.env.DATABASE_USER!,
  password: process.env.DATABASE_PASSWORD!,
  database: process.env.DATABASE_NAME!,

  connectionLimit: 5,
  connectTimeout: 10_000,
});

const prisma = new PrismaClient({
  adapter,
  transactionOptions: {
    maxWait: 10_000,
    timeout: 30_000,
  },
});

export {
  prisma,
  RoleCode as roleCode,
  BookingStatus as bookingStatus,
  TicketStatus as ticketStatus,
};
