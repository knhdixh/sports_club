"use client";

export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen items-center justify-center px-6">
          <div className="space-y-2 text-center">
            <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
            <p className="text-sm text-zinc-600">Please try again later.</p>
          </div>
        </main>
      </body>
    </html>
  );
}
