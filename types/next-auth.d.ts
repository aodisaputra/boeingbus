import { DefaultSession } from "next-auth";
import { RoleCode } from "@/lib/generated/prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: RoleCode | string;
      fullName?: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    role: RoleCode | string;
    fullName?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: RoleCode | string;
    fullName?: string | null;
  }
}
