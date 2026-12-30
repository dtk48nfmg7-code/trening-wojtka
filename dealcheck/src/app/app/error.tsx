"use client";
import { Failure } from "@/components/ui/failure";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <Failure retry={reset} home="/app" />;
}
