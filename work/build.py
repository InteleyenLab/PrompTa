# -*- coding: utf-8 -*-
"""Ensambla index.html final a partir del original + app.js, con reemplazos verificados y copia de config.js."""
import io, os, sys, re, shutil

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, 'index.orig.html')
JS = os.path.join(BASE, 'app.js')
OUT_DIR = os.path.join(os.path.dirname(BASE), 'site')
os.makedirs(OUT_DIR, exist_ok=True)

html = io.open(SRC, encoding='utf-8-sig').read()
app = io.open(JS, encoding='utf-8').read()

def rep(old, new, label):
    global html
    n = html.count(old)
    if n != 1:
        raise SystemExit('ANCLA %s: encontrada %d veces' % (label, n))
    html = html.replace(old, new)
    print('  ok  ' + label)

# 1. Reemplazar el SDK de Orkas por config.js para la API key
rep('<script src="/__orkas/sdk.js"></script>\n', '<script src="config.js"></script>\n', 'config.js incluido')

# 2. Aviso de privacidad del formulario
rep(
 '<p class="privacy"><strong>Privacidad</strong> El texto y las respuestas que compartas se envían al modelo de IA configurado para generar el prompt. Evita incluir información personal o confidencial. <a href="#privacidad">Política de privacidad</a>.</p>',
 '<p class="privacy"><strong>Privacidad</strong> Las solicitudes se procesan directamente con el modelo de IA que configures (Groq, OpenRouter o DeepSeek) usando tu propia API Key. Si no configuras una clave, el proceso ocurre localmente en tu navegador. <a href="#privacidad">Política de privacidad</a>.</p>',
 'aviso de privacidad del formulario')

# 3. Aviso del pie
rep(
 '<p class="fnotice">Revisa el prompt antes de usarlo. La respuesta final la genera la herramienta de IA que elijas. Prompta se apoya en un proveedor externo de modelos de IA para organizar la estructura.</p>',
 '<p class="fnotice">Revisa el prompt antes de usarlo. La respuesta final la genera la herramienta de IA que elijas. Prompta estructura las solicitudes mediante tu proveedor de IA configurado o el motor local en tu navegador.</p>',
 'aviso del pie')

# 4. Privacidad, sección 3
rep(
 '<p>El texto que escribes se envía al proveedor de modelos de IA configurado para el servicio con una sola finalidad: generar el prompt. Ese proveedor procesa el contenido como encargado técnico y puede conservarlo según sus propias condiciones, que puedes consultar con él.</p>',
 '<p>El texto que escribes se envía únicamente al proveedor de IA que configures (Groq, OpenRouter o DeepSeek) usando tu clave personal para generar el prompt. Si decides no usar clave de API, todo el proceso se ejecuta localmente en tu navegador sin enviar datos al exterior.</p>',
 'privacidad 3')

# 5. Privacidad, sección 4
rep(
 '<p>Prompta no guarda tu texto ni el prompt resultante en una base de datos ni en el almacenamiento del navegador. Ambos permanecen en la memoria de la página mientras la sesión está abierta y desaparecen al recargar o cerrar la pestaña. Lo que conserve el proveedor de IA se rige por sus propias políticas.</p>',
 '<p>Prompta no guarda tu texto ni el prompt resultante en servidores externos. Tu clave de API se conserva únicamente en tu configuración local o navegador. Ambos permanecen en la memoria de la página mientras la sesión está abierta y desaparecen al recargar o cerrar la pestaña.</p>',
 'privacidad 4')

# 6. Resumen de privacidad
rep(
 '<p>Resumen corto: escribes un texto, se envía al proveedor de IA para generar el prompt y la app no lo almacena.',
 '<p>Resumen corto: escribes un texto, se envía al proveedor de IA que configures con tu clave (o se procesa localmente si no usas clave) y la app no lo almacena.',
 'resumen de privacidad')

# 7. Términos, sección 2
rep(
 '<li>El resultado se genera con un modelo de IA y puede contener errores, omisiones o datos mal interpretados. Debes revisarlo antes de usarlo.</li>',
 '<li>El resultado se genera con el modelo de IA configurado (o motor local) y puede contener omisiones o lecturas imprecisas de tu texto. Debes revisarlo antes de usarlo.</li>',
 'términos 2')

# 8. Términos, sección 5
rep(
 '<p>El servicio depende de un proveedor externo de modelos de IA y de la infraestructura de alojamiento. Puede interrumpirse, cambiar o dejar de estar disponible sin aviso previo. Estas condiciones también pueden actualizarse; la fecha de la última versión aparece al inicio de esta página.</p>',
 '<p>El servicio depende de las API de los proveedores de IA y de las funciones del navegador. Puede interrumpirse, cambiar o dejar de estar disponible sin aviso previo. Estas condiciones también pueden actualizarse; la fecha de la última versión aparece al inicio de esta página.</p>',
 'términos 5')

# 9. Términos, sección 7
rep(
 '<p>El servicio utiliza un proveedor externo de IA y puedes usar el resultado en otras herramientas. Esos servicios tienen sus propios términos y políticas, que son ajenos a Prompta.</p>',
 '<p>El servicio se comunica con el proveedor de IA que elijas y el prompt que copies lo puedes usar en otras herramientas; esos servicios tienen sus propios términos y políticas, ajenos a Prompta.</p>',
 'términos 7')

# 10 bis. Anclas reales para los enlaces del router (#privacidad, #terminos, #contacto)
for doc in ('privacidad', 'terminos', 'contacto'):
    rep('<article id="doc-%s" class="hidden">' % doc,
        '<article id="doc-%s" class="hidden"><span id="%s" aria-hidden="true"></span>' % (doc, doc),
        'ancla #%s' % doc)

# 10. Sustituir el script
start = html.index("<script>\n(()=>{\n'use strict';")
endmark = "})();\n</script>"
end = html.index(endmark, start)
nuevo = '<script>\n' + app.rstrip() + '\n</script>'
html = html[:start] + nuevo + html[end + len(endmark):]
print('  ok  script sustituido (%d caracteres de código)' % len(app))

# Copiar archivos de configuración a site/
for cfg_file in ('config.js', 'config.example.js'):
    src_cfg = os.path.join(BASE, cfg_file)
    if os.path.exists(src_cfg):
        shutil.copy2(src_cfg, os.path.join(OUT_DIR, cfg_file))
        print('  ok  copiado %s -> site/' % cfg_file)

# Escribir index.html
out_index = os.path.join(OUT_DIR, 'index.html')
io.open(out_index, 'w', encoding='utf-8', newline='\n').write(html)

# Verificaciones finales
restos = ['__orkas', 'orkasApp', 'ai.generate']
print('\nRestos de SDK retirado:')
for r in restos:
    print('  %-34s %d' % (r, html.count(r)))

print('\nEscrito: %s (%d bytes)' % (out_index, len(html.encode('utf-8'))))
