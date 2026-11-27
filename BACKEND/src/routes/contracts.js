const express = require("express");
const multer = require("multer");
const { pool } = require("../db");
const {
  delay,
  getUserFromAuthHeader,
  requireEmpresaAuth,
  handleServerError,
} = require("../utils/routeHelpers");
const {
  formatFutureDate,
  getEmpresaResumenMetricas,
} = require("../utils/metricsHelpers");

const router = express.Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB máximo
  },
});

// Crear contrato con archivo PDF (guardado en DB como bytea)
router.post("/", upload.single("file"), async (req, res) => {
  const {
    cliente_id,
    titulo,
    descripcion = null,
    fecha_inicio,
    fecha_fin,
  } = req.body;
  try {
    const clientIdNum = Number(cliente_id);
    const contractInsert = await pool.query(
      "INSERT INTO contratos (cliente_id, titulo, descripcion, fecha_inicio, fecha_fin) VALUES ($1, $2, $3, $4, $5) RETURNING *",
      [clientIdNum, titulo, descripcion, fecha_inicio, fecha_fin]
    );

    if (req.file && req.file.buffer) {
      await pool.query(
        "INSERT INTO documentos_contrato (contract_id, document) VALUES ($1, $2)",
        [contractInsert.rows[0].id, req.file.buffer]
      );
    }

    const authUser = getUserFromAuthHeader(req);
    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        authUser?.nombreUsuario || null,
        `CONTRATOS_CREAR: creó contrato ${titulo} para cliente ${cliente_id}`,
      ]
    );

    res.status(201).json(contractInsert.rows[0]);
  } catch (err) {
    handleServerError(res, err, "Error al crear contrato");
  }
});

// Listar contratos
router.get("/", requireEmpresaAuth, async (req, res) => {
  try {
    await delay(4000);
    const result = await pool.query(
      `
      SELECT 
        c.id, 
        c.titulo, 
        c.descripcion, 
        c.fecha_inicio, 
        c.fecha_fin, 
        c.created_at,
        cl.nombre AS cliente_nombre
      FROM contratos c
      INNER JOIN clientes cl ON cl.id = c.cliente_id
      WHERE cl.empresa_id = $1
      ORDER BY c.id DESC
    `,
      [req.authUser.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    handleServerError(res, err, "Error al listar contratos");
  }
});

// Servicio 1: Contratos por estado (por_vencer y vencido)
router.get("/estados", requireEmpresaAuth, async (req, res) => {
  try {
    const empresaId = req.authUser.empresaId;
    const hoyFormateado = formatFutureDate(new Date(), 0);
    const fecha30DiasFormateada = formatFutureDate(new Date(), 30);

    const porVencer = await pool.query(
      `SELECT c.id, c.cliente_id, c.titulo, c.descripcion, c.fecha_inicio, c.fecha_fin, c.created_at
       FROM contratos c
       INNER JOIN clientes cl ON cl.id = c.cliente_id
       WHERE cl.empresa_id = $1 
         AND c.fecha_fin >= $2 
         AND c.fecha_fin <= $3
       ORDER BY c.fecha_fin ASC
       LIMIT 3`,
      [empresaId, hoyFormateado, fecha30DiasFormateada]
    );

    const vencidos = await pool.query(
      `SELECT c.id, c.cliente_id, c.titulo, c.descripcion, c.fecha_inicio, c.fecha_fin, c.created_at
       FROM contratos c
       INNER JOIN clientes cl ON cl.id = c.cliente_id
       WHERE cl.empresa_id = $1 
         AND c.fecha_fin < $2
       ORDER BY c.fecha_fin DESC
       LIMIT 3`,
      [empresaId, hoyFormateado]
    );

    const porVencerConEstado = porVencer.rows.map((contrato) => ({
      ...contrato,
      estado: "por_vencer",
    }));

    const vencidosConEstado = vencidos.rows.map((contrato) => ({
      ...contrato,
      estado: "vencido",
    }));

    res.json([...porVencerConEstado, ...vencidosConEstado]);
  } catch (err) {
    handleServerError(res, err, "Error al obtener contratos por estado");
  }
});

// Servicio 2: Dashboard con estadísticas de la empresa
router.get("/dashboard", requireEmpresaAuth, async (req, res) => {
  try {
    const {
      totalUsuarios,
      totalClientes,
      contratos7Dias,
      contratos15Dias,
      contratos30Dias,
    } = await getEmpresaResumenMetricas(req.authUser.empresaId);

    res.json({
      totalUsuarios,
      totalClientes,
      contratosVencen7Dias: contratos7Dias,
      contratosVencen15Dias: contratos15Dias,
      contratosVencen30Dias: contratos30Dias,
    });
  } catch (err) {
    handleServerError(res, err, "Error al obtener estadísticas");
  }
});

// Obtener contrato por id
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, cliente_id, titulo, descripcion, fecha_inicio, fecha_fin, created_at FROM contratos WHERE id=$1",
      [req.params.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });
    res.json(result.rows[0]);
  } catch (err) {
    handleServerError(res, err, "Error al obtener contrato");
  }
});

// Actualizar contrato
router.put("/:id", upload.single("file"), requireEmpresaAuth, async (req, res) => {
  try {
    const empresaId = req.authUser.empresaId;
    const contratoId = req.params.id;

    const contratoExistente = await pool.query(
      `SELECT c.id, c.cliente_id, c.titulo
       FROM contratos c
       INNER JOIN clientes cl ON cl.id = c.cliente_id
       WHERE c.id = $1 AND cl.empresa_id = $2`,
      [contratoId, empresaId]
    );

    if (contratoExistente.rows.length === 0) {
      return res.status(404).json({
        error: "No encontrado",
        glosa: "Contrato no encontrado o no pertenece a tu empresa",
      });
    }

    const allowedFields = [
      "cliente_id",
      "titulo",
      "descripcion",
      "fecha_inicio",
      "fecha_fin",
    ];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        values.push(
          field === "cliente_id" ? Number(req.body[field]) : req.body[field]
        );
        updates.push(`${field} = $${values.length}`);
      }
    }

    if (updates.length === 0) {
      const contratoActual = await pool.query(
        "SELECT * FROM contratos WHERE id = $1",
        [contratoId]
      );
      return res.json(contratoActual.rows[0]);
    }

    values.push(contratoId);
    const result = await pool.query(
      `UPDATE contratos 
       SET ${updates.join(", ")}
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (req.file && req.file.buffer) {
      await pool.query(
        "INSERT INTO documentos_contrato (contract_id, document) VALUES ($1, $2)",
        [contratoId, req.file.buffer]
      );
    }

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario || null,
        `CONTRATOS_ACTUALIZAR: actualizó contrato ID ${contratoId} - ${
          req.body.titulo || contratoExistente.rows[0].titulo
        }`,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    handleServerError(res, err, "Error al actualizar contrato");
  }
});

// Descargar/visualizar el último documento asociado al contrato
router.get("/:id/file", async (req, res) => {
  try {
    const doc = await pool.query(
      "SELECT document FROM documentos_contrato WHERE contract_id=$1 ORDER BY id DESC LIMIT 1",
      [req.params.id]
    );
    if (doc.rows.length === 0)
      return res.status(404).json({ error: "Documento no encontrado" });
    const buffer = doc.rows[0].document;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="contrato.pdf"');
    res.send(buffer);
  } catch (err) {
    handleServerError(res, err, "Error al obtener archivo");
  }
});

// Eliminar contrato y su archivo
router.delete("/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM documentos_contrato WHERE contract_id=$1", [
      req.params.id,
    ]);
    const result = await pool.query(
      "DELETE FROM contratos WHERE id=$1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    const authUser = getUserFromAuthHeader(req);
    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        authUser?.nombreUsuario || null,
        `CONTRATOS_ELIMINAR: eliminó contrato ID ${req.params.id}`,
      ]
    );

    res.json({ deleted: true });
  } catch (err) {
    handleServerError(res, err, "Error al eliminar contrato");
  }
});

module.exports = router;
