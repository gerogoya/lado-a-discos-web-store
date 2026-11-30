# Sprint 8 — imágenes y consumo de Storage

Fecha: 2026-11-23. Estado actualizado 2026-11-30: thumbnails implementados en el branch y generados en Cloud; despliegue del frontend pendiente.
Branch local: `gfg/sprint-8`, creado desde `origin/main` actualizado, commit `db9c65c`.

## Revisión del proyecto

- Next.js 16 / React 19 / TypeScript, exportación estática a GitHub Pages y Supabase Storage. `next.config.mjs` configura `images.unoptimized: true`.
- `components/Storefront.tsx` usa `product.photos[0]` para tarjetas, carrito y destacado: cambiar las dimensiones HTML no reduce el archivo descargado.
- `components/ProductGallery.tsx` usa las fotos grandes para detalle y zoom.
- `components/admin/ProductImageEditor.tsx` acepta JPEG, PNG, WebP, GIF y AVIF, hasta 50 MiB por archivo y cinco imágenes por disco.
- `lib/supabase/product-gallery.ts` sube desde el navegador y guarda mediante `save_product_gallery`, con control de concurrencia y limpieza de imágenes retiradas.
- `product_images` tiene una ruta por original, sin referencias a thumbnails. La migración inicial de `product-images` no fija tamaño ni MIME; esto no certifica la configuración actual de producción.
- La carga de imagen de portada usa otro flujo y el bucket `site-assets`, cuya migración permite hasta 50 MiB.
- Las 53 imágenes de `public/products` promedian unos 213 KB. Son archivos locales históricos: no representan necesariamente las fotos actuales de Supabase ni su consumo.
- Existía un cambio local en `next-env.d.ts` antes de comenzar; se conserva.

## Cambio 1: thumbnails persistidos

1. Generar dos variantes WebP por foto: catálogo de hasta 640 px de lado mayor y carrito de hasta 160 px, sin ampliar imágenes pequeñas ni recortar el archivo. Calidad inicial 80, ajustable tras revisión visual. Objetivos orientativos: 30–100 KB y 5–15 KB respectivamente, no garantías de peso.
2. Guardarlas como archivos separados en Storage y agregar referencias opcionales por imagen. Mantener las rutas y el contenido de las imágenes grandes para detalle y zoom.
3. Generar las variantes en el navegador al subir una foto desde el admin. Comprobar que el resultado sea WebP. No requiere un servidor Next.js ni transformaciones dinámicas de Supabase.
4. Usar la variante correspondiente en catálogo y carrito. Si no hay referencia o falla su descarga, mostrar la imagen grande actual; evitar bucles de reintento. Conservar el placeholder cuando tampoco haya una foto válida.
5. Extender tipos, mapeo y RPC de galería manteniendo compatibilidad con imágenes anteriores, portada elegida, reordenamiento y control de concurrencia. Publicar referencias solo después de subir los archivos; un fallo de thumbnail debe dejar disponible el original y permitir reintento informado.
6. Limpiar originales y variantes retirados de la galería; contemplar archivos huérfanos por subidas parciales. Rutas estables para reintentos, nuevas rutas al reemplazar contenido y caché prolongada para archivos inmutables.
7. Crear un script Node con Sharp para generar thumbnails de las imágenes existentes. Incluir simulación, lotes, reanudación, omisión de variantes ya completas y reporte de éxitos/errores/pesos. Descargar cada original una vez para producir ambas variantes. No reemplazar ni recomprimir las fotos grandes existentes.
8. Revalidar la relación con el original antes de registrar resultados del script para no deshacer cambios simultáneos del admin. Las credenciales privilegiadas permanecen fuera del cliente y de los reportes.

Los thumbnails se generan para todas las fotos de cada disco, permitiendo cambiar la portada sin un proceso adicional. El destacado grande del inicio conserva su imagen grande en este alcance; su tráfico debe medirse por separado. La imagen editorial de portada tampoco se sustituye por un thumbnail de catálogo.

## Cambio 2: nuevas cargas

Propuesta para fotos de producto y nuevas imágenes editoriales de portada:

| Parámetro | Recomendación |
| --- | --- |
| Formato admitido | WebP estático (`.webp`, `image/webp`) |
| Tamaño máximo | 2 MiB: 2.097.152 bytes por archivo; indicar claramente la unidad en la UI |
| Resolución de exportación y límite propuesto | Hasta 2400 px en el lado mayor, conservando proporción |
| Calidad de exportación inicial | 82–85 sobre 100, con inspección de etiquetas, texto y estado del disco |
| Peso habitual buscado | Aproximadamente 300–800 KB; depende de la fotografía |
| Cantidad por producto | Conservar cinco imágenes |

Flujo: foto de iPhone → conversión externa desde HEIC/JPEG a WebP → reducción de dimensiones y orientación correcta → subida → generación automática de thumbnails. Exportar en sRGB y eliminar metadatos de ubicación en la herramienta externa. El sitio conserva el WebP grande recibido y genera solo sus miniaturas.

Validar antes de subir: extensión, MIME, firma del archivo, decodificación, imagen estática, peso y dimensiones. Mostrar errores con el nombre del archivo y el límite correspondiente. Reflejar formato y peso también en ambos buckets de Supabase; estos controles del bucket no sustituyen una validación profunda del contenido. La validación de dimensiones y contenido en el navegador no es una garantía frente a clientes que eviten el admin.

Aplicar restricciones a nuevas subidas, manteniendo acceso, reordenamiento y eliminación de imágenes antiguas en otros formatos. Actualizar fixtures y scripts de carga para que respeten los nuevos límites. Las credenciales y permisos de administración existentes deben mantenerse.

## Secuencia y aceptación

1. Confirmar esta propuesta antes de implementar, según la solicitud de revisar primero el alcance.
2. Implementar y validar localmente migración compatible, thumbnails, fallback y restricciones de carga.
3. Verificar que catálogo y carrito soliciten sus variantes y no descarguen además el original por esos componentes. Separar las solicitudes del destacado grande.
4. Verificar detalle y zoom con originales, cambio de portada, reordenamiento, eliminación, permisos y cargas fallidas/reintentadas.
5. Probar WebP válido, archivo disfrazado, animado, corrupto, exceso de peso/dimensiones y los valores exactos de frontera; conservar operativas las imágenes antiguas.
6. Probar el script dos veces y con interrupción: no duplicar archivos ni alterar originales. Revisar fotos reales en móvil y escritorio, especialmente texto y defectos del vinilo.
7. Ejecutar typecheck, pruebas relevantes y exportación estática. Preparar despliegue compatible antes de aplicar restricciones en producción.
8. Para la conversión de producción, inventariar primero, mostrar simulación y aplicar por lotes. Medir bytes transferidos antes/después para la misma navegación y contrastar egress con volumen de visitas comparable.

No se ejecutaron pruebas de funcionalidad en esta etapa de propuesta, ni migraciones, conversión de imágenes, cambios en Supabase o despliegues.

## Efecto esperado y límites

Cached Egress también contabiliza bytes servidos desde la caché del CDN. El ahorro proviene de entregar archivos más pequeños; una caché de navegador adecuada puede evitar solicitudes repetidas. No se promete un porcentaje global sin medir imágenes actuales y tráfico. La generación histórica consume una descarga inicial de cada original y las variantes aumentan algo el almacenamiento.

WebP es la recomendación práctica por compresión y compatibilidad. Los valores de tamaño, resolución y calidad de esta propuesta son criterios del proyecto que deben validarse con sus fotos, no límites oficiales del formato.

Fuentes técnicas:

- [WebP — Google](https://developers.google.com/speed/webp/)
- [Supabase: bandwidth y egress](https://supabase.com/docs/guides/storage/serving/bandwidth)
- [Supabase: restricciones de buckets](https://supabase.com/docs/guides/storage/buckets/creating-buckets)
- [Supabase: transformaciones dinámicas, disponibles en Pro o superior](https://supabase.com/docs/guides/storage/serving/image-transformations)


## Implementación del primer cambio

Se implementaron variantes WebP de 640/160 px, generación desde el admin, limpieza al retirar fotos y fallback de descarga. Detalle, zoom y destacado conservan originales.

Decisión técnica: rutas deterministas junto al original, con sufijo .thumb-v1-640.webp / .thumb-v1-160.webp, sin migración SQL. Las imágenes antiguas provocan una petición fallida de miniatura antes del fallback hasta ejecutar la conversión. El reporte del script permite identificar pendientes.

Comandos:
- npm run test:thumbnails
- npm run images:thumbnails (simulación; requiere URL y service role en entorno local)
- npm run images:thumbnails -- --apply (escritura explícita)

El script pagina de a 100 registros, omite variantes existentes y permite reanudación. Conserva originales y revalida su relación antes de subir; evitar editar/eliminar imágenes durante la conversión para prevenir archivos huérfanos por concurrencia. No se ejecutó contra producción.

Validación: typecheck y build correctos; Chromium comprobó generación WebP real, tamaños, no ampliación, archivo corrupto y fallback de datos locales; Sharp comprobó ambas dimensiones. No se verificaron aún las subidas/limpieza contra Supabase ni el flujo visual completo.

Las restricciones de nuevas cargas del segundo cambio siguen pendientes.

## Conversión Cloud completada — 2026-11-30

- Simulación: 153 fotos, 306 variantes pendientes, sin errores.
- Ejecución: 306 variantes generadas, 0 errores. Se conservaron originales, productos y galerías.
- Auditoría posterior: los 153 originales mantienen 380.266.069 bytes; los 306 thumbnails suman 5.679.456 bytes.
- Las 79 portadas del catálogo pasan de 144.005.111 a 2.892.592 bytes (97,99 % menos). Es peso del conjunto de portadas, no medición de carga inicial ni de la home completa.
- Chromium y Sharp: prueba de generación correcta. Se amplió la prueba de galería para thumbnails, carrito, fallback y limpieza. La ejecución inicial detectó que localhost:3000 usa Cloud y se detuvo por su protección; la prueba en instancia local aislada quedó pendiente por permiso de ejecución rechazado.
- No se desplegó el frontend ni se hizo push. Los archivos WebP ya existen en Cloud; la web publicada necesita el despliegue del branch para usar sus nuevas rutas.
- Reportes locales: .local/image-audit/thumbnails-apply.json y .local/image-audit/report.json.


## Destacado WebP — 2026-11-30

- El destacado usa una variante de hasta 1200 px de lado mayor, calidad 82, sin ampliar fotos pequeñas y conservando proporciones.
- Ruta: original.ext.thumb-v1-1200.webp; fallback al original si la descarga falla.
- Las nuevas cargas desde Admin generan 640, 160 y 1200 px. La limpieza de galería incluye las tres variantes.
- El script histórico omite los archivos existentes y genera la variante nueva para todas las fotos, permitiendo cambiar de portada/destacado.
- TypeScript y comprobación sintáctica correctos. Pruebas visuales y funcionales manuales a cargo del usuario.
- El frontend sigue pendiente de despliegue.

Resultado Cloud: 153 variantes de 1200 px generadas, 306 anteriores conservadas, 0 errores. Las cinco portadas destacadas pasan de 15.877.703 bytes a 574.606 bytes (96,38 % menos). Se conservaron todos los originales. El conjunto completo de variantes de 1200 px ocupa 18.814.154 bytes. Pendiente revisión manual y despliegue del frontend.
