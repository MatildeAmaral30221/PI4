const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { obterTrabalhoAcessivel } = require('../utils/acessoTrabalho');
const { ESTADO_TRABALHO, ESTADO_ETAPA, ACAO_FECHO } = require('../config/estados');
const {
  ACAO, TIPO_NOTIFICACAO, registarHistorico, notificar, utilizadorDoCliente, utilizadorDoColaborador
} = require('../utils/registos');

// mergeParams: permite ler o :idTrabalho definido no server.js
const router = express.Router({ mergeParams: true });

router.use(verificarToken);

// Só utilizadores com registo de colaborador podem executar etapas
// (o administrador também, se tiver registo na tabela colaborador)
function exigirColaborador(req, res, next) {
  if (!req.utilizador.id_colaborador) {
    return res.status(403).json({ erro: 'Só colaboradores podem executar etapas' });
  }
  next();
}

// Erro de regra de negócio: devolvido ao utilizador com o código indicado
class ErroRegra extends Error {
  constructor(codigo, mensagem) { super(mensagem); this.codigo = codigo; }
}

// Colaborador a quem o trabalho foi encaminhado na última etapa concluída
async function colaboradorDestinoAtual(ligacao, idTrabalho) {
  const { rows } = await ligacao.query(
    `SELECT id_colaborador_destino
       FROM etapa
      WHERE id_trabalho = $1 AND acao_fecho = $2
      ORDER BY data_conclusao DESC NULLS LAST
      LIMIT 1`,
    [idTrabalho, ACAO_FECHO.ENCAMINHAR]
  );
  return rows[0] ? rows[0].id_colaborador_destino : null;
}

// POST /trabalhos/:idTrabalho/etapas/assumir — assumir o trabalho e iniciar uma etapa
//   Body: { "id_tipo_etapa": 1, "observacoes": "opcional" }
//   Pode assumir:
//     - qualquer colaborador, se o trabalho estiver "disponivel" ou em "standby"
//     - só o colaborador de destino (ou o administrador), se estiver "encaminhado"
//   Regista automaticamente a data e hora de início e o colaborador responsável
router.post('/assumir', exigirColaborador, async (req, res) => {
  const { id_tipo_etapa, observacoes } = req.body;
  if (!id_tipo_etapa) return res.status(400).json({ erro: 'Indique a etapa a executar (id_tipo_etapa)' });

  const u = req.utilizador;
  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    // FOR UPDATE: impede que dois colaboradores assumam o mesmo trabalho ao mesmo tempo
    const trabalho = await obterTrabalhoAcessivel(u, req.params.idTrabalho, ligacao, true);
    if (!trabalho) throw new ErroRegra(404, 'Trabalho não encontrado');

    const estadosPermitidos = [ESTADO_TRABALHO.DISPONIVEL, ESTADO_TRABALHO.STANDBY, ESTADO_TRABALHO.ENCAMINHADO];
    if (!estadosPermitidos.includes(trabalho.estado_trabalho)) {
      throw new ErroRegra(409, `Não é possível assumir este trabalho (estado atual: ${trabalho.estado_trabalho})`);
    }

    if (trabalho.estado_trabalho === ESTADO_TRABALHO.ENCAMINHADO && u.perfil !== 'administrador') {
      const destino = await colaboradorDestinoAtual(ligacao, trabalho.id_trabalho);
      if (destino && destino !== u.id_colaborador) {
        throw new ErroRegra(403, 'Este trabalho foi encaminhado para outro colaborador');
      }
    }

    const tipo = await ligacao.query(
      'SELECT id_tipo_etapa, nome_etapa FROM tipo_etapa WHERE id_tipo_etapa = $1 AND ativo = true',
      [id_tipo_etapa]
    );
    if (!tipo.rows.length) throw new ErroRegra(400, 'Tipo de etapa inválido ou inativo');

    const etapa = await ligacao.query(
      `INSERT INTO etapa (id_trabalho, id_tipo_etapa, id_colaborador_responsavel,
                          data_inicio, estado_etapa, observacoes)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4, $5)
       RETURNING *`,
      [trabalho.id_trabalho, id_tipo_etapa, u.id_colaborador, ESTADO_ETAPA.EM_CURSO, observacoes || null]
    );

    await ligacao.query(
      'UPDATE trabalho SET estado_trabalho = $1 WHERE id_trabalho = $2',
      [ESTADO_TRABALHO.EM_EXECUCAO, trabalho.id_trabalho]
    );

    await registarHistorico(ligacao, {
      idTrabalho: trabalho.id_trabalho,
      idUtilizador: u.id_utilizador,
      acao: ACAO.ETAPA_INICIADA,
      descricao: `Etapa: ${tipo.rows[0].nome_etapa}`,
      estadoAnterior: trabalho.estado_trabalho,
      estadoNovo: ESTADO_TRABALHO.EM_EXECUCAO
    });

    await ligacao.query('COMMIT');
    res.status(201).json({ mensagem: 'Trabalho assumido', etapa: etapa.rows[0] });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro instanceof ErroRegra) return res.status(erro.codigo).json({ erro: erro.message });
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// POST /trabalhos/:idTrabalho/etapas/terminar — terminar a etapa em curso
//   Body:
//     { "acao": "encaminhar", "id_colaborador_destino": 2, "observacoes": "..." }
//     { "acao": "finalizar", "observacoes": "..." }
//     { "acao": "standby", "justificacao": "À espera do material do cliente" }
//   Só o colaborador responsável pela etapa (ou o administrador) pode terminá-la
//   Regista automaticamente a data e hora de conclusão
router.post('/terminar', exigirColaborador, async (req, res) => {
  const { acao, id_colaborador_destino, justificacao, observacoes } = req.body;
  const u = req.utilizador;

  if (!Object.values(ACAO_FECHO).includes(acao)) {
    return res.status(400).json({ erro: `Indique a ação: ${Object.values(ACAO_FECHO).join(', ')}` });
  }
  if (acao === ACAO_FECHO.ENCAMINHAR && !id_colaborador_destino) {
    return res.status(400).json({ erro: 'Indique o colaborador para quem encaminhar (id_colaborador_destino)' });
  }
  if (acao === ACAO_FECHO.STANDBY && !justificacao) {
    return res.status(400).json({ erro: 'Para colocar em standby é obrigatório indicar a justificação' });
  }

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    const trabalho = await obterTrabalhoAcessivel(u, req.params.idTrabalho, ligacao, true);
    if (!trabalho) throw new ErroRegra(404, 'Trabalho não encontrado');

    const { rows } = await ligacao.query(
      `SELECT * FROM etapa
        WHERE id_trabalho = $1 AND estado_etapa = $2
        ORDER BY data_inicio DESC
        LIMIT 1
        FOR UPDATE`,
      [trabalho.id_trabalho, ESTADO_ETAPA.EM_CURSO]
    );
    const etapa = rows[0];
    if (!etapa) throw new ErroRegra(409, 'Este trabalho não tem nenhuma etapa em curso');

    if (etapa.id_colaborador_responsavel !== u.id_colaborador && u.perfil !== 'administrador') {
      throw new ErroRegra(403, 'Só o colaborador responsável pode terminar esta etapa');
    }

    if (acao === ACAO_FECHO.ENCAMINHAR) {
      const destino = await ligacao.query(
        'SELECT 1 FROM colaborador WHERE id_colaborador = $1 AND ativo = true',
        [id_colaborador_destino]
      );
      if (!destino.rows.length) throw new ErroRegra(400, 'O colaborador de destino não existe ou está inativo');
    }

    const etapaAtualizada = await ligacao.query(
      `UPDATE etapa
          SET estado_etapa = $1,
              data_conclusao = CURRENT_TIMESTAMP,
              acao_fecho = $2,
              id_colaborador_destino = $3,
              justificacao_standby = $4,
              observacoes = COALESCE($5, observacoes)
        WHERE id_etapa = $6
        RETURNING *`,
      [
        ESTADO_ETAPA.CONCLUIDA,
        acao,
        acao === ACAO_FECHO.ENCAMINHAR ? id_colaborador_destino : null,
        acao === ACAO_FECHO.STANDBY ? justificacao : null,
        observacoes || null,
        etapa.id_etapa
      ]
    );

    const novoEstado = {
      [ACAO_FECHO.ENCAMINHAR]: ESTADO_TRABALHO.ENCAMINHADO,
      [ACAO_FECHO.FINALIZAR]: ESTADO_TRABALHO.FINALIZADO,
      [ACAO_FECHO.STANDBY]: ESTADO_TRABALHO.STANDBY
    }[acao];

    await ligacao.query(
      `UPDATE trabalho
          SET estado_trabalho = $1,
              data_finalizacao = CASE WHEN $1::varchar = $2::varchar THEN CURRENT_TIMESTAMP ELSE data_finalizacao END
        WHERE id_trabalho = $3`,
      [novoEstado, ESTADO_TRABALHO.FINALIZADO, trabalho.id_trabalho]
    );

    // Histórico
    const acaoHistorico = {
      [ACAO_FECHO.ENCAMINHAR]: ACAO.ENCAMINHADO,
      [ACAO_FECHO.FINALIZAR]: ACAO.FINALIZADO,
      [ACAO_FECHO.STANDBY]: ACAO.STANDBY
    }[acao];
    await registarHistorico(ligacao, {
      idTrabalho: trabalho.id_trabalho,
      idUtilizador: u.id_utilizador,
      acao: acaoHistorico,
      descricao: acao === ACAO_FECHO.STANDBY ? `Justificação: ${justificacao}`
        : acao === ACAO_FECHO.ENCAMINHAR ? `Encaminhado para o colaborador ${id_colaborador_destino}`
        : null,
      estadoAnterior: ESTADO_TRABALHO.EM_EXECUCAO,
      estadoNovo: novoEstado
    });

    // Notificações
    if (acao === ACAO_FECHO.ENCAMINHAR) {
      await notificar(ligacao, {
        idUtilizador: await utilizadorDoColaborador(ligacao, id_colaborador_destino),
        idTrabalho: trabalho.id_trabalho,
        tipo: TIPO_NOTIFICACAO.TRABALHO_ENCAMINHADO,
        mensagem: `O trabalho n.º ${trabalho.id_trabalho} foi-lhe encaminhado.`
      });
    } else if (acao === ACAO_FECHO.FINALIZAR) {
      await notificar(ligacao, {
        idUtilizador: await utilizadorDoCliente(ligacao, trabalho.id_trabalho),
        idTrabalho: trabalho.id_trabalho,
        tipo: TIPO_NOTIFICACAO.TRABALHO_FINALIZADO,
        mensagem: `O trabalho n.º ${trabalho.id_trabalho} foi concluído.`
      });
    } else if (acao === ACAO_FECHO.STANDBY) {
      // A justificação pode ser interna, por isso o cliente recebe só um aviso genérico
      await notificar(ligacao, {
        idUtilizador: await utilizadorDoCliente(ligacao, trabalho.id_trabalho),
        idTrabalho: trabalho.id_trabalho,
        tipo: TIPO_NOTIFICACAO.TRABALHO_STANDBY,
        mensagem: `O trabalho n.º ${trabalho.id_trabalho} está temporariamente em espera.`
      });
    }

    await ligacao.query('COMMIT');
    res.json({
      mensagem: `Etapa terminada; trabalho ${novoEstado}`,
      etapa: etapaAtualizada.rows[0]
    });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro instanceof ErroRegra) return res.status(erro.codigo).json({ erro: erro.message });
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

module.exports = router;
