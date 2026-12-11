"use client";

// app/loading.tsx
import Image from "next/image";
import Logo from "../public/Fut Logo.png";

export default function Loading() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center bg-primary px-4"
    >
      <div className="flex flex-col items-center gap-6">
        <Image
          src={Logo} // Replace with your actual logo path in /public
          alt="Company Logo"
          width={160}
          height={48}
          priority
          className="h-auto w-40 object-contain"
        />

        {/**bew */}
        <h1 className="font-heading text-2xl font-bold tracking-tight text-white sm:text-4xl">
             FutScore
            </h1>

        {/* Loader placed directly under the logo */}
        <div className="flex h-6 items-center justify-center">
          <div className="loader" />
        </div>
      </div>

      <span className="sr-only">Loading...</span>
    </main>
  );
}