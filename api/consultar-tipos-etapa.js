
require('dotenv').config();

const pool = require('./db');

async function consultarEtapas() {
    try {
        const resultado = await pool.query(`
            SELECT *
            FROM tipo_etapa
            ORDER BY ordem_predefinida NULLS LAST, nome_etapa
        `);

        console.table(resultado.rows);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultarEtapas();
