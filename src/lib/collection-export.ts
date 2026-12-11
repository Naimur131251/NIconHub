import { fetchIconSvg, triggerDownload } from "./download";
import type { SavedIcon } from "./favorites";
import { iconSourceUrl, licenseBadge } from "./iconify";

export interface ExportProgress {
  done: number;
  total: number;
}

interface FetchedIcon {
  icon: SavedIcon;
  svg: string;
}

/** Fetch every saved icon's SVG (default dark-UI-friendly color), skipping failures. */
async function fetchAll(
  icons: SavedIcon[],
  onProgress?: (p: ExportProgress) => void,
): Promise<{ fetched: FetchedIcon[]; failed: string[] }> {
  const fetched: FetchedIcon[] = [];
  const failed: string[] = [];
  let done = 0;
  // Small concurrency pool so big collections don't hammer the API.
  const queue = [...icons];
  const workers = Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (queue.length > 0) {
      const icon = queue.shift()!;
      try {
        fetched.push({ icon, svg: await fetchIconSvg(icon.id, "#0f172a") });
      } catch {
        failed.push(icon.id);
      } finally {
        done += 1;
        onProgress?.({ done, total: icons.length });
      }
    }
  });
  await Promise.all(workers);
  fetched.sort(
    (a, b) =>
      icons.findIndex((i) => i.id === a.icon.id) -
      icons.findIndex((i) => i.id === b.icon.id),
  );
  return { fetched, failed };
}

function symbolFromSvg(icon: SavedIcon, svg: string): string {
  const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 24 24";
  const inner = svg
    .replace(/<\?xml[^>]*>/, "")
    .replace(/<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .trim();
  const id = `icon-${icon.prefix}-${icon.name}`;
  return `  <symbol id="${id}" viewBox="${viewBox}">\n    ${inner}\n  </symbol>`;
}

export async function exportSprite(
  icons: SavedIcon[],
  onProgress?: (p: ExportProgress) => void,
): Promise<{ failed: string[] }> {
  const { fetched, failed } = await fetchAll(icons, onProgress);
  if (fetched.length === 0) throw new Error("No icons could be fetched.");
  const symbols = fetched.map(({ icon, svg }) => symbolFromSvg(icon, svg)).join("\n");
  const usage = fetched
    .map(({ icon }) => `  <svg><use href="#icon-${icon.prefix}-${icon.name}"/></svg>`)
    .join("\n");
  const sprite = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- NIconHub collection sprite. Use: <svg><use href="#icon-{library}-{name}"/></svg> -->\n<!--\n${usage}\n-->\n<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols}\n</svg>\n`;
  triggerDownload(new Blob([sprite], { type: "image/svg+xml" }), "niconhub-sprite.svg");
  return { failed };
}

export function exportManifest(icons: SavedIcon[]) {
  const manifest = {
    name: "NIconHub collection",
    exportedAt: new Date().toISOString(),
    count: icons.length,
    icons: icons.map((icon) => ({
      id: icon.id,
      name: icon.name,
      library: icon.collection?.name ?? icon.prefix,
      prefix: icon.prefix,
      category: icon.collection?.category ?? null,
      author: icon.collection?.author?.name ?? null,
      license: {
        label: licenseBadge(icon.collection).label,
        title: icon.collection?.license?.title ?? null,
        spdx: icon.collection?.license?.spdx ?? null,
        url: icon.collection?.license?.url ?? null,
      },
      sourceUrl: iconSourceUrl(icon.prefix, icon.name),
      pageUrl: `/icon/${icon.prefix}/${icon.name}`,
      savedAt: new Date(icon.savedAt).toISOString(),
    })),
  };
  triggerDownload(
    new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" }),
    "niconhub-collection.json",
  );
}

export async function exportZip(
  icons: SavedIcon[],
  onProgress?: (p: ExportProgress) => void,
): Promise<{ failed: string[] }> {
  const { fetched, failed } = await fetchAll(icons, onProgress);
  if (fetched.length === 0) throw new Error("No icons could be fetched.");
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const usedNames = new Set<string>();
  for (const { icon, svg } of fetched) {
    let filename = `${icon.prefix}-${icon.name}.svg`;
    let n = 2;
    while (usedNames.has(filename)) filename = `${icon.prefix}-${icon.name}-${n++}.svg`;
    usedNames.add(filename);
    zip.file(filename, svg);
  }
  zip.file(
    "README.txt",
    "Icons exported from NIconHub (My Collection).\nEach icon belongs to its original author/library — see niconhub-collection.json for license and source of every icon.\n",
  );
  const blob = await zip.generateAsync({ type: "blob" });
  triggerDownload(blob, "niconhub-collection.zip");
  return { failed };
}
