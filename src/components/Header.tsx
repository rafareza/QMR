"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogoutButton } from "./LogoutButton";

interface CurrentUser {
  id: number;
  nama: string;
  username: string;
  peran: string;
}

export function Header() {
  const [user, setUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="container flex h-16 items-center px-4 mx-auto max-w-7xl">
        <div className="mr-8 flex">
          <Link className="flex items-center space-x-2" href="/dashboard">
            <span className="font-extrabold text-xl tracking-tight bg-slate-900 text-white px-2 py-0.5 rounded">
              QMR
            </span>
          </Link>
        </div>
        <nav className="flex items-center space-x-6 text-sm font-medium flex-1">
          <Link
            className="transition-colors hover:text-slate-900 text-slate-600"
            href="/dashboard"
          >
            Beranda
          </Link>
          {user && (user.peran === "super_admin" || user.peran === "admin_divisi") && (
            <Link
              className="text-blue-600 font-semibold hover:text-blue-800 transition-colors flex items-center space-x-1"
              href="/admin"
            >
              <span>Portal Admin</span>
              <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-bold">
                PRO
              </span>
            </Link>
          )}
        </nav>
        <div className="flex items-center space-x-4">
          {user ? (
            <div className="flex items-center space-x-3">
              <div className="text-right text-xs">
                <span className="font-semibold text-slate-900 block">{user.nama}</span>
                <span className="text-slate-500 capitalize">{user.peran.replace("_", " ")}</span>
              </div>
              <LogoutButton />
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors bg-slate-900 text-slate-50 hover:bg-slate-800 h-9 px-4 py-2"
            >
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
