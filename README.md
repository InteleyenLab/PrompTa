# Prompta

Generador de prompts estructurados en **6 bloques** (Rol, Tarea, Contexto, Tono y estilo, Formato de salida y Restricciones y límites) pensado para usuarios hispanohablantes, disponible tanto en formato **aplicación web** como en **extensión de navegador Manifest V3** (Chrome, Edge y Brave).

---

## Estructura del proyecto

- `work/`: Código fuente del motor web (`app.js`, `index.orig.html`), script de compilación (`build.py`), pruebas y utilidades.
- `site/`: Sitio web ensamblado y listo para publicar en producción (incluye el micro-proxy PHP en `site/api/generate.php` y el paquete descargable de la extensión en `site/descargas/prompta-extension.zip`).
- `extension/`: Código fuente de la extensión de navegador Manifest V3 con panel lateral (`sidePanel`) y auto-inyección directa en ChatGPT, Claude, Gemini y DeepSeek.
- `build_extension_bundle.py`: Script para ensamblar `extension/sidepanel.js` a partir del motor principal.

---

## Configuración de la API de Groq (Sitio Web / Proxy PHP)

Para proteger tu clave privada en el servidor de producción, la aplicación web apunta por defecto a `./api/generate.php`:

1. Copia `site/api/secrets.example.php` como `site/api/secrets.php` (este último está excluido en `.gitignore`).
2. Coloca tu clave real en `site/api/secrets.php`:
   ```php
   <?php
   return [
       'GROQ_API_KEY' => 'tu_clave_real_de_groq',
   ];
   ```
   También puedes definir la variable de entorno `GROQ_API_KEY` directamente en tu servidor.

---

## Instalación y configuración de la Extensión (Chrome / Edge / Brave)

1. Descarga o usa la carpeta `extension/` (o descomprime `site/descargas/prompta-extension.zip`).
2. Abre `chrome://extensions` (o `edge://extensions`) y activa el **Modo de desarrollador**.
3. Haz clic en **Cargar descomprimida** y selecciona la carpeta `extension/`.
4. Abre el panel lateral con `Alt + P` o haciendo clic en el icono de Prompta.
5. Si deseas usar generación asistida por IA en la extensión, abre el botón de configuración (⚙️) dentro del panel lateral e introduce tu propia API key (Groq, OpenRouter o DeepSeek), la cual se guarda localmente en tu navegador (`localStorage`).
