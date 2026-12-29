# Sprint 11.2 · Descubrimiento de discos y contactos

Gero confirmó la validación manual y autorizó la publicación del sitio. Los ajustes de GA4 requieren aprobación por separado.

## 1 · Carrito y WhatsApp

Cada alta válida emite add_to_cart con action_origin catalog o product_detail. Cada apertura con productos emite view_cart y cada eliminación efectiva remove_from_cart. Comparar items, quantity y valores con el carrito. Medir un whatsapp_click por activación, con contact_origin product_detail o cart con productos. Homepage y carrito vacío aportan cero contactos comerciales. Un clic solo indica intención de abrir WhatsApp. No emitir purchase.

Para contar contactos usar eventCount de whatsapp_click filtrado por los dos orígenes comerciales. Para personas usar totalUsers con el mismo filtro sin desglosar por origen. No sumar usuarios de ambas filas ni combinar eventos originales con derivados.

## 2 · Impresiones del catálogo

IntersectionObserver mide al menos 50 % del área de la tarjeta en el viewport, pestaña visible y medición habilitada. Sin tiempo mínimo. Una selección directa acredita exposición si todavía no se notificó. No se mide oclusión por superposiciones. Una impresión por ID y lista durante el montaje. Cambiar género o término normalizado inicia otro contexto del catálogo. Volver tras desmontar la tienda inicia otra visita. Scroll, re-render y ampliar la tanda conservan los IDs vistos. La búsqueda no viaja con las impresiones.

Cada view_item_list y select_item lleva un ítem, mismo item_id, item_list_id e index desde cero dentro del resultado completo. CTR por disco y lista = 100 × itemsClickedInList / itemsViewedInList, agrupando por itemListId e itemId. En run_report filtrar hostName = www.ladoadiscos.com y eventName IN_LIST [select_item, view_item_list]. Para el total de lista dividir sumas, sin promediar porcentajes por disco. Usar mismo período y host, desde la publicación de ambos eventos. Sin impresiones informar sin base. Repetir clics puede superar 100 %.

## 3 · Destacados

Usar featured para la diapositiva activa y catalog para la grilla. Una vuelta del carrusel no repite impresiones. El mismo disco en ambas listas tiene dos oportunidades independientes. Verificar rotación automática, controles, clic y posición.

## 4 · Demanda insatisfecha

Reproducir el informe de la guía. Una búsqueda fallida genera search y search_no_results. Contar solo el segundo para frecuencia, distinguir términos ausentes y excluir información personal.

## 5 · Exclusión por navegador

Validar desarrollo, localhost, 127.0.0.1, consentimiento, admin y tracking=off/on. Solo el encabezado autenticado muestra el estado de la clave lado-a-discos-tracking-off del origen actual y permite guardar 1. Sin exclusión explícita no implica consentimiento. Verificar persistencia, otras pestañas y almacenamiento bloqueado. No cambiar reglas de exclusión sin evidencia de fuga.

## 6 · Catálogo y diálogo SEO

Buscador crema y botón compacto de filtros hasta 860 px. Conservar encabezado accesible sin contador público y mantener total administrativo. Mostrar hasta 24 coincidencias y agregar 24 por clic hasta agotar. Buscar y filtrar sobre todo el catálogo reinicia el límite. Verificar contraste de Volver al panel en reposo, hover y foco.

## GA4 · Solo propuesta, requiere aprobación

Conservar whatsapp_order_click solo para cart. Crear en GA4 whatsapp_product_click a partir de whatsapp_click con contact_origin exactamente product_detail, copiar parámetros y marcar como clave una vez por evento. Confirmar primero en la interfaz la regla de carrito y que no haya otro derivado equivalente. No marcar whatsapp_click. Para conversiones futuras sumar solo los dos derivados, nunca volver a sumarlos al original. Mantener la serie histórica de carrito separada. Sin escrituras remotas.
