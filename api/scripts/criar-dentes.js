// Preenche a tabela "dente" com os 32 dentes permanentes (notação FDI).
// Quadrantes: 1 = superior direito, 2 = superior esquerdo,
//             3 = inferior esquerdo, 4 = inferior direito.
// Pode ser corrido mais do que uma vez: os dentes que já existem são ignorados.
require('dotenv').config();
const pool = require('../db');

async function main() {
  let inseridos = 0;

  for (let quadrante = 1; quadrante <= 4; quadrante++) {
    for (let dente = 1; dente <= 8; dente++) {
      const numero = `${quadrante}${dente}`;
      const resultado = await pool.query(
        'INSERT INTO dente (numero_dente) VALUES ($1) ON CONFLICT (numero_dente) DO NOTHING',
        [numero]
      );
      inseridos += resultado.rowCount;
    }
  }

  console.log(`Dentes inseridos: ${inseridos} (já existiam: ${32 - inseridos})`);
  await pool.end();
}

main().catch(erro => {
  console.error('Erro:', erro.message);
  process.exit(1);
});
