"use client";

import { useListAnalytics } from "./useListAnalytics";
import { commerce, enabled, safeTerm, track } from "@/lib/analytics";

import { WhatsAppIcon } from "./WhatsAppIcon";
import Link from "next/link";
import { ContactSection } from "./ContactSection";
import { useContact } from "./ContactProvider";
import { getProductDetailHref, getProductShareUrl } from "@/lib/product-links";
import { ArrowUp, Check, ChevronLeft, ChevronRight, MessageCircle, Minus, Pause, Play, Plus, Search, ShoppingBag, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { thumbnailUrl } from "@/lib/thumbnails";
import { ProductImage } from "@/components/ProductImage";
import { SimpleRichText, contentHref, isSafeContentHref } from "@/components/SimpleRichText";
import { publicAsset } from "@/lib/assets";
import { isCustomProduct } from "@/lib/product-storage";
import { buildWhatsAppUrl, storeConfig } from "@/lib/store-config";
import { cartChangedEvent, readCart, saveCart, type CartItem } from "@/lib/cart";
import { formatCurrency } from "@/lib/format";
import { listProductsFromSupabase } from "@/lib/supabase/products";
import { getHomepage } from "@/lib/supabase/homepage";
import { defaultHomepageContent, type HomepageContent, type HomepageSection } from "@/types/homepage";
import type { Product, ProductCurrency, ProductStatus } from "@/types/product";


const batchSize = 24;

export function Storefront() {
  const contact = useContact();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(batchSize);
  const [genre, setGenre] = useState("Todos");
  const filterDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 860px)");
    const closeOnDesktop = () => {
      if (!mobile.matches) filterDialog.current?.close();
    };
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, []);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [homepageContent, setHomepageContent] = useState<HomepageContent>(defaultHomepageContent);
  const [homepageSections, setHomepageSections] = useState<HomepageSection[]>([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [carouselInteracting, setCarouselInteracting] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    setCart(readCart());
    setCartReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadStorefront() {
      try {
        const [supabaseProducts, homepage] = await Promise.all([
          listProductsFromSupabase(),
          getHomepage()
        ]);

        if (!cancelled) {
          setCatalogProducts(supabaseProducts);
          setHomepageContent(homepage.content);
          setHomepageSections(homepage.sections);
          setLoadStatus("ready");
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Error al cargar la tienda.", error);
          setLoadStatus("error");
        }
      }
    }

    void loadStorefront();

    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (cartReady) saveCart(cart);
  }, [cart, cartReady]);

  useEffect(() => {
    const syncCart = () => setCart(readCart());
    window.addEventListener("storage", syncCart);
    window.addEventListener(cartChangedEvent, syncCart);
    return () => {
      window.removeEventListener("storage", syncCart);
      window.removeEventListener(cartChangedEvent, syncCart);
    };
  }, []);

  useEffect(() => {
    const updateBackToTop = () => setShowBackToTop(window.scrollY > 500);
    updateBackToTop();
    window.addEventListener("scroll", updateBackToTop, { passive: true });
    return () => window.removeEventListener("scroll", updateBackToTop);
  }, []);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().replace(/\s+/g, " ").toLowerCase();

    return catalogProducts
      .filter(isVisibleInMainList)
      .filter((product) => genre === "Todos" || product.genre === genre)
      .filter((product) => {
        if (!normalizedQuery) {
          return true;
        }

        return [product.artist, product.title, product.genre, product.country, product.year?.toString(), product.label, product.format]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      });
  }, [catalogProducts, genre, query]);

  const displayed = useMemo(() => visibleProducts.slice(0, limit), [visibleProducts, limit]);
  const catalog = useListAnalytics("catalog", displayed, JSON.stringify([genre, query.trim().toLowerCase()]));

  const lastSearch = useRef("");
  const pendingSearch = useRef(false);
  const previousGenre = useRef(genre);
  useEffect(() => {
    if (previousGenre.current !== genre && loadStatus === "ready") {
      track("filter_genre", { genre, results_count: visibleProducts.length });
    }
    previousGenre.current = genre;
  }, [genre, loadStatus, visibleProducts.length]);

  useEffect(() => {
    const search_term = query.trim().replace(/\s+/g, " ").toLowerCase();
    if (!pendingSearch.current || loadStatus !== "ready" || !safeTerm(search_term)
        || lastSearch.current === search_term) return;
    const timer = window.setTimeout(() => {
      pendingSearch.current = false;
      lastSearch.current = search_term;
      const params = { search_term, results_count: visibleProducts.length };
      track("search", params);
      if (!visibleProducts.length) track("search_no_results", { ...params, genre });
    }, 1000);
    return () => clearTimeout(timer);
  }, [query, genre, loadStatus, visibleProducts.length]);

  const genresForCatalog = useMemo(() => {
    return Array.from(new Set(catalogProducts.map((product) => product.genre).filter(Boolean))).sort();
  }, [catalogProducts]);

  const featuredProducts = useMemo(() => {
    const publishedProducts = catalogProducts.filter(product => product.status === "published" && isVisibleInMainList(product));
    const selected = publishedProducts.filter(product => product.featured)
      .sort((first, second) => (first.featuredOrder ?? 99) - (second.featuredOrder ?? 99) || first.id.localeCompare(second.id))
      .slice(0, 5);
    return selected.length ? selected : publishedProducts.slice(0, 1);
  }, [catalogProducts]);
  const featured = useListAnalytics("featured", featuredProducts, "", featuredIndex);
  const featuredProduct = featuredProducts[featuredIndex % Math.max(featuredProducts.length, 1)];

  useEffect(() => {
    setFeaturedIndex(current => featuredProducts.length ? current % featuredProducts.length : 0);
  }, [featuredProducts.length]);

  useEffect(() => {
    if (featuredProducts.length < 2 || carouselPaused || carouselInteracting) return;
    const interval = window.setInterval(() => {
      setFeaturedIndex(current => (current + 1) % featuredProducts.length);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [carouselInteracting, carouselPaused, featuredProducts.length]);
  const cartProducts = cart
    .map((item) => {
      const product = catalogProducts.find((candidate) => candidate.id === item.productId);
      return product ? { ...product, quantity: item.quantity } : null;
    })
    .filter(Boolean) as Array<Product & { quantity: number }>;
  const cartTotalLabel = formatTotals(cartProducts);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (cartOpen && !wasOpen.current && cartProducts.length) track("view_cart", commerce(cartProducts));
    wasOpen.current = cartOpen;
  }, [cartOpen, cartProducts]);

  function addToCart(product: Product) {
    const current = readCart();
    if (current.some(item => item.productId === product.id)) return;
    const next = [...current, { productId: product.id, quantity: 1 }];
    saveCart(next);
    setCart(next);
    track("add_to_cart", { action_origin: "catalog", ...commerce([product]) });
    setCartOpen(true);
  }

  function removeFromCart(productId: string) {
    const removed = cartProducts.find(p => p.id === productId);
    const current = readCart();
    if (!removed || !current.some(item => item.productId === productId)) return;
    const next = current.filter(item => item.productId !== productId);
    saveCart(next);
    setCart(next);
    track("remove_from_cart", commerce([removed]));
  }

  function buildOrderMessage() {
    const lines = cartProducts.flatMap((item, index) => [
      `${index + 1}. ${item.artist} - ${item.title}`,
      `Disponibilidad: ${availabilityLabel(item.status)}`,
      `Precio: ${formatCurrency(item.price * item.quantity, item.currency)}`,
      `Link/Producto: ${getProductShareUrl(item, window.location.origin)}`,
      ""
    ]);

    return [
      "Hola Charly, quiero consultar por estos discos:",
      "",
      ...lines,
      `Total estimado: ${cartTotalLabel}`
    ].join("\n");
  }

  if (loadStatus !== "ready") {
    return (
      <main className="storefront-load-screen" id="inicio" aria-busy={loadStatus === "loading"}>
        {loadStatus === "loading" ? (
          <div className="storefront-load-message" role="status">
            <span className="storefront-spinner" aria-hidden="true" />
            <p>Cargando…</p>
          </div>
        ) : (
          <div className="storefront-load-message">
            <p role="alert">No pudimos cargar la tienda. Intentá nuevamente.</p>
            <button className="primary-action" type="button" onClick={() => {
              setLoadStatus("loading");
              setLoadAttempt(current => current + 1);
            }}>Reintentar</button>
          </div>
        )}
      </main>
    );
  }

  const genreOptions = (
    <div className="genre-grid">
      {["Todos", ...genresForCatalog].map(item => (
        <button className={genre === item ? "chip active" : "chip"} type="button" key={item}
          aria-pressed={genre === item} onClick={() => {
            setLimit(batchSize);
            setGenre(item);
            filterDialog.current?.close();
          }}>
          {item}
        </button>
      ))}
    </div>
  );

  return (
    <main className="site-shell" id="inicio">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Ir al inicio">
          <ProductImage src={publicAsset("/brand/lado-a-discos-logo.jpg")} alt="LADO A DISCOS" width={72} height={72} priority />
          <span>LADO A DISCOS</span>
        </Link>

        <nav className="nav-links" aria-label="Navegacion principal">
          <a href="#catalogo">Catalogo</a>
          <a href="#clasificacion">Informacion</a>
          <a href="#contacto">Contacto</a>
        </nav>

        <button className="icon-button cart-button" type="button" onClick={() => setCartOpen(true)} aria-label="Abrir carrito">
          <ShoppingBag size={20} />
          <span>{cartCount}</span>
        </button>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <p className="eyebrow">{homepageContent.eyebrow}</p>
          <h1>{homepageContent.heading}</h1>
          <SimpleRichText value={homepageContent.body} />
          <div className="hero-actions">
            {homepageContent.actions.filter(action => action.visible && isSafeContentHref(action.href)).map(action =>
              <a key={action.id} className={action.id === "primary" ? "primary-action" : "secondary-action"} href={contentHref(action.href)}>{action.label}</a>
            )}
          </div>
        </div>

        {featuredProduct && <div ref={featured.root} className="featured-carousel" role="region" aria-label="Discos destacados"
          onMouseEnter={() => setCarouselInteracting(true)} onMouseLeave={() => setCarouselInteracting(false)}
          onFocusCapture={() => setCarouselInteracting(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setCarouselInteracting(false); }}>
          <Link data-list-index={featuredIndex} onClick={() => featured.select(featuredIndex)} className="featured-record" href={getProductDetailHref(featuredProduct)} key={featuredProduct.id}
            onTouchStart={event => {
              const touch = event.touches[0];
              swipeStart.current = event.touches.length === 1 && featuredProducts.length > 1 &&
                window.matchMedia("(max-width: 860px)").matches
                ? { x: touch.clientX, y: touch.clientY } : null;
            }}
            onTouchCancel={() => { swipeStart.current = null; }}
            onTouchEnd={event => {
              const start = swipeStart.current;
              swipeStart.current = null;
              if (!start) return;
              const touch = event.changedTouches[0];
              const dx = touch.clientX - start.x;
              const dy = touch.clientY - start.y;
              if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy)) return;
              event.preventDefault();
              const count = featuredProducts.length;
              setFeaturedIndex(current => (current + (dx < 0 ? 1 : -1) + count) % count);
            }}>
            <span className="record-label">Destacado {featuredIndex + 1} de {featuredProducts.length}</span>
            <ProductImage src={thumbnailUrl(featuredProduct, 1200)} fallbackSrc={featuredProduct.photos[0]} alt={`${featuredProduct.artist} - ${featuredProduct.title}`} width={780} height={780} priority />
            <div className="featured-record-copy">
              <span>{featuredProduct.artist}</span>
              <strong>{featuredProduct.title}</strong>
              <span>{formatCurrency(featuredProduct.price, featuredProduct.currency)}</span>
            </div>
          </Link>
          {featuredProducts.length > 1 && <div className="featured-carousel-controls">
            <button type="button" onClick={() => setFeaturedIndex(current => (current - 1 + featuredProducts.length) % featuredProducts.length)} aria-label="Disco destacado anterior"><ChevronLeft size={20} /></button>
            <button type="button" onClick={() => setCarouselPaused(current => !current)} aria-label={carouselPaused ? "Reanudar carrusel" : "Pausar carrusel"}>{carouselPaused ? <Play size={18} /> : <Pause size={18} />}</button>
            <span aria-live="off">{featuredIndex + 1} / {featuredProducts.length}</span>
            <button type="button" onClick={() => setFeaturedIndex(current => (current + 1) % featuredProducts.length)} aria-label="Siguiente disco destacado"><ChevronRight size={20} /></button>
          </div>}
        </div>}
      </section>

      {homepageContent.trustStripVisible && homepageContent.trustItems.length > 0 && <section className="trust-strip" aria-label="Informacion de compra">
        {homepageContent.trustItems.map((item, index) => <span key={`${index}-${item}`}>{item}</span>)}
      </section>}

      <section className="catalog-layout" id="catalogo">
        <aside className="filters-panel">
          <div className="panel-heading">
            <SlidersHorizontal size={18} />
            <span>Filtros</span>
          </div>

          <label className="search-field">
            <Search size={18} />
            <input aria-label="Buscar artista, título o género" value={query} onChange={(event) => { pendingSearch.current = enabled(); setLimit(batchSize); setQuery(event.target.value); }} placeholder="Buscar artista, título o género" />
          </label>
          <button type="button" className="chip mobile-filter" aria-label="Filtros" aria-haspopup="dialog" onClick={() => filterDialog.current?.showModal()}>
            <SlidersHorizontal size={21} />
          </button>

          <div className="filter-stack">
            <span className="filter-label">Genero</span>
            {genreOptions}
          </div>
          <dialog className="genre-dialog" ref={filterDialog} aria-labelledby="genre-title"
            onClick={event => {
              if (event.target === event.currentTarget) event.currentTarget.close();
            }}>
            <div className="genre-heading">
              <h2 id="genre-title">Filtrar por género</h2>
              <button type="button" className="chip" aria-label="Cerrar filtros" onClick={() => filterDialog.current?.close()}>
                <X size={20} />
              </button>
            </div>
            {genreOptions}
          </dialog>
        </aside>

        <div className="catalog-content">
          <h2 className="visually-hidden">Catálogo</h2>
          {genre !== "Todos" && (
            <button type="button" className="chip active mobile-filter" aria-label={`Quitar filtro ${genre}`} onClick={() => { setLimit(batchSize); setGenre("Todos"); }}>
              {genre} <X size={16} />
            </button>
          )}

          <div ref={catalog.root} className="product-grid">
            {displayed.map((product, index) => {
              const select = () => catalog.select(index);
              const productStatus = product.status;
              const isUnavailable = productStatus === "reserved" || productStatus === "sold";
              const isInCart = cart.some((item) => item.productId === product.id);
              const imageContent = (
                <>
                  <ProductImage
                    src={thumbnailUrl(product, 640)} fallbackSrc={product.photos[0]}
                    alt={`${product.artist} - ${product.title}`}
                    width={520}
                    height={520}
                    loading="lazy"
                  />
                  {productStatus === "published" ? <span className="status-badge published">Disponible</span> : <span className={`status-badge availability-overlay ${productStatus}`}>{getStatusLabel(productStatus)}</span>}
                </>
              );

              return (
                <article data-list-index={index} className="product-card" key={product.id}>
                  {isCustomProduct(product.id) ? (
                    <div className="product-image-link disabled-detail" aria-label={`Vista previa de ${product.title}`}>
                      {imageContent}
                    </div>
                  ) : (
                    <Link className="product-image-link" href={getProductDetailHref(product)} onClick={select} aria-label={`Ver ${product.title}`}>
                      {imageContent}
                    </Link>
                  )}
                  <div className="product-card-body">
                    <div>
                      <p>{product.artist}</p>
                      <h3>{product.title}</h3>
                    </div>
                    <div className="product-meta">
                      {product.format && <span>{product.format}</span>}
                      {product.genre && <span>{product.genre}</span>}
                      {product.year && <span>{product.year}</span>}
                      {product.country && <span>{product.country}</span>}
                      {product.label && <span>{product.label}</span>}
                    </div>
                    <div className="condition-row">
                      {product.mediaCondition && <span>Disco {product.mediaCondition}</span>}
                      {product.sleeveCondition && <span>Tapa {product.sleeveCondition}</span>}
                      <small className="card-origin">Origen: {product.country || "Sin especificar"}</small>
                    </div>
                    <div className="product-purchase-row">
                      <strong>{formatCurrency(product.price, product.currency)}</strong>
                      {isUnavailable ? (
                        <Link className="small-buy" href={getProductDetailHref(product)} onClick={select}>Ver más</Link>
                      ) : <button
                          className="small-buy"
                          type="button"
                          disabled={isInCart}
                          onClick={() => addToCart(product)}
                        >
                          <span>{isInCart ? "En carrito" : "Agregar"}</span>
                          {isInCart ? <Check size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
                        </button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {limit < visibleProducts.length && (
            <button type="button" className="primary-action more-records" onClick={() => setLimit(n => n + batchSize)}>
              Ver más discos
            </button>
          )}
        </div>
      </section>

      {homepageContent.infoSectionVisible && <section className="info-section" id="clasificacion">
        <div>
          <p className="eyebrow">{homepageContent.infoEyebrow}</p>
          <h2>{homepageContent.infoHeading}</h2>
        </div>
        <SimpleRichText value={homepageContent.infoBody} />
      </section>}

      {homepageSections.length > 0 && <div className="homepage-sections">
        {homepageSections.map(section => <section className="homepage-content-section" key={section.id} id={`seccion-${section.id}`}>
          <div>
            <h2>{section.title}</h2>
            <SimpleRichText value={section.body} />
          </div>
        </section>)}
      </div>}

      <ContactSection />

      <CartDrawer
        open={cartOpen}
        products={cartProducts}
        total={cartTotalLabel}
        onClose={() => setCartOpen(false)}
        onRemove={removeFromCart}
        orderUrl={buildWhatsAppUrl(buildOrderMessage(), contact.whatsapp)}
      />
      {!cartOpen && contact.whatsapp && (
        <a
          className="floating-whatsapp"
          onClick={() => track("whatsapp_click", { contact_origin: "homepage" })}
          href={buildWhatsAppUrl("Hola, estoy viendo el catálogo de Lado A Discos y quisiera hacer una consulta.", contact.whatsapp)}
          aria-label="Consultar a Lado A Discos por WhatsApp"
          target="_blank"
          rel="noopener noreferrer"
        >
          <WhatsAppIcon size={27} />
        </a>
      )}
      <button
        className={`back-to-top${showBackToTop ? " visible" : ""}`}
        type="button"
        aria-label="Ir arriba"
        title="Ir arriba"
        onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      >
        <ArrowUp size={20} />
      </button>
    </main>
  );
}

function formatTotals(products: Array<Product & { quantity: number }>) {
  const totals = products.reduce<Record<ProductCurrency, number>>(
    (currentTotals, product) => ({
      ...currentTotals,
      [product.currency]: currentTotals[product.currency] + product.price * product.quantity
    }),
    { ARS: 0, USD: 0 }
  );

  return (Object.entries(totals) as Array<[ProductCurrency, number]>)
    .filter(([, total]) => total > 0)
    .map(([currency, total]) => formatCurrency(total, currency))
    .join(" + ");
}

function getStatusLabel(status: ProductStatus) {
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

function isVisibleInMainList(product: Product) {
  // Static fallback products predate the dedicated field. Preserve the old
  // published catalog while requiring an explicit opt-in for reserved/sold.
  return product.visibleInMainList ?? product.status === "published";
}

function CartDrawer({
  open,
  products,
  total,
  onClose,
  onRemove,
  orderUrl
}: {
  open: boolean;
  products: Array<Product & { quantity: number }>;
  total: string;
  onClose: () => void;
  onRemove: (productId: string) => void;
  orderUrl: string;
}) {
  return (
    <aside className={open ? "cart-drawer open" : "cart-drawer"} aria-hidden={!open}>
      <div className="cart-header">
        <div>
          <p className="eyebrow">Pedido</p>
          <h2>Carrito</h2>
        </div>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Cerrar carrito">
          <X size={20} />
        </button>
      </div>

      <div className="cart-items">
        {products.length === 0 ? (
          <p className="empty-cart">Todavia no agregaste discos.</p>
        ) : (
          products.map((product) => (
            <div className="cart-item" key={product.id}>
              <ProductImage src={thumbnailUrl(product, 160)} fallbackSrc={product.photos[0]} alt={product.title} width={76} height={76} />
              <div>
                <strong>{product.title}</strong>
                <span>{formatCurrency(product.price, product.currency)}</span>
                <small>
                  {product.mediaCondition}/{product.sleeveCondition}
                </small>
              </div>
              <button className="remove-button" type="button" onClick={() => onRemove(product.id)} aria-label={`Quitar ${product.title}`}>
                <Minus size={16} />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="cart-footer">
        <div className="cart-total">
          <span>Total estimado</span>
          <strong>{total || "-"}</strong>
        </div>
        <a className={products.length ? "whatsapp-action" : "whatsapp-action disabled"} href={products.length ? orderUrl : undefined}
          onClick={() => products.length && track("whatsapp_click", {
            contact_origin: "cart", item_count: products.reduce((n, p) => n + p.quantity, 0), ...commerce(products)
          })} target="_blank">
          <MessageCircle size={18} />
          Pedir por WhatsApp
        </a>
      </div>
    </aside>
  );
}
