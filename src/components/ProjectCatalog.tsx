const divisions = [
  {
    id: "BU",
    name: "Divisi Bidang Usaha",
    description: "SOP perizinan mitra, operasional komersial, pengembalian dana transaksi, serta kemitraan bisnis.",
    sopCount: 24,
    tags: ["Refund & Settlement", "Mitra Onboarding", "Komersial B2B"],
    updated: "15 Jan 2024",
  },
  {
    id: "KEU",
    name: "Divisi Keuangan & Akuntansi",
    description: "SOP rekonsiliasi kas, pencairan anggaran, audit pajak, dan pelaporan keuangan berkala.",
    sopCount: 32,
    tags: ["Reimbursement", "Cash Flow", "Audit Pajak"],
    updated: "10 Feb 2024",
  },
  {
    id: "HRD",
    name: "Divisi Sumber Daya Manusia",
    description: "SOP rekrutmen karyawan, evaluasi KPI, cuti, serta keselamatan & kesehatan kerja.",
    sopCount: 19,
    tags: ["Rekrutmen", "Evaluasi KPI", "Prosedur K3"],
    updated: "04 Jan 2024",
  },
  {
    id: "IT",
    name: "Divisi Teknologi Informasi",
    description: "SOP tata kelola server, keamanan data ISO 27001, disaster recovery, dan deployment aplikasi.",
    sopCount: 27,
    tags: ["CI/CD Deploy", "Disaster Recovery", "Akses VPN"],
    updated: "18 Feb 2024",
  },
  {
    id: "PROC",
    name: "Divisi Pengadaan & Logistik",
    description: "SOP lelang vendor, penerimaan inventaris kantor, dan audit rantai pasok.",
    sopCount: 18,
    tags: ["Seleksi Vendor", "Opname Fisik", "Purchase Order"],
    updated: "29 Des 2023",
  },
  {
    id: "LEG",
    name: "Divisi Legal & Kepatuhan",
    description: "SOP peninjauan kontrak kerja sama, audit legalitas perizinan usaha, dan litigasi korporat.",
    sopCount: 15,
    tags: ["Contract Review", "Perizinan OSS", "Litigasi"],
    updated: "22 Jan 2024",
  },
];

export function ProjectCatalog() {
  return (
    <section className="container px-4 py-24 mx-auto max-w-7xl bg-slate-50">
      <div className="space-y-4 mb-12">
        <h2 className="text-3xl font-bold tracking-tight">Direktori Divisi</h2>
        <p className="text-lg text-slate-600">
          Pilih divisi untuk melihat daftar SOP yang tersedia
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {divisions.map((division) => (
          <a
            key={division.id}
            href={`/divisi/${division.id.toLowerCase()}`}
            className="group relative rounded-lg border border-slate-200 bg-white p-6 hover:shadow-lg transition-all"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <h3 className="font-semibold text-lg group-hover:text-slate-900 transition-colors">
                    {division.name}
                  </h3>
                  <p className="text-sm text-slate-600">{division.sopCount} Dokumen SOP</p>
                </div>
              </div>
              <p className="text-sm text-slate-600 line-clamp-3">
                {division.description}
              </p>
              <div className="flex flex-wrap gap-2">
                {division.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <div className="pt-4 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  Diperbarui: {division.updated}
                </p>
              </div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}