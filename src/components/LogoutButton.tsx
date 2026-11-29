"use client";

import { useState } from "react";
import { useToast } from "@/components/Toast";

interface LogoutButtonProps {
  className?: string;
}

export function LogoutButton({ className }: LogoutButtonProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      toast.info("Berhasil keluar dari sistem");
    } catch (err) {
      console.error("Gagal logout:", err);
      toast.error("Gagal keluar dari sistem");
    } finally {
      // Kembali ke halaman login dan refresh seluruh sesi
      setTimeout(() => {
        window.location.href = "/login";
      }, 800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoading}
      className={
        className ||
        "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors shadow-xs disabled:opacity-50"
      }
    >
      {isLoading ? "Keluar..." : "Keluar"}
    </button>
  );
}

