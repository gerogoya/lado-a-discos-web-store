# Sprint 11 · Catálogo SEO

## Activación pendiente de autorización

1. Aplicar la migración 20261226000000_catalog_seo.sql antes de activar el workflow. La primera revisión queda pendiente hasta la primera publicación.
2. Configurar en Supabase los secretos SEO_GITHUB_REPO (propietario/repositorio), SEO_GITHUB_TOKEN (token limitado a ese repositorio con Actions de escritura) y SEO_CALLBACK_SECRET (valor aleatorio de alta entropía). Usar el mismo SEO_CALLBACK_SECRET como secreto de GitHub Actions. Ninguno lleva prefijo NEXT_PUBLIC_.
3. Desplegar la función catalog-seo con supabase/config.toml. La función valida la sesión con is_admin mediante PostgREST y autentica los avisos del workflow con el secreto compartido. Mantener las variables públicas existentes de URL y clave publicable.
4. Restringir el entorno github-pages a main. Integrar el workflow en main solo cuando los pasos anteriores estén listos. La publicación automática por push a main se conserva. Las ediciones en Supabase se agrupan hasta la solicitud del panel.

## Comprobación local

- Ejecutar node --test scripts/test-seo.mjs para simular GitHub, permisos y respuestas de catálogo.
- Para la exportación usar npm run build con GITHUB_PAGES=true, NEXT_PUBLIC_BASE_PATH y las variables públicas de Supabase. Ejecutar node scripts/validate-seo-html.mjs con el mismo prefijo. El build local de prueba usa node scripts/build-local-export.mjs con Docker.
- Con la exportación disponible, ejecutar node --env-file=.env.local scripts/test-seo-admin.mjs con el mismo prefijo y URL pública usada en el build. Chrome intercepta las peticiones para simular el backend.
- Confirmar en el panel la hora de la última publicación. Si falta el aviso final durante 45 minutos se habilita el reintento. Verificar antes el resultado del workflow en GitHub.

La tienda reconsulta Supabase al abrir cada ficha. El HTML ya publicado puede conservar información anterior hasta la publicación siguiente. El navegador puede omitir la advertencia al cerrar o recargar. Las revisiones pendientes permanecen en la base de datos.
