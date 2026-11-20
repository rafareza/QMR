import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import SOPDetailContent from "./SOPDetailContent";

export const instant = false;

export default function SOPDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <Suspense fallback={
        <main className="flex-1 bg-slate-50 py-8">
          <div className="container mx-auto max-w-7xl px-4">
            <div className="animate-pulse space-y-6">
              <div className="h-6 bg-slate-200 rounded w-1/3"></div>
              <div className="h-32 bg-slate-200 rounded"></div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 h-96 bg-slate-200 rounded"></div>
                <div className="lg:col-span-4 h-96 bg-slate-200 rounded"></div>
              </div>
            </div>
          </div>
        </main>
      }>
        <SOPDetailContent params={params} />
      </Suspense>
      <Footer />
    </div>
  );
}