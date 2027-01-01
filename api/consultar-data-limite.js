
require('dotenv').config();
const pool = require('./db');

async function consultar() {
  try {
    const { rows } = await pool.query(`
      SELECT
        id_trabalho,
        estado_trabalho,
        data_limite,
        data_aceitacao
      FROM trabalho
      WHERE id_trabalho = 4
    `);

    console.table(rows);
  } catch (erro) {
    console.error(erro);
  } finally {
    await pool.end();
  }
}

consultar();
