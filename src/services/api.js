const API_URL_RESPALDO =
  process.env.EXPO_PUBLIC_API_URL ||
  'https://hambreados-api.onrender.com/';

const CONFIG_URL =
  process.env.EXPO_PUBLIC_CONFIG_URL ||
  'https://hambreados-api.onrender.com/config.json';

export const API_URL = API_URL_RESPALDO;

let apiUrlCache = '';
let ultimaConsulta = 0;

const TIEMPO_CACHE = 30000;

// ==========================================
// NORMALIZAR URL
// ==========================================

function normalizarUrl(url) {
  const limpia = String(url || '').trim();

  if (!limpia) return '';

  return limpia.endsWith('/') ? limpia : `${limpia}/`;
}

// ==========================================
// OBTENER URL DINÁMICA DESDE CONFIG.JSON
// ==========================================

export async function getApiUrl() {
  const ahora = Date.now();

  if (apiUrlCache && ahora - ultimaConsulta < TIEMPO_CACHE) {
    return apiUrlCache;
  }

  try {
    const separador = CONFIG_URL.includes('?') ? '&' : '?';

    const respuesta = await fetch(
      `${CONFIG_URL}${separador}t=${ahora}`,
      {
        method: 'GET',
       headers: {
  Accept: 'application/json',
},
      }
    );

    if (!respuesta.ok) {
      throw new Error(
        `No se pudo consultar config.json (HTTP ${respuesta.status})`
      );
    }

    const texto = await respuesta.text();

    const configuracion = JSON.parse(
      texto.replace(/^\uFEFF/, '').trim()
    );

    const nuevaUrl = String(configuracion.api_url || '').trim();

    // Validación correcta de URL
    if (!/^https?:\/\/[^\s]+$/i.test(nuevaUrl)) {
      throw new Error('La dirección api_url no es válida.');
    }

    apiUrlCache = normalizarUrl(nuevaUrl);
    ultimaConsulta = ahora;

    console.log('URL de API obtenida:', apiUrlCache);

    return apiUrlCache;

  } catch (error) {
    console.error('Error al consultar config.json:', error);

    if (apiUrlCache) {
      return apiUrlCache;
    }

    if (API_URL_RESPALDO) {
      console.warn('Utilizando URL de API de respaldo.');

      return normalizarUrl(API_URL_RESPALDO);
    }

    throw new Error(
      'No se pudo obtener la dirección del servidor.'
    );
  }
}

// ==========================================
// OBTENER URL GUARDADA EN CACHÉ
// ==========================================

export function getApiUrlCache() {
  if (apiUrlCache) return apiUrlCache;

  return API_URL_RESPALDO
    ? normalizarUrl(API_URL_RESPALDO)
    : '';
}

// ==========================================
// PROCESAR RESPUESTA JSON
// ==========================================

async function leerRespuesta(respuesta, operacion) {
  const texto = await respuesta.text();

  let resultado;

  try {
    resultado = JSON.parse(
      texto.replace(/^\uFEFF/, '').trim()
    );

  } catch {
    console.error(`Respuesta inválida de ${operacion}:`, texto);

    throw new Error(
      'El servidor devolvió una respuesta inválida.'
    );
  }

  if (!respuesta.ok || resultado.success !== true) {
    throw new Error(
      resultado.message ||
      `No se pudo completar ${operacion} (HTTP ${respuesta.status}).`
    );
  }

  return resultado;
}

// ==========================================
// INICIAR SESIÓN
// ==========================================

export async function iniciarSesionAPI(usuario, password, rol) {
  try {
    const API_URL_ACTUAL = await getApiUrl();

    const cuerpoLogin = {
      usuario: String(usuario).trim(),
      password: String(password),
      rol,
    };

    console.log('========== DIAGNÓSTICO LOGIN ==========');
    console.log('URL:', API_URL_ACTUAL);
    console.log('ROL:', cuerpoLogin.rol);
    console.log('USUARIO:', cuerpoLogin.usuario);
    console.log('=======================================');

    const respuesta = await fetch(
      `${API_URL_ACTUAL}login.php`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(cuerpoLogin),
      }
    );

    const resultado = await leerRespuesta(
      respuesta,
      'el inicio de sesión'
    );

    if (
      typeof resultado.token !== 'string' ||
      !resultado.token.trim()
    ) {
      throw new Error(
        'El servidor no generó el token de sesión.'
      );
    }

    console.log('Inicio de sesión correcto.');

    return resultado;

  } catch (error) {
    console.error('Error al iniciar sesión:', error);

    throw new Error(
      error instanceof Error
        ? error.message
        : 'No se pudo conectar con el servidor.'
    );
  }
}

// ==========================================
// REGISTRAR CUENTA
// ==========================================

export async function registrarCuentaAPI(datos) {
  try {
    const API_URL_ACTUAL = await getApiUrl();

    console.log('========== DIAGNÓSTICO REGISTRO ==========');
    console.log('URL:', API_URL_ACTUAL);
    console.log('ROL:', datos.rol);
    console.log('DATO:', datos.dato);
    console.log('==========================================');

    const respuesta = await fetch(
      `${API_URL_ACTUAL}registro.php`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(datos),
      }
    );

    const resultado = await leerRespuesta(
      respuesta,
      'el registro'
    );

    console.log('Registro correcto:', resultado.message);

    return resultado;

  } catch (error) {
    console.error('Error al registrar cuenta:', error);

    throw new Error(
      error instanceof Error
        ? error.message
        : 'No se pudo conectar con el servidor.'
    );
  }
}
