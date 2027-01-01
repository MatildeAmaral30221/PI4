require('dotenv').config();

const bcrypt = require('bcryptjs');
const pool = require('./db');
const readline = require('node:readline/promises');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const contas = [
    { email: 'cliente@lcd.pt', perfil: 'cliente' },
    { email: 'colaborador@lcd.pt', perfil: 'colaborador' },
    { email: 'admin@lcd.pt', perfil: 'administrador' }
];

async function main() {
    try {
        for (const conta of contas) {
            console.log(`\nConta: ${conta.perfil}`);

            const password = await rl.question(
                'Introduz uma palavra-passe temporária (mínimo 8 caracteres): '
            );

            if (password.length < 8) {
                throw new Error('A palavra-passe deve ter pelo menos 8 caracteres.');
            }

            const hash = await bcrypt.hash(password, 10);

            const resultado = await pool.query(
                `UPDATE utilizador
                 SET password_hash = $1
                 WHERE email = $2 AND perfil = $3`,
                [hash, conta.email, conta.perfil]
            );

            if (resultado.rowCount !== 1) {
                throw new Error(`Não foi possível atualizar ${conta.perfil}.`);
            }

            console.log(`Palavra-passe definida para ${conta.perfil}.`);
        }

        console.log('\nAs três contas estão configuradas!');
    } finally {
        rl.close();
        await pool.end();
    }
}

main().catch(erro => {
    console.error('\nErro:', erro.message);
    process.exitCode = 1;
});