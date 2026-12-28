import { IngredientsIcon, MaterialsIcon, SettingsIcon, TagsIcon } from "@/components/icons";
import { NavListRow } from "@/components/NavListRow";

export default function LibraryPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <h1 className="mb-6 text-display">Bibliothèque</h1>

      <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-2">
        <NavListRow href="/ingredients" label="Ingrédients" Icon={IngredientsIcon} />
        <NavListRow href="/tags" label="Tags" Icon={TagsIcon} />
        <NavListRow href="/materials" label="Matériels" Icon={MaterialsIcon} />
      </div>

      <div className="mt-4 flex flex-col gap-1 rounded-2xl border border-border bg-surface p-2">
        <NavListRow href="/settings" label="Réglages" Icon={SettingsIcon} />
      </div>
    </main>
  );
}
