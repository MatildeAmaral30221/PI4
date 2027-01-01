require('dotenv').config();
const pool = require('./db');

async function consultar() {
  try {
    const { rows } = await pool.query(`
      SELECT
        t.id_trabalho,
        t.estado_trabalho,
        t.data_limite,
        e.id_cliente,
        c.nome_entidade,
        e.id_medico,
        e.id_paciente
      FROM trabalho t
      JOIN encomenda e ON e.id_encomenda = t.id_encomenda
      JOIN cliente c ON c.id_cliente = e.id_cliente
      WHERE t.id_trabalho = 5
    `);

    console.table(rows);
  } catch (erro) {
    console.error(erro);
  } finally {
    await pool.end();
  }
}

consultar();