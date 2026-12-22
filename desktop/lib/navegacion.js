// © 2026 Martín Viera. Todos los derechos reservados.
//
// A dónde puede ir la ventana de escritorio. Separado de main.js para poder
// testearlo sin el runtime de Electron, igual que server-manager.js.

/** ¿Es la interfaz propia? Sólo el motor local, en cualquier puerto. */
function esPropia(url) {
  try {
    const u = new URL(String(url));
    return u.protocol === 'http:' && u.hostname === '127.0.0.1';
  } catch { return false; }
}

/**
 * ¿Se le puede pasar al sistema para que lo abra? `shell.openExternal` ejecuta
 * el programa asociado a CUALQUIER esquema: un enlace `file:` a un .exe de la
 * red o un `ms-…:` que viniera en los datos importados corría sin preguntar.
 */
function seAbreAfuera(url) {
  return /^(https?:\/\/|mailto:)/i.test(String(url));
}

module.exports = { esPropia, seAbreAfuera };
