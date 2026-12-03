// Pruebas de la lógica de seguridad de Finno (app/seguridad.js). Correr con: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const F = require('../app/seguridad.js');

const COLORES = ['#ff2d55', '#007aff', '#34c759'];
const ICONOS = ['doc', 'rayo', 'casa', 'estrella', 'llave'];
const opc = { colores: COLORES, iconos: ICONOS };

/* ---------- Números en formato colombiano ---------- */
test('numeroCO: coma decimal y punto de miles', () => {
  assert.equal(F.numeroCO('150000,50'), 150000.5);
  assert.equal(F.numeroCO('150.000,50'), 150000.5);
  assert.equal(F.numeroCO('150.000'), 150000);
  assert.equal(F.numeroCO('150000.5'), 150000.5);
  assert.equal(F.numeroCO('1.234.567'), 1234567);
  assert.equal(F.numeroCO('$ 150.000'), 150000);
  assert.equal(F.numeroCO(' 45000 '), 45000);
  assert.equal(F.numeroCO(98000), 98000);
  assert.equal(F.numeroCO(''), 0);
  assert.equal(F.numeroCO('hola'), 0);
  assert.equal(F.numeroCO(null), 0);
  assert.equal(F.numeroCO(NaN), 0);
});

/* ---------- Colores, ids y atributos ---------- */
test('colorSeguro deja pasar solo #hex', () => {
  assert.equal(F.colorSeguro('#ff2d55'), '#ff2d55');
  assert.equal(F.colorSeguro('#FFF'), '#FFF');
  assert.equal(F.colorSeguro('red"><img src=x onerror=alert(1)>'), '#8e8e93');
  assert.equal(F.colorSeguro('url(x)', '#007aff'), '#007aff');
  assert.equal(F.colorSeguro(undefined), '#8e8e93');
});
test('idValido y attr', () => {
  assert.ok(F.idValido('abc_12-x'));
  assert.ok(!F.idValido('a" onclick="x'));
  assert.ok(!F.idValido(''));
  assert.ok(!F.idValido('x'.repeat(41)));
  assert.equal(F.attr('a"<b>&\''), 'a&quot;&lt;b&gt;&amp;&#39;');
});

/* ---------- Importar copia .json ---------- */
const copiaBase = () => ({
  v: 2, guardado: 123,
  config: { diasTrabajo: [1, 2, 3], tema: 'oscuro', pin: 'abc', pinIntentos: { fallos: 3, bloqueadoHasta: 9 } },
  sobres: [{ id: 'casa', nombre: 'Casa', icono: 'casa', color: '#34c759', modo: 'mes', monto: '150.000' }],
  ingresos: [{ id: 'i1', fecha: '2026-11-02', monto: 95000, viajes: 8, nota: 'ok' }],
  gastos: [], pagos: [{ id: 'p1', deudaId: 'd1', fecha: '2026-11-05', monto: 1, compras: ['c1', 'mal"id'] }],
  deudas: [{ id: 'd1', nombre: 'Banco', tipo: 'banco', color: '#007aff', cuota: '300000,5', dia: 5,
    compras: [{ id: 'c1', que: 'Tenis', fecha: '2026-10-01', cuotas: 6, valorCuota: 45000 }] }],
  fijos: [], cierres: [], moto: { km: [], soat: '2027-01-01', tecno: '', items: [] },
  metaAhorro: { nombre: 'Fondo', objetivo: 0, inicial: 0 },
});

test('validarCopia acepta una copia buena y convierte números', () => {
  const r = F.validarCopia(copiaBase(), opc);
  assert.equal(r.deudas[0].cuota, 300000.5);
  assert.equal(r.sobres[0].monto, 150000);
  assert.equal(r.deudas[0].compras[0].que, 'Tenis');
  assert.equal(r.config.tema, 'oscuro');
  assert.deepEqual(r.pagos[0].compras, ['c1']);
});
test('validarCopia nunca toma el PIN del archivo', () => {
  const r = F.validarCopia(copiaBase(), opc);
  assert.equal(r.config.pin, undefined);
  assert.equal(r.config.pinIntentos, undefined);
});
test('validarCopia limpia color, id e icono peligrosos', () => {
  const d = copiaBase();
  d.deudas[0].color = 'red"><img src=x onerror=alert(1)>';
  d.deudas[0].id = 'x" onmouseover="alert(1)';
  d.sobres[0].icono = '<script>';
  d.moto.soat = '"><b>';
  d.deudas[0].compras[0].fecha = 'x"y';
  const r = F.validarCopia(d, opc);
  assert.ok(COLORES.includes(r.deudas[0].color));
  assert.ok(F.idValido(r.deudas[0].id));
  assert.equal(r.sobres[0].icono, 'estrella');
  assert.equal(r.moto.soat, '');
  assert.equal(r.deudas[0].compras[0].fecha, '');
  assert.ok(!JSON.stringify(r).includes('onerror'));
  assert.ok(!JSON.stringify(r).includes('<'));
});
test('validarCopia ignora llaves desconocidas y __proto__', () => {
  const d = JSON.parse('{"deudas":[],"raro":1,"__proto__":{"malo":1},"config":{"constructor":{"x":1}}}');
  const r = F.validarCopia(d, opc);
  assert.equal(r.raro, undefined);
  assert.equal(({}).malo, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(r, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(r.config, 'constructor'), false);
});
test('validarCopia rechaza lo que no es una copia de Finno', () => {
  assert.throws(() => F.validarCopia(null, opc), /copia de Finno/);
  assert.throws(() => F.validarCopia({ deudas: 'x' }, opc), /copia de Finno/);
  assert.throws(() => F.validarCopia([], opc), /copia de Finno/);
  assert.throws(() => F.validarCopia({ deudas: [], sobres: 5 }, opc), /copia de Finno/);
});
test('validarCopia acepta copias viejas (sin campos nuevos)', () => {
  const r = F.validarCopia({ deudas: [{ id: 'a1', nombre: 'X', cuota: 1000 }], pagos: [] }, opc);
  assert.equal(r.deudas[0].nombre, 'X');
  assert.equal(r.sobres, undefined); // completar() pone lo que falte
});

/* ---------- Exportar sin secretos ---------- */
test('quitarSecretos saca el PIN y los intentos sin tocar el original', () => {
  const S = { config: { pin: { v: 2, salt: 's', hash: 'h' }, pinIntentos: { fallos: 2 }, tema: 'claro' }, deudas: [1] };
  const r = F.quitarSecretos(S);
  assert.equal(r.config.pin, undefined);
  assert.equal(r.config.pinIntentos, undefined);
  assert.equal(r.config.tema, 'claro');
  assert.deepEqual(r.deudas, [1]);
  assert.ok(S.config.pin);
});

/* ---------- PIN ---------- */
test('hashPin usa PBKDF2 v2 con sal al azar', async () => {
  const a = await F.hashPin('1234'), b = await F.hashPin('1234');
  assert.equal(a.v, 2);
  assert.equal(Buffer.from(a.salt, 'base64').length, 16);
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.hash, b.hash);
  const esperado = crypto.pbkdf2Sync('1234', Buffer.from(a.salt, 'base64'), 210000, 32, 'sha256').toString('base64');
  assert.equal(a.hash, esperado);
});
test('verificarPin v2', async () => {
  const g = await F.hashPin('4321');
  assert.deepEqual(await F.verificarPin('4321', g), { ok: true, migrar: false });
  assert.deepEqual(await F.verificarPin('4320', g), { ok: false, migrar: false });
});
test('verificarPin acepta el formato viejo SHA-256 y pide migrar', async () => {
  const viejo = crypto.createHash('sha256').update('finn:2580').digest('hex');
  assert.deepEqual(await F.verificarPin('2580', viejo), { ok: true, migrar: true });
  assert.equal((await F.verificarPin('2581', viejo)).ok, false);
});
test('verificarPin acepta el respaldo viejo de 32 bits y pide migrar', async () => {
  let h = 0; for (const c of 'finn:1111') h = (h * 31 + c.charCodeAt(0)) | 0;
  assert.deepEqual(await F.verificarPin('1111', String(h)), { ok: true, migrar: true });
  assert.equal((await F.verificarPin('1112', String(h))).ok, false);
});
test('verificarPin con datos raros no deja pasar', async () => {
  assert.equal((await F.verificarPin('1234', null)).ok, false);
  assert.equal((await F.verificarPin('1234', { v: 2, salt: '', hash: '' })).ok, false);
  assert.equal((await F.verificarPin('1234', 42)).ok, false);
});

test('esperaTrasFallos: 0, luego 30 s doblando hasta 15 min', () => {
  assert.equal(F.esperaTrasFallos(0), 0);
  assert.equal(F.esperaTrasFallos(4), 0);
  assert.equal(F.esperaTrasFallos(5), 30000);
  assert.equal(F.esperaTrasFallos(6), 60000);
  assert.equal(F.esperaTrasFallos(7), 120000);
  assert.equal(F.esperaTrasFallos(10), 900000);
  assert.equal(F.esperaTrasFallos(50), 900000);
});
test('textoEspera m:ss', () => {
  assert.equal(F.textoEspera(30000), '0:30');
  assert.equal(F.textoEspera(61000), '1:01');
  assert.equal(F.textoEspera(1), '0:01');
  assert.equal(F.textoEspera(900000), '15:00');
});

/* ---------- Excel ---------- */
test('revisarXlsx: límites de tamaño y entradas', () => {
  assert.equal(F.revisarXlsx({ bytes: 1000, entradas: 10 }), null);
  assert.match(F.revisarXlsx({ bytes: 5 * 1024 * 1024 + 1, entradas: 10 }), /5 MB/);
  assert.match(F.revisarXlsx({ bytes: 1000, entradas: 201 }), /muchas partes/);
});
test('descomprimirConLimite corta las entradas enormes', async () => {
  const chico = zlib.deflateRawSync(Buffer.from('hola mundo'));
  assert.equal(new TextDecoder().decode(await F.descomprimirConLimite(chico, 1000)), 'hola mundo');
  const bomba = zlib.deflateRawSync(Buffer.alloc(3 * 1024 * 1024));
  await assert.rejects(F.descomprimirConLimite(bomba, 1024 * 1024), /muy grande/);
});

/* ---------- Bóveda (datos cifrados) ---------- */
test('sobre cifrado: envolver y abrir', () => {
  const t = F.envolver('QUJD');
  assert.deepEqual(JSON.parse(t), { cifrado: 1, datos: 'QUJD' });
  assert.deepEqual(F.abrirSobre(t), { cifrado: true, datos: 'QUJD' });
  assert.deepEqual(F.abrirSobre('{"deudas":[],"config":{}}'), { cifrado: false, d: { deudas: [], config: {} } });
  assert.equal(F.abrirSobre(null), null);
  assert.equal(F.abrirSobre('no json'), null);
});

// Bóveda de mentiras para las pruebas: "cifra" con base64 al revés.
const falsa = {
  cifrar: async t => Buffer.from(t).toString('base64').split('').reverse().join(''),
  descifrar: async d => Buffer.from(d.split('').reverse().join(''), 'base64').toString(),
};
test('migrarACifrado: datos viejos sin cifrar se cifran tras comprobar ida y vuelta', async () => {
  const viejo = JSON.stringify({ v: 2, deudas: [{ id: 'd1', nombre: 'Ñandú' }], config: { tema: 'oscuro' } });
  const sobre = await F.migrarACifrado(viejo, falsa.cifrar, falsa.descifrar);
  const a = F.abrirSobre(sobre);
  assert.equal(a.cifrado, true);
  assert.equal(await falsa.descifrar(a.datos), viejo);
  assert.ok(!sobre.includes('Ñandú'));
});
test('migrarACifrado no migra si la ida y vuelta no coincide o falla', async () => {
  assert.equal(await F.migrarACifrado('{"a":1}', falsa.cifrar, async () => '{"a":2}'), null);
  assert.equal(await F.migrarACifrado('{"a":1}', async () => { throw new Error('x'); }, falsa.descifrar), null);
});

test('crearEscritor escribe en orden y el último gana', async () => {
  const escritos = [];
  const w = F.crearEscritor(async t => { await new Promise(r => setTimeout(r, 5)); escritos.push(t); });
  w.guardar('a'); w.guardar('b'); w.guardar('c'); await w.guardar('d');
  assert.equal(escritos.at(-1), 'd');
  assert.equal(escritos[0], 'a');
  // nunca uno viejo después de uno nuevo
  const orden = escritos.map(x => 'abcd'.indexOf(x));
  assert.deepEqual(orden, [...orden].sort());
});
test('crearEscritor sigue después de un error', async () => {
  const escritos = [];
  const w = F.crearEscritor(async t => { if (t === 'malo') throw new Error('x'); escritos.push(t); });
  await w.guardar('malo').catch(() => {});
  await w.guardar('bueno');
  assert.deepEqual(escritos, ['bueno']);
});

/* ---------- Correcciones de la revisión ---------- */
test('validarCopia conserva moto.km (lecturas) y el km actual se puede calcular', () => {
  const d = copiaBase();
  d.moto = { km: [{ fecha: '2026-11-01', km: 18200 }, { fecha: '2026-11-08', km: '18.650' }], soat: '', tecno: '',
    items: [{ id: 'aceite', nombre: 'Aceite', cada: 2000, ultimo: 18100, icono: 'llave', color: '#ff9500' }] };
  const r = F.validarCopia(d, opc);
  assert.ok(Array.isArray(r.moto.km));
  assert.equal(r.moto.km[1].km, 18650);
  assert.equal(F.kmMaximo(r.moto.km), 18650);
  assert.equal(F.kmMaximo(undefined), 0);
  assert.equal(F.kmMaximo(0), 0);
});
test('validarCopia: un número que llega como objeto o lista no se vuelve 0 a escondidas', () => {
  const r = F.validarCopia({ deudas: [], config: { ingreso: { tipo: 'salario', monto: '1.500.000', dias: [15, 30] } } }, opc);
  assert.equal(r.config.ingreso.monto, 1500000);
  assert.deepEqual(r.config.ingreso.dias, [15, 30]);
});

test('numeroCO: comas de miles al estilo EE. UU.', () => {
  assert.equal(F.numeroCO('150,000'), 150000);
  assert.equal(F.numeroCO('1,500,000'), 1500000);
  assert.equal(F.numeroCO('$ 1,500,000'), 1500000);
  assert.equal(F.numeroCO('150000,50'), 150000.5);
  assert.equal(F.numeroCO('150.000,50'), 150000.5);
  assert.equal(F.numeroCO('1,5'), 1.5);
});

/* ---------- ¿Qué copia gana al abrir? ---------- */
const C = (estado, fecha) => ({ estado, fecha, datos: estado === 'ninguna' || estado === 'ilegible' ? null : { guardado: fecha } });
test('elegirCopia: todas las combinaciones', () => {
  const E = ['ninguna', 'plana', 'cifrada-ok', 'ilegible'];
  for (const l of E) for (const a of E) for (const [fl, fa] of [[1, 2], [2, 1], [5, 5]]) {
    const r = F.elegirCopia({ local: C(l, fl), archivo: C(a, fa) });
    const msg = `${l}@${fl} / ${a}@${fa} -> ${JSON.stringify(r)}`;
    if (l === 'ilegible' || a === 'ilegible') { assert.equal(r.accion, 'ilegible', msg); continue; }
    assert.equal(r.accion, 'usar', msg);
    const lOk = l !== 'ninguna', aOk = a !== 'ninguna';
    if (!lOk && !aOk) assert.equal(r.fuente, 'ninguna', msg);
    else if (!aOk) assert.equal(r.fuente, 'local', msg);
    else if (!lOk) assert.equal(r.fuente, 'archivo', msg);
    else assert.equal(r.fuente, fa > fl ? 'archivo' : 'local', msg);
  }
});
test('elegirCopia: sin fecha cuenta como la más vieja; faltan datos = ninguna', () => {
  assert.equal(F.elegirCopia({ local: C('plana', undefined), archivo: C('cifrada-ok', 3) }).fuente, 'archivo');
  assert.equal(F.elegirCopia({}).fuente, 'ninguna');
});

/* ---------- PIN: el intento se anota antes de revisar; reloj atrasado ---------- */
test('anotarIntento cuenta antes de verificar y bloquea desde el 5.º', () => {
  let e = { fallos: 0, bloqueadoHasta: 0, ultimoIntento: 0 };
  for (let i = 1; i <= 4; i++) { e = F.anotarIntento(e, 1000 * i); assert.equal(e.bloqueadoHasta, 0); assert.equal(e.fallos, i); }
  e = F.anotarIntento(e, 10000);
  assert.equal(e.fallos, 5); assert.equal(e.ultimoIntento, 10000); assert.equal(e.bloqueadoHasta, 40000);
  assert.equal(F.esperaRestante(e, 20000).ms, 20000);
  assert.equal(F.esperaRestante(e, 50000).ms, 0);
  assert.deepEqual(F.anotarIntento(undefined, 5), { fallos: 1, bloqueadoHasta: 0, ultimoIntento: 5 });
});
test('reloj atrasado: el bloqueo sigue y cuenta desde el último intento', () => {
  const e = { fallos: 5, ultimoIntento: 100000, bloqueadoHasta: 130000 };
  const r = F.esperaRestante(e, 50000);             // alguien atrasó la hora
  assert.equal(r.ms, 30000);
  assert.equal(r.estado.ultimoIntento, 50000);
  assert.equal(r.estado.bloqueadoHasta, 80000);
  // anotar un intento con el reloj atrasado no acorta nada
  const n = F.anotarIntento({ fallos: 5, ultimoIntento: 100000, bloqueadoHasta: 130000 }, 50000);
  assert.equal(n.fallos, 6); assert.equal(n.ultimoIntento, 100000); assert.equal(n.bloqueadoHasta, 160000);
  assert.equal(F.esperaRestante({ fallos: 0, bloqueadoHasta: 0 }, 1).ms, 0);
});

/* ---------- Texto bien formado antes de cifrar ---------- */
test('bienFormado quita surrogates sueltos y migrarACifrado no falla por ellos', async () => {
  assert.equal(F.bienFormado('a\uD800b'), 'a�b');
  assert.equal(F.bienFormado('😀'), '😀');
  // una bóveda que, como Java, cambia los surrogates sueltos
  const java = { cifrar: async t => Buffer.from(t, 'utf8').toString('base64'), descifrar: async d => Buffer.from(d, 'base64').toString('utf8') };
  assert.ok(await F.migrarACifrado('{"n":"x\uDC00"}', java.cifrar, java.descifrar));
});
test('validarCopia: config sin diasTrabajo recibe los días por defecto (si no, Hoy se cae)', () => {
  const r = F.validarCopia({ deudas: [], config: { tema: 'claro' } }, opc);
  assert.deepEqual(r.config.diasTrabajo, [1, 2, 3, 4, 5, 6]);
});
