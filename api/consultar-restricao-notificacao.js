
require('dotenv').config();
const pool = require('./db');

async function consultar() {
  try {
    const resultado = await pool.query(`
      SELECT
        conname AS nome,
        pg_get_constraintdef(oid) AS definicao
      FROM pg_constraint
      WHERE conrelid = 'notificacao'::regclass
        AND contype = 'c';
    `);

    console.table(resultado.rows);

  } catch (erro) {
    console.error(erro);
  } finally {
    await pool.end();
  }
}

consultar();
