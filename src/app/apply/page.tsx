import { Suspense } from "react";
import Link from "next/link";
import { ApplyForm } from "./ApplyForm";

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: { server?: string };
}) {
  const initialServerCode = searchParams.server ?? undefined;

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-background/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="font-black text-xl tracking-tight">
            Region<span className="text-primary">RP</span> Helper
          </Link>
          <Link href="/" className="text-sm text-muted">На главную</Link>
        </div>
      </nav>
      <div className="max-w-3xl mx-auto py-10 px-4">
        <Suspense fallback={<div className="animate-pulse h-96 w-full rounded-xl bg-surface" />}>
          <ApplyForm initialServerCode={initialServerCode} />
        </Suspense>
      </div>
    </div>
  );
}
