# Finno

**Finno** es una app para Android que ayuda a quien trabaja por días (por ejemplo, conductores de plataformas) a ordenar la plata: lo que gana hoy, cuánto apartar para cada gasto, el presupuesto del mes y las deudas.

- Diseño estilo iPhone: títulos grandes, listas agrupadas, hojas que suben desde abajo, letra Inter.
- Funciona **sin internet**. Los datos se guardan **solo en el celular**.
- Cuatro temas: Automático, Claro, Oscuro y **Atardecer** (rosado y morado neón).
- Se actualiza sola desde la app, sin perder los datos.

## Descargar

Última versión: **[Releases](https://github.com/pintoMACRO/finn-app/releases/latest)**. Descarga `Finno-X.Y.Z.apk` en el celular y ábrelo. Si Android lo pide, permite "instalar apps de esta fuente".

## Qué hace

| Pantalla | Para qué sirve |
|---|---|
| **Hoy** | Anotas lo que ganaste y lo que gastaste. Finno te dice cuánto apartar para cada sobre y tu meta del día. Si tienes salario, muestra el próximo pago y lo que queda. |
| **Presupuesto (sobres)** | Cuotas, gasolina, moto, ahorro, casa y comida, gastos fijos y los que agregues. Lo ganado se reparte solo y lo que sobra queda **Libre**. |
| **Deudas** | Cuotas, pagos, abonos extra, compras a crédito, simulador ("si abono más, ¿cuándo termino?") y plan bola de nieve. |
| **Moto** | Kilometraje, mantenimientos por km, SOAT, tecnomecánica y gasolina por km. Es opcional para quien no tiene moto. |
| **Resumen** | Comparación con el mes anterior, en qué se fue la plata, mejores días y los últimos 6 meses. |

También incluye:

- recordatorios de cuotas, gastos fijos y documentos por vencer;
- cierre del día (efectivo + Nequi);
- bloqueo con PIN;
- avisos en el celular;
- guía de inicio que se puede repetir desde Ajustes.

**Cuentas que hace Finno**

- **Meta del día** = (lo que necesitas en el mes − lo ganado antes de hoy) ÷ días de trabajo que quedan.
- **Proyección** = promedio por día trabajado × días que quedan.

## Tus datos

- Todo queda en el celular. No hay cuentas ni servidores.
- Desde **Ajustes** puedes hacer una copia de seguridad (`.json`) y restaurarla.
- **Importar desde Excel**: Ajustes → Importar desde Excel, con la plantilla `plantilla/Finno-plantilla.xlsx`. Lo que tenga el mismo nombre se actualiza y no se borra nada. Para crear la plantilla de nuevo: `python plantilla/crear_excel.py` (necesita `openpyxl`).
- Este repositorio no tiene datos personales: la app empieza vacía.

## Actualizaciones

1. Al abrirse, Finno revisa en GitHub Releases si hay una versión más nueva.
2. Si la hay, muestra un aviso en Hoy, un punto rojo en Ajustes y la hoja "Actualización" con las novedades.
3. **Actualizar ahora** descarga el APK dentro de la app y verifica su huella SHA-256 (la línea `sha256-apk: …` de la descripción del release). Después abre el instalador de Android.
4. Todas las versiones se firman con la **misma llave**, así que la app se actualiza encima sin perder datos. Si la llave cambiara, Android obligaría a desinstalar y los datos se perderían.

## Desarrollo

Necesitas Node 22, JDK 21 y Android SDK.

```bash
npm install
npm run web        # abre la app en http://localhost:5173
```

- Datos de ejemplo (no tocan los reales): `http://localhost:5173/?demo`
- Opciones: `&tab=hoy|mes|deudas|plan` y `&abrir=ganancia|gasto|pin`

Para generar el APK:

```bash
npm run apk        # versión release firmada con la llave de siempre: android/app/build/outputs/apk/release/app-release.apk
npm test           # pruebas de seguridad (PIN, copias, Excel, bóveda)
```

En la app de Android los datos se guardan cifrados con una llave del celular (Android Keystore, plugin `Boveda`). La versión web los guarda sin cifrar en el navegador.

> **Importante:** nunca publiques una versión que no sepa leer el formato de la Bóveda (`{"cifrado":1,"datos":…}`). Una versión así vería los datos como vacíos y la persona creería que los perdió. Cualquier versión nueva debe seguir trayendo `BovedaPlugin` y la lectura de datos cifrados.

Los íconos y la pantalla de inicio se editan en `assets/` y se regeneran con `npx capacitor-assets generate --android`.

### Publicar una versión

1. Sube `version` en `package.json` y `versionCode` en Android (+1).
2. Construye el APK firmado con la llave de siempre. La llave se guarda **fuera** del repositorio y nunca se sube.
3. Crea el release `vX.Y.Z` con el APK y la plantilla. Termina las notas con `sha256-apk: <huella>`.

El flujo `.github/workflows/apk.yml` puede hacerlo automático si el repositorio tiene el secreto de la llave configurado. Si no lo tiene, se publica a mano.

## Estructura

```
app/                 la app (index.html con todo, sw.js, manifest, íconos, fuente Inter)
android/             proyecto Android (Capacitor) y plugins propios:
  ActualizadorPlugin   descarga, verifica la huella e instala la actualización
  TemaPlugin           colores de las barras del sistema según el tema
assets/              ícono y pantalla de inicio de origen
plantilla/           plantilla de Excel para importar datos
.github/workflows/   construcción y publicación del APK
```

## Créditos

- Ideas de presupuesto por sobres tomadas de [Actual Budget](https://github.com/actualbudget/actual), que no se incluye en este repositorio.
- Letra [Inter](https://rsms.me/inter/), con licencia SIL Open Font License, incluida en `app/fonts/`.
- Los dibujos del tema Atardecer son propios.
