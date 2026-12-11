export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Render SVG markup to a PNG blob in the browser (transparency preserved). */
export async function svgToPngBlob(svg: string, px = 512): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("img"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    // Keep aspect ratio, centered.
    const scale = Math.min(px / (img.naturalWidth || px), px / (img.naturalHeight || px));
    const w = (img.naturalWidth || px) * scale;
    const h = (img.naturalHeight || px) * scale;
    ctx.drawImage(img, (px - w) / 2, (px - h) / 2, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("png");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function fetchIconSvg(id: string, color?: string): Promise<string> {
  const params = new URLSearchParams({ icon: id });
  if (color) params.set("color", color);
  const res = await fetch(`/api/svg?${params}`);
  if (!res.ok) throw new Error(`svg ${res.status}`);
  return res.text();
}
