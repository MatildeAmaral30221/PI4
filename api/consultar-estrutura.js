require('dotenv').config();

const pool = require('./db');

async function main() {
    const resultado = await pool.query(`
        SELECT
            table_name,
            column_name,
            data_type,
            is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position
    `);

    console.table(resultado.rows);

    await pool.end();
}

main().catch(async erro => {
    console.error('Erro:', erro.message);
    await pool.end();
});