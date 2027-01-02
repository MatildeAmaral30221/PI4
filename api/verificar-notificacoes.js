require('dotenv').config();

const pool = require('./db');

async function verificarNotificacoes() {

    try {

        const colunas = await pool.query(`
            SELECT
                column_name,
                data_type,
                is_nullable
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'notificacao'
            ORDER BY ordinal_position;
        `);

        console.log('\nCOLUNAS DA TABELA:');
        console.table(colunas.rows);

        const restricoes = await pool.query(`
            SELECT
                conname AS nome,
                pg_get_constraintdef(oid) AS definicao
            FROM pg_constraint
            WHERE conrelid = 'public.notificacao'::regclass;
        `);

        console.log('\nRESTRIÇÕES DA TABELA:');
        console.table(restricoes.rows);

    } catch (erro) {

        console.error('Erro:', erro.message);

    } finally {

        await pool.end();
    }
}

verificarNotificacoes();