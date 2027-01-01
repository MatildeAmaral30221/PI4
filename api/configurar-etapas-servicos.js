
require('dotenv').config();

const pool = require('./db');

const etapasGerais = [
    { nome: 'Receção e planeamento', ordem: 1 },
    { nome: 'Seleção de materiais', ordem: 2 },
    { nome: 'Produção em laboratório', ordem: 3 },
    { nome: 'Controlo de qualidade', ordem: 4 },
    { nome: 'Conclusão e entrega', ordem: 5 }
];

async function configurar() {
    const ligacao = await pool.connect();

    try {
        await ligacao.query('BEGIN');

        const servicos = await ligacao.query(`
            SELECT id_tipo_trabalho, nome
            FROM tipo_trabalho
            WHERE ativo = true
              AND id_tipo_trabalho <> 1
            ORDER BY id_tipo_trabalho
        `);

        for (const servico of servicos.rows) {
            for (const etapa of etapasGerais) {

                const tipoEtapa = await ligacao.query(
                    `SELECT id_tipo_etapa
                     FROM tipo_etapa
                     WHERE nome_etapa = $1
                       AND ativo = true`,
                    [etapa.nome]
                );

                if (!tipoEtapa.rows.length) {
                    throw new Error(
                        `Etapa não encontrada: ${etapa.nome}`
                    );
                }

                await ligacao.query(
                    `INSERT INTO tipo_trabalho_etapa
                        (id_tipo_trabalho, id_tipo_etapa, ordem)
                     VALUES ($1::integer, $2::integer, $3::integer)
                     ON CONFLICT DO NOTHING`,
                    [
                        servico.id_tipo_trabalho,
                        tipoEtapa.rows[0].id_tipo_etapa,
                        etapa.ordem
                    ]
                );
            }

            console.log('Configurado:', servico.nome);
        }

        await ligacao.query('COMMIT');

        console.log('\nConfiguração das etapas gerais concluída!');

    } catch (erro) {
        await ligacao.query('ROLLBACK');
        console.error('Erro:', erro.message);

    } finally {
        ligacao.release();
        await pool.end();
    }
}

configurar();
