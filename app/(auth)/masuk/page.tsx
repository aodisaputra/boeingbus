// next
import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

// custom components & auth options
import { LoginForm, Loading } from "@/components";
import { authOptions } from "@/lib/auth";

export default async function Login() {
  const session = await getServerSession(authOptions);

  if (session?.user?.id) {
    if (session.user.role === "STAFF") {
      redirect("/dasbor/verifikasi-tiket");
    }
    redirect("/dasbor");
  }

  return (
    <main className="h-screen max-h-screen w-full overflow-hidden bg-white">
      <Suspense fallback={<Loading />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}

