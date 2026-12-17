import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-background surface">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <header className="mb-12">
          <Image
            src="/region-rp-logo.svg"
            alt="Region RP Logo"
            width={150}
            height={50}
            className="mb-6"
          />
        </header>
      </div>
    </main>
  );
}