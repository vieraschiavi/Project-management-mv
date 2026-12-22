// © 2026 Martín Viera. Todos los derechos reservados.
//
// ¿Este pago es de MV Project Management?
//
// La cuenta de MercadoPago es UNA y cobra todos los productos MV. El pago de
// una suscripción no trae `metadata.plan`, así que verify-payment aceptaba
// cualquier pago aprobado de la cuenta cuyo monto alcanzara: con el id de una
// compra de OTRO producto se obtenía una licencia Professional de este.
//
// Se rechaza sólo lo que se SABE ajeno: el producto declarado en metadata, un
// plan que este producto no vende, o el título de otro producto MV (todos
// empiezan con "MV <Producto>"). Un pago sin ninguno de esos datos —un link de
// pago fijo, por ejemplo— sigue como antes: no se deja sin licencia a quien pagó.

const { PLANS } = require('./_planes');

const PRODUCTO = 'mvpm';
const NOMBRE = 'mv project management';

function esDeOtroProducto(payment) {
  const meta = payment.metadata || {};
  if (meta.producto) return String(meta.producto).toLowerCase() !== PRODUCTO;
  if (meta.plan && !PLANS[String(meta.plan).toLowerCase()]) return true;
  const titulo = String(payment.description || '').trim().toLowerCase();
  return titulo.startsWith('mv ') && !titulo.startsWith(NOMBRE);
}

module.exports = { PRODUCTO, esDeOtroProducto };
