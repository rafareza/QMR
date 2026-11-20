"use client";

import { useState } from 'react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const result = await response.json();
      
      if (response.ok) {
        window.location.href = '/dashboard';
      } else {
        setErrorMessage(result.error || 'Kata sandi salah');
      }
    } catch (error) {
      setErrorMessage('Terjadi kesalahan jaringan');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white p-4 sm:p-8">
      <div className="w-full max-w-md space-y-8">
        <div className="flex justify-center mb-6">
          <img 
            src="/qmr-logo.svg" 
            alt="QMR Logo" 
            className="w-20 h-20"
          />
        </div>

        <h1 className="text-3xl font-bold text-gray-800 mb-2">Masuk ke Portal QMR</h1>
        <p className="text-gray-600 mb-6">SOP Center</p>

        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <label className="block text-sm font-medium text-gray-700">
              Username
            </label>
            <input
              type="text"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Masukkan username"
            />
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-medium text-gray-700">
              Kata Sandi
            </label>
            <input
              type="password"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Masukkan kata sandi"
            />
          </div>

          <div className="space-y-6">
            <button
              type="submit"
              className="w-full rounded-md bg-gray-700 text-white px-6 py-3 text-sm font-medium hover:bg-gray-600 transition-colors"
              disabled={isLoading}
            >
              {isLoading ? 'Memproses...' : 'Masuk'}
            </button>
          </div>

          {errorMessage && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center">
              <span className="flex items-center">
                <span className="w-4 h-4 bg-red-500 rounded-full mr-2"></span>
                {errorMessage}
              </span>
            </div>
          )}
        </form>

        <div className="mt-8 text-center text-sm text-gray-500">
          <span className="font-medium">Akun dibuat oleh Super Admin.</span>
        </div>
      </div>
    </div>
  );
}