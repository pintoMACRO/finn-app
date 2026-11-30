# Finno

App web para el celular (estilo iPhone, funciona sin internet, se instala en la pantalla de inicio) para manejar lo que se gana en InDriver, el presupuesto del mes y las deudas.

- `app/` — Finno.
- `referencia-actual/` — copia de [Actual Budget](https://github.com/actualbudget/actual) para consultar ideas. No se modifica.

## Cómo funciona
- **Hoy:** registras lo que ganaste (neto, después de la comisión) y lo que gastaste. Finno te dice cuánto apartar de lo de hoy para cada sobre y tu meta del día.
- **Presupuesto (sobres):** Cuotas de deudas (automático), Gasolina (por día de trabajo), Mantenimiento moto, Ahorro, Casa y comida, y los que agregues.
  Cada peso ganado se reparte en proporción al tamaño de cada sobre hasta llenarlos; lo que sobra es **Libre**.
- **Meta del día** = (lo que necesitas en el mes − lo ganado antes de hoy) ÷ días de trabajo que quedan (incluido hoy).
- **Proyección:** promedio por día trabajado × días que quedan. Te avisa si vas bien o cuánto te faltaría.
- **Salario:** si te pagan quincenal o mensual (Ajustes → Tu ingreso), Hoy muestra el próximo pago, lo que falta pagar antes de ese día y cuánto queda para el día a día; el día de pago pregunta "¿Ya te pagaron?".
- **Al día desde que se anotan:** una deuda o gasto fijo cuya fecha de este mes ya pasó cuando lo anotaste se da por pagado; la cuenta sigue en la próxima fecha.
- **Deudas:** cuotas, pagos, abonos extra (no cuentan como cuota), simulador "si abono X más al mes, termino en…", y el Plan (orden "bola de nieve") como tercera vista.
- **Gastos fijos** (en Presupuesto): arriendo, servicios, plan… con día de pago, se marcan como pagados y llenan el sobre "Gastos fijos".
- **Cierre del día** (en Hoy): cuentas efectivo + Nequi y Finno compara con lo que deberías tener según tus registros desde el último cierre.
- **Moto:** kilometraje, mantenimientos por km (aceite, filtro, frenos, kit, llantas, editables), SOAT y tecnomecánica, gasolina por km.
- **Resumen:** comparación con el mes anterior, en qué se fue la plata, ganancia por día/viaje/hora, mejores días de la semana, últimos 6 meses y meta de ahorro.
- **Recordatorios** en Hoy: cuotas, gastos fijos, mantenimientos y documentos por vencer.
- **Bloqueo con PIN** (Ajustes). La huella y las notificaciones del sistema necesitan la versión APK.
- Letra **Inter** incluida en `app/fonts/` (licencia abierta SIL OFL) para que en Android se vea como iPhone.

## Qué tomé de Actual Budget
| Actual | En Finno |
|---|---|
| Presupuesto por sobres (envelope budgeting) | Sobres con meta mensual; el reparto es automático para no tener que asignar a mano cada día |
| Local-first | Datos solo en el celular (localStorage) |
| Schedules (pagos recurrentes) | Cuota + día de pago de cada deuda |
| Exportar / importar | Copia de seguridad .json en Ajustes |

## Probar en el computador
```
npx -y http-server app -p 5173
```

## Cargar tus datos desde Excel
En Finno: **Ajustes → Importar desde Excel (.xlsx)**. Usa `plantilla/Finno-plantilla.xlsx` (hojas Deudas, Gastos fijos, Sobres, Mantenimientos, Moto y Ajustes).
Lo que tenga el mismo nombre se actualiza; no se borra nada. Para crear la plantilla de nuevo: `python plantilla/crear_excel.py` (necesita `openpyxl`).

Tus datos personales no van en este repositorio: la app empieza vacía y se llena en el celular.

## Ver la app con datos de ejemplo
Abre `http://localhost:5173/?demo` (no toca tus datos reales). Opciones: `&tab=hoy|mes|deudas|plan`, `&abrir=ganancia|gasto`.

## Versiones y actualización automática
1. Cambias la app (`app/`) y haces `git push` a `main`.
2. GitHub Actions (`.github/workflows/apk.yml`) construye el APK y publica una versión nueva en Releases.
   La versión sale de `package.json`; si ya existe, usa la siguiente (0.1.3 → 0.1.4…). Las novedades son los mensajes de los commits.
3. Finno revisa al abrirse si hay una versión más nueva: muestra un aviso en Hoy, un punto rojo en Ajustes y la pantalla "Actualización".
   "Descargar e instalar" baja el APK; al instalarlo encima se conservan los datos.

Todas las versiones se firman con la misma llave (secreto `FINN_KEYSTORE_B64` en el repositorio = `~/.android/debug.keystore` en base64).
Si la llave cambia, Android no deja actualizar y habría que desinstalar (se pierden los datos), así que no la cambies.

## APK (Android)
Descarga: https://github.com/pintoMACRO/finn-app/releases/latest

Para generar uno nuevo después de cambiar `app/`:
```
npm run apk
```
Queda en `android/app/build/outputs/apk/debug/app-debug.apk`. Íconos y pantalla de inicio: `assets/` → `npx capacitor-assets generate --android`.

## Ponerla en el celular (otras opciones)
El diseño imita una app de iPhone, pero el celular es **Android**.
- **Opción rápida:** publicarla en https (por ejemplo GitHub Pages) → abrir en Chrome → menú ⋮ → "Instalar app". Queda con su icono y abre como app.
- **APK de verdad:** empaquetarla con Capacitor (lo mismo que usa Actual en `packages/mobile-client`) o con PWABuilder a partir de la dirección https.
