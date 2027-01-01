
require('dotenv').config();
const pool = require('./db');

async function atualizar() {
  const ligacao = await pool.connect();

  try {
    await ligacao.query('BEGIN');

    await ligacao.query(`
      ALTER TABLE notificacao
      DROP CONSTRAINT ck_notificacao_tipo;
    `);

    await ligacao.query(`
      ALTER TABLE notificacao
      ADD CONSTRAINT ck_notificacao_tipo
      CHECK (
        tipo IN (
          'nota_cliente',
          'trabalho_aceite',
          'trabalho_finalizado',
          'trabalho_standby',
          'trabalho_encaminhado',
          'data_limite_alterada',
          'outro'
        )
      );
    `);

    await ligacao.query('COMMIT');

    console.log('Tipos de notificação atualizados com sucesso!');

  } catch (erro) {
    await ligacao.query('ROLLBACK');
    console.error('Erro:', erro.message);

  } finally {
    ligacao.release();
    await pool.end();
  }
}

atualizar();
