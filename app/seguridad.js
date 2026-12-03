/* Finno: lógica de seguridad sin pantalla (se prueba con `npm test`).
   - Copias .json: se revisan y se limpian antes de reemplazar los datos.
   - PIN: PBKDF2 con sal (y acepta los PIN guardados por versiones anteriores).
   - Excel: números en formato colombiano y límites de tamaño.
   - Bóveda: formato de los datos cifrados, qué copia usar al abrir y escritura en orden. */
(function () {
  'use strict';
  const cripto = () => globalThis.crypto;

  /* ---------- Atributos, colores, ids ---------- */
  const COLOR_DEF = '#8e8e93';
  const colorSeguro = (c, def = COLOR_DEF) => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : def;
  const idValido = id => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);
  const attr = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function idNuevo() {
    const b = new Uint8Array(5); cripto().getRandomValues(b);
    return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- Números en formato colombiano ----------
     Coma = decimales. Punto = miles cuando lo siguen exactamente 3 números ("150.000"); si no, decimales ("150000.5").
     Sin puntos y con todas las comas seguidas de 3 números ("1,500,000"): las comas son de miles. */
  function numeroCO(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v !== 'string') return 0;
    let s = v.replace(/[^\d.,-]/g, '');
    const neg = /^-/.test(s); s = s.replace(/-/g, '');
    if (!/\d/.test(s)) return 0;
    let n;
    if (!s.includes('.') && /^\d{1,3}(,\d{3})+$/.test(s)) n = Number(s.replace(/,/g, ''));
    else if (s.includes(',')) {
      const i = s.lastIndexOf(',');
      n = Number(s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1).replace(/[.,]/g, ''));
    } else {
      s = s.replace(/\.(?=\d{3}(?!\d))/g, '');
      const i = s.lastIndexOf('.');
      n = Number(i < 0 ? s : s.slice(0, i).replace(/\./g, '') + '.' + s.slice(i + 1));
    }
    return Number.isFinite(n) ? (neg ? -n : n) : 0;
  }

  /* ---------- Revisar una copia .json antes de importarla ---------- */
  const LISTAS = ['sobres', 'ingresos', 'gastos', 'deudas', 'pagos', 'fijos', 'cierres'];
  const OBJETOS = ['config', 'moto', 'metaAhorro'];
  const NUMEROS = new Set(['v', 'guardado', 'monto', 'cuota', 'dia', 'dia2', 'totalCuotas', 'pagadasAntes', 'saldo', 'viajes', 'horas',
    'efectivo', 'cuenta', 'total', 'dif', 'ts', 'cuotas', 'valorCuota', 'cada', 'ultimo', 'km', 'objetivo', 'inicial', 'ingresoDia']);
  const FECHAS = new Set(['fecha', 'desde', 'soat', 'tecno', 'mesPago']);
  const REFS = new Set(['deudaId', 'sobreId', 'fijoId']);
  const PROHIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
  const TEMAS = ['auto', 'claro', 'oscuro', 'atardecer'];
  const NO_ES = 'Este archivo no es una copia de Finno.';
  const esObjeto = x => x !== null && typeof x === 'object' && !Array.isArray(x);

  function validarCopia(d, { colores = [COLOR_DEF], iconos = ['estrella'], uid = idNuevo } = {}) {
    if (!esObjeto(d) || !Array.isArray(d.deudas)) throw new Error(NO_ES);
    LISTAS.forEach(k => { if (d[k] !== undefined && !Array.isArray(d[k])) throw new Error(NO_ES); });
    OBJETOS.forEach(k => { if (d[k] !== undefined && !esObjeto(d[k])) throw new Error(NO_ES); });
    let nColor = 0;
    const limpiar = (v, llave, prof) => {
      if (prof > 8) return undefined;
      if (Array.isArray(v)) {
        return v.slice(0, 50000).map(x => typeof x === 'string' && llave === 'compras' ? (idValido(x) ? x : undefined) : limpiar(x, llave, prof + 1))
          .filter(x => x !== undefined);
      }
      if (esObjeto(v)) {
        const o = {};
        for (const k of Object.keys(v)) {
          if (PROHIBIDAS.has(k)) continue;
          const x = v[k];
          if (k === 'id') o.id = idValido(x) ? x : uid();
          else if (k === 'color') o.color = colorSeguro(x, colores[nColor++ % colores.length]);
          else if (k === 'icono') o.icono = iconos.includes(x) ? x : 'estrella';
          else if (REFS.has(k)) o[k] = idValido(x) ? x : '';
          else if (NUMEROS.has(k) && (x === null || typeof x !== 'object')) o[k] = numeroCO(x);   // moto.km es una lista: se recorre
          else if (FECHAS.has(k)) o[k] = typeof x === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(x) ? x : '';
          else { const l = limpiar(x, k, prof + 1); if (l !== undefined) o[k] = l; }
        }
        return o;
      }
      if (typeof v === 'string') return v.slice(0, 2000);
      if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
      if (typeof v === 'boolean' || v === null) return v;
      return undefined;
    };
    const r = {};
    ['v', 'guardado'].forEach(k => { if (d[k] !== undefined) r[k] = numeroCO(d[k]); });
    [...LISTAS, ...OBJETOS].forEach(k => { if (d[k] !== undefined) r[k] = limpiar(d[k], k, 0); });
    if (r.config) {
      delete r.config.pin; delete r.config.pinIntentos;      // el PIN nunca viene del archivo
      if (r.config.tema !== undefined && !TEMAS.includes(r.config.tema)) r.config.tema = 'auto';
      r.config.diasTrabajo = Array.isArray(r.config.diasTrabajo) ? r.config.diasTrabajo.filter(x => Number.isInteger(x) && x >= 0 && x <= 6) : [];
      if (!r.config.diasTrabajo.length) r.config.diasTrabajo = [1, 2, 3, 4, 5, 6];
    }
    return r;
  }

  /** Copia para exportar: sin el PIN ni los intentos fallidos. */
  function quitarSecretos(S) {
    const c = JSON.parse(JSON.stringify(S));
    if (c.config) { delete c.config.pin; delete c.config.pinIntentos; }
    return c;
  }

  /** Kilometraje más alto anotado (moto.km es una lista de {fecha, km}). */
  const kmMaximo = lista => Array.isArray(lista) ? lista.reduce((a, r) => Math.max(a, Number(r?.km) || 0), 0) : 0;

  /* ---------- ¿Qué copia usar al abrir? ----------
     local y archivo: {estado:'ninguna'|'plana'|'cifrada-ok'|'ilegible', fecha, datos}.
     Si alguna copia existe pero no se puede leer, no se usa ninguna (ni se escribe nada) hasta que la persona decida.
     Entre las legibles gana la más reciente; si empatan, la del celular (localStorage). */
  function elegirCopia({ local, archivo } = {}) {
    const est = c => c?.estado || 'ninguna';
    if (est(local) === 'ilegible' || est(archivo) === 'ilegible') return { accion: 'ilegible' };
    const ok = c => est(c) === 'plana' || est(c) === 'cifrada-ok';
    if (!ok(local) && !ok(archivo)) return { accion: 'usar', fuente: 'ninguna' };
    if (!ok(archivo)) return { accion: 'usar', fuente: 'local' };
    if (!ok(local)) return { accion: 'usar', fuente: 'archivo' };
    return { accion: 'usar', fuente: (Number(archivo.fecha) || 0) > (Number(local.fecha) || 0) ? 'archivo' : 'local' };
  }

  /* ---------- PIN ---------- */
  const ITER = 210000;
  const aB64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
  const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function igual(a, b) {                                  // comparación de tiempo constante
    if (a.length !== b.length) return false;
    let r = 0; for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
    return r === 0;
  }
  const igualTxt = (a, b) => igual(new TextEncoder().encode(a), new TextEncoder().encode(b));
  async function pbkdf2(pin, sal) {
    const k = await cripto().subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await cripto().subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITER }, k, 256));
  }
  const hayCripto = () => !!(cripto() && cripto().subtle && cripto().getRandomValues);
  async function hashPin(pin, sal) {
    if (!hayCripto()) throw new Error('SIN_CRIPTO');
    sal = sal || cripto().getRandomValues(new Uint8Array(16));
    return { v: 2, salt: aB64(sal), hash: aB64(await pbkdf2(pin, sal)) };
  }
  /** ¿Es el PIN? `migrar` dice si estaba guardado a la antigua y hay que volver a guardarlo con hashPin. */
  async function verificarPin(pin, g) {
    const no = { ok: false, migrar: false };
    try {
      if (esObjeto(g) && g.v === 2 && typeof g.salt === 'string' && typeof g.hash === 'string') {
        const sal = deB64(g.salt), esperado = deB64(g.hash);
        if (sal.length < 8 || esperado.length !== 32) return no;
        return { ok: igual(await pbkdf2(pin, sal), esperado), migrar: false };
      }
      if (typeof g === 'string' && /^[0-9a-f]{64}$/i.test(g)) {     // versiones hasta 0.5.0: SHA-256 de "finn:"+PIN
        const b = new Uint8Array(await cripto().subtle.digest('SHA-256', new TextEncoder().encode('finn:' + pin)));
        const ok = igualTxt([...b].map(x => x.toString(16).padStart(2, '0')).join(''), g.toLowerCase());
        return { ok, migrar: ok };
      }
      if (typeof g === 'string' && /^-?\d{1,11}$/.test(g)) {         // respaldo viejo de 32 bits (celulares sin crypto.subtle)
        let h = 0; for (const c of 'finn:' + pin) h = (h * 31 + c.charCodeAt(0)) | 0;
        const ok = igualTxt(String(h), g);
        return { ok, migrar: ok };
      }
    } catch { /* datos dañados: no deja pasar */ }
    return no;
  }
  /** Espera después de n intentos fallidos seguidos: nada hasta 4; 30 s al 5.º y el doble con cada fallo, máximo 15 min. */
  const esperaTrasFallos = n => n < 5 ? 0 : Math.min(30000 * 2 ** (n - 5), 900000);
  /** Se anota el intento ANTES de revisar el PIN (cerrar la app a mitad no lo borra). La hora de referencia nunca va hacia atrás. */
  function anotarIntento(e, ahora) {
    const ref = Math.max(ahora, Number(e?.ultimoIntento) || 0), fallos = (Number(e?.fallos) || 0) + 1, w = esperaTrasFallos(fallos);
    return { fallos, bloqueadoHasta: w ? ref + w : 0, ultimoIntento: ref };
  }
  /** Cuánto falta. Si la hora del celular se atrasó, el bloqueo vuelve a contar completo desde ahora (con el estado nuevo para guardar). */
  function esperaRestante(e, ahora) {
    const hasta = Number(e?.bloqueadoHasta) || 0, ultimo = Number(e?.ultimoIntento) || 0;
    if (hasta && ahora < ultimo) return { ms: hasta - ultimo, estado: { ...e, ultimoIntento: ahora, bloqueadoHasta: ahora + (hasta - ultimo) } };
    return { ms: Math.max(0, hasta - ahora), estado: e };
  }
  const textoEspera = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  /* ---------- Excel ---------- */
  const LIMITES = { bytes: 5 * 1024 * 1024, entradas: 200, entrada: 20 * 1024 * 1024 };
  function revisarXlsx({ bytes, entradas }) {
    if (bytes > LIMITES.bytes) return 'Ese Excel es muy grande para Finno (máximo 5 MB).';
    if (entradas > LIMITES.entradas) return 'Ese Excel trae muchas partes para Finno. Usa la plantilla de Finno.';
    return null;
  }
  const MUY_GRANDE = 'Una parte de ese Excel es muy grande para Finno.';
  async function descomprimirConLimite(bytes, max = LIMITES.entrada) {
    const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const partes = []; let n = 0;
    for (;;) {
      const { done, value } = await r.read(); if (done) break;
      n += value.length;
      if (n > max) { r.cancel().catch(() => {}); const e = new Error(MUY_GRANDE); e.amigable = true; throw e; }
      partes.push(value);
    }
    const out = new Uint8Array(n); let p = 0; for (const x of partes) { out.set(x, p); p += x.length; }
    return out;
  }

  /* ---------- Bóveda: datos cifrados ---------- */
  /** Quita surrogates sueltos (Java los cambiaría y la prueba de ida y vuelta fallaría siempre). */
  const bienFormado = t => typeof t.toWellFormed === 'function' ? t.toWellFormed()
    : t.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '�');
  const envolver = datos => JSON.stringify({ cifrado: 1, datos });
  /** Lee lo guardado: {cifrado:true, datos} si está cifrado, {cifrado:false, d} si es de una versión anterior, null si no sirve. */
  function abrirSobre(txt) {
    if (typeof txt !== 'string') return null;
    let o; try { o = JSON.parse(txt); } catch { return null; }
    if (!esObjeto(o)) return null;
    if (o.cifrado === 1 && typeof o.datos === 'string') return { cifrado: true, datos: o.datos };
    return { cifrado: false, d: o };
  }
  /** Cifra el texto y solo lo acepta si al descifrarlo vuelve idéntico. Si algo falla devuelve null (se queda como estaba). */
  async function migrarACifrado(texto, cifrar, descifrar) {
    try {
      texto = bienFormado(texto);
      const datos = await cifrar(texto);
      if (typeof datos !== 'string' || !datos) return null;
      return (await descifrar(datos)) === texto ? envolver(datos) : null;
    } catch { return null; }
  }
  /** Escritor en fila: nunca dos escrituras a la vez y nunca una vieja después de una nueva (si se acumulan, gana la última). */
  function crearEscritor(escribir) {
    let pendiente, hay = false, corriendo = null;
    async function bucle() {
      let error = null;
      try {
        while (hay) {
          const t = pendiente; hay = false; pendiente = undefined;
          try { await escribir(t); error = null; } catch (e) { error = e; }
        }
      } finally { corriendo = null; }
      if (error) throw error;
    }
    return {
      guardar(t) { pendiente = t; hay = true; if (!corriendo) corriendo = bucle(); return corriendo; },
      listo() { return corriendo || Promise.resolve(); },
    };
  }

  const API = { COLOR_DEF, colorSeguro, idValido, attr, idNuevo, numeroCO, validarCopia, quitarSecretos, kmMaximo, elegirCopia,
    hayCripto, hashPin, verificarPin, esperaTrasFallos, anotarIntento, esperaRestante, textoEspera,
    LIMITES, revisarXlsx, descomprimirConLimite, bienFormado, envolver, abrirSobre, migrarACifrado, crearEscritor };
  if (typeof window !== 'undefined') window.FinnoSeg = API;
  if (typeof module !== 'undefined') module.exports = API;
})();
