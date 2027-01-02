require('dotenv').config();

const pool = require('./db');

async function atualizarTabela() {

    try {

        await pool.query(`
            ALTER TABLE mensagem
            ADD COLUMN IF NOT EXISTS nome_remetente VARCHAR(150),
            ADD COLUMN IF NOT EXISTS email_remetente VARCHAR(254);
        `);

        console.log('Tabela mensagem atualizada com sucesso!');

    } catch (erro) {

        console.error('Erro ao atualizar tabela:', erro);

        process.exitCode = 1;

    } finally {

        await pool.end();
    }
}

atualizarTabela();