/* global firebase, importScripts */
importScripts("https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js");

const parametros = new URLSearchParams(self.location.search);
const configuracion = {
  apiKey: parametros.get("apiKey"),
  authDomain: parametros.get("authDomain"),
  projectId: parametros.get("projectId"),
  storageBucket: parametros.get("storageBucket"),
  messagingSenderId: parametros.get("messagingSenderId"),
  appId: parametros.get("appId"),
};

if (
  configuracion.apiKey &&
  configuracion.projectId &&
  configuracion.messagingSenderId &&
  configuracion.appId
) {
  firebase.initializeApp(configuracion);
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
    const notificacion = payload.notification || {};
    const datos = payload.data || {};
    const titulo =
      datos.titulo || notificacion.title || "Trazys";
    const cuerpo =
      datos.mensaje || notificacion.body || "Tienes una notificación.";
    self.registration.showNotification(titulo, {
      body: cuerpo,
      icon: "/branding/trazys-symbol.svg",
      data: datos,
    });
  });
}
