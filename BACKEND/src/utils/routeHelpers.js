const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "inseguro";

/**
 * Simula una latencia controlada en milisegundos.
 * @param {number} ms
 * @returns {Promise<void>}
 */
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Extrae y verifica el token JWT del encabezado Authorization.
 * @param {import("express").Request} req
 * @returns {object|null}
 */
function getUserFromAuthHeader(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  try {
    const token = auth.substring(7);
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

/**
 * Middleware que valida un token JWT válido con empresaId asociada.
 * Adjunta el payload decodificado en req.authUser.
 */
function requireEmpresaAuth(req, res, next) {
  const authUser = getUserFromAuthHeader(req);
  if (!authUser || !authUser.empresaId) {
    return res.status(401).json({
      error: "No autorizado",
      glosa: "Token inválido o sin empresa asociada",
    });
  }
  req.authUser = authUser;
  return next();
}

/**
 * Responde con un error HTTP 500 estandarizado.
 */
function handleServerError(res, err, message) {
  console.error(err);
  return res.status(500).json({
    error: message,
    glosa: err.message || err.toString(),
  });
}

module.exports = {
  JWT_SECRET,
  delay,
  getUserFromAuthHeader,
  requireEmpresaAuth,
  handleServerError,
};
