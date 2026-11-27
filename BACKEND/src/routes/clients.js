const express = require("express");
const { pool } = require("../db");
const {
  delay,
  requireEmpresaAuth,
  handleServerError,
} = require("../utils/routeHelpers");

const router = express.Router();

const CLIENT_COLUMNS = [
  "nombre",
  "correo",
  "telefono",
  "direccion",
  "es_empresa",
  "nombre_banco",
  "numero_cuenta",
  "titular_cuenta",
  "rut",
  "nombre_fantasia",
  "giro_actividad_economica",
  "nombre_representante",
  "cargo_representante",
  "correo_representante",
  "telefono_representante",
  "relacion_representante",
  "direccion_calle",
  "direccion_numero",
  "direccion_ciudad",
  "direccion_region",
  "sitio_web",
  "telefono_corporativo",
  "metodo_pago",
  "dia_pago",
  "moneda",
];

function extractClientParams(body) {
  return CLIENT_COLUMNS.map((col) => {
    if (col === "es_empresa") return body[col] ?? false;
    return body[col] ?? null;
  });
}

// Crear cliente (empresa)
router.post("/", requireEmpresaAuth, async (req, res) => {
  try {
    const empresaId = req.authUser.empresaId;
    const params = [...extractClientParams(req.body), empresaId];
    const placeholders = params.map((_, idx) => `$${idx + 1}`).join(", ");
    const columnsSql = [...CLIENT_COLUMNS, "empresa_id"].join(", ");

    const result = await pool.query(
      `INSERT INTO clientes (${columnsSql}) VALUES (${placeholders}) RETURNING *`,
      params
    );

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario || null,
        `CLIENTES_CREAR: creó cliente ${req.body.nombre}`,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    handleServerError(res, err, "Error al crear cliente");
  }
});

// Listar clientes filtrados por empresa del token
router.get("/", requireEmpresaAuth, async (req, res) => {
  try {
    await delay(4000);
    const result = await pool.query(
      "SELECT * FROM clientes WHERE empresa_id = $1 ORDER BY id DESC",
      [req.authUser.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    handleServerError(res, err, "Error al listar clientes");
  }
});

// Buscar cliente por nombre (contiene) filtrado por empresa del token
router.get("/search", requireEmpresaAuth, async (req, res) => {
  const { name } = req.query;
  try {
    const result = await pool.query(
      "SELECT * FROM clientes WHERE nombre ILIKE $1 AND empresa_id = $2 ORDER BY nombre ASC",
      [`%${name || ""}%`, req.authUser.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    handleServerError(res, err, "Error en búsqueda");
  }
});

// Obtener cliente por id (validando que pertenezca a la empresa del token)
router.get("/:id", requireEmpresaAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM clientes WHERE id=$1 AND empresa_id = $2",
      [req.params.id, req.authUser.empresaId]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });
    res.json(result.rows[0]);
  } catch (err) {
    handleServerError(res, err, "Error al obtener cliente");
  }
});

// Editar cliente (validando que pertenezca a la empresa del token)
router.put("/:id", requireEmpresaAuth, async (req, res) => {
  try {
    const baseParams = extractClientParams(req.body);
    const setClauses = CLIENT_COLUMNS.map(
      (col, idx) => `${col}=$${idx + 1}`
    ).join(", ");
    const idIdx = CLIENT_COLUMNS.length + 1;
    const empresaIdx = CLIENT_COLUMNS.length + 2;

    const result = await pool.query(
      `UPDATE clientes SET ${setClauses} WHERE id=$${idIdx} AND empresa_id=$${empresaIdx} RETURNING *`,
      [...baseParams, req.params.id, req.authUser.empresaId]
    );

    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario || null,
        `CLIENTES_ACTUALIZAR: actualizó cliente ID ${req.params.id}`,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    handleServerError(res, err, "Error al actualizar cliente");
  }
});

// Eliminar cliente (validando que pertenezca a la empresa del token)
router.delete("/:id", requireEmpresaAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM clientes WHERE id=$1 AND empresa_id = $2 RETURNING *",
      [req.params.id, req.authUser.empresaId]
    );

    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario || null,
        `CLIENTES_ELIMINAR: eliminó cliente ID ${req.params.id}`,
      ]
    );

    res.json({ deleted: true });
  } catch (err) {
    handleServerError(res, err, "Error al eliminar cliente");
  }
});

module.exports = router;
