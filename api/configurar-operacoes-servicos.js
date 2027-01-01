
require('dotenv').config();

const pool = require('./db');

// Operações transcritas do documento da cliente
const servicos = {
    'Coroa em zircónia': [
        'Gesso',
        'Impressão 3D',
        'Articulação',
        'CAD/CAM',
        'Fresagem de prova',
        'Preparação de prova',
        'Embalamento e envio para prova',
        'Fresagem de zircónia',
        'Preparação e sinterização de zircónia',
        'Glaze',
        'Cimentação',
        'Faturação',
        'Embalamento e envio final'
    ],

    'Prótese híbrida': [
        'Gesso',
        'Cera e passividade',
        'Articulação',
        'Montagem de dentes',
        'Embalamento e envio para prova',
        'CAD/CAM',
        'Preparação da barra',
        'Acrilização',
        'Polimento',
        'Faturação',
        'Embalamento e envio final'
    ],

    'Goteira de branqueamento': [
        'Gesso',
        'Impressão 3D',
        'Confeção',
        'Polimento',
        'Embalamento e envio final'
    ],

    'Goteira de contenção': [
        'Gesso',
        'Impressão 3D',
        'Confeção',
        'Polimento',
        'Embalamento e envio final'
    ],

    'Goteira de bruxismo': [
        'Gesso',
        'Impressão 3D',
        'Articulação',
        'Confeção',
        'Acrilização',
        'Polimento',
        'Embalamento e envio final'
    ],

    'Goteira desportiva': [
        'Gesso',
        'Impressão 3D',
        'Confeção',
        'Polimento',
        'Embalamento e envio final'
    ],

    'Aparelho ortodôntico': [
        'Gesso',
        'Impressão 3D',
        'Arcos',
        'Polimento',
        'Embalamento e envio final'
    ],

    'Prótese total em zircónia': [
        'Gesso',
        'Cera e passividade',
        'Articulação',
        'CAD/CAM',
        'Montagem de dentes',
        'Fresagem de prova',
        'Preparação de prova',
        'Embalamento e envio para prova',
        'Fresagem de zircónia',
        'Preparação e sinterização de zircónia',
        'Glaze',
        'Cimentação',
        'Faturação',
        'Embalamento e envio final'
    ],

    'Prótese acrílica': [
        'Gesso',
        'Impressão 3D',
        'Cera',
        'Articulação',
        'Montagem de dentes',
        'Embalamento e envio para prova',
        'Acrilização',
        'Polimento',
        'Faturação',
        'Embalamento e envio final'
    ],

    'Prótese esquelética': [
        'Gesso',
        'Impressão 3D',
        'Cera',
        'Articulação',
        'Esqueleto',
        'Montagem de dentes',
        'Embalamento e envio para prova',
        'Acrilização',
        'Polimento',
        'Faturação',
        'Embalamento e envio final'
    ],

    'Coroa em dissilicato': [
        'Gesso',
        'Impressão 3D',
        'Articulação',
        'CAD/CAM',
        'Fresagem de prova',
        'Preparação de prova',
        'Embalamento e envio para prova',
        'Fresagem de dissilicato',
        'Preparação e cristalização',
        'Glaze',
        'Faturação',
        'Embalamento e envio final'
    ],

    'Coroa em cerâmica feldspática': [
        'Gesso',
        'Impressão 3D',
        'Articulação',
        'CAD/CAM',
        'Fresagem de prova',
        'Preparação de prova',
        'Embalamento e envio para prova',
        'Fresagem feldspática',
        'Preparação',
        'Glaze',
        'Faturação',
        'Embalamento e envio final'
    ]
};

const etapasGerais = [
    'Receção e planeamento',
    'Seleção de materiais'
];

async function configurar() {
    const ligacao = await pool.connect();

    try {
        await ligacao.query('BEGIN');

        for (const [nomeServico, operacoes] of Object.entries(servicos)) {

            const resultadoServico = await ligacao.query(
                `SELECT id_tipo_trabalho
                 FROM tipo_trabalho
                 WHERE nome = $1 AND ativo = true`,
                [nomeServico]
            );

            if (!resultadoServico.rows.length) {
                throw new Error(`Serviço não encontrado: ${nomeServico}`);
            }

            const idServico = resultadoServico.rows[0].id_tipo_trabalho;

            // Retirar as associações antigas deste serviço
            await ligacao.query(
                `DELETE FROM tipo_trabalho_etapa
                 WHERE id_tipo_trabalho = $1`,
                [idServico]
            );

            const sequencia = [
                ...etapasGerais,
                ...operacoes,
                'Controlo de qualidade',
                'Conclusão e entrega'
            ];

            for (let i = 0; i < sequencia.length; i++) {
                const nomeEtapa = sequencia[i];

                // Procurar ou criar a operação
                const resultadoEtapa = await ligacao.query(
                    `INSERT INTO tipo_etapa
                        (nome_etapa, descricao, ordem_predefinida, ativo)
                     VALUES ($1, NULL, 1, true)
                     ON CONFLICT (nome_etapa)
                     DO UPDATE SET ativo = true
                     RETURNING id_tipo_etapa`,
                    [nomeEtapa]
                );

                const idEtapa = resultadoEtapa.rows[0].id_tipo_etapa;

                // Associar a operação ao serviço
                await ligacao.query(
                    `INSERT INTO tipo_trabalho_etapa
                        (id_tipo_trabalho, id_tipo_etapa, ordem)
                     VALUES ($1, $2, $3)`,
                    [idServico, idEtapa, i + 1]
                );
            }

            console.log('Configurado:', nomeServico);
        }

        await ligacao.query('COMMIT');

        console.log('\nTodas as operações foram configuradas com sucesso!');

    } catch (erro) {
        await ligacao.query('ROLLBACK');
        console.error('\nErro:', erro.message);

    } finally {
        ligacao.release();
        await pool.end();
    }
}

configurar();
