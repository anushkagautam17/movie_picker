import { Picker } from "@/components/Picker";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12 sm:py-16">
      <header className="mb-12">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Movie Picker</h1>
        <p className="mt-3 text-muted">
          Tell it how you feel and how long you&apos;ve got. It picks one film.
        </p>
      </header>

      <Picker />
    </main>
  );
}
