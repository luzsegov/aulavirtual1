# Informe de auditoría del proyecto

Fecha: 13 de junio de 2026

## Alcance

Se revisaron la estructura completa del repositorio, los tres manifiestos de npm, los servidores Express, el servidor estático, el frontend React, la interfaz clásica, los scripts auxiliares, la documentación, el volcado SQL y los archivos multimedia versionados.

## Correcciones realizadas

### Seguridad y configuración

- Se añadieron `bcryptjs` y `dotenv` como dependencias declaradas donde realmente se usan.
- El backend modular ahora cifra las contraseñas nuevas con bcrypt, acepta temporalmente registros antiguos en texto plano y los migra a hash después de un login correcto.
- Se eliminaron contraseñas de PostgreSQL codificadas en el código y en las plantillas. Se añadieron `.env.example` para raíz, backend y frontend.
- Se ocultaron mensajes internos de PostgreSQL en respuestas HTTP para evitar filtración de detalles técnicos.
- La subida de fotos se restringió a JPEG, PNG y WebP, con límite de 3 MB y extensión derivada del MIME permitido.
- Se bloqueó el escape del directorio público mediante rutas `..` en `legacy-server.js`.
- Se añadió manejo JSON de errores de subida y errores inesperados en el servidor clásico.

### Backend

- Se corrigieron las redirecciones de compatibilidad de login y registro para usar HTTP 307 y conservar el método POST y su cuerpo.
- Se ordenaron correctamente las rutas de salud, 404 y middleware de errores.
- Se añadió una respuesta 404 JSON explícita para rutas API inexistentes.
- Se corrigió la carga efectiva de `.env`, que antes estaba documentada pero no implementada.
- Se corrigió la documentación del esquema SQL (`../aula_virtual.sql`).

### Frontend y dependencias

- Se actualizó Vite de 5 a 8 y su plugin React para eliminar las vulnerabilidades reportadas en Vite/esbuild.
- Se actualizó ESLint, se eliminó `eslint-plugin-react` porque no se utilizaba y se añadieron las dependencias/configuración necesarias para JSX y globals del navegador.
- Se corrigió el script `npm run lint`, que usaba una opción incompatible con flat config.
- Se excluyó `dist/` del lint.
- Se eliminaron imports React innecesarios, variables sin uso y un import incorrecto de `Select` desde `Input`.

### Limpieza de estructura y código muerto

- Se eliminó el árbol React raíz `src/` y `vite.config.js`: no tenía script de ejecución, punto de entrada válido ni dependencias React/Vite declaradas y duplicaba al frontend mantenido en `frontend/`.
- Se eliminaron componentes, contextos, hooks y utilidades del frontend moderno que no tenían ninguna referencia desde el árbol ejecutable.
- Se eliminó `ProfilePage`, que era inalcanzable desde la navegación actual.
- Se eliminaron dos guías del frontend que describían JWT, `AuthContext` y funciones que no existen en la implementación actual.
- Se eliminó `legacy/temp_admin.html`, archivo temporal no referenciado.
- Se eliminó una imagen subida duplicada byte a byte y no referenciada por código ni por el volcado SQL. Se conservó la copia que sí aparece en `aula_virtual.sql`.
- Se actualizó la documentación de estructura para reflejar los archivos que realmente existen.

### Scripts npm

- Se corrigió `start:legacy`, que ejecutaba por error el servidor principal.
- Se sustituyeron cambios de directorio encadenados por `npm --prefix`, más claros y portables.
- Se retiró `build:backend`, que solo ejecutaba una instalación y no construía ningún artefacto.

## Verificaciones ejecutadas

- `npm run lint` en `frontend/`: sin errores ni advertencias.
- `npm run build` en `frontend/`: compilación de producción correcta con Vite 8.
- `npm audit` en raíz, `backend/` y `frontend/`: cero vulnerabilidades conocidas.
- `node --check` sobre servidores, scripts y todos los JavaScript del backend y de `legacy/`: correcto.
- Búsqueda de referencias a todos los archivos eliminados: sin referencias residuales.
- Búsqueda de duplicados por SHA-256: sin duplicados restantes fuera de dependencias y artefactos generados.
- `git diff --check`: sin errores de whitespace.
- Prueba HTTP real: servidor clásico respondió 200 y sirvió Aula Virtual; backend respondió `OK` en `/api/health` y 404 en una ruta inexistente.

La conexión y las operaciones reales de PostgreSQL no se probaron porque requieren credenciales y una instancia local con el esquema cargado.

## Revisión manual recomendada

### Crítico: autorización inexistente

Los endpoints confían en identificadores y roles enviados por el cliente. No hay sesiones firmadas, JWT ni middleware de autorización. Un cliente puede intentar consultar o modificar datos de otros usuarios, crear tareas o guardar calificaciones directamente. Se necesita definir un modelo de autenticación y permisos antes de exponer el sistema fuera de un entorno controlado.

### Alto: dos backends con lógica duplicada

`server.js` y `backend/src/` implementan dominios similares con rutas y comportamiento distintos. Esto ya produjo diferencias de seguridad, como el tratamiento de contraseñas. Conviene elegir una API canónica y migrar gradualmente la otra interfaz hacia ella.

### Alto: registro público frente a la política descrita

La documentación institucional afirma que solo el administrador da de alta usuarios, pero el frontend moderno expone registro público para estudiantes y docentes. Debe decidirse cuál comportamiento es correcto y restringir el endpoint si el alta debe ser administrativa.

### Alto: datos personales versionados

`aula_virtual.sql` contiene nombres, cédulas, correos, teléfonos y hashes de contraseñas; `legacy/uploads/` contiene fotos de perfil. Debe confirmarse que son datos ficticios o que existe autorización para almacenarlos en Git. Si son reales, se recomienda retirar el historial sensible y rotar credenciales.

### Medio: CORS sin restricciones

Ambos backends usan `cors()` sin lista de orígenes. Al incorporar autenticación real, debe definirse `CORS_ORIGIN` por entorno y limitar métodos y cabeceras.

### Medio: ausencia de pruebas automatizadas

El backend declara un script de test que falla de forma intencional y no hay pruebas unitarias ni de integración. Las prioridades sugeridas son autenticación, autorización, matrículas, carga de archivos y transacciones de calificaciones.

### Medio: validación de entrada limitada

La mayoría de rutas solo comprueba presencia de campos. Falta validación centralizada de tipos, rangos, roles, correo, fechas, notas e identificadores. Esto aumenta respuestas 500 evitables y datos inconsistentes.

### Bajo: compatibilidad del entorno de desarrollo

Vite 8 requiere Node `^20.19.0` o `>=22.12.0`. La auditoría se ejecutó con Node 24.16.0. Debe documentarse o fijarse esta versión para otros colaboradores y despliegues.

## Segunda pasada visual y funcional

Se realizó una prueba adicional el 14 de junio de 2026 con navegador real en resoluciones de escritorio (1280 x 720) y móvil (390 x 844).

### Correcciones adicionales

- Se corrigió el formulario clásico de login, que en móvil ocupaba únicamente la mitad derecha de la pantalla. Ahora utiliza todo el ancho disponible y conserva márgenes cómodos.
- Se corrigieron los botones del frontend React que mostraban texto blanco sobre fondo blanco o gris claro.
- Se añadieron estados de foco visibles y se mejoró el contraste de enlaces y botones de la portada clásica.
- Se eliminó una duplicación extensa de reglas en `legacy/index.css` y se reemplazó por una hoja consolidada y responsiva.
- Los cuatro accesos académicos de la portada ya no apuntan a páginas inexistentes; conducen al inicio de sesión.
- El botón de bienvenida dejó de ser un control sin acción y ahora abre el login.
- Se mejoraron etiquetas asociadas a campos y selects en el frontend React.
- Se añadieron márgenes responsivos a login y registro del frontend React.
- Se añadió comportamiento móvil al panel administrador.
- Se eliminó `legacy/login.js`, duplicado no cargado porque toda su lógica ya estaba integrada en `login.html`.
- Se protegió `calificaciones.html`: se eliminó el acceso de desarrollo que utilizaba silenciosamente el usuario 1 sin sesión.
- Se implementó `/api/contadores` en el servidor clásico y se corrigió el panel administrador, que consultaba un puerto y una ruta inexistentes.
- Se eliminaron alertas técnicas intrusivas y mensajes de depuración del panel administrador.
- Se separaron los puertos: aplicación clásica en 3000 y backend moderno en 3001. El frontend React, el proxy, las plantillas y la documentación quedaron alineados.
- Se añadieron health checks conscientes de PostgreSQL. Devuelven 503 y estado `DEGRADED` cuando la base de datos no está disponible.

### Pruebas adicionales superadas

- Todas las páginas HTML, hojas de estilo, scripts e imágenes locales referenciadas existen.
- Todas las páginas clásicas responden HTTP 200.
- Portada, login y registro no presentan desbordamiento horizontal en escritorio ni móvil.
- No se detectaron elementos visibles con color de texto idéntico a su fondo.
- No se detectaron IDs HTML duplicados.
- No quedan enlaces locales a páginas HTML inexistentes.
- La pantalla de calificaciones redirige al login cuando no existe una sesión docente válida.
- Los botones principales del frontend React conservan contraste y tamaño táctil en móvil.
- Lint, build, comprobación sintáctica, auditorías npm y `git diff --check` continúan pasando.

### Limitación de la prueba integral

PostgreSQL no está ejecutándose en el entorno auditado (`ECONNREFUSED`). Por esa razón no fue posible validar con datos reales el login, registro, matrículas, perfiles, tareas, calificaciones ni contadores. Los servidores y las interfaces arrancan correctamente, pero los flujos que consultan datos requieren iniciar PostgreSQL, crear `.env` desde las plantillas e importar `aula_virtual.sql`.
