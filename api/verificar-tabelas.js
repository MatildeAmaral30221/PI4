
require('dotenv').config();

const pool = require('./db');

async function verificarEstrutura() {
    try {
        const resultado = await pool.query(`
            SELECT
                table_name,
                column_name,
                data_type,
                is_nullable
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name IN ('cliente', 'utilizador')
            ORDER BY table_name, ordinal_position;
        `);

        console.table(resultado.rows);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

verificarEstrutura();
