export default function Loading() {
  return (
    <div role="status" className="grid animate-[pulse-soft_1.6s_ease-in-out_infinite] gap-4">
      <span className="sr-only">Wczytuję…</span>
      <span className="h-10 w-64 rounded-m bg-white/6" />
      <span className="mt-6 h-40 rounded-l bg-white/4" />
      <span className="h-20 rounded-l bg-white/4" />
    </div>
  );
}
