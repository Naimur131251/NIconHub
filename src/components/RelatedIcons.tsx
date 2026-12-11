"use client";

import { useState } from "react";
import type { IconResult } from "@/lib/iconify";
import IconCard from "./IconCard";
import IconDetailModal from "./IconDetailModal";

export default function RelatedIcons({ icons }: { icons: IconResult[] }) {
  const [selected, setSelected] = useState<IconResult | null>(null);
  if (icons.length === 0) return null;
  return (
    <>
      <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {icons.map((icon) => (
          <IconCard key={icon.id} icon={icon} onSelect={setSelected} />
        ))}
      </div>
      {selected && (
        <IconDetailModal icon={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
