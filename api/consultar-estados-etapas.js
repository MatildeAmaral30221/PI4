
require('dotenv').config();

const pool = require('./db');

async function consultarEstados() {
    try {
        const resultado = await pool.query(`
            SELECT
                id_etapa,
                estado_etapa,
                COUNT(*) AS total
            FROM etapa
            GROUP BY id_etapa, estado_etapa
            ORDER BY id_etapa
        `);

        console.log('\nESTADOS DAS ETAPAS EXISTENTES:');
        console.table(resultado.rows);

        const restricoes = await pool.query(`
            SELECT
                conname AS nome,
                pg_get_constraintdef(oid) AS definicao
            FROM pg_constraint
            WHERE conrelid = 'etapa'::regclass
        `);

        console.log('\nRESTRIÇÕES:');
        console.table(restricoes.rows);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultarEstados();
