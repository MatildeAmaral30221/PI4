
require('dotenv').config();

const pool = require('./db');

async function consultarServicos() {
    try {
        const resultado = await pool.query(`
            SELECT id_tipo_trabalho, nome, descricao, ativo
            FROM tipo_trabalho
            ORDER BY nome
        `);

        console.table(resultado.rows);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultarServicos();
