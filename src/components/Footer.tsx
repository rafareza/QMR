export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="container px-4 py-12 mx-auto max-w-7xl">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="space-y-4">
            <h3 className="font-bold text-lg">QMR</h3>
            <p className="text-sm text-slate-600">
              Sistem Pengendalian Dokumen & SOP untuk organisasi Anda.
            </p>
          </div>
          <div className="space-y-4">
            <h3 className="font-semibold text-sm">Navigasi</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <a href="/" className="hover:text-slate-900 transition-colors">
                  Beranda
                </a>
              </li>
              <li>
                <a href="/divisi" className="hover:text-slate-900 transition-colors">
                  Divisi
                </a>
              </li>
              <li>
                <a href="/sop" className="hover:text-slate-900 transition-colors">
                  Daftar SOP
                </a>
              </li>
            </ul>
          </div>
          <div className="space-y-4">
            <h3 className="font-semibold text-sm">Bantuan</h3>
            <p className="text-sm text-slate-600">
              Belum punya akun atau lupa kata sandi?
            </p>
            <p className="text-sm text-slate-600">
              Hubungi admin di{" "}
              <a
                href="mailto:admin@qmr.example.com"
                className="font-medium text-slate-900 hover:underline"
              >
                admin@qmr.example.com
              </a>
            </p>
          </div>
        </div>
        <div className="mt-12 pt-8 border-t border-slate-200">
          <p className="text-sm text-slate-600 text-center">
            © 2026 QMR. Sistem Pengendalian Dokumen & SOP.
          </p>
        </div>
      </div>
    </footer>
  );
}