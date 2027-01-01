
require('dotenv').config();

const pool = require('./db');

const servicos = [
    'Coroa em zircónia',
    'Prótese híbrida',
    'Goteira de branqueamento',
    'Goteira de contenção',
    'Goteira de bruxismo',
    'Goteira desportiva',
    'Aparelho ortodôntico',
    'Prótese total em zircónia',
    'Prótese acrílica',
    'Prótese esquelética',
    'Coroa em dissilicato',
    'Coroa em cerâmica feldspática'
];

async function adicionarServicos() {
    const ligacao = await pool.connect();

    try {
        await ligacao.query('BEGIN');

        for (const nome of servicos) {

            const existente = await ligacao.query(
                `SELECT id_tipo_trabalho
                 FROM tipo_trabalho
                 WHERE LOWER(nome) = LOWER($1::text)`,
                [nome]
            );

            if (existente.rows.length > 0) {
                console.log('Já existia:', nome);
                continue;
            }

            await ligacao.query(
                `INSERT INTO tipo_trabalho
                    (nome, descricao, ativo)
                 VALUES ($1, NULL, true)`,
                [nome]
            );

            console.log('Adicionado:', nome);
        }

        await ligacao.query('COMMIT');

        console.log('\nServiços processados com sucesso!');

        const consulta = await ligacao.query(
            `SELECT id_tipo_trabalho, nome, ativo
             FROM tipo_trabalho
             ORDER BY id_tipo_trabalho`
        );

        console.table(consulta.rows);

    } catch (erro) {
        await ligacao.query('ROLLBACK');
        console.error('Erro:', erro.message);

    } finally {
        ligacao.release();
        await pool.end();
    }
}

adicionarServicos();
