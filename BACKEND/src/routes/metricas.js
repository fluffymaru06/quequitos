const express = require("express");
const { pool } = require("../db");
const {
  delay,
  requireEmpresaAuth,
  handleServerError,
} = require("../utils/routeHelpers");
const {
  formatFutureDate,
  getEmpresaResumenMetricas,
} = require("../utils/metricsHelpers");

const router = express.Router();

// Función auxiliar para calcular días entre dos fechas
function calcularDiasEntreFechas(fecha1, fecha2) {
  const date1 = new Date(fecha1);
  const date2 = new Date(fecha2);
  date1.setHours(0, 0, 0, 0);
  date2.setHours(0, 0, 0, 0);
  const diffTime = date2 - date1;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// Endpoint de métricas
router.get("/", requireEmpresaAuth, async (req, res) => {
  try {
    await delay(4000);

    const empresaId = req.authUser.empresaId;
    const hoyFormateado = formatFutureDate(new Date(), 0);
    const fecha30DiasFormateada = formatFutureDate(new Date(), 30);

    // 1. Obtener 10 contratos próximos a vencer (fecha_fin >= hoy y <= 30 días)
    const contratosProximosAVencerResult = await pool.query(
      `SELECT 
        c.id, 
        c.fecha_fin,
        cl.nombre AS cliente
      FROM contratos c
      INNER JOIN clientes cl ON cl.id = c.cliente_id
      WHERE cl.empresa_id = $1 
        AND c.fecha_fin >= $2 
        AND c.fecha_fin <= $3
      ORDER BY c.fecha_fin ASC
      LIMIT 10`,
      [empresaId, hoyFormateado, fecha30DiasFormateada]
    );

    const contratosProximosAVencer = contratosProximosAVencerResult.rows.map(
      (contrato) => ({
        id: contrato.id,
        cliente: contrato.cliente,
        fechaVencimiento: contrato.fecha_fin,
        diasRestantes: calcularDiasEntreFechas(hoyFormateado, contrato.fecha_fin),
      })
    );

    // 2. Obtener 10 contratos ya vencidos (fecha_fin < hoy)
    const contratosVencidosResult = await pool.query(
      `SELECT 
        c.id, 
        c.fecha_fin,
        cl.nombre AS cliente
      FROM contratos c
      INNER JOIN clientes cl ON cl.id = c.cliente_id
      WHERE cl.empresa_id = $1 
        AND c.fecha_fin < $2
      ORDER BY c.fecha_fin DESC
      LIMIT 10`,
      [empresaId, hoyFormateado]
    );

    const contratosVencidos = contratosVencidosResult.rows.map((contrato) => ({
      id: contrato.id,
      cliente: contrato.cliente,
      fechaVencimiento: contrato.fecha_fin,
      diasVencidos: Math.abs(
        calcularDiasEntreFechas(contrato.fecha_fin, hoyFormateado)
      ),
    }));

    // 3. Métricas por empresa
    const { totalUsuarios, totalClientes, contratos15Dias, contratos30Dias } =
      await getEmpresaResumenMetricas(empresaId);

    res.json({
      contratosProximosAVencer,
      contratosVencidos,
      metricas: {
        totalUsuarios,
        totalClientes,
        contratos15Dias,
        contratos30Dias,
      },
    });
  } catch (err) {
    handleServerError(res, err, "Error al obtener métricas");
  }
});

module.exports = router;
