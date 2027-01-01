const pool = require('../db');

// O administrador tem "as mesmas funcionalidades dos colaboradores" (enunciado):
// assumir etapas, escrever notas, etc. Na base de dados isso exige um registo
// na tabela "colaborador". Esta função devolve o id_colaborador do administrador
// e, se ainda não existir, cria-o (só da primeira vez).
async function idColaboradorDoAdmin(utilizador, ligacao = pool) {
  if (utilizador.id_colaborador) return utilizador.id_colaborador;
  if (utilizador.perfil !== 'administrador') return null;

  const existente = await ligacao.query(
    'SELECT id_colaborador FROM colaborador WHERE id_utilizador = $1',
    [utilizador.id_utilizador]
  );
  if (existente.rows[0]) return existente.rows[0].id_colaborador;

  const novo = await ligacao.query(
    `INSERT INTO colaborador (id_utilizador, funcao, permissao_recepcionista, ativo)
     VALUES ($1, 'Administração', true, true)
     RETURNING id_colaborador`,
    [utilizador.id_utilizador]
  );
  return novo.rows[0].id_colaborador;
}

module.exports = { idColaboradorDoAdmin };
