const { pool } = require("../db");

/**
 * Formatea una fecha relativa a hoy sumando una cantidad de días en formato YYYY-MM-DD.
 * @param {Date} baseDate
 * @param {number} daysToAdd
 * @returns {string}
 */
function formatFutureDate(baseDate, daysToAdd = 0) {
  const target = new Date(baseDate);
  target.setDate(target.getDate() + daysToAdd);
  return target.toISOString().split("T")[0];
}

/**
 * Cuenta los contratos de una empresa que vencen dentro de los próximos `days` días.
 * @param {number} empresaId
 * @param {string} hoyFormateado
 * @param {number} days
 * @returns {Promise<number>}
 */
async function countExpiringContracts(empresaId, hoyFormateado, days) {
  const fechaLimite = formatFutureDate(new Date(hoyFormateado), days);
  const result = await pool.query(
    `SELECT COUNT(*) as total 
     FROM contratos c
     INNER JOIN clientes cl ON cl.id = c.cliente_id
     WHERE cl.empresa_id = $1 
       AND c.fecha_fin >= $2 
       AND c.fecha_fin <= $3`,
    [empresaId, hoyFormateado, fechaLimite]
  );
  return Number.parseInt(result.rows[0].total, 10);
}

/**
 * Obtiene las métricas generales de usuarios, clientes y contratos por vencer de una empresa.
 * @param {number} empresaId
 */
async function getEmpresaResumenMetricas(empresaId) {
  const hoyFormateado = formatFutureDate(new Date(), 0);

  const [totalUsuariosResult, totalClientesResult, contratos7Dias, contratos15Dias, contratos30Dias] =
    await Promise.all([
      pool.query(
        "SELECT COUNT(*) as total FROM empresa_usuarios WHERE empresa_id = $1",
        [empresaId]
      ),
      pool.query(
        "SELECT COUNT(*) as total FROM clientes WHERE empresa_id = $1",
        [empresaId]
      ),
      countExpiringContracts(empresaId, hoyFormateado, 7),
      countExpiringContracts(empresaId, hoyFormateado, 15),
      countExpiringContracts(empresaId, hoyFormateado, 30),
    ]);

  return {
    totalUsuarios: Number.parseInt(totalUsuariosResult.rows[0].total, 10),
    totalClientes: Number.parseInt(totalClientesResult.rows[0].total, 10),
    contratos7Dias,
    contratos15Dias,
    contratos30Dias,
  };
}

module.exports = {
  formatFutureDate,
  countExpiringContracts,
  getEmpresaResumenMetricas,
};
