"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SellerDashboard() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/my-profile");
  }, [router]);

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 text-slate-600">
      Seller business dashboard open ho raha hai...
    </main>
  );
}
