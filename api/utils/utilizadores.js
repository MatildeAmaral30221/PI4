const bcrypt = require('bcryptjs');

const TAMANHO_MIN_PASSWORD = 8;

// Valida os dados de uma conta nova. Devolve uma lista de erros (vazia se estiver tudo bem).
function validarConta({ nome, email, password }) {
  const erros = [];
  if (!nome) erros.push('Indique o nome');
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) erros.push('Indique um email válido');
  if (!password || password.length < TAMANHO_MIN_PASSWORD) {
    erros.push(`A palavra-passe tem de ter pelo menos ${TAMANHO_MIN_PASSWORD} caracteres`);
  }
  return erros;
}

// Cria um utilizador (dentro de uma transação já aberta em "ligacao")
async function criarUtilizador(ligacao, { nome, email, password, perfil }) {
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await ligacao.query(
    `INSERT INTO utilizador (nome, email, password_hash, perfil, ativo)
     VALUES ($1, LOWER($2), $3, $4, true)
     RETURNING id_utilizador, nome, email, perfil, ativo`,
    [nome, email, hash, perfil]
  );
  return rows[0];
}

module.exports = { validarConta, criarUtilizador, TAMANHO_MIN_PASSWORD };
