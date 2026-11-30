"use client";

import { useState } from "react";
import Image from "next/image";
import { publicAsset } from "@/lib/assets";

type ProductImageProps = {
  src?: string | null;
  fallbackSrc?: string | null;
  alt: string;
  width: number;
  height: number;
  className?: string;
  loading?: "eager" | "lazy";
  priority?: boolean;
};

export function ProductImage({ src, fallbackSrc, alt, width, height, className, loading, priority }: ProductImageProps) {
  const [failed, setFailed] = useState<string[]>([]);
  const placeholder = publicAsset("/brand/lado-a-discos-logo.jpg");
  const imageSrc = [src, fallbackSrc, placeholder].find(value => value && !failed.includes(value)) || placeholder;
  const onError = () => setFailed(previous => previous.includes(imageSrc) ? previous : [...previous, imageSrc]);

  if (imageSrc.startsWith("data:")) {
    return <img src={imageSrc} onError={onError} alt={alt} width={width} height={height} className={className} loading={loading} />;
  }

  return <Image src={imageSrc} onError={onError} alt={alt} width={width} height={height} className={className} loading={loading} priority={priority} />;
}
