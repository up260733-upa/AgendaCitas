// Pequeño emisor de eventos para avisar a las pantallas que la cola sin conexión se sincronizó.
const oyentes = new Set();

export const eventosSync = {
  escuchar(fn) {
    oyentes.add(fn);
    return () => oyentes.delete(fn);
  },
  emitir(dato) {
    oyentes.forEach((fn) => fn(dato));
  },
};
