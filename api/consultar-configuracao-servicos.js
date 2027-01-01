
require('dotenv').config();

const pool = require('./db');

async function consultar() {
    try {
        const resultado = await pool.query(`
            SELECT
                t.id_tipo_trabalho,
                t.nome AS servico,
                te.id_tipo_etapa,
                te.nome_etapa,
                tte.ordem
            FROM tipo_trabalho t
            LEFT JOIN tipo_trabalho_etapa tte
                ON t.id_tipo_trabalho = tte.id_tipo_trabalho
            LEFT JOIN tipo_etapa te
                ON tte.id_tipo_etapa = te.id_tipo_etapa
            WHERE t.id_tipo_trabalho <> 1
            ORDER BY t.id_tipo_trabalho, tte.ordem
        `);

        console.table(resultado.rows);

        console.log(
            'Associações configuradas:',
            resultado.rows.filter(r => r.id_tipo_etapa !== null).length
        );

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultar();
