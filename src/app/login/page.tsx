"use client";

import { useState, useEffect } from 'react';
import { useToast } from "@/components/Toast";

interface CurrentUser {
  id: number;
  nama: string;
  username: string;
  peran: string;
}

export default function LoginPage() {
  const { toast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data?.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const result = await response.json();

      if (response.ok) {
        toast.success('Login berhasil! Mengalihkan...');
        if (result.user?.peran === 'super_admin' || result.user?.peran === 'admin_divisi') {
          window.location.href = '/admin';
        } else {
          window.location.href = '/dashboard';
        }
      } else {
        setErrorMessage(result.error || 'Kata sandi atau username salah');
        toast.error(result.error || 'Kata sandi atau username salah');
      }
    } catch {
      setErrorMessage('Terjadi kesalahan jaringan saat mencoba login');
      toast.error('Terjadi kesalahan jaringan');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 sm:p-8">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex flex-col items-center mb-6">
          <img
            src="/qmr-logo.svg"
            alt="QMR Logo"
            className="w-16 h-16 mb-3"
          />
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Portal QMR BP3IP</h1>
          <p className="text-sm text-slate-500 font-medium">Sistem Pengendalian Dokumen & SOP</p>
        </div>

        {currentUser && (
          <div className="mb-6 p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold">Sesi login aktif: <span className="font-mono text-blue-700">{currentUser.username}</span></p>
              <p className="text-slate-600 capitalize">Peran: {currentUser.peran.replace('_', ' ')}</p>
            </div>
            <a
              href={currentUser.peran === 'super_admin' || currentUser.peran === 'admin_divisi' ? '/admin' : '/dashboard'}
              className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors text-center"
            >
              Lanjut Masuk →
            </a>
          </div>
        )}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Username
            </label>
            <input
              type="text"
              name="username"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
              placeholder="Masukkan username Anda"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Kata Sandi
            </label>
            <input
              type="password"
              name="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 text-white py-2.5 text-sm font-semibold hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 transition-all disabled:opacity-50"
            disabled={isLoading}
          >
            {isLoading ? 'Memverifikasi...' : 'Masuk ke Portal'}
          </button>

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium flex items-center">
              <span className="w-2 h-2 bg-red-500 rounded-full mr-2 shrink-0"></span>
              {errorMessage}
            </div>
          )}
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-400">
          Akses terbatas. Akun dikelola oleh Super Admin BP3IP.
        </div>
      </div>
    </div>
  );
}
