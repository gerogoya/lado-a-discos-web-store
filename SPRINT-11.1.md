# Sprint 11.1 - Mejoras SEO

**LADO A DISCOS · 17 historias · Desarrollo local y validación en curso**

[Resultados por historia, guía manual y pendientes de publicación](SPRINT-11.1-QA.md)

Queremos saber cómo los visitantes descubren discos, cuáles buscan sin encontrarlos y cuándo pasan del catálogo a WhatsApp. En paralelo, facilitar que Google encuentre las fichas publicadas en el Sprint 11 y entienda su contenido.

## Reglas comunes

- Prioridad alta salvo donde se indica media. Cada casilla representa un criterio pendiente de verificar.
- Aplicar a toda la medición el consentimiento vigente, la exclusión por navegador y el bloqueo del administrador. Evitar duplicados por renderizados, hidratación y navegación interna.
- Usar el mismo identificador estable del catálogo en todos los eventos de producto. En `items[]` incluir `item_id`, `item_name`, artista en `item_brand`, género en `item_category`, precio unitario y cantidad cuando estén disponibles. Expresar valores monetarios en ARS y calcular totales con precios reales.
- No enviar teléfonos, mensajes de WhatsApp, datos personales ni URLs con texto de consultas privadas. Revisar también el evento automático de enlaces salientes. Conservar la navegación y la compra aunque GA4 falle.
- Usar datos simulados para pruebas locales. Separar la evidencia local, la validación en GA4 y las comprobaciones en producción. No marcar como verificado lo que quede pendiente por permisos o publicación.

## Medición de la tienda

### 11.1.01 · Exclusión por navegador

Como administrador quiero recorrer la tienda desde las dos PC y los dos iPhone sin alterar las métricas.

- [ ] Abrir `/?tracking=off` guarda la exclusión en localStorage antes de cargar GA4 o enviar la primera vista. También detiene el envío si la etiqueta ya estaba cargada.
- [ ] La exclusión persiste al recargar, cerrar y volver a abrir el navegador o cambiar de red. Otro navegador o perfil conserva su propia preferencia. Documentar que borrar los datos del sitio la elimina.
- [ ] `/?tracking=on` elimina la exclusión sin conceder consentimiento ni reenviar actividad anterior. Si existe consentimiento se registra una sola vista de la página limpia.
- [ ] Ambas acciones muestran una confirmación accesible y quitan solo el parámetro de control de la URL sin recargar. Un valor inválido no modifica la preferencia.

### 11.1.02 · Contactos y pedidos por WhatsApp

Como vendedor quiero distinguir consultas generales, interés por un disco y pedidos desde el carrito.

- [ ] Enviar un único `whatsapp_click` por activación con `contact_origin` igual a `homepage` para el botón flotante, `product_detail` para Consultar o `cart` para Pedir por WhatsApp.
- [ ] En la ficha incluir disco y artista. En el carrito incluir los productos, `item_count`, `value` y `currency`. El botón general no inventa productos.
- [ ] El carrito vacío y el enlace de privacidad no generan este evento. El enlace conserva el mensaje y el destino originales sin esperar la respuesta de Analytics.
- [ ] En GA4 se distinguen los tres orígenes. Solo el clic desde el carrito cuenta como intención de pedido según 11.1.15. Ningún clic acredita mensaje enviado ni venta.

### 11.1.03 · Agregar al carrito

Como vendedor quiero comparar los discos agregados desde el catálogo y desde la ficha.

- [ ] Emitir `add_to_cart` tras una incorporación efectiva desde Agregar o Agregar al carrito, con `action_origin` igual a `catalog` o `product_detail`.
- [ ] Enviar solo los artículos incorporados, con cantidad, moneda y valor del incremento.
- [ ] Restaurar un carrito guardado, pulsar En carrito o rechazar un duplicado no aumenta el conteo.

### 11.1.04 · Filtros de género

Como responsable del catálogo quiero saber qué géneros se eligen y cuántos discos encuentra el visitante.

- [ ] Emitir `filter_genre` al cambiar el género por acción del usuario en escritorio o móvil, con `genre` y `results_count` calculado tras aplicar todos los filtros activos.
- [ ] Registrar la eliminación del filtro como `Todos`. No contar la carga inicial, la misma selección ni cambios de búsqueda como clics de género.
- [ ] Verificar una selección con resultados, otra sin coincidencias y el restablecimiento desde el control móvil.

### 11.1.05 · Búsqueda interna

Como vendedor quiero conocer los términos buscados sin contar cada pulsación.

- [ ] Emitir `search` con `search_term` y `results_count` después de un segundo sin cambios, con catálogo cargado y resultados actualizados.
- [ ] Normalizar espacios y mayúsculas. Cancelar búsquedas pendientes al borrar o abandonar la página y evitar duplicados consecutivos del mismo término.
- [ ] No enviar entradas vacías ni términos con posibles correos, teléfonos u otros datos personales. Probar escritura rápida, pegado y borrado.

### 11.1.06 · Búsquedas sin resultados

Como comprador de inventario quiero detectar demanda que el catálogo actual no satisface.

- [ ] Por cada búsqueda válida con cero coincidencias enviar también un único `search_no_results` con el mismo término seguro, género activo y contador cero.
- [ ] Distinguir búsquedas con género restringido de las realizadas sobre todo el catálogo. No registrar ceros durante la carga ni ante errores.
- [ ] El informe permite ordenar términos por frecuencia. La tasa de búsquedas fallidas divide `search_no_results` por `search` sin sumar ambos conteos.

### 11.1.07 · Visualización de producto

Como vendedor quiero medir el interés por cada disco aunque el visitante llegue directamente desde Google.

- [ ] Enviar `view_item` una vez por apertura válida de ficha, tanto por URL directa como por navegación interna, con el producto, valor y moneda correspondientes.
- [ ] Comprobar ficha estática y ruta alternativa cuando ambas estén disponibles. Mantener el mismo ID y evitar duplicados por actualización de datos.
- [ ] Una ficha inexistente o una carga fallida no genera vistas de producto. Conservar el `page_view` existente sin duplicarlo.

### 11.1.08 · Apertura del carrito

Como vendedor quiero medir cuántas personas revisan los discos antes de pedirlos.

- [ ] Al pasar de cerrado a abierto con artículos, emitir un `view_cart` con todas las líneas, cantidades, moneda y total visible.
- [ ] Modificar el contenido mientras está abierto no genera otra apertura. Cerrar y volver a abrir con artículos genera una nueva.
- [ ] Excluir aperturas vacías del embudo comercial y verificar el caso de carrito restaurado.

### 11.1.09 · Quitar del carrito · Prioridad media

Como vendedor quiero identificar qué productos se retiran antes de iniciar un pedido.

- [ ] Emitir `remove_from_cart` únicamente tras una eliminación efectiva, con artículos retirados, cantidades, moneda y valor retirado.
- [ ] Verificar eliminación parcial y del último artículo. Si existe vaciado completo, registrar todas las líneas retiradas una sola vez.
- [ ] Cerrar el carrito o restaurar su estado no cuenta como eliminación.

### 11.1.10 · Selección desde el catálogo · Prioridad media

Como responsable de la tienda quiero saber qué artículos atraen clics desde una lista.

- [ ] Registrar un `select_item` al activar la portada o Ver más, con identificación de la lista, producto y posición en el orden visible tras los filtros.
- [ ] Comprobar clic, teclado y toque. Evitar doble conteo por controles anidados.
- [ ] Entrar por enlace directo o agregar desde la tarjeta no genera una selección de ficha.

## SEO e indexación

### 11.1.11 · Sitemap XML automático

Como administrador quiero que cada publicación SEO actualice las páginas que Google puede descubrir.

- [ ] Generar `/sitemap.xml` en la exportación estática del Sprint 11 con la portada y las URL canónicas absolutas de las fichas públicas indexables.
- [ ] Excluir duplicados, administración, parámetros, rutas alternativas y productos retirados. Usar fechas de modificación solo cuando sean fiables.
- [ ] Validar XML, dominio y existencia de cada destino en la exportación. Simular alta y baja entre dos publicaciones y comprobar el cambio de URLs.
- [ ] Tras publicar, verificar respuesta HTTP 200 y lectura del archivo desde el dominio público.

### 11.1.12 · Datos estructurados de producto

Como visitante de Google quiero encontrar información de cada edición coherente con su ficha.

- [ ] Incluir JSON-LD de tipo `Product` en el HTML inicial de cada ficha indexable, con nombre, artista, imagen absoluta, identificador y descripción disponibles.
- [ ] Reflejar en `Offer` la URL canónica, precio en ARS, disponibilidad y condición real cuando corresponda. No inventar precios, estado, stock ni reseñas.
- [ ] Validar fichas nuevas, usadas y sin disponibilidad, caracteres especiales y datos incompletos. Comparar HTML, JSON-LD y contenido visible para la misma publicación.
- [ ] Probar ejemplos con la prueba de resultados enriquecidos de Google y documentar advertencias. La aparición de resultados enriquecidos depende de Google.

### 11.1.13 · Robots e indexación administrativa · Prioridad media

Como administrador quiero permitir el rastreo de las páginas públicas y mantener el panel fuera del índice.

- [ ] Exportar `/robots.txt` con la referencia absoluta al sitemap y sin bloquear catálogo, fichas ni recursos necesarios para renderizarlas.
- [ ] Comprobar `noindex` en el HTML de las rutas administrativas. Permitir que los robots puedan leer esa directiva y mantener la autenticación independiente.
- [ ] Verificar que las fichas públicas no heredan `noindex` y comprobar ambos archivos en la exportación y tras la publicación.

### 11.1.14 · Google Search Console

Como administrador quiero conocer consultas orgánicas, impresiones, clics, CTR, posición e indexación.

- [ ] Revisar propiedad, dominio canónico, verificación, permisos y vínculos existentes antes de crear configuraciones nuevas.
- [ ] Confirmar la vinculación con el flujo web correcto de LADO A DISCOS en GA4 y la disponibilidad de los informes de Search Console.
- [ ] Enviar el sitemap cuando esté publicado y comprobar el estado de lectura. Inspeccionar portada y dos fichas representativas.
- [ ] Documentar evidencia, fecha y cualquier permiso, procesamiento o indexación pendiente. Separar consultas de Google de búsquedas internas.

### 11.1.17 · Corrección de canonical e indexación individual de productos

Como comprador quiero encontrar en Google la ficha del disco que busco y acceder al producto correcto.

Search Console seleccionó como canónica de Frank Sinatra – That's Life la URL de Al Jolson – Los 20 Grandes Éxitos. Queda por investigar la causa.

- [ ] Cada disco publicado tiene una URL principal única y estable.
- [ ] Cada ficha principal declara su propia URL absoluta en una única etiqueta `rel="canonical"`.
- [ ] Cada producto tiene un título y una descripción SEO específicos.
- [ ] El HTML inicial exportado incluye el artista y el título del disco antes de ejecutar JavaScript.
- [ ] El sitemap incluye exclusivamente URLs canónicas.
- [ ] Los enlaces existentes compartidos por WhatsApp y redes sociales siguen abriendo el disco correcto.
- [ ] Las pruebas automatizadas verifican que dos discos distintos tengan contenido y canónicas diferentes y que los enlaces anteriores conserven el producto correcto.

## Informes y calidad

### 11.1.15 · Configuración e informes de GA4

Como responsable de la tienda quiero analizar el recorrido de compra y comparar los canales de contacto.

- [ ] Revisar la propiedad LADO A DISCOS - Web (555398414), su flujo, medición mejorada, definiciones y eventos existentes. Evitar duplicar configuraciones o exponer enlaces de WhatsApp con mensajes.
- [ ] Usar dimensiones nativas cuando existan. Registrar parámetros necesarios como dimensiones de evento para origen de contacto, origen de agregado y género, y métricas numéricas para resultados y cantidad si hacen falta.
- [ ] Derivar `whatsapp_order_click` de `whatsapp_click` solo cuando `contact_origin=cart` y marcar el derivado como evento clave. No emitir `purchase`. Contar contactos totales únicamente con el evento original.
- [ ] Preparar exploraciones de WhatsApp por origen con eventos y usuarios, productos vistos y agregados, géneros y términos sin resultados. Documentar cómo acceder a cada una.
- [ ] Medir el embudo de usuarios desde ficha a agregado, apertura y pedido. Contemplar por separado el agregado directo desde catálogo. Documentar período, denominadores y pasos omitidos.

### 11.1.16 · Pruebas automatizadas y DebugView

Como QA quiero comprobar la exactitud de la medición y evitar regresiones en la tienda.

- [ ] Ampliar las pruebas existentes de Analytics con Playwright en escritorio y móvil. Interceptar envíos y comprobar nombres, parámetros, orden, cantidades y ausencia de duplicados.
- [ ] Cubrir consentimiento aceptado, rechazado y revocado, exclusión persistente, reactivación, administrador, navegación interna, recargas y GA4 bloqueado. Comprobar que carrito y WhatsApp siguen funcionando.
- [ ] Validar exportación SEO, sitemap, robots, canónicas y JSON-LD con datos de prueba. Conservar las pruebas previas del Sprint 11.
- [ ] En una sesión de depuración autorizada validar los eventos en GA4 DebugView sin enviar mensajes reales. Verificar por separado el evento derivado y los informes cuando GA4 termine de procesarlos.
- [ ] Entregar resultados por historia, evidencia y pendientes. Reservar la aceptación visual al usuario y distinguir pruebas móviles simuladas de verificaciones en iPhone real.

## Orden de trabajo propuesto

1. Revisar estado local, consentimiento y medición actual. Acordar los parámetros de 11.1.15 antes de instrumentar.
2. Completar 11.1.01 a 11.1.10 con pruebas incrementales de 11.1.16.
3. Resolver 11.1.17 antes de generar el sitemap. Integrar 11.1.11 a 11.1.13 en la exportación existente y validar localmente.
4. Separar la publicación y los ajustes externos de 11.1.14 a 11.1.16 de los cambios locales. Registrar qué requiere acceso o autorización adicional.
