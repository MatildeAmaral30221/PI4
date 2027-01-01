
require('dotenv').config();

const pool = require('./db');

async function consultarRelacoes() {
    try {
        for (const tabela of [
            'trabalho_material',
            'etapa',
            'tipo_etapa'
        ]) {
            console.log('\nTABELA:', tabela);

            const resultado = await pool.query(`
                SELECT column_name, data_type, is_nullable
                FROM information_schema.columns
                WHERE table_schema = 'public'
                AND table_name = $1
                ORDER BY ordinal_position
            `, [tabela]);

            console.table(resultado.rows);
        }

    } catch (erro) {
        console.error('Erro:', erro.message);

    } finally {
        await pool.end();
    }
}

consultarRelacoes();
