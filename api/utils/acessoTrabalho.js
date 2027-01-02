const pool = require('../db');
const { ESTADO_TRABALHO } = require('../config/estados');

// Devolve o trabalho (id, estado e cliente) se o utilizador tiver acesso a ele,
// ou null se não existir ou não tiver acesso.
//   Cliente: só os trabalhos dos seus pedidos
//   Colaborador sem permissão de rececionista: não vê trabalhos pendentes
//   Administrador e rececionista: todos
// "ligacao" permite usar esta função dentro de uma transação.
async function obterTrabalhoAcessivel(utilizador, idTrabalho, ligacao = pool, bloquear = false) {
  const { rows } = await ligacao.query(
    `SELECT t.id_trabalho, t.estado_trabalho, t.natureza, t.id_tipo_trabalho, e.id_cliente
       FROM trabalho t
       JOIN encomenda e ON e.id_encomenda = t.id_encomenda
      WHERE t.id_trabalho = $1
      ${bloquear ? 'FOR UPDATE OF t' : ''}`,
    [idTrabalho]
  );
  const trabalho = rows[0];
  if (!trabalho) return null;

  if (utilizador.perfil === 'cliente') {
    return Number(trabalho.id_cliente) === Number(utilizador.id_cliente)
    ? trabalho
    : null;
  }
  const podeVerPendentes = utilizador.perfil === 'administrador' || utilizador.rececionista === true;
  if (!podeVerPendentes && trabalho.estado_trabalho === ESTADO_TRABALHO.PENDENTE) return null;

  return trabalho;
}

module.exports = { obterTrabalhoAcessivel };
