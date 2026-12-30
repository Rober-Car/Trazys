import { TRADUCCIONES_MENSAJES_EN } from "./traduccionesMensajes";

const TRADUCCIONES_UI_EN: Record<string, string> = {
  " · Abierta desde el inicio": " · Open from the start",
  " · Apertura {hora}": " · Opens {hora}",
  " (de baja)": " (inactive)",
  " (no vinculado)": " (not linked)",
  "¿Confirmar la baja de «{nombre}»? El cliente pasará a estado BAJA y se le notificará.":
    "Confirm cancellation for “{nombre}”? The client will be set to INACTIVE and notified.",
  "¿Eliminar «{titulo}»? Dejará de estar disponible en la gestión del centro y la acción es permanente.":
    "Delete “{titulo}”? It will no longer be available in centre management and this action is permanent.",
  "¿Has olvidado tu contraseña?": "Forgot your password?",
  "¿No tienes cuenta?": "Don't have an account?",
  "¿Quieres activar a «{nombre}» como cliente activo?":
    "Activate “{nombre}” as an active client?",
  "¿Quieres reactivar a «{nombre}»? Se conservará la fecha de baja anterior como histórico.":
    "Reactivate “{nombre}”? The previous cancellation date will be kept as history.",
  "¿Quieres restaurar a «{nombre}» como cliente activo?":
    "Restore “{nombre}” as an active client?",
  "¿Seguro que quieres archivar a «{nombre}»? Dejará de mostrarse en la lista principal y podrás restaurarlo.":
    "Archive “{nombre}”? They will no longer appear in the main list and you can restore them later.",
  "¿Seguro que quieres cancelar «{titulo}»? No se enviará cuando llegue la fecha programada.":
    "Cancel “{titulo}”? It will not be sent when the scheduled date arrives.",
  "¿Seguro que quieres cancelar tu reserva de «{servicio}» a las {hora}?":
    "Cancel your booking for “{servicio}” at {hora}?",
  "¿Seguro que quieres dar de baja «{nombre}»? Se eliminarán sus sesiones futuras y las reservas asociadas. Las sesiones pasadas se conservarán.":
    "Deactivate “{nombre}”? Its future sessions and related bookings will be deleted. Past sessions will be kept.",
  "¿Seguro que quieres dar de baja a «{nombre}»? Se cancelarán sus reservas futuras y se conservarán los servicios contratados.":
    "Deactivate “{nombre}”? Their future bookings will be cancelled and contracted services will be kept.",
  "¿Seguro que quieres eliminar «{nombre}»? Se eliminarán todas sus sesiones y reservas. Esta acción no se puede deshacer.":
    "Delete “{nombre}”? All its sessions and bookings will be deleted. This action cannot be undone.",
  "¿Seguro que quieres rechazar la solicitud de «{nombre}»? El cliente permanecerá activo.":
    "Reject “{nombre}”'s request? The client will remain active.",
  "¿Ya tienes cuenta?": "Already have an account?",
  "{base} Se omitirán {omitidos} clientes no vinculados.":
    "{base} {omitidos} unlinked clients will be skipped.",
  "{cantidad} actividades en el catálogo.": "{cantidad} activities in the catalogue.",
  "{cantidad} notificaciones sin leer.": "{cantidad} unread notifications.",
  "{cantidad} plazas": "{cantidad} places",
  "{cantidad} plazas disponibles": "{cantidad} places available",
  "{cantidad} reservadas": "{cantidad} booked",
  "{cantidad} sin leer": "{cantidad} unread",
  "{dia}: introduce una hora válida (HH:mm) en todas las actividades.":
    "{dia}: enter a valid time (HH:mm) for every activity.",
  "{minutos} min": "{minutos} min",
  "© {anio} Trazys. Todos los derechos reservados.":
    "© {anio} Trazys. All rights reserved.",
  "← Volver a Ajustes": "← Back to Settings",
  "← Volver a Centro": "← Back to Centre",
  "← Volver a clientes": "← Back to clients",
  "← Volver a mi espacio": "← Back to my space",
  "← Volver a notificaciones": "← Back to notifications",
  "← Volver a reservas": "← Back to bookings",
  "← Volver al panel": "← Back to dashboard",
  "1 actividad en el catálogo.": "1 activity in the catalogue.",
  "1 notificación sin leer.": "1 unread notification.",
  "1 plaza disponible": "1 place available",
  "1 reservada": "1 booked",
  "Abierto": "Open",
  "Accede con la cuenta que usas en Trazys.": "Sign in with the account you use on Trazys.",
  "Acciones de {nombre}": "Actions for {nombre}",
  "Acceso": "Sign in",
  "Aceptar": "OK",
  "Aceptar baja": "Accept cancellation",
  "Aceptar solicitud de baja": "Accept cancellation request",
  "Aceptar términos de uso": "Accept terms of use",
  "Aceptar términos y continuar": "Accept terms and continue",
  "Acepto los": "I accept the",
  "Activa los avisos push para recibir avisos en este navegador.":
    "Enable push notifications to receive alerts in this browser.",
  "Activa o desactiva los avisos automáticos preconfigurados del centro.":
    "Enable or disable the centre's preconfigured automatic alerts.",
  "Activando…": "Enabling…",
  "Activar": "Activate",
  "Activar avisos push": "Enable push notifications",
  "Activar cliente": "Activate client",
  "Actividad": "Activity",
  "Actividad #{id}": "Activity #{id}",
  "Actividad activa.": "Activity active.",
  "Actividad de baja: edición no disponible.": "Inactive activity: editing unavailable.",
  "Actividad de baja.": "Activity inactive.",
  "Actividades": "Activities",
  "Actividades activas": "Active activities",
  "Actividades de baja": "Inactive activities",
  "Activo": "Active",
  "Activo hasta el {fecha}": "Active until {fecha}",
  "Actualiza el nombre de tu centro o cambia el código maestro que compartes con tus clientes.":
    "Update your centre's name or change the master code you share with your clients.",
  "Actualiza los datos de la actividad. Los cambios no alteran las reservas ya realizadas.":
    "Update the activity details. Changes do not affect existing bookings.",
  "Actualiza los datos personales, las observaciones o los servicios contratados del cliente.":
    "Update the client's personal details, notes or contracted services.",
  "Actualizando…": "Updating…",
  "Actualizar": "Refresh",
  "Administración": "Administration",
  "Administrador": "Administrator",
  "Ajustes": "Settings",
  "Al generar se eliminarán las sesiones futuras de esta actividad y sus reservas asociadas, y se crearán las nuevas en el rango indicado. Las sesiones pasadas se conservan.":
    "Generating will delete this activity's future sessions and related bookings, and create new ones in the selected range. Past sessions are kept.",
  "Añadir": "Add",
  "Añadir día especial": "Add special day",
  "Añadir tramo": "Add time slot",
  "Añadir tramo global": "Add global time slot",
  "Apellidos": "Surname",
  "Apertura": "Opening",
  "Apertura de reservas (opcional)": "Booking opens (optional)",
  "Aplica la misma hora a todos los días seleccionados.":
    "Apply the same time to all selected days.",
  "Aplicar a días abiertos": "Apply to open days",
  "Aplicar a toda la semana": "Apply to the whole week",
  "Aplicar a todos": "Apply to all",
  "Archivado": "Archived",
  "Archivar": "Archive",
  "Archivar cliente": "Archive client",
  "Archivo JSON de copia de seguridad": "JSON backup file",
  "Área de administración": "Administration area",
  "Área de cliente": "Client area",
  "Asistentes": "Attendees",
  "Asistentes confirmados ({cantidad})": "Confirmed attendees ({cantidad})",
  "Aún no estás vinculado a un centro.": "You are not linked to a centre yet.",
  "Aviso al cliente cuando cambia el horario del centro.":
    "Alert the client when the centre's timetable changes.",
  "Aviso al cliente cuando entra en morosidad por fecha.":
    "Alert the client when they become overdue by date.",
  "Aviso al cliente cuando se confirma su baja.":
    "Alert the client when their cancellation is confirmed.",
  "Aviso al cliente cuando se rechaza su solicitud de baja.":
    "Alert the client when their cancellation request is rejected.",
  "Aviso cada 24 horas mientras siga en morosidad por fecha.":
    "Alert every 24 hours while still overdue by date.",
  "Avisos push en este navegador": "Push notifications in this browser",
  "Baja": "Inactive",
  "Baja confirmada": "Cancellation confirmed",
  "Baja desde el {fecha}": "Inactive since {fecha}",
  "Baja rechazada": "Cancellation rejected",
  "Balance": "Balance",
  "Bienvenido/a a {nombre}. Consulta tus reservas, horarios y avisos.":
    "Welcome to {nombre}. Check your bookings, timetable and alerts.",
  "Bizum": "Bizum",
  "Buscar": "Search",
  "Buscar cliente": "Search client",
  "Buscar cliente por nombre o DNI": "Search client by name or ID",
  "Buscar y filtrar clientes": "Search and filter clients",
  "Calculando reservas activas…": "Calculating active bookings…",
  "Cambiando…": "Saving…",
  "Cambiar contraseña": "Change password",
  "Cambio de horario": "Timetable change",
  "Cancelando…": "Cancelling…",
  "Cancelar": "Cancel",
  "Cancelar edición": "Cancel editing",
  "Cancelar notificación": "Cancel notification",
  "Cancelar reserva": "Cancel booking",
  "Capacidad": "Capacity",
  "Capacidad {capacidad}": "Capacity {capacidad}",
  "Cargando actividades…": "Loading activities…",
  "Cargando asistentes…": "Loading attendees…",
  "Cargando cliente…": "Loading client…",
  "Cargando clientes…": "Loading clients…",
  "Cargando configuración…": "Loading configuration…",
  "Cargando datos del centro…": "Loading centre details…",
  "Cargando denuncias…": "Loading reports…",
  "Cargando economía…": "Loading finance…",
  "Cargando horario…": "Loading timetable…",
  "Cargando notificaciones…": "Loading notifications…",
  "Cargando perfil…": "Loading profile…",
  "Cargando reservas…": "Loading bookings…",
  "Cargando sesiones…": "Loading sessions…",
  "Cargando solicitudes…": "Loading requests…",
  "Cargando tu espacio…": "Loading your space…",
  "Centro": "Centre",
  "Cerrado": "Closed",
  "Cerrado todo el día": "Closed all day",
  "Cerrando sesión…": "Signing out…",
  "Cerrar sesión": "Sign out",
  "Cierre": "Closing",
  "Claro": "Light",
  "Cliente": "Client",
  "Cliente #{id}": "Client #{id}",
  "Cliente, DNI, observaciones o servicio": "Client, ID, notes or service",
  "Clientes": "Clients",
  "Clientes ({cantidad} seleccionados)": "Clients ({cantidad} selected)",
  "Clientes reservados": "Booked clients",
  "Cobrado": "Collected",
  "Código maestro": "Master code",
  "Completa": "Full",
  "Completa los datos para crear una nueva ficha de cliente.":
    "Fill in the details to create a new client record.",
  "completa tu perfil": "complete your profile",
  "Completar mi perfil": "Complete my profile",
  "Comprobando destinatarios…": "Checking recipients…",
  "Comprobando solicitudes…": "Checking requests…",
  "Comprobando todos los clientes del centro…": "Checking all centre clients…",
  "Con error": "With errors",
  "Concepto": "Description",
  "Configura el horario semanal del centro, los días especiales y el horario habitual de tus actividades.":
    "Set the centre's weekly timetable, special days and the usual schedule for your activities.",
  "Configura tu centro": "Set up your centre",
  "Configuración": "Settings",
  "Configuración de notificaciones": "Notification settings",
  "Configuración pendiente": "Configuration required",
  "Consulta las plazas y los clientes reservados en cada sesión.":
    "Check available places and booked clients for each session.",
  "Consulta los avisos enviados y crea notificaciones para tus clientes.":
    "Check sent alerts and create notifications for your clients.",
  "Consulta tus avisos y marca como leídos los que ya hayas visto.":
    "Check your alerts and mark the ones you have seen as read.",
  "Consulta tus reservas, rutinas y la información de tu centro desde cualquier dispositivo.":
    "Check your bookings, routines and centre information from any device.",
  "Consulta y actualiza tus datos personales. No se muestran datos económicos ni observaciones internas.":
    "View and update your personal details. Financial data and internal notes are not shown.",
  "Consulta, crea y edita las fichas de tus clientes.":
    "View, create and edit your client records.",
  "Contenido": "Content",
  "Contraseña": "Password",
  "Contraseña actual": "Current password",
  "Copia exportada con {total} documentos. Guarda el archivo en un lugar seguro.":
    "Backup exported with {total} documents. Keep the file somewhere safe.",
  "Copias de seguridad": "Backups",
  "Correo electrónico": "Email address",
  "Crea tu centro para empezar": "Create your centre to get started",
  "Crea una actividad para poder programar sus sesiones.":
    "Create an activity to schedule its sessions.",
  "Crea una actividad para que tus clientes puedan reservarla.":
    "Create an activity so your clients can book it.",
  "Crea una actividad y programa sesiones para poder consultar sus reservas.":
    "Create an activity and schedule sessions to view bookings.",
  "Creando actividad…": "Creating activity…",
  "Creando centro…": "Creating centre…",
  "Creando cuenta…": "Creating account…",
  "Crear actividad": "Create activity",
  "Crear centro": "Create centre",
  "Crear cliente": "Create client",
  "Crear cuenta": "Create account",
  "Cuando tu centro te envíe un aviso aparecerá aquí.":
    "When your centre sends you an alert it will appear here.",
  "Cuando un cliente solicite la baja aparecerá aquí.":
    "When a client requests cancellation it will appear here.",
  "Cuenta": "Account",
  "Cuenta no activa": "Account not active",
  "Dar de baja": "Deactivate",
  "Dar de baja al cliente": "Deactivate client",
  "Dar de baja la actividad": "Deactivate activity",
  "Datos del centro": "Centre details",
  "Datos del cliente": "Client details",
  "Datos personales": "Personal details",
  "Debes aceptar los Términos de uso para publicar notificaciones, logos o fotos.":
    "You must accept the Terms of Use to publish notifications, logos or photos.",
  "Debes aceptar los Términos de uso para subir tu foto de perfil.":
    "You must accept the Terms of Use to upload your profile photo.",
  "Define las variables en el archivo .env.local (toma .env.example como referencia) y vuelve a compilar la aplicación.":
    "Set the variables in .env.local (use .env.example as a reference) and rebuild the application.",
  "Déjalo vacío para permitir reservas desde el inicio del día.":
    "Leave blank to allow bookings from the start of the day.",
  "Denuncia enviada. Gracias por tu colaboración.":
    "Report sent. Thank you for helping.",
  "Denunciante": "Reporter",
  "Denunciar": "Report",
  "Denunciar contenido": "Report content",
  "Denunciar logo del centro": "Report centre logo",
  "Denunciar usuario": "Report user",
  "Denuncias": "Reports",
  "Desactivar avisos push": "Disable push notifications",
  "Descripción": "Description",
  "Descripción (opcional)": "Description (optional)",
  "Descripción opcional de la actividad": "Optional activity description",
  "Desde": "From",
  "Destino": "Recipients",
  "Día de la semana": "Day of the week",
  "Día del horario de actividades": "Activity schedule day",
  "Días de la semana": "Days of the week",
  "Días especiales": "Special days",
  "DNI": "ID",
  "DNI:": "ID:",
  "Duración (min)": "Duration (min)",
  "Economía": "Finance",
  "Editar": "Edit",
  "Editar actividad": "Edit activity",
  "Editar cliente": "Edit client",
  "Editar día especial": "Edit special day",
  "Editar gasto": "Edit expense",
  "Editar movimiento": "Edit transaction",
  "Editar sesión": "Edit session",
  "Efectivo": "Cash",
  "Ej: 30": "e.g. 30",
  "Ej: CrossFit, Sala de máquinas…": "e.g. CrossFit, Gym floor…",
  "El centro todavía no ha configurado el horario de actividades.":
    "The centre has not set up its activity schedule yet.",
  "El centro todavía no ha configurado su horario.":
    "The centre has not set up its timetable yet.",
  "El cliente se ha creado, pero no se ha podido guardar la foto: {error}":
    "The client was created, but the photo could not be saved: {error}",
  "El DNI solo puede cambiarlo la administración del centro.":
    "Only the centre administration can change the ID.",
  "Elige el tipo de cuenta y crea tus credenciales de acceso a Trazys.":
    "Choose the account type and create your Trazys sign-in credentials.",
  "Elige los destinatarios, redacta el aviso y decide si se envía ahora o se programa.":
    "Choose the recipients, write the alert and decide whether to send it now or schedule it.",
  "Eliminar": "Delete",
  "Eliminar cuenta": "Delete account",
  "Eliminar cuenta y centro": "Delete account and centre",
  "Eliminar del historial": "Delete from history",
  "Eliminar la actividad": "Delete activity",
  "Eliminar notificación": "Delete notification",
  "Eliminar solicitud": "Delete request",
  "Email": "Email",
  "Enviando enlace…": "Sending link…",
  "Enviando…": "Sending…",
  "Enviar denuncia": "Send report",
  "Enviar enlace de recuperación": "Send recovery link",
  "Enviar notificación": "Send notification",
  "Esta acción elimina permanentemente tu cuenta y tus datos personales. No se puede deshacer.":
    "This permanently deletes your account and personal data. It cannot be undone.",
  "Esta acción elimina permanentemente tu cuenta, tu centro y sus datos. No se puede deshacer.":
    "This permanently deletes your account, your centre and its data. It cannot be undone.",
  "Esta acción eliminará la solicitud del historial. No se modifica el estado del cliente ni se borran sus datos.":
    "This removes the request from the history. The client's status is not changed and their data is not deleted.",
  "Estado": "Status",
  "Estamos preparando el apartado de rutinas. De momento no hay rutinas asignadas a tu cuenta.":
    "We are preparing the routines section. There are no routines assigned to your account yet.",
  "Este es el espacio base de Trazys Web para gestionar tu centro. Los módulos de gestión se incorporarán de forma progresiva.":
    "This is the Trazys Web base workspace for managing your centre. Management modules are added progressively.",
  "Este logo se muestra a los clientes en Trazys.": "Clients see this logo on Trazys.",
  "Este navegador recibirá avisos push del centro.":
    "This browser will receive push notifications from the centre.",
  "Exporta o restaura en JSON los datos de tu negocio guardados en Firestore.":
    "Export or restore your business data stored in Firestore as JSON.",
  "Exportando…": "Exporting…",
  "Exportar copia": "Export backup",
  "Exportar copia de seguridad": "Export backup",
  "Fecha": "Date",
  "Fecha de baja": "Cancellation date",
  "Fecha de fin": "End date",
  "Fecha de inicio": "Start date",
  "Fecha de nacimiento (opcional)": "Date of birth (optional)",
  "Fecha de pago (opcional)": "Payment date (optional)",
  "Fecha desde": "From date",
  "Fecha hasta": "To date",
  "Fecha y hora de envío": "Send date and time",
  "Filtrar por estado": "Filter by status",
  "Filtrar por estado del movimiento": "Filter by transaction status",
  "Filtrar por tipo de notificación": "Filter by notification type",
  "Foto de {nombre}": "Photo of {nombre}",
  "Foto de perfil": "Profile photo",
  "Foto del cliente (opcional)": "Client photo (optional)",
  "Gastos": "Expenses",
  "Generando sesiones…": "Generating sessions…",
  "Generar sesiones": "Generate sessions",
  "Gestión de tu centro y de tus clientes.": "Manage your centre and clients.",
  "Gestiona el catálogo de actividades de tu centro: crea, edita, da de baja o reactiva servicios.":
    "Manage your centre's activity catalogue: create, edit, deactivate or reactivate services.",
  "Gestiona el nombre y el código maestro de tu centro. Este código permite que tus clientes se vinculen desde Trazys.":
    "Manage your centre's name and master code. This code lets clients link to you from Trazys.",
  "Gestiona las solicitudes enviadas por tus clientes: acepta la baja o recházala.":
    "Manage requests from your clients: accept or reject the cancellation.",
  "Gestiona los movimientos económicos y los gastos de tu centro.":
    "Manage your centre's transactions and expenses.",
  "Gestiona tu cuenta, la seguridad y la información legal.":
    "Manage your account, security and legal information.",
  "Gestiona tu perfil, tu contraseña y la información legal.":
    "Manage your profile, password and legal information.",
  "Gestionar horarios": "Manage timetables",
  "Guardando cambios…": "Saving changes…",
  "Guardando…": "Saving…",
  "Guardar cambios": "Save changes",
  "Guardar configuración": "Save settings",
  "Guardar contraseña": "Save password",
  "Guardar día especial": "Save special day",
  "Guardar gasto": "Save expense",
  "Guardar horario de actividades": "Save activity schedule",
  "Guardar horario del centro": "Save centre timetable",
  "Guardar movimiento": "Save transaction",
  "Hasta": "To",
  "Hora": "Time",
  "Hora del {dia}": "{dia} time",
  "Hora para todos los días": "Time for all days",
  "Horario de actividades": "Activity schedule",
  "Horario de apertura y cierre del centro y días especiales.":
    "Centre opening and closing hours and special days.",
  "Horario del centro": "Centre timetable",
  "Horario del centro y actividades": "Centre timetable and activities",
  "Horario habitual": "Usual timetable",
  "Horario habitual semanal de las actividades del centro.":
    "Usual weekly schedule for the centre's activities.",
  "Horario habitual semanal de tus actividades. Es independiente de las sesiones programadas.":
    "Usual weekly schedule for your activities. It is independent of scheduled sessions.",
  "Horarios del centro": "Centre timetables",
  "Hoy, {fecha}": "Today, {fecha}",
  "Idioma": "Language",
  "Importados": "Imported",
  "Importando…": "Importing…",
  "Importar copia": "Import backup",
  "Importar copia de seguridad": "Import backup",
  "Importe": "Amount",
  "Información": "Information",
  "Información legal": "Legal information",
  "Iniciando sesión…": "Signing in…",
  "Iniciar sesión": "Sign in",
  "Introduce el código maestro de tu centro y tu DNI. Si el centro ya creó tu ficha, se vinculará; si no, podrás completar tu perfil para registrarte.":
    "Enter your centre's master code and your ID. If the centre already created your record, you will be linked; otherwise you can complete your profile to register.",
  "Ir a Actividades": "Go to Activities",
  "Ir a Centro": "Go to Centre",
  "Ir a mi espacio": "Go to my space",
  "La actividad está de baja: no se pueden programar ni editar sesiones. Puedes consultar las sesiones existentes.":
    "The activity is inactive: sessions cannot be scheduled or edited. You can view existing sessions.",
  "La actividad está de baja: puedes consultar las sesiones y reservas existentes, pero no programar ni editar sesiones.":
    "The activity is inactive: you can view existing sessions and bookings, but cannot schedule or edit sessions.",
  'La fecha "Desde" no puede ser posterior a "Hasta".':
    'The "From" date cannot be later than "To".',
  "La imagen se redimensiona automáticamente antes de subirla a Firebase Storage.":
    "The image is automatically resized before uploading to Firebase Storage.",
  "La imagen se redimensiona automáticamente antes de subirla.":
    "The image is automatically resized before uploading.",
  "La importación combina los datos del archivo con los existentes: actualiza los documentos con el mismo identificador y añade los que falten. No elimina nada.":
    "Import merges the backup with existing data: documents with the same ID are updated and missing ones are added. Nothing is deleted.",
  "La notificación quedará guardada como PROGRAMADA y no se enviará hasta la fecha indicada.":
    "The notification will be saved as SCHEDULED and will not be sent until the selected date.",
  "La notificación se enviará a todos los clientes vinculados del centro.":
    "The notification will be sent to all linked clients of the centre.",
  "Las copias de seguridad estarán disponibles cuando tu centro tenga un negocio asociado.":
    "Backups will be available once your centre is associated with a business.",
  "Las reglas de Firestore pueden impedir crear clientes nuevos o reservas nuevas desde la web. Esos documentos se contarán como omitidos o con error sin detener el resto de la importación.":
    "Firestore rules may prevent creating new clients or bookings from the web. Those documents will be counted as skipped or failed without stopping the rest of the import.",
  "Las reservas se abren a las {hora}": "Bookings open at {hora}",
  "Limpiar fechas": "Clear dates",
  "Limpiar filtros": "Clear filters",
  "Logo de {nombre}": "{nombre} logo",
  "Logo del centro": "Centre logo",
  "Los avisos push web no están configurados. El buzón sigue funcionando normalmente.":
    "Web push notifications are not configured. The inbox still works normally.",
  "Los cambios se guardan en Firestore. La app Android los verá al sincronizar; Room no se actualiza en caliente.":
    "Changes are saved to Firestore. The Android app will see them when it syncs; Room is not updated live.",
  "Los clientes introducen este código junto con su DNI para vincularse al centro.":
    "Clients enter this code together with their ID to link to the centre.",
  "Los datos se han guardado, pero no se ha podido guardar la foto: {error}":
    "The details were saved, but the photo could not be saved: {error}",
  "Los días especiales tienen prioridad sobre el horario semanal. Sin tramos, el día queda cerrado.":
    "Special days take priority over the weekly timetable. With no time slots, the day is closed.",
  "Marca los días abiertos y define uno o varios tramos por día. Sin tramos, el día queda cerrado.":
    "Select open days and set one or more time slots per day. With no time slots, the day is closed.",
  "Marcando…": "Marking…",
  "Marcar como leída": "Mark as read",
  "Marcar como revisada": "Mark as reviewed",
  "Marcar pagado": "Mark as paid",
  "Marcar pendiente": "Mark as pending",
  "Mensaje": "Message",
  "Método de pago (opcional)": "Payment method (optional)",
  "Mi cuenta": "My account",
  "Mi perfil": "My profile",
  "Moderación": "Moderation",
  "Modifica la fecha, la hora, la apertura de reservas, la duración o la capacidad. Las reservas existentes se conservan.":
    "Change the date, time, booking opening, duration or capacity. Existing bookings are kept.",
  "Moroso": "Overdue",
  "Mostrar": "Show",
  "Mostrar confirmación de contraseña": "Show password confirmation",
  "Mostrar contraseña": "Show password",
  "Mostrar contraseñas": "Show passwords",
  "Movimientos": "Transactions",
  "Necesitas estar vinculado a un centro para consultar los asistentes.":
    "You need to be linked to a centre to view attendees.",
  "Necesitas estar vinculado a un centro para consultar sus horarios.":
    "You need to be linked to a centre to view its timetable.",
  "Necesitas estar vinculado a un centro para recibir notificaciones.":
    "You need to be linked to a centre to receive notifications.",
  "Necesitas estar vinculado a un centro para reservar sesiones.":
    "You need to be linked to a centre to book sessions.",
  "Necesitas estar vinculado a un centro para solicitar la baja.":
    "You need to be linked to a centre to request cancellation.",
  "No hay actividades activas disponibles.": "No active activities available.",
  "No hay actividades activas.": "No active activities.",
  "No hay actividades de baja.": "No inactive activities.",
  "No hay actividades disponibles.": "No activities available.",
  "No hay actividades en este día.": "No activities on this day.",
  "No hay actividades programadas para este día.": "No activities scheduled for this day.",
  "No hay clientes en el centro.": "There are no clients at the centre.",
  "No hay denuncias": "No reports",
  "No hay denuncias de tu centro.": "There are no reports for your centre.",
  "No hay días especiales configurados.": "No special days configured.",
  "No hay gastos registrados.": "No expenses recorded.",
  "No hay notificaciones enviadas": "No notifications sent",
  "No hay notificaciones que coincidan con los filtros.":
    "No notifications match the filters.",
  "No hay reservas para esta sesión.": "No bookings for this session.",
  "No hay sesiones para hoy": "No sessions today",
  "No hay sesiones programadas para esta actividad.":
    "No sessions scheduled for this activity.",
  "No hay sesiones programadas para hoy en tus actividades contratadas.":
    "No sessions scheduled today for your contracted activities.",
  "No hay solicitudes de baja": "No cancellation requests",
  "No permite combinar con otras actividades el mismo día.":
    "Cannot be combined with other activities on the same day.",
  "No puedes consultar reservas todavía. Primero debes crear tu centro para poder programar actividades y sesiones.":
    "You cannot view bookings yet. First create your centre to schedule activities and sessions.",
  "No puedes crear actividades todavía. Primero debes crear tu centro para poder gestionar actividades.":
    "You cannot create activities yet. First create your centre to manage activities.",
  "No puedes gestionar clientes todavía. Primero debes crear tu centro para poder dar de alta clientes.":
    "You cannot manage clients yet. First create your centre to add clients.",
  "No puedes gestionar la economía todavía. Primero debes crear tu centro para poder registrar movimientos.":
    "You cannot manage finance yet. First create your centre to record transactions.",
  "No puedes gestionar notificaciones todavía. Primero debes crear tu centro para poder enviar avisos a tus clientes.":
    "You cannot manage notifications yet. First create your centre to send alerts to clients.",
  "No puedes gestionar sesiones todavía. Primero debes crear tu centro para poder programar actividades y sesiones.":
    "You cannot manage sessions yet. First create your centre to schedule activities and sessions.",
  "No puedes gestionar solicitudes todavía. Primero debes crear tu centro para poder recibir solicitudes de baja.":
    "You cannot manage requests yet. First create your centre to receive cancellation requests.",
  "No se encontraron clientes.": "No clients found.",
  "No se encontraron movimientos con los filtros aplicados.":
    "No transactions found with the applied filters.",
  "No se encontraron resultados.": "No results found.",
  "No se encontraron solicitudes para la búsqueda.":
    "No requests found for this search.",
  "No se ha podido enviar la denuncia. Inténtalo de nuevo.":
    "The report could not be sent. Please try again.",
  "No tienes actividades activas contratadas en este momento.":
    "You have no active contracted activities at the moment.",
  "No tienes notificaciones": "You have no notifications",
  "No tienes permisos para acceder a los ajustes.":
    "You do not have permission to access settings.",
  "No tienes permisos para consultar el horario.":
    "You do not have permission to view the timetable.",
  "No tienes permisos para consultar la economía.":
    "You do not have permission to view finance.",
  "No tienes permisos para consultar las reservas.":
    "You do not have permission to view bookings.",
  "No tienes permisos para consultar tus notificaciones.":
    "You do not have permission to view your notifications.",
  "No tienes permisos para gestionar las actividades.":
    "You do not have permission to manage activities.",
  "No tienes permisos para gestionar las copias de seguridad.":
    "You do not have permission to manage backups.",
  "No tienes permisos para gestionar las denuncias.":
    "You do not have permission to manage reports.",
  "No tienes permisos para gestionar las notificaciones.":
    "You do not have permission to manage notifications.",
  "No tienes permisos para gestionar las sesiones.":
    "You do not have permission to manage sessions.",
  "No tienes permisos para gestionar las solicitudes de baja.":
    "You do not have permission to manage cancellation requests.",
  "No tienes permisos para gestionar los clientes.":
    "You do not have permission to manage clients.",
  "No tienes permisos para gestionar los datos del centro.":
    "You do not have permission to manage centre details.",
  "No tienes permisos para gestionar los horarios.":
    "You do not have permission to manage timetables.",
  "No tienes permisos para realizar esta acción.":
    "You do not have permission to perform this action.",
  "No tienes permisos para ver este perfil.":
    "You do not have permission to view this profile.",
  "No tienes permisos para ver los asistentes.":
    "You do not have permission to view attendees.",
  "No tienes una reserva en esta sesión.": "You do not have a booking for this session.",
  "No vinculado": "Not linked",
  "No vinculados": "Not linked",
  "Nombre": "Name",
  "Nombre del centro": "Centre name",
  "Nombre, apellidos, DNI, teléfono o email": "Name, surname, ID, phone or email",
  "Notificación creada correctamente.": "Notification created successfully.",
  "Notificación programada correctamente.": "Notification scheduled successfully.",
  "Notificaciones": "Notifications",
  "Notificaciones de morosidad": "Overdue payment notifications",
  "Nueva actividad": "New activity",
  "Nueva contraseña": "New password",
  "Nueva cuenta": "New account",
  "Nueva notificación": "New notification",
  "Nuevo cliente": "New client",
  "Nuevo gasto": "New expense",
  "Nuevo movimiento": "New transaction",
  "o": "or",
  "Observaciones": "Notes",
  "Observaciones internas (solo visibles para administración)":
    "Internal notes (visible to administrators only)",
  "Ocultar": "Hide",
  "Ocultar confirmación de contraseña": "Hide password confirmation",
  "Ocultar contraseña": "Hide password",
  "Omitidos": "Skipped",
  "Opcional": "Optional",
  "Orden:": "Order:",
  "Oscuro": "Dark",
  "Pagado": "Paid",
  "Pago": "Payment",
  "Pago vencido": "Payment overdue",
  "Pago vencido el {fecha}": "Payment overdue on {fecha}",
  "Panel de administración": "Administration dashboard",
  "para empezar.": "to get started.",
  "Pendiente": "Pending",
  "Pendiente de cobro": "Pending payment",
  "Periodo": "Period",
  "Permite combinar con otras actividades el mismo día.":
    "Can be combined with other activities on the same day.",
  "Permitir combinar con otras actividades el mismo día":
    "Allow combining with other activities on the same day",
  "Plazas: {disponibles}/{capacidad}": "Places: {disponibles}/{capacidad}",
  "Política de privacidad": "Privacy Policy",
  "Ponte en contacto con tu centro para renovar. Puedes solicitar la baja desde":
    "Contact your centre to renew. You can request cancellation from",
  "Por impago": "Overdue",
  "Precio (€)": "Price (€)",
  "Precio final": "Final price",
  "Preferencias": "Preferences",
  "Primero debes crear tu centro para configurar las notificaciones.":
    "First create your centre to set up notifications.",
  "Primero debes crear tu centro para gestionar denuncias.":
    "First create your centre to manage reports.",
  "Primero debes crear tu centro para poder configurar sus horarios.":
    "First create your centre to set up its timetables.",
  "Primero debes crear tu centro para poder enviar notificaciones.":
    "First create your centre to send notifications.",
  "Privacidad": "Privacy",
  "Programa las sesiones de tus actividades y edita las existentes.":
    "Schedule sessions for your activities and edit existing ones.",
  "Programar envío": "Schedule sending",
  "Programar notificación": "Schedule notification",
  "Programar sesiones": "Schedule sessions",
  "Próximamente": "Coming soon",
  "Próximos días especiales": "Upcoming special days",
  "Pulsa «Nueva notificación» para crear la primera.":
    "Press “New notification” to create the first one.",
  "Pulsa «Nuevo cliente» para crear la primera ficha.":
    "Press “New client” to create the first record.",
  "Pulsa «Nuevo movimiento» para registrar el primero.":
    "Press “New transaction” to record the first one.",
  "Quitar": "Remove",
  "Quitar foto": "Remove photo",
  "Reactivando…": "Reactivating…",
  "Reactivar": "Reactivate",
  "Reactivar cliente": "Reactivate client",
  "Rechazar": "Reject",
  "Rechazar solicitud de baja": "Reject cancellation request",
  "Recordatorio de morosidad": "Overdue payment reminder",
  "Recuperar acceso": "Recover access",
  "Recuperar contraseña": "Reset password",
  "Registrado": "Registered",
  "Reintentar": "Retry",
  "Repetir nueva contraseña": "Repeat new password",
  "Repite la contraseña": "Repeat password",
  "Reservada": "Booked",
  "Reservando…": "Booking…",
  "Reservar": "Book",
  "Reservas": "Bookings",
  "Reservas activas: {inscritos} · Plazas disponibles: {plazas}":
    "Active bookings: {inscritos} · Places available: {plazas}",
  "Reservas, horarios y rutinas de tu centro.": "Bookings, timetables and routines for your centre.",
  "Restaurar": "Restore",
  "Restaurar cliente": "Restore client",
  "Resultado de la importación": "Import result",
  "Resumen": "Summary",
  "Revisa las denuncias de contenido y usuarios enviadas por tus clientes.":
    "Review content and user reports sent by your clients.",
  "Rol": "Role",
  "Rutinas": "Routines",
  "Saltar al contenido": "Skip to content",
  "Se combinarán los datos del archivo con tu negocio actual sin borrar nada. {resumen}. ¿Quieres continuar?":
    "The backup data will be merged into your current business without deleting anything. {resumen}. Continue?",
  "Se conserva 1 servicio contratado que ya no está activo.":
    "1 contracted service that is no longer active is kept.",
  "Se conservan {cantidad} servicios contratados que ya no están activos.":
    "{cantidad} contracted services that are no longer active are kept.",
  "Se descargará un archivo JSON con tus servicios, clientes, observaciones privadas, sesiones, reservas, movimientos y gastos. No incluye usuarios, contraseñas, fotografías ni el logo.":
    "A JSON file will be downloaded with your services, clients, private notes, sessions, bookings, transactions and expenses. It does not include users, passwords, photos or the logo.",
  "Se enviará a {enviados} de {total} clientes vinculados.":
    "It will be sent to {enviados} of {total} linked clients.",
  "Se ha aceptado la baja de «{nombre}».": "Cancellation for “{nombre}” has been accepted.",
  "Se ha activado a «{nombre}».": "“{nombre}” has been activated.",
  "Se ha archivado a «{nombre}».": "“{nombre}” has been archived.",
  "Se ha cancelado «{titulo}».": "“{titulo}” has been cancelled.",
  "Se ha dado de baja «{nombre}».": "“{nombre}” has been deactivated.",
  "Se ha dado de baja a «{nombre}».": "“{nombre}” has been deactivated.",
  "Se ha eliminado «{nombre}».": "“{nombre}” has been deleted.",
  "Se ha eliminado «{titulo}».": "“{titulo}” has been deleted.",
  "Se ha eliminado la solicitud de «{nombre}».": "The request from “{nombre}” has been deleted.",
  "Se ha generado 1 sesión correctamente.": "1 session generated successfully.",
  "Se han generado 1 sesión correctamente.": "1 session generated successfully.",
  "Se ha reactivado «{nombre}».": "“{nombre}” has been reactivated.",
  "Se ha reactivado a «{nombre}».": "“{nombre}” has been reactivated.",
  "Se ha rechazado la solicitud de «{nombre}».": "The request from “{nombre}” has been rejected.",
  "Se ha restaurado a «{nombre}».": "“{nombre}” has been restored.",
  "Se han generado {cantidad} sesiones correctamente.": "{cantidad} sessions generated successfully.",
  "Se programará para {cantidad} clientes.": "It will be scheduled for {cantidad} clients.",
  "Se programará para el cliente seleccionado.": "It will be scheduled for the selected client.",
  "Se programará para todos los clientes vinculados del centro.":
    "It will be scheduled for all linked clients of the centre.",
  "Se solicitará tu contraseña actual antes de guardar la nueva.":
    "You will be asked for your current password before saving the new one.",
  "Seguir configuración del sistema": "Follow system setting",
  "Selecciona el cliente": "Select the client",
  "Selecciona el cliente destinatario.": "Select the recipient client.",
  "Selecciona el motivo de la denuncia": "Select the reason for the report",
  "Selecciona los clientes destinatarios.": "Select the recipient clients.",
  "Selecciona los días y asigna una hora a cada uno.":
    "Select the days and set a time for each one.",
  "Selecciona un cliente": "Select a client",
  "Seleccionar foto de perfil": "Select profile photo",
  "Seleccionar logo del centro": "Select centre logo",
  "Servicios": "Services",
  "Servicios contratados": "Contracted services",
  "Sesión": "Session",
  "Sesiones": "Sessions",
  "Sesiones de hoy de tus actividades contratadas. Reserva o cancela tu plaza.":
    "Today's sessions for your contracted activities. Book or cancel your place.",
  "Sesiones programadas": "Scheduled sessions",
  "Si el contenido o la cuenta de este cliente incumple las normas, puedes enviar una denuncia para que quede registrada.":
    "If this client's content or account breaks the rules, you can submit a report so it is recorded.",
  "Si el logo de tu centro incumple las normas, puedes denunciarlo para que quede registrado.":
    "If your centre's logo breaks the rules, you can report it so it is recorded.",
  "Si quieres darte de baja del centro, envía una solicitud. Seguirás activo hasta que la administración la acepte.":
    "If you want to leave the centre, send a request. You will remain active until the administration accepts it.",
  "Sin actividades contratadas": "No contracted activities",
  "Sin correo": "No email",
  "Sin descripción.": "No description.",
  "Sin foto": "No photo",
  "Sin leer": "Unread",
  "Sin logo": "No logo",
  "Sin método": "No method",
  "Sin reserva": "No booking",
  "Sin servicio asociado": "No associated service",
  "Sin vinculación": "Not linked",
  "Sin vincular": "Not linked",
  "Solicitada": "Requested",
  "Solicitar baja": "Request cancellation",
  "Solicitud de baja": "Cancellation request",
  "Solicitudes de baja": "Cancellation requests",
  "Solo se muestran los nombres de las personas confirmadas.":
    "Only the names of confirmed attendees are shown.",
  "Subiendo…": "Uploading…",
  "Subir foto": "Upload photo",
  "Subir logo": "Upload logo",
  "Te enviaremos un enlace para restablecer tu contraseña.":
    "We will send you a link to reset your password.",
  "Teléfono": "Phone",
  "Tema": "Theme",
  "Términos": "Terms",
  "Términos de uso": "Terms of Use",
  "Términos de uso aceptados. Puedes publicar contenido y fotos.":
    "Terms of Use accepted. You can publish content and photos.",
  "Términos de uso aceptados. Puedes subir tu foto de perfil.":
    "Terms of Use accepted. You can upload your profile photo.",
  "Términos y condiciones": "Terms and conditions",
  "Tienes una solicitud de baja pendiente de revisión por tu centro.":
    "You have a cancellation request pending review by your centre.",
  "Tipo de cuenta": "Account type",
  "Título": "Title",
  "Todas tus notificaciones están leídas.": "All your notifications are read.",
  "Todavía no hay actividades": "No activities yet",
  "Todavía no hay actividades creadas.": "No activities created yet.",
  "Todavía no hay asistentes confirmados.": "No confirmed attendees yet.",
  "Todavía no hay clientes": "No clients yet",
  "Todavía no hay movimientos": "No transactions yet",
  "Todos": "All",
  "Total": "Total",
  "Transferencia": "Bank transfer",
  "Trazys": "Trazys",
  "Trazys Web no puede conectar con Firebase porque faltan variables de entorno.":
    "Trazys Web cannot connect to Firebase because environment variables are missing.",
  "Trazys, ir al inicio de {rol}": "Trazys, go to {rol} home",
  "Tu cuenta está archivada. Contacta con tu centro para más información.":
    "Your account is archived. Contact your centre for more information.",
  "Tu cuenta no está activa; consulta con la administración de tu centro.":
    "Your account is not active; check with your centre's administration.",
  "Tu cuenta todavía no tiene un centro asociado. Crea tu centro con un nombre y un código maestro para empezar a trabajar.":
    "Your account does not have a centre yet. Create your centre with a name and master code to get started.",
  "Tu cuenta ya está vinculada a un centro.": "Your account is already linked to a centre.",
  "Tu espacio Trazys": "Your Trazys space",
  "Tus rutinas de entrenamiento estarán disponibles aquí.":
    "Your training routines will be available here.",
  "Usuario denunciado": "Reported user",
  "Variables sin definir:": "Undefined variables:",
  "Ver / editar": "View / edit",
  "Ver asistentes": "View attendees",
  "Ver ficha": "View record",
  "Ver reservas": "View bookings",
  "Ver términos": "View terms",
  "Vinculación": "Linking",
  "Vinculado": "Linked",
  "Vinculados": "Linked",
  "Vinculando…": "Linking…",
  "Vincularme": "Link me",
  "Vincularme a un centro": "Link me to a centre",
  "Vincúlate con tu centro": "Link to your centre",
  "Vista previa del cliente": "Client preview",
  "Volver": "Back",
  "Volver a clientes": "Back to clients",
  "Volver a iniciar sesión": "Back to sign in",
  "y la": "and the",
  "Ya estás dado de baja en tu centro.": "You are already inactive at your centre.",
  "Ya estás vinculado": "Already linked",
};

export const TRADUCCIONES_EN: Record<string, string> = {
  ...TRADUCCIONES_MENSAJES_EN,
  ...TRADUCCIONES_UI_EN,
};
