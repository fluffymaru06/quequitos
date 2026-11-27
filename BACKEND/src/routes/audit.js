const express = require("express");
const { pool } = require("../db");
const {
  getUserFromAuthHeader,
  handleServerError,
} = require("../utils/routeHelpers");

const router = express.Router();

// Registrar log manualmente
router.post("/", async (req, res) => {
  const { accion, detalles } = req.body;
  try {
    const authUser = getUserFromAuthHeader(req);
    const actionText = detalles ? `${accion}: ${detalles}` : accion;
    const result = await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2) RETURNING *",
      [authUser?.nombreUsuario || null, actionText]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    handleServerError(res, err, "Error al registrar log");
  }
});

// Listar logs
router.get("/", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM auditoria ORDER BY id DESC");
    res.json(result.rows);
  } catch (err) {
    handleServerError(res, err, "Error al listar logs");
  }
});

module.exports = router;
