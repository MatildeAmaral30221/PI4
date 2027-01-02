require('dotenv').config();

const pool = require('./db');

async function alterarEmail() {

    try {

        const { rows } = await pool.query(
            `UPDATE utilizador
                SET email = $1
              WHERE LOWER(email) = LOWER($2)
                AND perfil = 'colaborador'
                AND ativo = true
              RETURNING id_utilizador, nome, email, perfil`,
            [
                'testelcdpi4+colaborador@gmail.com',
                'colaborador@lcd.pt'
            ]
        );

        if (rows.length === 0) {

            console.log('Conta de colaborador não encontrada.');

        } else {

            console.log('Email atualizado com sucesso!');
            console.table(rows);

        }

    } catch (erro) {

        console.error('Erro:', erro.message);

    } finally {

        await pool.end();

    }

}

alterarEmail();