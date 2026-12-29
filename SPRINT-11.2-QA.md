# Sprint 11.2 · QA local

## Recorrido manual · Gero confirmó que completó la verificación local

Usar http://localhost:3000 en escritorio y a 390 px y 320 px. No abrir producción. No enviar mensajes ni publicar SEO.

1. Con consentimiento aceptado, abrir el carrito vacío. WhatsApp debe estar inactivo. Agregar desde grilla y ficha, abrir, cerrar, quitar y comparar ID, cantidad y precio. Revisar en DevTools la cola local window.dataLayer. Cada clic en WhatsApp desde ficha o carrito con productos aporta un contacto. Portada solo registra homepage. No enviar mensajes.
2. Desplazarse hasta la mitad de una tarjeta, alejarse y volver. Esperar un view_item_list del disco en catalog. Verificar que ampliar la lista no repita los anteriores. Abrir la ficha y comparar item_id e index de select_item. Volver al catálogo y cambiar búsqueda y filtro.
3. Esperar una vuelta de destacados, probar pausa, avance y retroceso. Una exposición por disco en featured. Fuera de pantalla no contar rotaciones. El clic debe abrir la ficha con un select_item de la posición correcta.
4. Buscar un título existente y otro inexistente. Esperar un segundo por término. El recuento debe reflejar todas las coincidencias incluso si exceden 24. Solo el segundo genera search_no_results. No usar datos personales.
5. En /admin antes de iniciar sesión no hay indicador. Iniciar sesión. Si hace falta, abrir /?tracking=on en otra pestaña local. Comprobar estado sin excluir, pulsar Excluir este navegador y recargar. Debe conservarse el estado verde y desaparecer el botón. Verificar en otra pestaña del mismo origen que /?tracking=off conserva el bloqueo y /?tracking=on lo retira sin conceder consentimiento. Probar rechazo y revocación. En localhost y 127.0.0.1 no debe haber solicitudes a Google Analytics ni Tag Manager. Las preferencias de ambos orígenes son independientes.
6. Comprobar buscador crema, icono de filtros y ausencia del contador público. Con 87 discos esperar 24, 48, 72 y 87. El botón desaparece al final. Buscar y filtrar reinicia a 24 como máximo. Confirmar el total en admin. En el diálogo SEO revisar texto oscuro y foco visible de Volver al panel. La revisión local deshabilita el aviso por SEO pendiente. Si no se abre, usar solo en DevTools local document.querySelector(".seo-dialog").showModal() y cerrar con Volver al panel.

## Informe GA4 reproducible · lectura del 29/12/2026

Propiedad 555398414. run_report con date_ranges del 2026-12-01 al 2026-12-28 inclusive, zona America/Buenos_Aires. Combinar por AND hostName EXACT www.ladoadiscos.com y eventName IN_LIST [search, search_no_results]. Dimensiones eventName, searchTerm (search_term), customEvent:genre. Métricas eventCount, totalUsers, customEvent:results_count. Ordenar por eventCount descendente. Repetir sin género para únicos por término. No sumar usuarios de filas. Revisar y omitir términos sensibles antes de compartir. Separar (not set) de términos válidos.

| Término | Género del fallo | Búsquedas | Fallos | Usuarios con fallo | Resultados informados |
|---|---|---:|---:|---:|---:|
| wham | Todos | 1 | 1 | 1 | 0 |

Es la misma búsqueda en dos eventos. La señal de fallo es search_no_results. Una métrica agregada cero sola no demuestra presencia del parámetro. Si falta el evento de fallo, no inferir cero resultados. Si falta género, dejar sin clasificar. No extrapolar demanda con una observación.

Control adicional por hostName y date con page_view sin filtro de host. 127.0.0.1 tuvo 25 vistas el 21, 32 el 22 y 5 el 26 de diciembre, 62 en total y dos usuarios en el período. Sin filas localhost. Esto no demuestra fuga actual. El dominio público tuvo 278 vistas y 37 usuarios. Sin filas de whatsapp_click ni whatsapp_order_click para ese dominio y período. Admin MCP confirmó whatsapp_order_click una vez por evento y purchase predeterminado. La condición cart surge de la auditoría anterior y no se expone en el listado de claves.

## Evidencia automática local

- npm.cmd run test:admin -- tests/analytics-pageviews.spec.ts · 24 de 24 pasaron en Chrome, con datos de prueba y etiqueta interceptada. Incluye carrito, detalle, portada, consentimiento, exclusión, ambos hosts, scroll, tandas, filtros, rotación y regreso desde la ficha.
- tests/sprint-11-2-admin.spec.ts · pendiente. El primer intento restringido a servidores locales devolvió Failed to fetch al autenticar. La versión con sesión simulada quedó sin ejecutar. No se confirmó el destino de Supabase de la app abierta. Antes de ingresar al panel confirmar que se inició con npm.cmd run dev:local y que Supabase apunta a localhost o 127.0.0.1.
- Consulta de CTR aceptada por GA4. Hay selecciones históricas sin impresiones comparables. Calcular solo desde la publicación autorizada.
