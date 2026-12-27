# Sprint 11.1 · Evidencia local y guía manual

Revisión del 26 de diciembre de 2026 en `gfg/sprint-11.1`. La aceptación visual corresponde a Gero. Sitio sin publicar. Configuración de GA4 realizada previamente y auditada en modo lectura.

Última ejecución local con 22 pruebas Playwright aprobadas, 4 pruebas de catálogo y publicación simulada aprobadas, dos builds con datos ficticios y comprobación del administrador en Chrome. TypeScript sin errores y portada local HTTP 200. La ejecución con el catálogo local real quedó bloqueada por datos incompletos.

## Recorrido manual local

1. Abrí [la tienda con exclusión](http://localhost:3000/?tracking=off). Verificá el aviso y que desaparezca solo el parámetro de control. Recargá, cerrá y reabrí en el mismo perfil. Repetí en cada navegador de las dos PC y los dos iPhone cuando el sitio esté publicado. Cambiar de red conserva el ajuste. Borrar los datos del sitio lo elimina. El dominio de producción y localhost guardan preferencias independientes.
2. Abrí [la tienda sin exclusión](http://localhost:3000/?tracking=on). El cambio respeta el consentimiento previo. Para volver a elegir usá Preferencias de privacidad. En desarrollo, la etiqueta local deja los eventos en memoria y no contacta a Google. Con consentimiento, inspeccioná en la consola `(window.dataLayer || []).map(e => Array.from(e)).filter(e => e[0] === "event")`.
3. Filtrá por género, buscá, esperá un segundo y limpiá. Probá una portada, agregá un disco, volvé, abrí y cerrá el carrito y quitá el último. Revisá las tres consultas de WhatsApp sin enviar mensajes. Comprobá el aviso, el teclado y el espacio disponible en móvil.

## Evidencia por historia

| Historia | Comprobación local o pendiente |
|---|---|
| 01 | Exclusión antes de cargar la etiqueta, recarga, activación con y sin consentimiento, valor inválido y etiqueta ya cargada. Falta reinicio real de navegador y cambio de red. |
| 02 | `whatsapp_click` con homepage, product_detail y cart. Enlaces interceptados en pruebas. El pedido solo representa intención. |
| 03 | `add_to_cart` desde ficha y catálogo. Restaurar el carrito no genera altas. |
| 04 | `filter_genre` con recuento filtrado, cero, repetición y Todos en escritorio y móvil. |
| 05 | `search` con espacios y mayúsculas normalizados, demora, borrado, cambio de pantalla, correo y teléfono. El filtro de texto es heurístico y puede omitir títulos legítimos. |
| 06 | `search_no_results` con género y contador cero. Tasa por eventos = búsquedas sin resultados / búsquedas totales. |
| 07 | `view_item` al resolver el producto. Entradas directa y alternativa, errores y faltantes. |
| 08 | `view_cart` al abrir con productos, reapertura y restauración. |
| 09 | `remove_from_cart` por línea y último disco. La tienda no ofrece vaciado masivo. |
| 10 | `select_item` en catálogo, índice desde cero, teclado, toque y clic. |
| 11 | Dos exportaciones simuladas con tres productos cada una. Se reemplazó nuevo por alta. XML de cuatro destinos con portada, sin URLs alternativas. |
| 12 | Product y Offer en HTML inicial con precio real, moneda, stock y condición. Casos nuevo, usado, vendido, sin imagen y caracteres especiales. Pendiente prueba pública de resultados enriquecidos. |
| 13 | robots.txt permite rastreo y referencia el sitemap. HTML administrativo con noindex, fichas públicas indexables. |
| 14 | Vínculo con LADO A DISCOS website e informes orgánicos confirmados por capturas. Pendientes permisos, envío del sitemap e inspección pública. |
| 15 | Definiciones y evento clave verificados por MCP. Seis pestañas guardadas en Explore. Pendiente validar con datos reales. |
| 16 | Chrome de escritorio y emulación táctil de 390 × 844. Pendientes iPhone real, aceptación visual y DebugView. |
| 17 | En exportación simulada Sinatra y Al Jolson tienen HTML y canónicas propios. Chrome abrió el enlace con parámetro de Sinatra y verificó su título y canonical. Pendiente la nueva selección de Google. |

Si existe una línea en USD se omiten los importes del evento completo para evitar totales mezclados. Se conservan identificadores y cantidades. Los productos recién creados usan la ruta alternativa hasta la siguiente exportación. La URL con parámetro recibe la canónica al renderizarse si existe la ficha estática.

## Reproducción

- Con Docker y `npm.cmd run dev:local`, ejecutar `npm.cmd run test:admin -- tests/analytics-pageviews.spec.ts tests/cart-persistence.spec.ts`.
- Ejecutar `node --test scripts/test-seo.mjs` y `node scripts/test-seo-export.mjs`. El segundo comando regenera `out/` y `.local/seo-catalog.json` con datos ficticios. Nunca publicar esa salida.
- La exportación normal con `node scripts/build-local-export.mjs` se detuvo en la ficha local `vinilo-12-pulgadas-026`. De 54 fichas visibles, 50 tenían artista pendiente y 51 título genérico. La base y la validación original se mantienen intactas.
- Para verificar el catálogo completo, ejecutar `node scripts/test-seo-local-catalog.mjs`. Lee Supabase local y sustituye esos campos únicamente en memoria para la copia de QA. Cada ejecución crea una carpeta `.local/qa-seo-*` con el detalle en `qa-changes.json`. No publicar esa carpeta. Se validaron 54 fichas estáticas, 55 URL únicas en el XML, robots, JSON-LD, canónicas y navegación del administrador en Chrome con backend simulado. Esto acredita la exportación técnica, no la calidad de los datos de producción. Antes de publicar, comprobar por separado el catálogo de destino.

## GA4 · auditoría del 26 de diciembre de 2026

El nuevo GA4 Admin MCP confirmó en LADO A DISCOS - Web (555398414) las tres dimensiones de evento `contact_origin`, `action_origin` y `genre`, ambas métricas de evento `results_count` e `item_count` en unidad STANDARD y el evento clave `whatsapp_order_click` con conteo ONCE_PER_EVENT. También figura `purchase`, que la tienda no emite. No repetir las altas.

La configuración previa en la interfaz incluyó copiar los parámetros de `whatsapp_click` cuando `contact_origin = cart`. Gero confirmó el guardado de la medición mejorada. El MCP actual no permite releer estas reglas ni comprobar DebugView.

Del 29 de noviembre al 26 de diciembre (último día parcial), el informe de eventos solo devolvió page_view, scroll, session_start, user_engagement, first_visit y click. Sigue pendiente comprobar la recepción de los nuevos eventos.

### Validación pendiente
- Validar en DebugView con una propiedad de prueba autorizada y una sesión de depuración aislada. Comparar los eventos y parámetros con las filas 02 a 10, comprobar que un clic general no derive pedido, verificar el derivado y los informes tras el procesamiento. No enviar actividad de prueba al flujo productivo.

### [Exploración guardada con seis pestañas](https://analytics.google.com/analytics/web/#/analysis/a409063733p555398414/edit/EfcJKQ0vTXixk-h4HJPtVQ)

Usar 28 días completos, hasta ayer, en la zona de la propiedad. Tras publicar limitar el inicio a la fecha de activación. Abrir Explorar → LADO A DISCOS · Catálogo y pedidos.

| Nombre | Técnica y configuración |
|---|---|
| Contactos | Formato libre por contact_origin, filtro whatsapp_click, recuento de eventos y usuarios totales. |
| Discos | Formato libre por ID y nombre del artículo con artículos vistos y agregados al carrito. |
| Géneros | Formato libre por genre con filter_genre y recuento de eventos. |
| Demanda sin resultados | Formato libre por término y genre, filtro search_no_results y frecuencia descendente. Para la tasa usar ambos eventos por separado en el mismo período. |
| Desde ficha | Embudo cerrado de usuarios con pasos indirectos view_item → add_to_cart con action_origin product_detail → view_cart → whatsapp_order_click. |
| Desde catálogo | Embudo cerrado desde add_to_cart con action_origin catalog → view_cart → whatsapp_order_click. Se omite la ficha. |

Para cada embudo dividir usuarios del paso por usuarios del anterior y pedidos por usuarios del primer paso. Si falta un paso obligatorio, el usuario queda fuera de los siguientes. No dividir por cero. El embudo mide usuarios y no atribuye necesariamente todos los pasos al mismo disco.

## Search Console

La captura de ladoadiscos.com muestra 68 páginas indexadas, 28 excluidas, 17 duplicadas y ningún sitemap enviado. Google eligió la ficha 006 de Al Jolson para la URL con parámetro de Sinatra. Esta observación no determina la causa ni demuestra que afecte igual a las otras 16 URLs.

- Confirmar en Search Console la verificación de propiedad y los permisos. El dominio ladoadiscos.com ya está vinculado y los informes Queries y Google organic search traffic mostraron datos.
- Referencia del informe por páginas del 28/11 al 25/12 de 2026 según captura de GA4. 214 impresiones y 8 clics, 7 en portada y 1 en ficha. CTR 3,74 % y posición media 10,15.
- Tras publicación autorizada comprobar HTTP 200 en sitemap.xml y robots.txt de https://www.ladoadiscos.com, inspeccionar portada, Sinatra y Al Jolson, comparar canónica declarada y elegida, verificar redirecciones y usar la [prueba de resultados enriquecidos](https://search.google.com/test/rich-results). Registrar fecha, advertencias y resultados.
- Solo entonces enviar el sitemap en Search Console, controlar última lectura y páginas descubiertas. Esperar el nuevo rastreo antes de dar por corregida la asociación.
