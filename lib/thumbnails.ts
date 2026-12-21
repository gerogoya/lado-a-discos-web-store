import type { Product } from "@/types/product";
export const thumbnailSizes = [640, 160, 1200] as const;
export function thumbnailPath(path: string, size: number) {
  return `${path}.thumb-v1-${size}.webp`;
}
export function thumbnailUrl(product: Product, size: 640 | 160 | 1200, index = 0) {
  const image = product.images?.[index];
  if (!image) return product.photos[index];
  const url = new URL(image.publicUrl);
  url.pathname = thumbnailPath(url.pathname, size);
  return url.toString();
}
export async function generateThumbnails(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const results: { size: number; blob: Blob }[] = [];
    for (const size of thumbnailSizes) {
      const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar la miniatura.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => {
        if (value?.type === "image/webp") resolve(value);
        else reject(new Error("El navegador no pudo generar WebP."));
      }, "image/webp", size === 1200 ? 0.82 : 0.8));
      results.push({ size, blob });
    }
    return results;
  } finally { bitmap.close(); }
}
