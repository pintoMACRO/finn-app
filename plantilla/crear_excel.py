"""Crea el Excel para importar datos en Finno (Ajustes → Importar desde Excel).

Uso:
  python plantilla/crear_excel.py                      -> plantilla/Finno-plantilla.xlsx (vacía, con ejemplos)
  python plantilla/crear_excel.py datos.json salida.xlsx -> Excel con los datos del .json

El .json opcional tiene la forma {"deudas": [[nombre, tipo, cuota, dia, total, pagadas, saldo, notas] (cuota fija, mensual), ...]}.
"""
import json, sys
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

VERDE = '0B6E4F'
ENC = Font(bold=True, color='FFFFFF')
FONDO_ENC = PatternFill('solid', fgColor=VERDE)
LLENAR = PatternFill('solid', fgColor='FFF4D6')   # celdas por completar
PESOS = '"$" #,##0'
KM = '#,##0 "km"'
FRECS = '"Quincenal,Mensual,Cada 2 meses,Cada 3 meses,Cada 6 meses,Una vez al año"'


def hoja(wb, nombre, encabezados, anchos, filas, formatos=None, nota=None):
    ws = wb.create_sheet(nombre)
    ws.append(encabezados)
    for c in ws[1]:
        c.font, c.fill, c.alignment = ENC, FONDO_ENC, Alignment(vertical='center')
    ws.row_dimensions[1].height = 22
    for f in filas:
        ws.append(f)
    for i, a in enumerate(anchos, 1):
        ws.column_dimensions[chr(64 + i)].width = a
    total = max(len(filas), 1) + 1
    for col, fmt in (formatos or {}).items():
        for r in range(2, total + 10):
            ws[f'{col}{r}'].number_format = fmt
    # Resalta en amarillo las celdas vacías de las filas que ya tienen nombre
    for r in range(2, len(filas) + 2):
        for c in range(1, len(encabezados) + 1):
            celda = ws.cell(r, c)
            if celda.value in (None, ''):
                celda.fill = LLENAR
    ws.freeze_panes = 'A2'
    if nota:  # al lado de los encabezados, para que no se importe como una fila
        c = ws.cell(1, len(encabezados) + 2, nota)
        c.font = Font(italic=True, color='777777')
        ws.column_dimensions[chr(65 + len(encabezados) + 1)].width = 90
    return ws


def crear(deudas, salida):
    wb = Workbook()
    ins = wb.active
    ins.title = 'Instrucciones'
    ins.column_dimensions['A'].width = 100
    lineas = [
        ('Finno · Excel para cargar tus datos', Font(bold=True, size=16, color=VERDE)),
        ('', None),
        ('1. Llena las celdas amarillas de cada hoja (Deudas, Compras, Gastos fijos, Sobres, Mantenimientos, Moto, Ajustes).', None),
        ('2. Si no sabes un dato, déjalo vacío. Puedes completarlo después en la app.', None),
        ('3. No cambies los nombres de las hojas ni de las columnas (la fila verde).', None),
        ('4. Pasa este archivo a tu celular (WhatsApp, Drive o correo) y en Finno ve a Ajustes → Importar desde Excel.', None),
        ('', None),
        ('Los valores van en pesos, sin puntos (ej. 150000). Las fechas como 09/12/2026.', None),
        ('Si importas otra vez, lo que tenga el mismo nombre se actualiza y no se borra nada.', None),
        ('Tipo de deuda: App de crédito, Banco, Persona, Tienda u Otro.', None),
    ]
    for i, (t, f) in enumerate(lineas, 1):
        ins.cell(i, 1, t).font = f or Font(size=12)

    ws = hoja(wb, 'Deudas',
              ['Nombre', 'Tipo', 'Cómo se paga', 'Valor de la cuota', 'Cada cuánto', 'Día de pago', 'Próximo pago', 'Total de cuotas', 'Cuotas ya pagadas', 'Saldo', 'Notas'],
              [22, 16, 20, 16, 16, 13, 15, 16, 18, 16, 34], [list(f[:2]) + ['Cuota fija', f[2], 'Mensual', f[3], None] + list(f[4:]) for f in deudas],
              {'D': PESOS, 'J': PESOS, 'G': 'DD/MM/YYYY'},
              'Cómo se paga: "Cuota fija" (banco, cooperativa, persona), "Compras juntas" (como Addi: una cuota con todo) o '
              '"Compras aparte" (como Sistecrédito). Las compras van en la hoja Compras. Cada cuánto: Quincenal, Mensual, '
              'Cada 2 meses, Cada 3 meses, Cada 6 meses o Una vez al año; si no es mensual, llena "Próximo pago". '
              'Si no sabes el total de cuotas, escribe el saldo.')
    dv = DataValidation(type='list', formula1='"App de crédito,Banco,Persona,Tienda,Otro"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add('B2:B60')
    dvf = DataValidation(type='list', formula1='"Cuota fija,Compras juntas,Compras aparte"', allow_blank=True)
    ws.add_data_validation(dvf)
    dvf.add('C2:C60')
    dvc = DataValidation(type='list', formula1=FRECS, allow_blank=True)
    ws.add_data_validation(dvc)
    dvc.add('E2:E60')

    hoja(wb, 'Compras', ['Deuda', 'Qué compraste', 'Fecha de compra', 'Número de cuotas', 'Valor de cada cuota', 'Cuotas ya pagadas'],
         [18, 24, 16, 17, 19, 18], [], {'C': 'DD/MM/YYYY', 'E': PESOS},
         'Para Addi, Sistecrédito y parecidos: una fila por cada compra. "Deuda" debe llamarse igual que en la hoja Deudas. '
         'La primera cuota se cobra el mes siguiente a la compra.')

    ws = hoja(wb, 'Gastos fijos', ['Nombre', 'Valor', 'Cada cuánto', 'Día de pago', 'Próximo pago'], [24, 16, 16, 13, 15],
         [['Arriendo', None, 'Mensual', None, None], ['Servicios', None, 'Mensual', None, None], ['Plan de celular', None, 'Mensual', None, None],
          ['Wi-Fi / Internet', None, 'Mensual', None, None], ['Abono al banco', None, 'Mensual', None, None]], {'B': PESOS, 'E': 'DD/MM/YYYY'},
         'Borra las filas que no tengas. Solo se importan las que tienen valor. Si no es mensual, llena "Próximo pago".')
    dvg = DataValidation(type='list', formula1=FRECS, allow_blank=True)
    ws.add_data_validation(dvg)
    dvg.add('C2:C60')

    ws = hoja(wb, 'Sobres', ['Sobre', 'Calcular por', 'Valor'], [24, 16, 16],
              [['Gasolina', 'Día de trabajo', 20000], ['Mantenimiento moto', 'Mes', 120000],
               ['Ahorro', 'Mes', 200000], ['Casa y comida', 'Mes', None]], {'C': PESOS},
              'Calcular por: Día de trabajo, Semana, Quincena o Mes. Escribe lo que gastas en ese periodo; Finno lo pasa a mes. Puedes agregar sobres nuevos.')
    dv2 = DataValidation(type='list', formula1='"Día de trabajo,Semana,Quincena,Mes"', allow_blank=True)
    ws.add_data_validation(dv2)
    dv2.add('B2:B40')

    hoja(wb, 'Mantenimientos', ['Mantenimiento', 'Cada km', 'Última vez km'], [28, 14, 16],
         [['Cambio de aceite', 2000, None], ['Filtro de aire', 6000, None], ['Pastillas de freno', 10000, None],
          ['Kit de arrastre (cadena)', 15000, None], ['Llantas', 20000, None]], {'B': KM, 'C': KM},
         '"Última vez km": lo que marcaba la moto la última vez que lo hiciste (mira la calcomanía o la factura).')

    ws = hoja(wb, 'Moto', ['Dato', 'Valor'], [26, 18],
              [['Kilometraje actual', None], ['SOAT vence', None], ['Tecnomecánica vence', None]])
    ws['B2'].number_format = KM
    ws['B3'].number_format = ws['B4'].number_format = 'DD/MM/YYYY'

    hoja(wb, 'Ajustes', ['Dato', 'Valor'], [26, 26],
         [['Días que trabajas', 'L, M, X, J, V, S'], ['Meta de ahorro', 'Fondo de emergencia'],
          ['Quiero juntar', None], ['Ya tengo ahorrado', None], ['Tengo moto', 'Sí'],
          ['Tipo de ingreso', 'Por día'], ['Ganancia por día', None], ['Frecuencia de pago', 'Quincenal'],
          ['Valor de cada pago', None], ['Días de pago', '15 y 30']], {'B': '@'},
         'Días: L M X J V S D, separados por coma. "Tengo moto": No quita todo lo de la moto. '
         '"Tipo de ingreso": Por día (InDriver, ventas) o Salario. Con salario llena frecuencia, valor de cada pago y días de pago.')
    for c in ('B4', 'B5', 'B8', 'B10'):
        wb['Ajustes'][c].number_format = PESOS
    dv3 = DataValidation(type='list', formula1='"Sí,No"', allow_blank=True)
    wb['Ajustes'].add_data_validation(dv3)
    dv3.add('B6')
    dv4 = DataValidation(type='list', formula1='"Por día,Salario"', allow_blank=True)
    wb['Ajustes'].add_data_validation(dv4)
    dv4.add('B7')
    dv5 = DataValidation(type='list', formula1='"Quincenal,Mensual"', allow_blank=True)
    wb['Ajustes'].add_data_validation(dv5)
    dv5.add('B9')
    wb.save(salida)
    print('Creado:', salida)


if __name__ == '__main__':
    if len(sys.argv) == 3:
        datos = json.load(open(sys.argv[1], encoding='utf-8'))
        crear(datos['deudas'], sys.argv[2])
    else:
        crear([['Ejemplo: Addi', 'App de crédito', None, None, None, None, None, 'Borra esta fila y pon las tuyas']],
              'plantilla/Finno-plantilla.xlsx')
