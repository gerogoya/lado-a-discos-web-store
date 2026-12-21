# Sprint 9 — Ficha de producto

21 de diciembre de 2026 · Rama `gfg/sprint-9`

## Galería y diseño

- La galería queda centrada sobre la ficha en escritorio y móvil. La foto ocupa hasta 760 px y la ficha hasta 1120 px.
- Cada foto, incluida la vista ampliada, usa la versión WebP de hasta 1200 px. Si falla, se carga el original.
- Se reutiliza la generación automática del Sprint 8 al guardar fotos nuevas en el administrador. Se mantienen las variantes de 160, 640 y 1200 px.

## Descripción

- El administrador permite crear y editar descripciones de hasta 2000 caracteres.
- La ficha muestra los primeros 600 caracteres. Si hay más texto, «Ver más» despliega el resto y «Ver menos» vuelve a contraerlo. Las acciones de compra y consulta quedan debajo.
- La migración `20261221000000_product_description_length.sql` amplía la restricción de PostgreSQL sin modificar las descripciones existentes. Debe aplicarse antes de publicar el administrador.

## Pruebas locales

Se verificaron la generación WebP y el comportamiento de la ficha con datos simulados a 1440, 390 y 360 px, incluyendo la recuperación de la foto original y descripciones de 600 y 2000 caracteres.
