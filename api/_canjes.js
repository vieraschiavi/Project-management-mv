// © 2026 Martín Viera. Todos los derechos reservados.
// Registro de pagos ya canjeados por una licencia — idempotencia de
// api/verify-payment.js.
//
// El problema que resuelve: ese endpoint es un GET público y no registraba
// nada, así que un mismo `payment_id` se podía canjear infinitas veces y, como
// el email de la licencia salía del query string cuando MercadoPago no manda
// `payer.email`, UN pago de US$9 alcanzaba para emitir licencias a nombre de
// cuanta gente quisiera quien tuviera ese id.
//
// Qué hace ahora: el primer canje deja registrado `payment_id -> {plan, email}`.
// Los canjes siguientes NO fallan —el cliente que recarga la página de retorno
// tiene que recibir su licencia igual— pero se re-emiten para el plan y el
// email del PRIMER canje, ignorando lo que venga por la URL. Un pago sigue
// valiendo una licencia, la de quien pagó.
//
// El almacén es Vercel Blob, que ya se usa para publicar el instalador: las
// funciones serverless no tienen disco propio entre invocaciones.

// El require es perezoso a propósito: en Vercel `@vercel/blob` está siempre
// (va en package.json), pero la suite de tests corre sin `npm install`, y
// api/verify-payment.js tiene que poder cargarse igual para poder testear todo
// lo que no toca el almacén (validación de plan, de monto, de estado del pago).
function blob() {
  return require('@vercel/blob');
}

const crypto = require('crypto');

const PREFIJO = 'licencias/canjeadas/';

/** Ruta de los canjes registrados antes de que el nombre fuera opaco. */
function rutaVieja(paymentId) {
  // El id de MercadoPago es numérico; se sanea igual por las dudas, para que
  // nadie pueda armar rutas raras dentro del bucket.
  return `${PREFIJO}${String(paymentId).replace(/[^A-Za-z0-9_-]/g, '')}.json`;
}

/**
 * El almacén es PÚBLICO: cualquiera que tenga la URL baja el archivo, y el
 * dominio del almacén se ve en el enlace de descarga del instalador. Con el
 * payment_id de nombre —un número que viaja en la URL de retorno— se leían
 * uno por uno el email y el plan de los clientes. El nombre sale de un HMAC con
 * la clave de licencias, que sólo tiene el servidor: sigue siendo estable, que
 * es lo que hace falta para encontrarlo, y no se puede adivinar.
 */
function rutaDe(paymentId) {
  const clave = process.env.MVPM_LICENSE_PRIVATE_KEY || '';
  const nombre = crypto.createHmac('sha256', clave)
    .update(`mvpm-canje:${paymentId}`).digest('hex');
  return `${PREFIJO}${nombre}.json`;
}

function token() {
  return process.env.BLOB_READ_WRITE_TOKEN || '';
}

/** El canje previo de este pago, o null si es la primera vez.
 *  Devuelve null también si el almacén no está configurado. */
async function canjePrevio(paymentId) {
  if (!token()) return null;
  for (const ruta of [rutaDe(paymentId), rutaVieja(paymentId)]) {
    try {
      const meta = await blob().head(ruta, { token: token() });
      const res = await fetch(meta.downloadUrl || meta.url);
      if (res.ok) return await res.json();
    } catch (e) { /* no existe con ese nombre (head tira si no lo encuentra) */ }
  }
  return null;
}

/** Deja registrado que este pago ya emitió una licencia. */
async function registrarCanje(paymentId, plan, email) {
  if (!token()) {
    // Se avisa fuerte pero no se bloquea la emisión: el cliente ya pagó y
    // dejarlo sin licencia por un problema de configuración nuestra es peor.
    console.error(
      'BLOB_READ_WRITE_TOKEN no configurada: no se puede registrar el canje del ' +
      `pago ${paymentId}. Ese pago se puede volver a canjear para otro email.`);
    return;
  }
  // El id va adentro: api/metricas.js cruza los canjes con los pagos y del
  // nombre del archivo ya no se puede sacar.
  const registro = { payment_id: String(paymentId), plan, email, canjeado_en: new Date().toISOString() };
  await blob().put(rutaDe(paymentId), JSON.stringify(registro), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false, // la ruta tiene que ser estable para poder consultarla
    token: token(),
  });
}

module.exports = { canjePrevio, registrarCanje };
