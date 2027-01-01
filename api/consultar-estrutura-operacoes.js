
require('dotenv').config();

const pool = require('./db');

async function consultar() {
    try {
        console.log('\nCOLUNAS DA TABELA:');

        const colunas = await pool.query(`
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = 'tipo_trabalho_etapa'
            ORDER BY ordinal_position
        `);

        console.table(colunas.rows);

        console.log('\nRESTRIÇÕES DA TABELA:');

        const restricoes = await pool.query(`
            SELECT constraint_name, constraint_type
            FROM information_schema.table_constraints
            WHERE table_name = 'tipo_trabalho_etapa'
        `);

        console.table(restricoes.rows);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultar();
