require('dotenv').config();

const pool = require('./db');

async function main() {
    const resultado = await pool.query(`
        SELECT
            c.relname AS tabela,
            a.attname AS coluna,
            pg_get_serial_sequence(
                quote_ident(n.nspname) || '.' || quote_ident(c.relname),
                a.attname
            ) AS sequencia
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_attribute a ON a.attrelid = c.oid
        WHERE n.nspname = 'public'
          AND c.relname IN ('utilizador', 'cliente')
          AND a.attname IN ('id_utilizador', 'id_cliente')
    `);

    console.table(resultado.rows);

    const triggers = await pool.query(`
        SELECT
            event_object_table AS tabela,
            trigger_name,
            action_statement
        FROM information_schema.triggers
        WHERE event_object_schema = 'public'
          AND event_object_table IN ('utilizador', 'cliente')
    `);

    console.log('\n--- TRIGGERS ---');
    console.table(triggers.rows);

    await pool.end();
}

main().catch(async erro => {
    console.error(erro);
    await pool.end();
});