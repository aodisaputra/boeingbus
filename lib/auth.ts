/**
 * lib/auth.ts
 * ─────────────────────────────────────────────
 * NextAuth configuration for BoeingBus.
 *
 * Login flow with optional TOTP 2FA:
 *
 *  Phase 1  →  username + password only
 *               • Credentials valid  + 2FA disabled  → session created ✅
 *               • Credentials valid  + 2FA enabled   → returns error "TOTP_REQUIRED"
 *               • Credentials invalid               → returns null (401)
 *
 *  Phase 2  →  username + password + totpToken
 *               • All valid + TOTP correct            → session created ✅
 *               • TOTP wrong / replayed               → returns null (401)
 *
 * The LoginForm drives two separate signIn() calls matching these phases.
 */

import bcrypt from "bcrypt";
import { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/prisma/prisma";
import { verifyTotpToken } from "@/lib/totp"
import { decryptTotpSecret } from "@/lib/totp-crypto";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { logActivity } from "@/lib/activity-log";

export const authOptions: AuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/masuk",
  },
  providers: [
    CredentialsProvider({
      // Declare all possible fields (NextAuth requires this)
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
        totpToken: { label: "OTP Code", type: "text" },
        turnstileToken: { label: "Captcha Token", type: "text" },
      },

      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null;

        // ── Step 0: Verify Cloudflare Turnstile captcha ───────────────────
        const captcha = await verifyTurnstileToken(credentials.turnstileToken);
        if (!captcha.success) {
          throw new Error(
            credentials.turnstileToken ? "TURNSTILE_INVALID" : "TURNSTILE_REQUIRED"
          );
        }

        // ── Step 1: Fetch user & verify password ──────────────────────────
        const user = await prisma.user.findUnique({
          where: { name: credentials.username },
          include: { role: true },
        });

        if (!user) return null;

        const passwordValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!passwordValid) return null;

        if (
          !user.isVerified ||
          !user.totpEnabled ||
          !user.totpSecret
        ) {
          throw new Error("TOTP_SETUP_REQUIRED");
        }

        // ── Step 2: TOTP check ─────────────────────────────────────────────
        const providedToken = credentials.totpToken?.trim();

        if (!providedToken) {
          throw new Error("TOTP_REQUIRED");
        }

        const totpValid = verifyTotpToken(
          decryptTotpSecret(user.totpSecret),
          providedToken,
          user.id
        );

        if (!totpValid) {
          throw new Error("TOTP_INVALID");
        }

        // ── All checks passed → build session payload ──────────────────────
        return {
          id: user.id,
          name: user.name,
          fullName: user.fullName ?? user.name,
          role: user.role.code,
          mustChangePassword: user.mustChangePassword,
        } as any;
      },
    }),
  ],

  events: {
    async signIn({ user }) {
      await logActivity({
        userId: user.id,
        action: "LOGIN",
        description: `${user.name} berhasil login.`,
      });
    },
    async signOut({ token }) {
      await logActivity({
        userId: String(token?.id || ""),
        action: "LOGOUT",
        description: `${token?.name || "Pengguna"} logout.`,
      });
    },
  },

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.fullName = user.fullName;
        token.role = user.role;
      }
      if (trigger === "update" && session) {
        if (session.name) token.name = session.name;
        if (session.fullName) token.fullName = session.fullName;
      }

      if (!user && token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: String(token.id) },
          select: {
            isVerified: true,
            totpEnabled: true,
          },
        });

        if (
          !dbUser ||
          !dbUser.isVerified ||
          !dbUser.totpEnabled
        ) {
          return {
            ...token,
            id: undefined,
            name: undefined,
            fullName: undefined,
            role: undefined,
          } as any;
        }
      }

      return token;
    },
    session({ session, token }) {
      if (token) {
        if (token.id) session.user.id = token.id;
        if (token.name) session.user.name = token.name;
        if (token.fullName) session.user.fullName = token.fullName;
        if (token.role) session.user.role = token.role;
      }
      return session;
    },
  },
};