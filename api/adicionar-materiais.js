
require('dotenv').config();

const pool = require('./db');

async function adicionarMateriais() {
    const materiais = [
        'Gesso',
        'Cera',
        'Dissilicato',
        'Cerâmica feldspática',
        'Resina acrílica'
    ];

    try {
        for (const nome of materiais) {
            const resultado = await pool.query(
                `INSERT INTO material (nome, ativo)
                    SELECT $1::text, true
                    WHERE NOT EXISTS (
                        SELECT 1 FROM material
                        WHERE LOWER(nome::text) = LOWER($1::text)
                    )
                    RETURNING id_material, nome, ativo`,
                [nome]
            );

            if (resultado.rows.length > 0) {
                console.log('Adicionado:', resultado.rows[0].nome);
            } else {
                console.log('Já existia:', nome);
            }
        }

        console.log('\nMateriais processados com sucesso!');

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

adicionarMateriais();
