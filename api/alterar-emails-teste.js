require('dotenv').config();

const pool = require('./db');

async function main() {
    const ligacao = await pool.connect();

    try {
        await ligacao.query('BEGIN');

        const contas = [
            { id: 3, perfil: 'cliente', email: 'cliente@lcd.pt' },
            { id: 4, perfil: 'colaborador', email: 'colaborador@lcd.pt' },
            { id: 7, perfil: 'administrador', email: 'admin@lcd.pt' }
        ];

        for (const conta of contas) {
            const resultado = await ligacao.query(
                `UPDATE utilizador
                 SET email = $1
                 WHERE id_utilizador = $2
                   AND perfil = $3
                 RETURNING id_utilizador, nome, email, perfil`,
                [conta.email, conta.id, conta.perfil]
            );

            if (resultado.rowCount !== 1) {
                throw new Error(
                    `Não foi possível atualizar a conta ${conta.id}`
                );
            }
        }

        await ligacao.query('COMMIT');

        console.log('Emails atualizados com sucesso!');

        const resultado = await ligacao.query(`
            SELECT id_utilizador, nome, email, perfil
            FROM utilizador
            WHERE id_utilizador IN (3, 4, 7)
            ORDER BY id_utilizador
        `);

        console.table(resultado.rows);

    } catch (erro) {
        await ligacao.query('ROLLBACK');
        throw erro;
    } finally {
        ligacao.release();
        await pool.end();
    }
}

main().catch(erro => {
    console.error('Erro:', erro.message);
    process.exitCode = 1;
});