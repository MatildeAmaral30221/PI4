// Valores possíveis dos estados guardados na base de dados.
// A base não tem restrições CHECK para estes campos, por isso
// é a API que garante que só se usam estes valores.

const ESTADO_ENCOMENDA = {
  PENDENTE: 'pendente',     // criada pelo cliente, à espera de aceitação
  ACEITE: 'aceite',         // aceite pelo laboratório
  RECUSADA: 'recusada'
};

const ESTADO_TRABALHO = {
  PENDENTE: 'pendente',         // criado, ainda não aceite
  DISPONIVEL: 'disponivel',     // aceite, à espera que um colaborador o assuma
  ENCAMINHADO: 'encaminhado',   // à espera do colaborador a quem foi encaminhado
  EM_EXECUCAO: 'em_execucao',   // há uma etapa em curso
  STANDBY: 'standby',           // parado, com justificação
  FINALIZADO: 'finalizado'
};

const ESTADO_ETAPA = {
  EM_CURSO: 'em_curso',
  CONCLUIDA: 'concluida'
};

// O que o colaborador escolhe quando termina uma etapa
const ACAO_FECHO = {
  ENCAMINHAR: 'encaminhar',
  FINALIZAR: 'finalizar',
  STANDBY: 'standby'
};

// Quem pode ver uma nota, fotografia ou ficheiro
const VISIBILIDADE = {
  INTERNA: 'interna',   // só o laboratório
  CLIENTE: 'cliente'    // também o cliente
};

// Nº de dias antes da data limite a partir do qual o prazo é "próximo"
const DIAS_PRAZO_PROXIMO = 3;

module.exports = { ESTADO_ENCOMENDA, ESTADO_TRABALHO, ESTADO_ETAPA, ACAO_FECHO, VISIBILIDADE, DIAS_PRAZO_PROXIMO };
