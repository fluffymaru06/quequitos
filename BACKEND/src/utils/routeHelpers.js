const jwt = require("jsonwebtoken");
const { pool } = require("../db");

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

/**
 * Registra una acción en la tabla de auditoría.
 */
async function recordAudit(req, actionText) {
  const authUser = req.authUser || getUserFromAuthHeader(req);
  await pool.query(
    "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
    [authUser?.nombreUsuario || null, actionText]
  );
}

/**
 * Crea un handler Express estándar para obtener un registro por ID.
 */
function createGetByIdHandler(sqlQuery, errorMessage) {
  return async (req, res) => {
    try {
      const result = await pool.query(sqlQuery, [req.params.id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "No encontrado" });
      }
      return res.json(result.rows[0]);
    } catch (err) {
      return handleServerError(res, err, errorMessage);
    }
  };
}

/**
 * Crea un handler Express estándar para eliminar un registro por ID y registrar auditoría.
 */
function createDeleteByIdHandler(tableName, auditPrefix, label, errorMessage) {
  return async (req, res) => {
    try {
      const result = await pool.query(
        `DELETE FROM ${tableName} WHERE id=$1 RETURNING *`,
        [req.params.id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "No encontrado" });
      }
      await recordAudit(req, `${auditPrefix}: eliminó ${label} ID ${req.params.id}`);
      return res.json({ deleted: true });
    } catch (err) {
      return handleServerError(res, err, errorMessage);
    }
  };
}

/**
 * Crea un handler Express estándar para actualizar un registro por ID y registrar auditoría.
 */
function createUpdateByIdHandler(sqlQuery, fieldNames, auditPrefix, label, errorMessage) {
  return async (req, res) => {
    try {
      const params = [...fieldNames.map((f) => req.body[f]), req.params.id];
      const result = await pool.query(sqlQuery, params);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "No encontrado" });
      }
      await recordAudit(req, `${auditPrefix}: actualizó ${label} ID ${req.params.id}`);
      return res.json(result.rows[0]);
    } catch (err) {
      return handleServerError(res, err, errorMessage);
    }
  };
}

/**
 * Registra rutas estándar GET /:id, PUT /:id y DELETE /:id en un router Express.
 */
function registerEntityCrudRoutes(router, {
  table,
  selectByIdQuery,
  updateByIdQuery,
  updateFields,
  auditPrefix,
  label,
  messages,
}) {
  router.get("/:id", createGetByIdHandler(selectByIdQuery, messages.get));
  router.put(
    "/:id",
    createUpdateByIdHandler(
      updateByIdQuery,
      updateFields,
      `${auditPrefix}_ACTUALIZAR`,
      label,
      messages.update
    )
  );
  router.delete(
    "/:id",
    createDeleteByIdHandler(
      table,
      `${auditPrefix}_ELIMINAR`,
      label,
      messages.delete
    )
  );
}

/**
 * Crea un handler Express estándar para listar registros filtrados por req.authUser.empresaId.
 */
function createListByEmpresaHandler(sqlQuery, errorMessage) {
  return async (req, res) => {
    try {
      const result = await pool.query(sqlQuery, [req.authUser.empresaId]);
      return res.json(result.rows);
    } catch (err) {
      return handleServerError(res, err, errorMessage);
    }
  };
}

module.exports = {
  JWT_SECRET,
  delay,
  getUserFromAuthHeader,
  requireEmpresaAuth,
  handleServerError,
  recordAudit,
  createGetByIdHandler,
  createDeleteByIdHandler,
  createUpdateByIdHandler,
  createListByEmpresaHandler,
  registerEntityCrudRoutes,
};
