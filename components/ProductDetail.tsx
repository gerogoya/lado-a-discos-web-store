"use client";

import { thumbnailUrl } from "@/lib/thumbnails";
import { commerce, track } from "@/lib/analytics";
import Link from "next/link";
import { useContact } from "./ContactProvider";
import { getProductShareUrl } from "@/lib/product-links";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ProductImage } from "@/components/ProductImage";
import { ProductGallery } from "@/components/ProductGallery";
import { publicAsset } from "@/lib/assets";
import { buildWhatsAppUrl, storeConfig } from "@/lib/store-config";
import { addCartItem, readCart, type CartItem } from "@/lib/cart";
import { formatCurrency } from "@/lib/format";
import { productDisplayName } from "@/lib/page-titles";
import type { Product, ProductStatus } from "@/types/product";

export function ProductDetail({ product: initialProduct }: { product: Product }) {
  const contact = useContact();
  const [origin, setOrigin] = useState<string>();
  const product = initialProduct;
  const status = product.status;
  const [expanded, setExpanded] = useState(false);
  const description = Array.from(product.description || "");
  const hasMore = description.length > 600;
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    setOrigin(window.location.origin);
    setCart(readCart());
  }, []);

  const isInCart = cart.some((item) => item.productId === product.id);
  const canAddToCart = status === "published";
  const whatsappUrl = useMemo(() => {
    return buildWhatsAppUrl(
      [
        "Hola Charly, quiero consultar por este disco:",
        "",
        `${product.artist} - ${product.title}`,
        `Disponibilidad: ${availabilityLabel(status)}`,
        `Precio: ${formatCurrency(product.price, product.currency)}`,
        `Estado: disco ${product.mediaCondition || "sin especificar"}, tapa ${product.sleeveCondition || "sin especificar"}`,
        `Link/Producto: ${getProductShareUrl(product, origin)}`
      ].join("\n"), contact.whatsapp
    );
  }, [product, origin, contact.whatsapp]);

  function addToCart() {
    const exists = readCart().some(item => item.productId === product.id);
    setCart(addCartItem(product.id));
    if (!exists) track("add_to_cart", { action_origin: "product_detail", ...commerce([product]) });
  }

  return (
    <main className="site-shell product-page">
      <header className="topbar compact">
        <Link className="brand" href="/">
          <ProductImage src={publicAsset("/brand/lado-a-discos-logo.jpg")} alt="LADO A DISCOS" width={52} height={52} priority />
          <span>LADO A DISCOS</span>
        </Link>
        <Link className="back-link" href="/">
          <ArrowLeft size={18} />
          Volver al catalogo
        </Link>
      </header>

      <section className="product-detail-grid">
        <ProductGallery key={`${product.id}:${product.photos.join("|")}`} photos={product.photos} previews={product.photos.map((_, index) => thumbnailUrl(product, 1200, index))} title={`${product.artist} - ${product.title}`} />

        <div className="detail-info">
          <p className="eyebrow">{[product.genre, product.country, product.year].filter(Boolean).join(" · ")}</p>
          <h1>{productDisplayName(product)}</h1>
          <p className="detail-artist">{product.artist}</p>
          <strong className="detail-price">{formatCurrency(product.price, product.currency)}</strong>

          <div className="detail-status-grid">
            {product.format && <span>Formato <strong>{product.format}</strong></span>}
            {product.label && <span>Sello <strong>{product.label}</strong></span>}
            <span>Disco <strong>{product.mediaCondition || "Sin especificar"}</strong></span>
            <span>Tapa <strong>{product.sleeveCondition || "Sin especificar"}</strong></span>
            <span>Stock <strong>{product.stock}</strong></span>
            <span>Estado <strong>{statusLabel(status)}</strong></span>
          </div>

          {product.description && <div>
            <p className="detail-copy" id="product-description">
              {hasMore && !expanded ? description.slice(0, 600).join("") + "…" : product.description}
            </p>
            {hasMore && <button type="button" className="detail-more" aria-expanded={expanded}
              aria-controls="product-description" onClick={() => setExpanded(value => !value)}>
              {expanded ? "Ver menos" : "Ver más"}
            </button>}
          </div>}

          <div className="detail-actions">
            {canAddToCart && <button className="primary-action" type="button" disabled={isInCart} onClick={addToCart}>
                <ShoppingBag size={18} />
                {isInCart ? "En carrito" : "Agregar al carrito"}
              </button>}
            <a className="secondary-action" href={whatsappUrl}
              onClick={() => track("whatsapp_click", { contact_origin: "product_detail", ...commerce([product]) })} target="_blank">
              <WhatsAppIcon />
              Consultar
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

function statusLabel(status: ProductStatus) {
  const labels: Record<ProductStatus, string> = {
    published: "Disponible",
    reserved: "Reservado",
    sold: "Vendido",
    draft: "Borrador"
  };

  return labels[status];
}

function availabilityLabel(status: ProductStatus) {
  const labels: Record<ProductStatus, string> = {
    published: "En stock",
    reserved: "Reservado",
    sold: "Vendido",
    draft: "No publicado"
  };

  return labels[status];
}
