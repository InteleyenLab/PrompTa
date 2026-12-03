/**
 * PROMPTA - Archivo de Configuración de API
 * 
 * Conexión segura mediante Micro-Proxy PHP en Hostinger (api/generate.php)
 * Protege tu clave privada y permite uso transparente e ilimitado a tus visitantes.
 */
window.PROMPTA_CONFIG = {
  // Proveedor seleccionado: 'groq' | 'openrouter' | 'deepseek'
  provider: 'groq',

  // Clave de API protegida en el servidor (no se expone al público):
  apiKey: '',

  // Modelo activo y verificado en Groq para generación de prompts de alta calidad:
  model: 'qwen/qwen3.8-27b',

  // Endpoint seguro en el hosting:
  baseUrl: './api/generate.php'
};
