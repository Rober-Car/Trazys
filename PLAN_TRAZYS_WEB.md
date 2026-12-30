# Plan y registro de Trazys Web

> Documento de coordinación para personas y asistentes de IA que trabajen en Trazys Web.
> Actualizar este archivo al terminar cada bloque de trabajo, antes de cerrar la tarea.
> Fecha de inicio: 2026-12-29.

## 1. Objetivo

Construir una única aplicación web **Trazys** conectada al Firebase existente del proyecto (`gestorpro-50e83`), que reúna las áreas de **ADMIN** y **CLIENTE**, incorpore **Rutinas** y quede preparada para **Trazys Access**.

La web debe compartir Firebase Authentication, Firestore y Storage con las apps Android. No se crea una base de datos paralela ni un backend alternativo.

## 2. Decisiones cerradas

- **Monorepo:** el código fuente web vive en `webapp/`, como carpeta hermana de `app/`, `appCliente/`, `functions/` y `web/`.
- **Salida de publicación:** el build se genera en `web/`, que es la carpeta pública declarada en `firebase.json`.
- **Stack:** React + TypeScript + Vite + React Router + Firebase Web SDK modular. HTML y CSS propios con tokens de diseño. Vitest + Testing Library para pruebas.
- **Node.js:** se usa solo como herramienta de desarrollo/compilación, nunca como backend. Versión mínima: **Node 24.12.0**, exigida por Firebase 13.5.1 (`webapp/package.json`).
- **Identidad:** colores Trazys `#1E88E5` y `#1565C0`, marca `branding/trazys-symbol.svg`. No se copian estilos de Jetpack Compose.
- **Legal:** `/privacidad`, `/terminos` y `/eliminar-cuenta` se conservan con el mismo contenido, CSS y URLs. Son archivos estáticos y no deben pasar por el enrutador de la SPA.
- **Seguridad:** tras el login se lee `usuarios/{uid}` y se validan `rol` y `activo`. La UI no sustituye a las Firestore Security Rules.
- **Fases:** Fase 1 Base web; Fase 2 Admin; Fase 3 Cliente; Fase 4 Rutinas; Fase 5 Trazys Access; Fase 6 integración Android-Web; Fase 7 calidad y publicación.
- **Límites actuales:** no modificar código Android, Room, migraciones, dependencias Gradle ni datos de producción. No desplegar Rules, Functions, índices ni Hosting sin autorización expresa.

## 3. Antes de modificar algo

1. Leer este archivo completo.
2. Leer `AGENTS.md` y respetar sus reglas (en especial la sección de Firebase y seguridad).
3. Revisar `firestore.rules` antes de asumir qué operaciones permite una colección.
4. No asumir que una funcionalidad existe porque aparezca en documentación antigua: verificarla en el código o en Firestore.
5. Trabajar de forma acotada. No hacer refactors masivos ni tocar sistemas Android ya validados.
6. Actualizar este archivo al terminar cada bloque: estado, archivos, pruebas, problemas y siguiente paso.

## 4. Estructura de `webapp/`

```text
webapp/
├── public/                  Copias exactas de páginas legales, CSS legal y marca
├── src/
│   ├── app/                 Arranque, auth, Firebase, guards y rutas
│   ├── components/          Componentes reutilizables de UI
│   ├── data/                Modelos y repositorios
│   ├── features/
│   │   ├── auth/            Login, registro y recuperación de contraseña
│   │   ├── admin/           Pantallas del ADMIN
│   │   └── cliente/         Pantallas del CLIENTE
│   ├── layouts/             Layout común de las áreas autenticadas
│   ├── styles/              Tokens y estilos globales
│   └── test/                Configuración y pruebas
├── .env.example             Variables públicas de Firebase Web
├── .env.local               Configuración local (ignorada por Git)
├── vite.config.ts           Build hacia ../web y pruebas
└── package.json
```

## 5. Contrato de autenticación y roles

- El login usa correo y contraseña de Firebase Authentication.
- Tras autenticar, se lee `usuarios/{uid}`.
- Se acepta únicamente `rol === "ADMIN"` o `rol === "CLIENTE"`, con `activo === true`.
- Si el perfil no existe, está inactivo o tiene un rol no válido, se cierra la sesión y se muestra un error genérico.
- Rutas públicas: `/login` y `/registro`. Rutas protegidas: `/admin` (solo ADMIN) y `/cliente` (solo CLIENTE).
- El registro crea la cuenta en Firebase Authentication y su perfil `usuarios/{uid}` con `rol` elegido (`ADMIN` o `CLIENTE`, por defecto `CLIENTE`), `activo: true`, `clienteId: null` y `negocioId: null`. Requiere aceptar Términos de uso y Política de privacidad. Si falla la creación del perfil, se elimina la cuenta de Authentication para no dejar un usuario sin perfil.
- `/` redirige a `/login` sin sesión y al área del rol con sesión; un usuario autenticado que intente entrar en el área de otro rol se redirige a la suya.
- La configuración de Firebase se inyecta por variables `VITE_FIREBASE_*`; no se versionan credenciales locales.
- Si falta la configuración, la aplicación compila y muestra un aviso claro con las variables ausentes, sin romper el arranque.
- La recuperación de contraseña responde con el mensaje genérico de `sendPasswordResetEmail`; solo se muestran fallos reales (conexión, demasiados intentos).

## 6. Fases

### Fase 1 — Base web (implementada; acceso real con ADMIN y CLIENTE de prueba confirmado)

- [x] Crear `PLAN_TRAZYS_WEB.md`.
- [x] Inicializar React + TypeScript + Vite en `webapp/`.
- [x] Configurar Firebase Web y validación de perfil de usuario.
- [x] Implementar login, cierre de sesión y recuperación de contraseña.
- [x] Implementar registro de cuentas ADMIN/CLIENTE con término y privacidad aceptados.
- [x] Implementar guards y layouts base ADMIN/CLIENTE.
- [x] Conservar páginas legales y marca en el build.
- [x] Configurar build hacia `web/` y fallback SPA sin afectar a las páginas legales.
- [x] Añadir pruebas, lint, typecheck y build.

### Fase 2 — Admin

Clientes, actividades, sesiones, reservas, economía, notificaciones, centro y ajustes. Cada módulo debe contrastarse con Rules y con los campos reales de Firestore.

#### Centro (implementado; pendiente de prueba manual en navegador)

- [x] Modelo y validaciones de negocio (`webapp/src/data/models/negocio.ts`): nombre y código maestro con recorte de espacios.
- [x] Repositorio (`webapp/src/data/repositories/negocioRepository.ts`): lectura de `negocios` + `negocios_publicos`, creación en transacción con reserva de `codigos_maestros/{codigo}` y actualización de `usuarios/{uid}.negocioId`, y edición de nombre/código con reserva y liberación atómicas del código.
- [x] `AuthProvider` expone `actualizarNegocioId` para reflejar el alta sin recargar la sesión.
- [x] Pantalla `/admin/centro` (`webapp/src/features/admin/CentroPage.tsx`): creación cuando el ADMIN no tiene centro, edición cuando ya existe, carga con reintento, validaciones, estados de guardado y mensajes de éxito/error.
- [x] Tarjeta Centro del panel Admin enlazada a `/admin/centro`; `TarjetaModulo` admite enlace y el módulo figura como disponible.
- [x] Estilos del módulo y de la tarjeta enlazable en `webapp/src/styles/app.css`.
- [x] Logo del centro: subida con redimensionado a `negocios/{negocioId}/logo.jpg` (Storage), URL con `?rev=` guardada en `negocios` y `negocios_publicos` en el mismo lote, con vista y reemplazo desde Centro.
- [x] Horarios (`webapp/src/data/models/horario.ts`, `HorarioPage.tsx`): horario semanal del centro con varios tramos por día y validación de orden/solapes, aplicación global a días abiertos, días especiales/excepciones con prioridad y cierre, y horario semanal de actividades independiente de las sesiones; guardado solo en `negocios_publicos` y aviso `CAMBIO_HORARIO` best-effort si la configuración está activa. Compatibilidad de lectura con el formato antiguo de un tramo.
- [x] Pruebas de repositorio, página, `AuthProvider`, rutas, modelo/repositorio de horario y página de horario.
- [ ] Probar manualmente en navegador con un ADMIN sin centro (crear) y con centro existente (editar nombre/código, logo y horarios; incluido código duplicado).

#### Ajustes (implementado; pendiente de prueba manual en navegador)

- [x] Cuenta (`webapp/src/data/repositories/cuentaRepository.ts`): cambio de contraseña con validación local, reautenticación mediante `EmailAuthProvider` y `updatePassword`, y traducción de errores de Firebase.
- [x] Pantalla `/admin/ajustes` (`webapp/src/features/admin/AjustesPage.tsx`): datos de cuenta, cierre de sesión, formulario de cambio de contraseña con mostrar/ocultar, enlaces legales y accesos a configuración de notificaciones y horarios.
- [x] Tarjeta Ajustes en el panel Admin, ruta registrada y estilos.
- [x] Pruebas de repositorio, página y rutas.
- [ ] Probar manualmente en navegador: cambio real de contraseña, cierre de sesión y enlaces legales.
- Limitaciones: la web no implementa las preferencias de tema/idioma ni las copias/restauración locales de Room de la app Android.

#### Actividades (implementado; pendiente de prueba manual en navegador)

- [x] Modelo y validaciones (`webapp/src/data/models/actividad.ts`): `Actividad`, `DatosActividad`, normalización de nombre/descripción, validación de nombre y precio (0 o mayor), parseo de precio con coma o punto, formato de precio y ordenación de catálogo (activas primero y por nombre).
- [x] Repositorio (`webapp/src/data/repositories/actividadRepository.ts`):
  - `listarActividades`: consulta `servicios` por `negocioId`, normaliza documentos (con valores por defecto compatibles con documentos antiguos) y ordena.
  - `crearActividad`: transacción sobre `servicios/{idServicio}` con IDs altos `1_000_000_000..1_999_999_999`, reintento ante colisión y campos permitidos por Rules.
  - `actualizarActividad`: edita solo `nombre`, `descripcion`, `precio` y `permiteCombinarDia`.
  - `darDeBajaActividad`: elimina en cascada las sesiones futuras (`fecha >= inicio de hoy`) con sus reservas (transacción sesión + reservas, reintento ante `aborted`) y después marca `activo: false`. Conserva sesiones pasadas.
  - `reactivarActividad`: marca `activo: true`.
  - `eliminarActividad`: elimina todas las sesiones y reservas asociadas y después el servicio.
  - Limpieza best-effort de la agenda derivada `clientes/{clienteId}/agenda/{fecha}` al eliminar reservas.
  - Mensajes específicos para permisos, conexión, validación, sesiones incoherentes y exceso de reservas para cascada atómica (límite 498, igual que Android).
- [x] Pantalla `/admin/actividades` (`webapp/src/features/admin/ActividadesPage.tsx`): aviso con enlace a Centro cuando el ADMIN no tiene negocio; listas separadas de activas y de baja; formulario de creación/edición con validaciones; acciones editar, dar de baja, reactivar y eliminar con confirmación; estados de carga, error y éxito; reintento de carga.
- [x] Componente reutilizable `webapp/src/components/DialogoConfirmacion.tsx` para confirmaciones destructivas, con cierre por Escape y foco inicial en la acción.
- [x] Tarjeta Actividades del panel Admin enlazada a `/admin/actividades` y ruta registrada en `RutasApp`.
- [x] Estilos de catálogo, formulario, acciones, diálogo y botón de advertencia/peligro en `webapp/src/styles/app.css` y `global.css`.
- [x] Pruebas de modelo, repositorio (creación, colisión, cascadas de baja/eliminación, agenda, reintentos y errores), página (11 casos) y rutas.
- [x] Probar manualmente en navegador con un ADMIN con centro: crear actividad, editarla, darla de baja con sesiones futuras/reservas, reactivarla y eliminarla; comprobar que las sesiones pasadas se conservan en la baja y que las reservas/agenda asociadas se limpian. Confirmado por el propietario.

#### Sesiones (implementado; pendiente de prueba manual en navegador)

- [x] Modelo y validaciones (`webapp/src/data/models/fecha.ts`, `webapp/src/data/models/sesion.ts`): `Sesion`, programación semanal con hora por día, apertura de reservas opcional, validación de fechas/horas/enteros, construcción de sesiones del rango, validación/normalización de edición y cálculo de plazas.
- [x] Repositorio (`webapp/src/data/repositories/sesionRepository.ts`):
  - `listarSesionesActividad`: consulta `sesiones` por `negocioId` + `idServicio`, normaliza y ordena por fecha/hora.
  - `generarSesionesActividad`: valida la actividad activa y la programación, rechaza rangos sin sesiones o con más de 400, elimina en cascada las sesiones futuras del servicio (con reservas y agenda derivada) y crea las nuevas en una transacción atómica con IDs altos y reintento ante colisión. Las sesiones pasadas se conservan.
  - `actualizarSesion`: cuenta las reservas reales de la sesión en Firestore (con respaldo en las plazas almacenadas si falla la consulta), recalcula `plazasDisponibles = max(0, capacidad - inscritos)` y actualiza solo los campos editables.
  - `contarReservasSesion`: apoyo para el contador real de reservas activas.
  - La cascada de sesiones/reservas/agenda se extrajo a este repositorio y se reutiliza desde Actividades.
- [x] Pantalla `/admin/sesiones` (`webapp/src/features/admin/SesionesPage.tsx`): selector de actividad con soporte de `?servicio=id`; aviso con enlace a Centro sin negocio; aviso de actividad de baja (sin programar ni editar); listado de sesiones; estados de carga/error/reintento; formularios separados `ProgramarSesionesForm` y `EditarSesionForm`.
- [x] Formulario de programación: fechas desde/hasta, días de la semana con hora individual, hora global aplicable a todos, apertura de reservas opcional, duración y capacidad; muestra errores por campo.
- [x] Formulario de edición: fecha, hora, apertura de reservas, duración y capacidad; muestra reservas activas y plazas disponibles recalculadas.
- [x] Tarjeta Sesiones en el panel Admin, ruta `/admin/sesiones`, enlace «Sesiones» en cada tarjeta de Actividades (con `?servicio=id`) y estilos del módulo.
- [x] Pruebas de modelo, repositorio, página, rutas y ajuste de pruebas de Actividades.
- [x] Probar manualmente en navegador: generar sesiones para una actividad activa, comprobar que se eliminan las futuras y se conservan las pasadas, editar una sesión con reservas reales, comprobar plazas recalculadas y comportamiento en actividad de baja. Confirmado por el propietario.

#### Clientes (implementado; pendiente de prueba manual en navegador)

- [x] Modelo y validaciones (`webapp/src/data/models/cliente.ts`): `Cliente`, `DatosCliente`, `FormularioCliente`, estados, DNI libre normalizado a mayúsculas, teléfono/email, fecha de nacimiento opcional, búsqueda, filtros de estado/vinculación, orden por apellidos/nombre y etiquetas.
- [x] Repositorio (`webapp/src/data/repositories/clienteRepository.ts`):
  - `listarClientes`: consulta `clientes` + `clientes_privados` por `negocioId`, fusiona observaciones y tolera fallos de privados.
  - `obtenerCliente`: lee ficha y observaciones privadas; tolera privado ausente.
  - `crearCliente`: transacción con ID alto, comprobación de DNI duplicado en `indices_clientes`, creación atómica de `clientes/{idCliente}`, índice `{negocioId}_{DNI}` y `clientes_privados/{idCliente}`; reintento ante colisión de ID.
  - `actualizarCliente`: transacción de ficha + privado; si cambia el DNI crea el índice nuevo y borra el anterior en la misma operación; rechaza DNI duplicado.
  - `activarCliente`, `archivarCliente`, `restaurarCliente`: actualizan el estado permitido (la activación/reactivación renueva `fechaAlta` y conserva `fechaBaja`).
  - `darDeBajaCliente`: marca `BAJA` + `fechaBaja`, cancela de forma best-effort las reservas futuras (libera plaza, retira asistente y limpia agenda) y crea la notificación `BAJA_CONFIRMADA` (global + buzón) si el cliente está vinculado y la configuración no la desactiva.
- [x] Pantalla `/admin/clientes` (`webapp/src/features/admin/ClientesPage.tsx`): búsqueda por nombre/apellidos/DNI/teléfono/email, filtros por estado con contadores, filtro de vinculación, orden A-Z/Z-A, tarjetas compactas con borde visible, foto grande, nombre completo, teléfono, estado/moroso y acciones de estado con confirmación y fecha de baja; el resto de datos se consulta en la ficha/edición.
- [x] Pantallas `/admin/clientes/nuevo` y `/admin/clientes/:idCliente/editar` (`webapp/src/features/admin/ClienteFormPage.tsx`): formulario de alta/edición, validaciones, observaciones y servicios contratados en edición (solo actividades activas editables; se preservan los ids inactivos).
- [x] Tarjeta Clientes del panel Admin enlazada, rutas registradas y estilos del módulo.
- [x] Foto de cliente: selector con vista previa, compresión/redimensionado a JPEG (máx. 1280 px y 10 MB), subida a Firebase Storage en `clientes/{idCliente}/foto.jpg` y guardado de la URL con `?rev=` en `clientes.foto`; en alta se crea primero la ficha y después se sube la foto; en edición permite reemplazar o quitar la foto y muestra la foto en el listado.
- [x] Corrección del alta: la transacción ya no lee `clientes/{id}` inexistente (las Rules denegaban esa lectura); solo comprueba el índice de DNI y crea ficha + índice + privado. Verificado contra el emulador de Rules.
- [x] Pruebas de modelo, repositorio (incluidas transacción de alta/edición, cambio de DNI, baja con cascada y notificación), foto y páginas/rutas.
- [ ] Probar manualmente en navegador: alta (con y sin foto), edición (incluido cambio de DNI, servicios y foto), búsqueda/filtros/orden, activar/archivar/restaurar/dar de baja y comprobar la tarjeta/notificación.
- Limitaciones de esta iteración: los campos económicos (`moroso`, `deuda`, fechas de período y `exentoMorosidad`) no se editan desde Clientes; la sincronización con Room en Android no es en caliente (hallazgo heredado).

#### Reservas (implementado; pendiente de prueba manual en navegador)

- [x] Modelo (`webapp/src/data/models/reserva.ts`): `Reserva`, `ReservaCliente` y normalización de documentos `reservas/{clienteId}_{sesionId}` con validación de negocio, sesión, cliente y fecha.
- [x] Repositorio (`webapp/src/data/repositories/reservaRepository.ts`): `listarReservasSesion` consulta las reservas por `negocioId` + `sesionId`, enriquece cada una con la ficha del cliente, omite reservas huérfanas, ordena por apellidos/nombre y traduce errores de permisos, conexión y carga. Es solo lectura, igual que la pantalla Android `SesionReservasScreen`.
- [x] Pantalla `/admin/reservas` (`webapp/src/features/admin/ReservasPage.tsx`): selector de actividad y de sesión (soporta `?servicio=id&sesion=id`), resumen de plazas disponibles/reservadas/capacidad, listado de clientes reservados con foto, nombre, teléfono, estado, moroso y enlace «Ver ficha»; estados de carga, error con reintento, vacío, sin actividades, sin sesiones y aviso de actividad de baja.
- [x] Tarjeta Reservas en el panel Admin, ruta registrada y enlace «Ver reservas» en cada sesión de `SesionesPage` (también en actividades de baja para consultar sesiones pasadas).
- [x] `inicialesCliente` extraído al modelo de cliente para reutilizarlo entre Clientes y Reservas.
- [x] Pruebas de modelo, repositorio, página, rutas y Sesiones.
- [ ] Probar manualmente en navegador: consultar reservas y asistentes por actividad/sesión, comprobar plazas, ficha de cliente y enlace desde Sesiones.
- Limitaciones de esta iteración: el ADMIN solo consulta reservas; no se implementa cancelación administrativa desde la web (la app Android tampoco la expone en UI).

#### Notificaciones (implementado; pendiente de prueba manual en navegador)

- [x] Modelo (`webapp/src/data/models/notificacion.ts`): notificación administrativa, lectura de buzones, configuración, resolución de destinatarios, filtros por tipo/fecha, validaciones, etiquetas, reglas de cancelación/retirada y utilidades de fecha/hora local.
- [x] Repositorio (`webapp/src/data/repositories/notificacionRepository.ts`): listar notificaciones y lecturas de buzones, resolver destinatarios vinculados/omitidos, crear notificación inmediata (registro `PENDIENTE` + buzones por lotes de 500) o programada (`PROGRAMADA`, sin buzones), cancelar, retirar (solo `PENDIENTE`/`ENVIADA`) y leer/guardar `configuracion_notificaciones` con los valores por defecto de Android.
- [x] Pantalla `/admin/notificaciones`: filtros por tipo y rango de fechas, estado, destino, lectura de buzones, acciones cancelar/eliminar con confirmación y accesos a crear/configurar. La creación inmediata queda pendiente del envío FCM de Cloud Functions, igual que en Android.
- [x] Pantalla `/admin/notificaciones/nueva`: destino Individual/Grupo/Todos, selección de clientes con búsqueda, título, mensaje, envío inmediato o programado con fecha/hora futura, resumen de destinatarios resueltos y validaciones.
- [x] Pantalla `/admin/notificaciones/configuracion`: interruptores de morosidad, recordatorio 24 h, baja confirmada, baja rechazada y cambio de horario; guarda la configuración del negocio.
- [x] Tarjeta Notificaciones en el panel Admin, rutas registradas y estilos del módulo.
- [x] Pruebas de modelo, repositorio, listado, creación, configuración y rutas.
- [ ] Probar manualmente en navegador: listar/filtrar, crear individual/grupo/todos, programar, cancelar/eliminar y guardar configuración.
- Limitaciones de esta iteración: no se replica el gate local de Términos de uso de Android para publicar notificaciones manuales; los envíos push los sigue haciendo Cloud Functions.

#### Economía (consulta implementada; pendiente de prueba manual en navegador)

- [x] Modelo (`webapp/src/data/models/movimiento.ts`): movimiento económico normalizado desde Firestore (`idCliente`, identidad histórica, servicios, fechas, importe, estado, pago, método y observaciones), resumen de importes, filtros y formato de importe.
- [x] Repositorio (`webapp/src/data/repositories/movimientoRepository.ts`): `listarMovimientos` consulta `movimientos` por `negocioId`, normaliza, descarta documentos inválidos y ordena por fecha descendente; traduce errores de permisos, conexión y carga.
- [x] Pantalla `/admin/economia`: resumen de movimientos/total/cobrado/pendiente, búsqueda por cliente/DNI/observaciones/servicio, filtro de estado, rango de fechas y tarjetas de movimiento con nombre histórico, servicios, periodo, importe, estado y datos de pago.
- [x] Tarjeta Economía enlazada en el panel Admin y ruta registrada.
- [x] Pruebas de modelo, repositorio, página y rutas.
- [ ] Probar manualmente en navegador: consulta de movimientos reales, resumen, filtros y nombres de servicios.
- Limitaciones: la web es de **solo consulta** sobre el espejo Firestore; la edición de movimientos y los gastos (solo Room) siguen en la app Android. No se asume sincronización en caliente con Room.

#### Solicitudes de baja (implementado; pendiente de prueba manual en navegador)

- [x] Modelo (`webapp/src/data/models/solicitud.ts`): `SolicitudBaja`, estados, normalización, etiquetas, solicitud resuelta e ID determinista de notificación de rechazo.
- [x] Repositorio (`webapp/src/data/repositories/solicitudRepository.ts`): listado por negocio, aceptar en transacción (solicitud ACEPTADA + cliente BAJA/fechaBaja) con consecuencias best-effort (cancelar reservas futuras y crear `BAJA_CONFIRMADA`), rechazar (solicitud RECHAZADA + notificación `SOLICITUD_RECHAZADA` con textos ES/EN si la configuración lo permite) y eliminar del historial.
- [x] Pantalla `/admin/solicitudes`: búsqueda por datos del cliente, tarjetas con foto, nombre, fecha, estado y motivo, acciones Aceptar baja/Rechazar/Eliminar del historial con confirmación y enlace a la ficha del cliente.
- [x] Tarjeta Solicitudes en el panel Admin, ruta registrada y estilos del módulo.
- [x] Pruebas de modelo, repositorio, página y rutas.
- [ ] Probar manualmente en navegador: listar/buscar solicitudes, aceptar una baja, rechazar otra, comprobar notificación de rechazo y eliminar una resuelta.
- Limitaciones: no se modifica Android ni Functions; los avisos push los sigue enviando `notificacionInmediata`.

### Fase 3 — Cliente

Perfil, estado, reservas, horario, actividades, ajustes y notificaciones. Nunca mostrar datos económicos ni deuda.

#### Base de Cliente: inicio, perfil, ajustes y horarios (implementado; pendiente de prueba manual en navegador)

- [x] Modelo y repositorio de perfil (`webapp/src/data/models/perfilCliente.ts`, `perfilClienteRepository.ts`): lectura de ficha vinculada o `perfiles_pendientes`, edición de datos personales (con DNI bloqueado si está vinculado), validaciones y foto de perfil en Storage.
- [x] Repositorio público (`negocioPublicoRepository.ts`): lectura de `negocios_publicos/{negocioId}` (nombre, logo y horarios) y resolución del nombre de actividades activas mediante `servicios/{id}`.
- [x] Inicio `/cliente`: nombre/logo del centro, tarjetas de módulos enlazadas a horarios/actividades/ajustes (Reservas, Rutinas y Notificaciones como próximas), indicador de estado sin datos económicos y aviso para clientes sin vincular.
- [x] Perfil `/cliente/perfil`: datos personales, estado, foto de perfil (vinculado), edición y guardado.
- [x] Ajustes `/cliente/ajustes`: cuenta, cierre de sesión, cambio de contraseña, acceso al perfil y enlaces legales.
- [x] Horarios `/cliente/horario` y `/cliente/actividades`: selector semanal, tramos/cerrado, día especial prioritario y listado de excepciones; horario de actividades con nombres activos; restricción a clientes vinculados y ACTIVO.
- [x] Pruebas de modelo, repositorios, páginas y rutas.
- [ ] Probar manualmente en navegador: perfil, foto, cambio de contraseña, horario del centro y horario de actividades.
- Limitaciones: faltan Rutinas, Notificaciones del cliente y el flujo de vinculación desde la web; la sincronización con Android/Room queda para Fase 6.

#### Reservas del cliente (implementado; pendiente de prueba manual en navegador)

- [x] Modelo y repositorio (`reservaCliente.ts`, `reservaClienteRepository.ts`): servicios contratados activos, sesiones por servicio, reservas propias, apertura de reservas, estados RESERVAR/RESERVADA/COMPLETA y llamadas a las Cloud Functions `reservar`/`cancelarReserva` en `europe-west1` con traducción de errores.
- [x] Pantalla `/cliente/reservas`: sesiones de hoy de las actividades contratadas, plazas, estado, reserva, cancelación con confirmación, aviso de apertura y recarga tras cada operación.
- [x] Pantalla `/cliente/reservas/asistentes/:idSesion`: lista de nombres confirmados, accesible solo si el cliente tiene reserva en esa sesión.
- [x] Tarjeta Reservas del Home enlazada y estilos del módulo.
- [x] Pruebas de modelo, repositorio, página y rutas.
- [ ] Probar manualmente en navegador: reservar y cancelar una plaza real, ver asistentes y errores de plazas/apertura.
- Limitaciones: no se implementa pantalla "Mis reservas" fuera de las sesiones de hoy (igual que el alcance actual de la app); el backend sigue siendo la única fuente de verdad de plazas.

#### Notificaciones, rutinas, vinculación y solicitud de baja del cliente (implementado; pendiente de prueba manual en navegador)

- [x] Notificaciones del cliente (`notificacionCliente.ts`, `notificacionClienteRepository.ts`, `/cliente/notificaciones`): buzón propio, orden reciente, marcar como leída, eliminar aviso y contador de no leídas en la tarjeta del Home.
- [x] Rutinas (`/cliente/rutinas`): placeholder disponible desde el Home (no existe backend de rutinas en el proyecto).
- [x] Vinculación web (`vinculacionClienteRepository.ts`, `/cliente/vincular`): resolución por `codigos_maestros/{codigo}`, declaración en `perfiles_pendientes`, VÍA 1 (ficha existente) y VÍA 2 (crear ficha + índice en transacción con perfil completo), aviso `VINCULACION` al ADMIN y actualización del contexto de sesión.
- [x] Solicitud de baja del cliente (`solicitudClienteRepository.ts` y sección en `/cliente/ajustes`): evita duplicados pendientes, crea la solicitud con el contrato de Rules y muestra estado pendiente.
- [x] Pruebas de notificaciones del cliente, vinculación y ajustes de rutas; se mantiene la suite completa en verde.
- [ ] Probar manualmente en navegador: buzón y contador, vincular cliente VÍA 1/VÍA 2, solicitar baja y rutas de rutinas.
- Limitaciones: sin preferencias web de tema/idioma ni push FCM propio; la sincronización Android-Room queda para Fase 6.

#### Denuncias y eliminación de cuenta (implementado; pendiente de prueba manual)

- [x] Denuncias UGC (`denuncia.ts`, `denunciaRepository.ts`, `DialogoDenuncia.tsx`): cliente puede denunciar notificaciones manuales y el logo del centro; el ADMIN gestiona denuncias en `/admin/denuncias` y las marca como revisadas.
- [x] Eliminación real de cuenta desde Ajustes Admin y Cliente mediante la Cloud Function `eliminarMiCuenta` (con confirmación destructiva y cierre de sesión posterior).
- [x] Aviso automático `SOLICITUD_BAJA` para el ADMIN al cargar solicitudes pendientes, con ID determinista e idempotente.
- [x] ADMIN puede denunciar contenido o usuario desde la ficha/edición del cliente (tipo `FOTO_CLIENTE`, referencia `clientes/{idCliente}`, usuario denunciado opcional).
- [x] Preferencia de tema claro/oscuro/sistema persistida en localStorage y aplicada a tokens CSS, editable desde Ajustes Admin y Cliente; idioma español fijo por ahora.
- [x] Gate de Términos de uso para contenido UGC (`terminos.ts`): aceptación persistida por UID en localStorage, aceptada al registrarse o desde Ajustes, obligatoria antes de publicar notificaciones manuales, subir logo o subir foto de cliente/perfil. Los formularios se conservan al aceptar.
- [x] Push web FCM opcional (`pushWeb.ts`, `public/firebase-messaging-sw.js`): activación/desactivación desde `/cliente/notificaciones`, registro del token en `clientes/{idCliente}/dispositivos/{token}` y respeto de `notificacionesActivadas`; requiere configurar `VITE_FIREBASE_VAPID_KEY` en `.env.local` para funcionar.
- [x] Tarjeta Denuncias en el panel Admin, enlace desde Ajustes y estilos del módulo.
- [x] Pruebas de modelo y página de denuncias; suite completa en verde.
- [ ] Probar manualmente denunciar notificación/logo, moderar denuncia y eliminar una cuenta desechable.
- Limitaciones: el idioma sigue siendo solo español; el push web requiere `VITE_FIREBASE_VAPID_KEY`; no hay backups Room/economía editable desde la web.

### Fase 4 — Rutinas

Diseño y modelo de datos aprobados antes de implementar. No existen colecciones ni Functions de rutinas en el proyecto actual.

### Fase 5 — Trazys Access

Pendiente de definición funcional.

### Fase 6 — Integración Android-Web

Revisar sincronización, campos compartidos y flujos que deban convivir con las apps Android.

### Fase 7 — Calidad y publicación

Auditoría final, accesibilidad, pruebas E2E si se aprueban, configuración de hosting y despliegue autorizado.

## 7. Hallazgos heredados que condicionan la web

- Rutinas solo existe como pantalla placeholder en Android; no hay backend de rutinas.
- `codigos_maestros/{codigo}` es el mecanismo activo de vinculación de clientes.
- Los gastos solo existen en Room; no hay colección `gastos` en Firestore.
- Economía: Room es la fuente de verdad del ADMIN y Firestore la réplica. La web no debe asumir que escribir en Firestore actualiza Room en caliente.
- La VÍA 1 de vinculación tiene riesgos en Rules: `perfiles_pendientes/{uid}` admite `dni`/`negocioId` libres, `indices_clientes` permite lectura y `clientes` permite leer con VÍA 1 sin exigir `firebaseUid == null`. No ampliar esos permisos.
- Las notificaciones permiten a un ADMIN usar `idsClientes`/`clienteId` arbitrarios; Functions no verifica que los destinatarios sean de su negocio. No construir funcionalidades que dependan de ese comportamiento.
- El login Android ADMIN no valida `rol === "ADMIN"`; la web sí debe hacerlo.
- La Firebase Web App **Trazys Web** ya está registrada en `gestorpro-50e83` (appId `1:706242547567:web:7fe914a95799a3cdac629a`). La configuración real está en `webapp/.env.local` (ignorado por Git) y la plantilla en `webapp/.env.example`. El acceso real con cuentas ADMIN y CLIENTE de prueba ya ha sido confirmado por el propietario; los flujos negativos (perfil inactivo/inexistente, recuperación, cierre de sesión) siguen pendientes de comprobación manual.

## 8. Registro de avances

### 2026-12-29 — Fase 1: base web implementada y compilada

- Entorno: no había `node` en PATH. Se descargó y verificó Node `24.24.0` portable en `C:\Users\Roberto\AppData\Local\Temp\opencode\node-v24.24.0-win-x64`. Firebase CLI disponible en `firestore-tests\node_modules\.bin\firebase.cmd` (requiere Node 24 en PATH).
- Firebase: registrada la Web App `Trazys Web`; creados `webapp/.env.example`, `webapp/.env.local` y `.gitignore`. `npm install` con Node 24 sin vulnerabilidades; `engines.node` fijado a `>=24.12.0`.
- Código: modelo de perfil (`src/data/models/usuario.ts`), configuración y servicios Firebase (`src/app/firebase/`), repositorio de autenticación (`src/data/repositories/autenticacionRepository.ts`), `AuthProvider`/contexto/tipos (`src/app/auth/`), guards y rutas (`src/app/rutas/`), `App` y `main` (`src/app/`), login (`src/features/auth/LoginPage.tsx`), páginas base ADMIN/CLIENTE (`src/features/admin/`, `src/features/cliente/`), layout (`src/layouts/LayoutArea.tsx`), componentes comunes (`src/components/`) y estilos (`src/styles/`).
- Legal: copias exactas en `webapp/public/` y build en `web/`; `git diff --quiet` frente a HEAD para `web/privacidad/index.html`, `web/terminos/index.html`, `web/eliminar-cuenta/index.html` y `web/css/estilos.css` devuelve 0. Los hashes SHA-256 de `webapp/public/` y `web/` coinciden para legales, CSS legal y marca.
- Vista local: servidor de desarrollo Vite activo en `http://localhost:5173` (Node 24) y navegador abierto. El plugin `trazys-paginas-legales-url-limpias` de `webapp/vite.config.ts` sirve `/privacidad`, `/terminos` y `/eliminar-cuenta` (con o sin barra final y con query) como HTML estático tanto en desarrollo como en vista previa, evitando que esas URLs caigan en la SPA. Verificado HTTP 200 con el contenido legal en las tres rutas; `/`, `/login`, `/admin` y `/cliente` sirven la SPA.
- Hosting: `firebase.json` añade rewrites explícitos para `/login`, `/admin`, `/admin/**`, `/cliente` y `/cliente/**` hacia `/index.html`; no hay catch-all y las páginas legales estáticas quedan fuera del enrutador.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **64/64 en 6 archivos** (modelo, configuración, repositorio de auth, AuthProvider, LoginPage y RutasApp); `npm run build` OK y genera `../web/index.html`, CSS y JS. Todo repetido y en verde después de añadir el plugin de URLs legales.
- Aviso de build pendiente: chunk JS único de 844,38 kB (gzip 258,92 kB) supera el límite de aviso de 500 kB. Considerar code splitting/dynamic import de Firebase en una optimización posterior.
- No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Registro de cuentas ADMIN/CLIENTE

- Backend/auth: `registrar(email, contrasena, rol)` en `webapp/src/data/repositories/autenticacionRepository.ts` crea el usuario en Firebase Authentication y el perfil `usuarios/{uid}` con `rol`, `activo: true`, `clienteId: null` y `negocioId: null`. Si falla la escritura del perfil, elimina el usuario de Authentication. Se añadió control de carrera con el observador de sesión para no emitir `perfil-invalido` durante un registro en curso y emitir `sin-sesion` si un registro fallido deja un evento tardío.
- Estado/auth: `AuthProvider` expone `registrar` y actualiza el estado a `autenticado` al completar el registro; `ValorAutenticacionContexto` incluye la nueva operación.
- UI: nueva `RegistroPage` en `/registro` con selector ADMIN/CLIENTE (por defecto CLIENTE), correo, contraseña, confirmación, visibilidad de contraseñas, checkbox obligatorio de Términos/Privacidad y enlace desde `/login`. Las validaciones de correo se comparten en `validaciones.ts`.
- Navegación/Hosting: ruta pública `/registro` añadida a `RutasApp`; rewrite `/registro` → `/index.html` añadido a `firebase.json` (sin desplegar). Las páginas legales siguen fuera de la SPA.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **85/85 en 7 archivos** (nuevas pruebas de repositorio, AuthProvider, RegistroPage y ruta `/registro`); `npm run build` OK (`../web/assets/index-D0oM3qf_.js` 864,05 kB / gzip 263,39 kB). `GET http://localhost:5173/registro` responde HTTP 200 sirviendo la SPA.
- No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Pruebas de integración y módulos Denuncias/Eliminar cuenta

- Pruebas automáticas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **386/386 en 48 archivos**; `npm run build` OK (`../web/assets/index-1dzfn3dc.css` 38,45 kB, `../web/assets/index-BA_dMILc.js` 1.206,82 kB / gzip 342,44 kB). Persiste el aviso de chunk JS >500 kB.
- Pruebas de Rules contra emulador con payloads reales de la web: logo/horario, VÍA 1 + aviso VINCULACION, VÍA 2, perfil/foto, marcar leída/eliminar notificación, solicitud de baja + aceptar + eliminar, y `SOLICITUD_RECHAZADA` + buzón → **ALL PROBES PASSED**.
- Nuevos módulos: Denuncias UGC (cliente denuncia notificación/logo; admin modera y marca revisada) y eliminación de cuenta Admin/Cliente mediante `eliminarMiCuenta`.
- Limitaciones restantes: sin tema/idioma web, sin backups Room, sin push FCM web, sin edición de Economía/gastos desde web y sin gate local de Términos UGC. No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 3 Cliente: notificaciones, rutinas, vinculación y baja

- Notificaciones: modelo/repositorio propios, `/cliente/notificaciones`, marcado como leída, eliminación y badge de no leídas en el Home.
- Rutinas: `/cliente/rutinas` placeholder y tarjeta enlazada.
- Vinculación: `vinculacionClienteRepository.ts` con VÍA 1/VÍA 2, declaración en `perfiles_pendientes`, transacción de ficha+índice y aviso `VINCULACION`; `/cliente/vincular` y actualización opcional de sesión en `AuthProvider`.
- Baja: `solicitudClienteRepository.ts` y sección de solicitud de baja en `/cliente/ajustes` con confirmación y control de solicitudes pendientes.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **381/381 en 46 archivos** (nuevos `NotificacionesClientePage.test.tsx`, `VinculacionPage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-B-fCuZHl.css` 37,48 kB, `../web/assets/index-DGgJE2eA.js` 1.158,56 kB / gzip 328,63 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `/cliente/vincular`, `/cliente/rutinas`, `/cliente/notificaciones`, `/cliente/reservas` y `/cliente/ajustes` responden HTTP 200. Pendiente prueba manual.
- Limitaciones: sin tema/idioma web, push FCM propio ni eliminación de cuenta in-app (enlace legal). No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 3 Cliente: reservas

- Modelo/repositorio: `reservaCliente.ts` y `reservaClienteRepository.ts`; lecturas de servicios/sesiones/reservas propias y callables `reservar`/`cancelarReserva`.
- UI: `/cliente/reservas` y `/cliente/reservas/asistentes/:idSesion`; tarjeta Reservas enlazada en el Home y estilos nuevos.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **376/376 en 44 archivos** (nuevos `reservaCliente.test.ts`, `reservaClienteRepository.test.ts` y `ReservasClientePage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-D2caURmo.css` 36,04 kB, `../web/assets/index-BkVhe7UN.js` 1.137,79 kB / gzip 324,67 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `/cliente/reservas` y `/cliente/reservas/asistentes/1` responden HTTP 200. Pendiente prueba manual con datos reales.
- Pendientes de Cliente: rutinas, notificaciones y vinculación web. No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 3 Cliente: inicio, perfil, ajustes y horarios

- Modelos/repositorios: `perfilCliente.ts`, `perfilClienteRepository.ts`, `negocioPublicoRepository.ts`; sin exponer campos económicos ni deuda del cliente.
- UI: `ClientHomePage` con estado y módulos; `/cliente/perfil`, `/cliente/ajustes`, `/cliente/horario` y `/cliente/actividades`; estilos nuevos.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **365/365 en 41 archivos** (nuevos `perfilCliente.test.ts`, `perfilClienteRepository.test.ts`, `PerfilClientePage.test.tsx` y `HorarioClientePage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-CWysfNGG.css` 34,48 kB, `../web/assets/index-DEOGdGAR.js` 1.113,17 kB / gzip 317,91 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `/cliente`, `/cliente/perfil`, `/cliente/horario`, `/cliente/actividades` y `/cliente/ajustes` responden HTTP 200. Pendiente prueba manual.
- Pendientes de Cliente: reservas, rutinas, notificaciones y vinculación web. No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Ajustes

- Cuenta: `cuentaRepository.ts` con validación y cambio de contraseña (reautenticación + `updatePassword`); pantalla `/admin/ajustes` con datos de cuenta, cierre de sesión, cambio de contraseña, enlaces legales y accesos a notificaciones/horarios.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **349/349 en 37 archivos** (nuevos `cuentaRepository.test.ts` y `AjustesPage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-BwHapr8-.css` 32,13 kB, `../web/assets/index-CO27ntBX.js` 1.086,23 kB / gzip 312,82 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/ajustes` responde HTTP 200. Pendiente prueba manual real de cambio de contraseña.
- Limitaciones: sin preferencias web de tema/idioma ni copias locales Room. No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: Centro (logo y horarios)

- Centro: `Negocio` amplía `logo` y `horario`; `obtenerNegocio` lee el logo y parsea horarios (incluido formato antiguo); nuevos `actualizarLogoNegocio` (lote en `negocios` + `negocios_publicos`), `guardarHorarioNegocio` (solo `negocios_publicos`) y `subirLogoNegocio` (Storage `negocios/{id}/logo.jpg`).
- Horarios: modelo puro `horario.ts` (varios tramos por día, actividades, excepciones, serialización y validación), pantalla `/admin/centro/horario` con horario semanal, aplicación global, días especiales y horario de actividades; enlace desde Centro y aviso `CAMBIO_HORARIO` best-effort.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **340/340 en 35 archivos** (nuevos `horario.test.ts` y `HorarioPage.test.tsx`; ampliado `negocioRepository.test.ts`); `npm run build` OK (`../web/assets/index-DuBq9_--.css` 31,53 kB, `../web/assets/index-9DHXPKut.js` 1.079,92 kB / gzip 311,58 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/centro` y `/admin/centro/horario` responden HTTP 200. Pendiente prueba manual funcional.
- No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Solicitudes de baja

- Modelo y repositorio: `solicitud.ts` y `solicitudRepository.ts`; aceptar actualiza solicitud + cliente en transacción y reutiliza las consecuencias de baja de `clienteRepository` (reservas futuras + `BAJA_CONFIRMADA`); rechazar crea la notificación `SOLICITUD_RECHAZADA` con buzón si la configuración está activa; eliminar borra solo solicitudes resueltas.
- UI: `/admin/solicitudes` con búsqueda, tarjetas, confirmaciones y enlace a la ficha; tarjeta Solicitudes en el panel Admin.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **328/328 en 33 archivos** (nuevos `solicitud.test.ts`, `solicitudRepository.test.ts` y `SolicitudesPage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-Ckb-iuLQ.css` 29,93 kB, `../web/assets/index-7G9SUNB9.js` 1.058,16 kB / gzip 307,31 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/solicitudes` responde HTTP 200. Pendiente prueba manual funcional.
- No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Economía (consulta)

- Modelo y repositorio: `movimiento.ts` y `movimientoRepository.ts` para leer `movimientos/{id}` del negocio con identidad histórica y orden descendente.
- UI: `/admin/economia` con resumen de importes, búsqueda, filtros de estado/fechas, tarjetas de movimientos y aviso de modo consulta; tarjeta Economía enlazada en el panel Admin.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **311/311 en 30 archivos** (nuevos `movimiento.test.ts`, `movimientoRepository.test.ts` y `EconomiaPage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-DYUxkjKW.css` 29,47 kB, `../web/assets/index-CIbDRpio.js` 1.046,27 kB / gzip 304,75 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/economia` responde HTTP 200. Pendiente prueba manual funcional.
- Limitaciones: solo consulta del espejo Firestore; edición de movimientos/gastos siguen en Android (Room es la fuente de verdad). No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Notificaciones

- Modelo y repositorio: `notificacion.ts` y `notificacionRepository.ts`, replicando el contrato de Firestore (`notificaciones`, `notificaciones_por_destinatario` y `configuracion_notificaciones`): listas, lecturas, resolución de destinatarios, alta inmediata/programada, cancelación, retirada y configuración.
- UI: `/admin/notificaciones`, `/admin/notificaciones/nueva` y `/admin/notificaciones/configuracion`; tarjeta Notificaciones en el panel Admin, estilos y rutas.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **301/301 en 27 archivos** (nuevos `notificacion.test.ts`, `notificacionRepository.test.ts`, `NotificacionesPage.test.tsx`, `CrearNotificacionPage.test.tsx` y `ConfiguracionNotificacionesPage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-CeM47hVM.css` 26,50 kB, `../web/assets/index-b33iFhCd.js` 1.035,38 kB / gzip 302,32 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `/admin/notificaciones`, `/admin/notificaciones/nueva` y `/admin/notificaciones/configuracion` responden HTTP 200. Pendiente prueba manual funcional con datos reales.
- Limitaciones: no se replica el gate local de términos para publicar; no se modificó Android, Rules ni Functions. Economía queda pospuesta por la dependencia de Room (fuente de verdad) y gastos sin espejo Firestore. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Reservas

- Modelo: `webapp/src/data/models/reserva.ts` con normalización de `reservas/{clienteId}_{sesionId}` y detalle de cliente.
- Repositorio: `webapp/src/data/repositories/reservaRepository.ts` (`listarReservasSesion`) con consulta por negocio/sesión, ficha del cliente, omisión de huérfanas, orden por apellidos y errores traducidos.
- UI: `/admin/reservas` con selector de actividad/sesión, resumen de plazas, listado de clientes reservados con acceso a su ficha y estados de carga/error/vacío; tarjeta Reservas en el panel Admin y enlaces «Ver reservas» desde Sesiones (incluidas actividades de baja).
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **269/269 en 22 archivos** (nuevos `reserva.test.ts`, `reservaRepository.test.ts` y `ReservasPage.test.tsx`; ampliados `RutasApp.test.tsx` y `SesionesPage.test.tsx`); `npm run build` OK (`../web/assets/index-CYbLmdcf.css` 23,47 kB, `../web/assets/index-DSZFAICx.js` 1.002,85 kB / gzip 295,90 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/reservas` responde HTTP 200. Pendiente prueba manual funcional con datos reales.
- Limitaciones: consulta solo lectura; no se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Clientes

- Modelo: `webapp/src/data/models/cliente.ts` con validaciones, normalización, búsqueda, filtros, orden y formularios.
- Repositorio: `webapp/src/data/repositories/clienteRepository.ts` con listado fusionado con privados, alta/edición transaccional con índice de DNI atómico, estados permitidos, baja con cancelación best-effort de reservas futuras/agenda y notificación `BAJA_CONFIRMADA`.
- UI: `/admin/clientes`, `/admin/clientes/nuevo` y `/admin/clientes/:idCliente/editar`; tarjeta Clientes enlazada en el panel Admin y estilos nuevos.
- Corrección del alta: se eliminó la lectura transaccional de `clientes/{id}` inexistente (denegada por las Rules al no tener rama `resource == null`); la transacción solo lee `indices_clientes` y crea ficha + índice + privado. Probado con el emulador de Rules (`creado`).
- Foto de cliente: `webapp/src/data/firebase/fotoCliente.ts` (preparación/redimensionado, subida, URL con `?rev=`, borrado best-effort) y `actualizarFotoCliente` en el repositorio; formulario con selector/vista previa/reemplazo/eliminación y tarjeta del listado con foto o iniciales. El alta crea primero la ficha y luego sube la foto; si falla la subida se navega a edición conservando la ficha.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **255/255 en 19 archivos**; `npm run build` OK (`../web/assets/index-TX2t7TAJ.css` 22,40 kB, `../web/assets/index-FTd_JaK8.js` 991,80 kB / gzip 294,74 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/clientes`, `/admin/clientes/nuevo` y el módulo transformado por Vite responden HTTP 200. Pendiente prueba manual funcional con datos reales.
- Limitaciones: sin edición de resumen económico/exento de morosidad; no se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Sesiones

- Modelo: `webapp/src/data/models/fecha.ts` (fechas locales de input/visualización) y `webapp/src/data/models/sesion.ts` (sesiones, programación, validaciones, edición y ordenación).
- Repositorio: `webapp/src/data/repositories/sesionRepository.ts` con listado, generación transaccional con cascada de futuras, edición con conteo real de reservas y plazas recalculadas; `actividadRepository` reutiliza la cascada extraída.
- UI: `/admin/sesiones` con selector de actividad, `ProgramarSesionesForm`, `EditarSesionForm`, tarjeta en el panel Admin, enlaces desde Actividades y estilos nuevos.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **199/199 en 15 archivos** (nuevos `sesion.test.ts`, `sesionRepository.test.ts` y `SesionesPage.test.tsx`; ampliados `RutasApp.test.tsx` y `ActividadesPage.test.tsx`); `npm run build` OK (`../web/assets/index-ERwXya7J.css` 18,46 kB, `../web/assets/index-Ah-frpHK.js` 932,39 kB / gzip 278,93 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/sesiones` y módulo transformado por Vite responden HTTP 200.
- Validación manual del propietario: el módulo Sesiones funciona correctamente.
- No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Actividades

- Modelo: `webapp/src/data/models/actividad.ts` con validaciones, parseo/formato de precio, ordenación y `inicioDeHoy`.
- Repositorio: `webapp/src/data/repositories/actividadRepository.ts` con catálogo, alta transaccional con IDs altos y reintentos, edición, baja con cascada de sesiones futuras/reservas/agenda, reactivación y eliminación total. Respeta los campos permitidos por las Rules vigentes de `servicios`, `sesiones`, `reservas` y `agenda`; no requiere cambios de Rules.
- UI: `webapp/src/features/admin/ActividadesPage.tsx` en `/admin/actividades`, `DialogoConfirmacion` reutilizable, tarjeta enlazada en el panel Admin y estilos nuevos.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **157/157 en 12 archivos** (nuevos `actividad.test.ts`, `actividadRepository.test.ts` y `ActividadesPage.test.tsx`; ampliado `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-VF6mNXgq.css` 16,37 kB, `../web/assets/index-GitDUJFz.js` 905,30 kB / gzip 273,22 kB). Persiste el aviso de chunk JS >500 kB.
- Vista local: `GET http://localhost:5173/admin/actividades` y módulo transformado por Vite responden HTTP 200.
- Validación manual del propietario: el módulo Actividades funciona correctamente.
- No se modificó Android, Rules ni Functions. No se desplegó nada.

### 2026-12-29 — Fase 2 Admin: módulo Centro

- Modelo y validaciones: `webapp/src/data/models/negocio.ts` define `Negocio` y normaliza/valida nombre y código maestro (recorte de espacios; código no vacío, sin `/` y distinto de `.`/`..`).
- Repositorio: `webapp/src/data/repositories/negocioRepository.ts` implementa `obtenerNegocio` (lee `negocios/{id}` y `negocios_publicos/{id}` en paralelo y comprueba tipos), `crearNegocio` (transacción: comprueba/reserva `codigos_maestros/{codigo}`, crea `negocios` y `negocios_publicos`, actualiza `usuarios/{uid}.negocioId`) y `actualizarNegocio` (transacción: actualiza nombre en ambos documentos; si cambia el código, valida la reserva nueva, la crea si falta y libera la anterior). Se traducen errores de permisos, conexión y código duplicado/incoherente.
- Auth: `ValorAutenticacionContexto` incorpora `actualizarNegocioId`; `AuthProvider` actualiza `usuario.negocioId` solo si hay sesión autenticada.
- UI: `webapp/src/features/admin/CentroPage.tsx` en `/admin/centro`; muestra creación si `negocioId` es `null` y edición si existe; incluye validación, carga, reintento, estados de envío, alertas de éxito/error y enlace de vuelta al panel. La tarjeta Centro de `AdminHomePage` queda disponible y enlazada; `TarjetaModulo` admite `to`.
- Estilos: nuevas clases de página, tarjeta, formulario y estado de carga en `webapp/src/styles/app.css`; tarjeta enlazable con hover/foco.
- Pruebas: `npm run lint` OK; `npm run typecheck` OK; `npm test` → **109/109 en 9 archivos** (nuevos `negocioRepository.test.ts` y `CentroPage.test.tsx`; ampliados `AuthProvider.test.tsx` y `RutasApp.test.tsx`); `npm run build` OK (`../web/assets/index-ChxkkUp_.css` 14,24 kB, `../web/assets/index-BCZNXonh.js` 879,76 kB / gzip 267,39 kB). El chunk JS sigue superando el aviso de 500 kB.
- Vista local: `GET http://localhost:5173/admin/centro` y el módulo transformado por Vite responden HTTP 200. No se ha hecho todavía la prueba manual completa con cuentas reales.
- No se modificó Android, Rules ni Functions. No se desplegó nada.

## 9. Problemas y pendientes

- [x] Node: no está en el PATH del sistema. Para este equipo usar Node 24 portable (`C:\Users\Roberto\AppData\Local\Temp\opencode\node-v24.24.0-win-x64`) o instalar Node 24.12+.
- [x] Firebase Web App registrada y configuración local creada. Otras copias/entornos deben recibir sus propias variables `VITE_FIREBASE_*`.
- [x] Servidor local de desarrollo en `http://localhost:5173` con recarga en caliente para revisar cambios. No es un servicio persistente: tras reiniciar el equipo hay que arrancarlo de nuevo con `npm run dev` (Node 24).
- [x] Probar el acceso real en navegador con una cuenta ADMIN y otra CLIENTE de prueba (confirmado por el propietario).
- [ ] Comprobar en navegador perfil inactivo/inexistente, recuperación de contraseña y cierre de sesión.
- [x] Probar el registro real en navegador con cuentas ADMIN y CLIENTE: el propietario confirmó que pudo entrar con ambas; el acceso implica un perfil `usuarios/{uid}` válido (`rol` y `activo`).
- [ ] Probar manualmente el módulo Centro: alta con un ADMIN sin centro y edición de nombre/código/logo/horarios con un centro existente, incluido el rechazo de un código duplicado.
- [x] Probar manualmente el módulo Actividades: alta, edición, baja con cascada de sesiones futuras/reservas/agenda, reactivación y eliminación con sesiones pasadas. Confirmado por el propietario.
- [x] Probar manualmente el módulo Sesiones: generación con cascada de futuras, conservación de pasadas, edición con reservas reales y actividad de baja. Confirmado por el propietario.
- [ ] Probar manualmente el módulo Clientes: alta, edición con cambio de DNI y servicios, filtros, estados y baja con cascada/notificación.
- [ ] Probar manualmente el módulo Reservas: consulta de reservas/asistentes por actividad y sesión, plazas y enlace a la ficha del cliente.
- [ ] Probar manualmente el módulo Notificaciones: listar/filtrar, crear individual/grupo/todos, programar, cancelar/eliminar y configuración.
- [ ] Probar manualmente el módulo Economía: consulta de movimientos, resumen, filtros y nombres de servicios.
- [ ] Probar manualmente el módulo Solicitudes de baja: listado/búsqueda, aceptar, rechazar, notificación y eliminar resuelta.
- [ ] Probar manualmente el módulo Ajustes: cambio real de contraseña y cierre de sesión.
- [ ] Probar manualmente la base de Cliente: inicio, perfil/foto, ajustes y horarios.
- [ ] Probar manualmente las reservas del cliente: reservar, cancelar, plazas y asistentes.
- [ ] Probar manualmente notificaciones, vinculación VÍA 1/VÍA 2, rutinas y solicitud de baja del cliente.
- [ ] Probar manualmente denuncias (cliente y moderación Admin) y eliminar una cuenta desechable.
- [ ] Al publicar en un dominio distinto de `localhost`, comprobar que esté autorizado en Firebase Authentication si se usa login con correo/contraseña.
- [ ] Optimizar el tamaño del bundle JS (code splitting de Firebase) cuando se incorporen más módulos.
- [x] No se ha desplegado nada.

## 10. Cómo continuar

1. Leer este archivo y `AGENTS.md`.
2. Revisar `git status` antes de editar para no pisar trabajo ajeno.
3. Si `node` no está en PATH, anteponer Node 24 en PowerShell:
   `$env:Path = "C:\Users\Roberto\AppData\Local\Temp\opencode\node-v24.24.0-win-x64;$env:Path"`
4. Ejecutar desde `webapp/`:
   - `npm install`
   - `npm run dev`
   - `npm run lint`
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
5. Para revisión visual, mantener `npm run dev` activo y abrir `http://localhost:5173`. Los cambios de código se recargan automáticamente; los cambios en `vite.config.ts` reinician el servidor. El plugin de URLs legales solo afecta a desarrollo/preview; en producción las páginas siguen siendo estáticas.
6. Al cerrar un bloque, añadir una entrada en «Registro de avances» con fecha, cambios, pruebas ejecutadas y pendientes.
7. No desplegar Hosting, Rules, Functions ni índices sin autorización expresa.

### 2026-12-29 - Economía completa + gastos y backups web

- Economía Admin (`/admin/economia`) pasa a CRUD completo en Firestore: `MovimientoFormulario` y `GastoFormulario`, botones Nuevo/Editar/Eliminar, marcar pagado/pendiente, confirmaciones, recarga tras cada mutación, totales de gastos y balance, y avisos de error/éxito.
- Movimientos: `crearMovimiento`, `actualizarMovimiento`, `eliminarMovimiento` y `recalcularResumenEconomicoCliente` actualizan el resumen económico del cliente (`deuda`, `moroso`, `fechaEntradaMorosidad`, `fechaInicioActual`, `fechaFinActual`) con la fórmula de `calcularResumenEconomicoCliente` (etapa desde `fechaBaja`, exención, ACTIVO/BAJA/REGISTRADO/ARCHIVADO).
- Gastos: nueva colección Firestore `gastos` con modelo, validaciones, CRUD (`gastoRepository.ts`) y bloque local en `firestore.rules` (`gastos/{gastoId}`); sincronización con Room queda para Fase 6 (la app Android verá los cambios al sincronizar).
- Backups web (`/admin/backups`, enlace en Ajustes y tarjeta en el panel): exportación JSON de servicios, clientes, clientes_privados, sesiones, movimientos, gastos y reservas del negocio (timestamps serializados); importación combinada (no borra nada), validación de formato/versión/negocio y recálculo económico de clientes afectados. Por Rules, la importación no puede crear reservas nuevas ni clientes nuevos: se contabilizan como omitidos/errores y se informa en pantalla. No incluye usuarios, contraseñas, fotos ni logo.
- Pruebas web: `npm run lint` OK; `npm run typecheck` OK; `npm test` -> **404/404 en 50 archivos** (nuevos `gasto.test.ts` y `backupRepository.test.ts`; ampliados `EconomiaPage.test.tsx` y `movimiento.test.ts`); `npm run build` OK (`../web/assets/index-1dzfn3dc.css` 38,45 kB, `../web/assets/index-DLz3N5zo.js` 1.238,57 kB / gzip 349,17 kB). Persiste el aviso de chunk JS >500 kB.
- Rules: suite de emulador ampliada con pruebas 193-200 (gastos, movimientos, resumen económico y denegaciones a CLIENTE/otro negocio) -> **237/237 OK**. `firestore.rules` local modificado (gastos) pero NO desplegado.
- Pendientes: inglés completo (la UI sigue en español), pruebas manuales del propietario, `VITE_FIREBASE_VAPID_KEY` para push web, sincronización Room en Fase 6 y despliegue autorizado. No se modificó Android ni se desplegó nada.

### 2026-12-29 - Idioma inglés completo (ES/EN) en Trazys Web

- Infraestructura i18n propia: `webapp/src/app/preferencias/idioma.ts` (preferencia `trazys_idioma` en localStorage y `lang` del documento), `webapp/src/app/idioma/contextoIdioma.tsx` (`IdiomaProvider`, `useIdioma`, `t(texto, params)` con interpolación y patrones dinámicos) y diccionarios `traducciones.ts` / `traduccionesMensajes.ts` (619 claves UI + mensajes de modelos/repositorios).
- `IdiomaProvider` envuelve toda la app en `App.tsx`; `inicializarIdioma()` se ejecuta en `main.tsx`. El idioma por defecto sigue siendo español (los tests existentes no cambian) y se puede cambiar a inglés desde Ajustes Admin y Ajustes Cliente.
- Traducida toda la UI visible: autenticación, layout/pie legal, Admin (Centro, horarios, actividades, sesiones, reservas, clientes, notificaciones, solicitudes, economía/gastos, copias de seguridad, ajustes, denuncias), Cliente (inicio, perfil, reservas/asistentes, horarios, notificaciones/push, vinculación, rutinas, ajustes), diálogos, formularios, errores, validaciones y mensajes dinámicos de modelos/repositorios.
- Pruebas: lint/typecheck OK (sin warnings), **406/406 tests en 51 archivos** (nuevo `idioma.test.tsx`); build OK (`../web/assets/index-1dzfn3dc.css` 38,45 kB, `../web/assets/index-CgohMbiR.js` 1.317,73 kB / gzip 369,72 kB). Persiste el aviso de chunk JS >500 kB.
- Pendientes: pruebas manuales del propietario (incluido cambio ES/EN), `VITE_FIREBASE_VAPID_KEY`, sincronización Room (Fase 6) y despliegue autorizado. No se tocó Android ni se desplegó nada.

### 2026-12-29 - Rules desplegadas, Rutinas, Trazys Access, sync Room, backups por Function y bundle

- **Rules:** `firestore.rules` ampliado con `gastos`, tombstones (`movimientos_eliminados`, `gastos_eliminados`), `rutinas` y `accesos`; suite emulador **242/242 OK**. Desplegadas en producción `gestorpro-50e83` (solo `firestore:rules`).
- **Rutinas:** Admin `/admin/rutinas` (CRUD, asignación a todos o cliente concreto, días, ejercicios, activa/inactiva) y Cliente `/cliente/rutinas` (generales + propias activas); modelos `rutina.ts`, `rutinaRepository.ts`, reglas y tests de modelo.
- **Trazys Access:** control de acceso/check-in. Admin `/admin/access` valida DNI o código `TA-{idCliente}`, deniega cuentas no activas o morosas y registra `accesos`; Cliente `/cliente/access` muestra su código e historial. Modelos/repositorios/rutas/reglas y tests de modelo.
- **Sincronización Android–Room (Fase 6):** Android descarga cambios web de movimientos/gastos al abrir o reanudar (`SincronizadorCambiosWeb`, `GastoRemotoRepository`), con upsert en Room, tombstones para borrados y recálculo de morosidad. Gastos Android ahora se replican a Firestore con IDs altos. `:app:compileDebugKotlin` y `:app:testDebugUnitTest` OK.
- **Backups:** callable `importarBackupWeb` (Admin SDK) implementada y desplegada en `europe-west1` (Node 22; `functions/package.json` actualizado desde Node 20 decommissioned). La web la usa al importar, creando clientes, índices y reservas nuevas que antes bloqueaban las Rules. Functions tests **112/112**.
- **Bundle:** `manualChunks` en `vite.config.ts` separa React, router y Firebase (auth/firestore/storage/messaging/core). Eliminado el aviso >500 kB; chunk mayor `firebase-firestore` 478,65 kB / gzip 144,86 kB; entry `index-BBGxeMAH.js` 441,81 kB / gzip 96,53 kB; CSS `index-B75ezEn8.css` 38,55 kB.
- **Web:** `npm run lint`, `typecheck`, **415/415 tests en 53 archivos** y build OK.
- **VAPID:** línea `VITE_FIREBASE_VAPID_KEY=` añadida vacía en `.env.local`; falta pegar la clave pública generada en Firebase Console. Hosting NO desplegado (decisión pendiente). No se tocó `:appCliente`.

- **VAPID configurada:** `VITE_FIREBASE_VAPID_KEY` añadida a `webapp/.env.local`; build OK (`index-DbeWGT5x.js` 442,23 kB / gzip 96,72 kB). Push web listo para probar en navegador (requiere HTTPS/localhost y permiso de notificaciones).

- **Hosting desplegado (2026-12-29):** `firebase deploy --only hosting` en `gestorpro-50e83`; https://trazys.web.app responde 200 con `index-DbeWGT5x.js` (incluye VAPID). Servidor local Vite reiniciado en http://localhost:5173.

### 2026-12-29 - Economía/cobros dentro de la ficha del cliente (paridad Android)

- `ClienteFormPage` (edición de cliente) incorpora sección **Economía**: deuda total, número de movimientos, exención de morosidad, botones **Nuevo movimiento** y **Renovar**, formulario de movimiento con cliente bloqueado, listado de movimientos del cliente con editar/marcar pagado-pendiente/eliminar y diálogos de confirmación.
- Renovar replica Android: copia servicios, precio final, método de pago y duración del último movimiento, crea un movimiento PAGADO con inicio hoy o al terminar el periodo anterior y limpia observaciones.
- Añadido `actualizarExentoMorosidadCliente` y recálculo del resumen económico tras cambiar la exención.
- Pruebas: lint/typecheck OK, **416/416 tests en 53 archivos**, build OK (`index-RIdM1VUP.js` 452,59 kB / gzip 99,55 kB). Hosting desplegado con este cambio.

- **Corrección precio automático (2026-12-29):** en movimientos nuevos, marcar/desmarcar actividades actualiza automáticamente `Precio final` con la suma de precios actuales mientras el ADMIN no edite el precio a mano; se muestra el precio de cada actividad y botón **Usar precio calculado**. Igual que Android. 416/416 tests; build `index-C6obsOBF.js`; Hosting redesplegado.

- **Morosidad por fecha y colores de tarjetas (2026-12-29):** corregido cálculo para comparar por día (un período que vence hoy no es moroso hasta el día siguiente), en web y Android; reconciliación best-effort de resúmenes económicos obsoletos al cargar Clientes. Tarjetas de cliente con fondo/borde/avatar tintados por estado (moroso rojo, activo verde, baja gris, archivado naranja, registrado azul) y movimientos tintados verde/rojo como Android. Web 417/417 tests; Android testDebugUnitTest OK; build `index-CFttxjF1.js`; Hosting desplegado.

- **Tarjetas compactas y color completo (2026-12-29):** fondo pastel en toda la tarjeta del cliente según estado (moroso/activo/baja/archivado/registrado) y en movimientos (pagado/pendiente), con variantes de tema oscuro; layout horizontal en pantallas anchas para reducir altura y aprovechar el ancho (foto 56px, acciones a la derecha). Build `index-BwuQt6Mq.js`; 417/417 tests; Hosting desplegado.
