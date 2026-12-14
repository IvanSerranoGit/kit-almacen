"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/components/app/error-screen";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center p-4">
      <ErrorScreen retry={retry} />
    </main>
  );
}
