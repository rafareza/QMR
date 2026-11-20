export function Hero() {
  return (
    <section className="container px-4 py-24 mx-auto max-w-7xl">
      <div className="flex flex-col items-start space-y-8 max-w-3xl">
        <div className="space-y-4">
          <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
            Sistem Pengendalian Dokumen & SOP
          </h1>
          <p className="text-xl text-slate-600 leading-relaxed">
            Akses dan kelola seluruh Standard Operating Procedure organisasi dalam satu portal terpusat. Terkelompok per divisi, terkendali, dan tersinkronisasi.
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          <a
            href="/divisi"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 bg-slate-900 text-slate-50 hover:bg-slate-900/90 h-11 px-8"
          >
            Lihat Daftar Divisi
          </a>
          <a
            href="/sop"
            className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 border border-slate-200 bg-white hover:bg-slate-100 h-11 px-8"
          >
            Cari SOP
          </a>
        </div>
        <div className="pt-8 grid grid-cols-3 gap-8 w-full">
          <div className="space-y-2">
            <div className="text-4xl font-bold">148</div>
            <div className="text-sm text-slate-600">Dokumen SOP Aktif</div>
          </div>
          <div className="space-y-2">
            <div className="text-4xl font-bold">8</div>
            <div className="text-sm text-slate-600">Divisi Terdaftar</div>
          </div>
          <div className="space-y-2">
            <div className="text-4xl font-bold">99.4%</div>
            <div className="text-sm text-slate-600">Tingkat Kepatuhan</div>
          </div>
        </div>
      </div>
    </section>
  );
}