"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";

export default function HomePage() {
  const { loading, data } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!data) {
      router.replace("/login");
    } else if (data.profile.must_change_password) {
      router.replace("/change-password");
    } else {
      router.replace("/dashboard");
    }
  }, [loading, data, router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
      {en.common.loading}
    </div>
  );
}
