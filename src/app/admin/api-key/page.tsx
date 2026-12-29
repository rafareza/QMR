'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type ApiKey = {
  id: number;
  prefix: string;
  nama_aplikasi: string;
  kedaluwarsa_pada: string | null;
  dicabut_pada: string | null;
  dibuat_pada: string;
};

export default function ApiKeyManagementPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const router = useRouter();

  useEffect(() => {
    fetch('/api/admin/api-key')
      .then((res) => res.json())
      .then((data) => setKeys(data.data));
  }, []);

  const revokeKey = async (id: number) => {
    if (!confirm('Cabut akses API key ini?')) return;
    const res = await fetch(`/api/admin/api-key/${id}`, { method: 'POST' });
    if (res.ok) {
      setKeys((prev) =>
        prev.map((k) =>
          k.id === id ? { ...k, dicabut_pada: new Date().toISOString() } : k
        )
      );
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Manajemen API Key</h1>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="px-4 py-3">Aplikasi</th>
              <th className="px-4 py-3">Prefix</th>
              <th className="px-4 py-3">Dibuat</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {keys.map((k) => {
              const status = k.dicabut_pada ? 'Dicabut' : 'Aktif';
              return (
                <tr key={k.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">{k.nama_aplikasi}</td>
                  <td className="px-4 py-3 font-mono">{k.prefix}</td>
                  <td className="px-4 py-3">{new Date(k.dibuat_pada).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${k.dicabut_pada ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!k.dicabut_pada && (
                      <button onClick={() => revokeKey(k.id)} className="text-red-600 hover:underline">Cabut</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
