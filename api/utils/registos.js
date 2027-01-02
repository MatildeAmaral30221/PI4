// Funções para registar o histórico de um trabalho e criar notificações.
// Recebem "ligacao" para poderem ser usadas dentro da mesma transação
// da ação principal: se a ação falhar, o registo também não fica gravado.

// Ações possíveis no histórico (iguais às da restrição CHECK da tabela)
const ACAO = {
  CRIADO: 'criado',
  ACEITE: 'aceite',
  DATA_LIMITE_ALTERADA: 'data_limite_alterada',
  ETAPA_INICIADA: 'etapa_iniciada',
  ENCAMINHADO: 'encaminhado',
  STANDBY: 'standby',
  FINALIZADO: 'finalizado',
  NOTA_CRIADA: 'nota_criada'
};

// Tipos de notificação (iguais aos da restrição CHECK da tabela)
const TIPO_NOTIFICACAO = {
  NOTA_CLIENTE: 'nota_cliente',
  TRABALHO_ACEITE: 'trabalho_aceite',
  TRABALHO_FINALIZADO: 'trabalho_finalizado',
  TRABALHO_STANDBY: 'trabalho_standby',
  TRABALHO_ENCAMINHADO: 'trabalho_encaminhado',
  DATA_LIMITE_ALTERADA: 'data_limite_alterada',
  MENSAGEM_RESPONDIDA: 'mensagem_respondida',
  OUTRO: 'outro'
};

async function registarHistorico(ligacao, { idTrabalho, idUtilizador, acao, descricao, estadoAnterior, estadoNovo }) {
  await ligacao.query(
    `INSERT INTO historico (id_trabalho, id_utilizador, acao, descricao, estado_anterior, estado_novo)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [idTrabalho, idUtilizador || null, acao, descricao || null, estadoAnterior || null, estadoNovo || null]
  );
}

async function notificar(ligacao, {
  idUtilizador,
  idTrabalho,
  idMensagem,
  tipo,
  mensagem
}) {

  if (!idUtilizador) return;

  await ligacao.query(
    `INSERT INTO notificacao
      (id_utilizador, id_trabalho, id_mensagem, tipo, mensagem)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      idUtilizador,
      idTrabalho || null,
      idMensagem || null,
      tipo,
      mensagem
    ]
  );
}

// Conta de utilizador do cliente que pediu o trabalho
async function utilizadorDoCliente(ligacao, idTrabalho) {
  const { rows } = await ligacao.query(
    `SELECT c.id_utilizador
       FROM trabalho t
       JOIN encomenda e ON e.id_encomenda = t.id_encomenda
       JOIN cliente c ON c.id_cliente = e.id_cliente
      WHERE t.id_trabalho = $1`,
    [idTrabalho]
  );
  return rows[0] ? rows[0].id_utilizador : null;
}

// Conta de utilizador de um colaborador
async function utilizadorDoColaborador(ligacao, idColaborador) {
  const { rows } = await ligacao.query(
    'SELECT id_utilizador FROM colaborador WHERE id_colaborador = $1',
    [idColaborador]
  );
  return rows[0] ? rows[0].id_utilizador : null;
}

module.exports = {
  ACAO, TIPO_NOTIFICACAO,
  registarHistorico, notificar, utilizadorDoCliente, utilizadorDoColaborador
};
