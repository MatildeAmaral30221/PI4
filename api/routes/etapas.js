
const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { obterTrabalhoAcessivel } = require('../utils/acessoTrabalho');
const {
  ESTADO_TRABALHO,
  ESTADO_ETAPA,
  ACAO_FECHO
} = require('../config/estados');

const {
  ACAO,
  TIPO_NOTIFICACAO,
  registarHistorico,
  notificar,
  utilizadorDoCliente,
  utilizadorDoColaborador
} = require('../utils/registos');

const { idColaboradorDoAdmin } = require('../utils/colaboradorAdmin');
const router = express.Router({ mergeParams: true });

router.use(verificarToken);

// Só colaboradores podem executar etapas.
// INTEGRAÇÃO: o administrador também pode (enunciado: "terá as mesmas
// funcionalidades disponíveis aos colaboradores").
async function exigirColaborador(req, res, next) {
  try {
    if (!req.utilizador.id_colaborador && req.utilizador.perfil === 'administrador') {
      req.utilizador.id_colaborador = await idColaboradorDoAdmin(req.utilizador);
    }
  } catch (erro) {
    return res.status(500).json({ erro: erro.message });
  }
  if (!req.utilizador.id_colaborador) {
    return res.status(403).json({
      erro: 'Só colaboradores podem executar etapas'
    });
  }
  next();
}

// Erro de regra de negócio.
class ErroRegra extends Error {
  constructor(codigo, mensagem) {
    super(mensagem);
    this.codigo = codigo;
  }
}

// ======================================================
// OBTER OPERAÇÕES CONFIGURADAS PARA O SERVIÇO
// ======================================================

async function obterOperacoesServico(ligacao, idTipoTrabalho) {
  const { rows } = await ligacao.query(
    `SELECT
        tte.id_tipo_etapa,
        tte.ordem,
        te.nome_etapa,
        te.ativo
     FROM tipo_trabalho_etapa tte
     JOIN tipo_etapa te
       ON te.id_tipo_etapa = tte.id_tipo_etapa
     WHERE tte.id_tipo_trabalho = $1
     ORDER BY tte.ordem ASC`,
    [idTipoTrabalho]
  );

  if (!rows.length) {
    throw new ErroRegra(
      409,
      'Este serviço ainda não tem operações configuradas.'
    );
  }

  if (rows.some(op => !op.ativo)) {
    throw new ErroRegra(
      409,
      'Uma das operações deste serviço está inativa. Contacte o administrador.'
    );
  }

  return rows;
}

// ======================================================
// IDENTIFICAR A PRÓXIMA OPERAÇÃO
// ======================================================

async function obterProximaOperacao(
  ligacao,
  idTrabalho,
  idTipoTrabalho
) {
  const operacoes = await obterOperacoesServico(
    ligacao,
    idTipoTrabalho
  );

  // Uma operação em standby não é considerada concluída.
  const { rows } = await ligacao.query(
    `SELECT DISTINCT id_tipo_etapa
       FROM etapa
      WHERE id_trabalho = $1
        AND estado_etapa = $2
        AND acao_fecho IS DISTINCT FROM $3`,
    [
      idTrabalho,
      ESTADO_ETAPA.CONCLUIDA,
      ACAO_FECHO.STANDBY
    ]
  );

  const concluidas = new Set(
    rows.map(r => Number(r.id_tipo_etapa))
  );

  return {
    operacoes,
    proxima: operacoes.find(
      op => !concluidas.has(Number(op.id_tipo_etapa))
    ) || null
  };
}

// ======================================================
// COLABORADOR DE DESTINO ATUAL
// ======================================================

async function colaboradorDestinoAtual(ligacao, idTrabalho) {
  const { rows } = await ligacao.query(
    `SELECT id_colaborador_destino
       FROM etapa
      WHERE id_trabalho = $1
        AND acao_fecho = $2
      ORDER BY data_conclusao DESC NULLS LAST
      LIMIT 1`,
    [idTrabalho, ACAO_FECHO.ENCAMINHAR]
  );

  return rows[0]
    ? rows[0].id_colaborador_destino
    : null;
}

// ======================================================
// INTEGRAÇÃO: GET /trabalhos/:idTrabalho/etapas/proxima
//   Diz às páginas qual é a próxima operação obrigatória do trabalho
//   (para a janela "Assumir trabalho" mostrar só essa).
//   200 = { proxima: {id_tipo_etapa, nome_etapa, ordem} ou null, operacoes: [...] }
// ======================================================
router.get('/proxima', async (req, res) => {
  try {
    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });
    const { operacoes, proxima } = await obterProximaOperacao(
      pool, trabalho.id_trabalho, trabalho.id_tipo_trabalho
    );
    res.json({ proxima, operacoes });
  } catch (erro) {
    if (erro instanceof ErroRegra) return res.status(erro.codigo).json({ erro: erro.message });
    res.status(500).json({ erro: erro.message });
  }
});

// ======================================================
// ASSUMIR TRABALHO E INICIAR OPERAÇÃO
// POST /trabalhos/:idTrabalho/etapas/assumir
// ======================================================

router.post('/assumir', exigirColaborador, async (req, res) => {
  const { id_tipo_etapa, observacoes } = req.body;
  const u = req.utilizador;

  if (!id_tipo_etapa) {
    return res.status(400).json({
      erro: 'Indique a operação a executar (id_tipo_etapa)'
    });
  }

  const ligacao = await pool.connect();

  try {
    await ligacao.query('BEGIN');

    const trabalho = await obterTrabalhoAcessivel(
      u,
      req.params.idTrabalho,
      ligacao,
      true
    );

    if (!trabalho) {
      throw new ErroRegra(404, 'Trabalho não encontrado');
    }

    const estadosPermitidos = [
      ESTADO_TRABALHO.DISPONIVEL,
      ESTADO_TRABALHO.STANDBY,
      ESTADO_TRABALHO.ENCAMINHADO
    ];

    if (!estadosPermitidos.includes(trabalho.estado_trabalho)) {
      throw new ErroRegra(
        409,
        `Não é possível assumir este trabalho. Estado atual: ${trabalho.estado_trabalho}`
      );
    }

    // Verificar o colaborador de destino.
    if (
      trabalho.estado_trabalho === ESTADO_TRABALHO.ENCAMINHADO &&
      u.perfil !== 'administrador'
    ) {
      const destino = await colaboradorDestinoAtual(
        ligacao,
        trabalho.id_trabalho
      );

      if (destino && Number(destino) !== Number(u.id_colaborador)) {
        throw new ErroRegra(
          403,
          'Este trabalho foi encaminhado para outro colaborador.'
        );
      }
    }

    // Verificar a próxima operação do serviço.
    const { proxima } = await obterProximaOperacao(
      ligacao,
      trabalho.id_trabalho,
      trabalho.id_tipo_trabalho
    );

    if (!proxima) {
      throw new ErroRegra(
        409,
        'Todas as operações já foram concluídas.'
      );
    }

    // Impedir que o colaborador escolha uma operação diferente.
    if (
      Number(id_tipo_etapa) !== Number(proxima.id_tipo_etapa)
    ) {
      throw new ErroRegra(
        409,
        `A próxima operação obrigatória é: ${proxima.nome_etapa}.`
      );
    }

    // Confirmar que não existe outra operação em curso.
    const emCurso = await ligacao.query(
      `SELECT id_etapa
         FROM etapa
        WHERE id_trabalho = $1
          AND estado_etapa = $2
        LIMIT 1`,
      [trabalho.id_trabalho, ESTADO_ETAPA.EM_CURSO]
    );

    if (emCurso.rows.length) {
      throw new ErroRegra(
        409,
        'Este trabalho já tem uma operação em curso.'
      );
    }

    // Criar a nova etapa.
    const etapa = await ligacao.query(
      `INSERT INTO etapa (
          id_trabalho,
          id_tipo_etapa,
          id_colaborador_responsavel,
          data_inicio,
          estado_etapa,
          observacoes
       )
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4, $5)
       RETURNING *`,
      [
        trabalho.id_trabalho,
        proxima.id_tipo_etapa,
        u.id_colaborador,
        ESTADO_ETAPA.EM_CURSO,
        observacoes || null
      ]
    );

    await ligacao.query(
      `UPDATE trabalho
          SET estado_trabalho = $1
        WHERE id_trabalho = $2`,
      [
        ESTADO_TRABALHO.EM_EXECUCAO,
        trabalho.id_trabalho
      ]
    );

    await registarHistorico(ligacao, {
      idTrabalho: trabalho.id_trabalho,
      idUtilizador: u.id_utilizador,
      acao: ACAO.ETAPA_INICIADA,
      descricao: `Operação iniciada: ${proxima.nome_etapa}`,
      estadoAnterior: trabalho.estado_trabalho,
      estadoNovo: ESTADO_TRABALHO.EM_EXECUCAO
    });

    await ligacao.query('COMMIT');

    res.status(201).json({
      mensagem: 'Operação assumida com sucesso.',
      operacao: proxima.nome_etapa,
      ordem: proxima.ordem,
      etapa: etapa.rows[0]
    });

  } catch (erro) {
    await ligacao.query('ROLLBACK');

    if (erro instanceof ErroRegra) {
      return res.status(erro.codigo).json({
        erro: erro.message
      });
    }

    console.error('Erro ao assumir trabalho:', erro);

    res.status(500).json({
      erro: erro.message
    });

  } finally {
    ligacao.release();
  }
});

// ======================================================
// TERMINAR OPERAÇÃO
// POST /trabalhos/:idTrabalho/etapas/terminar
// ======================================================

router.post('/terminar', exigirColaborador, async (req, res) => {
  const {
    acao,
    id_colaborador_destino,
    justificacao,
    observacoes
  } = req.body;

  const u = req.utilizador;

  if (!Object.values(ACAO_FECHO).includes(acao)) {
    return res.status(400).json({
      erro: `Indique uma ação válida: ${Object.values(ACAO_FECHO).join(', ')}`
    });
  }

  if (
    acao === ACAO_FECHO.ENCAMINHAR &&
    !id_colaborador_destino
  ) {
    return res.status(400).json({
      erro: 'Indique o colaborador de destino.'
    });
  }

  if (
    acao === ACAO_FECHO.STANDBY &&
    (!justificacao || !justificacao.trim())
  ) {
    return res.status(400).json({
      erro: 'Para colocar em standby é obrigatório indicar a justificação.'
    });
  }

  const ligacao = await pool.connect();

  try {
    await ligacao.query('BEGIN');

    const trabalho = await obterTrabalhoAcessivel(
      u,
      req.params.idTrabalho,
      ligacao,
      true
    );

    if (!trabalho) {
      throw new ErroRegra(404, 'Trabalho não encontrado');
    }

    // Obter operação em curso.
    const { rows } = await ligacao.query(
      `SELECT *
         FROM etapa
        WHERE id_trabalho = $1
          AND estado_etapa = $2
        ORDER BY data_inicio DESC
        LIMIT 1
        FOR UPDATE`,
      [
        trabalho.id_trabalho,
        ESTADO_ETAPA.EM_CURSO
      ]
    );

    const etapa = rows[0];

    if (!etapa) {
      throw new ErroRegra(
        409,
        'Este trabalho não tem nenhuma operação em curso.'
      );
    }

    if (
      Number(etapa.id_colaborador_responsavel) !==
        Number(u.id_colaborador) &&
      u.perfil !== 'administrador'
    ) {
      throw new ErroRegra(
        403,
        'Só o colaborador responsável pode terminar esta operação.'
      );
    }

    // Confirmar a sequência do serviço.
    const { operacoes, proxima } = await obterProximaOperacao(
      ligacao,
      trabalho.id_trabalho,
      trabalho.id_tipo_trabalho
    );

    if (
      !proxima ||
      Number(proxima.id_tipo_etapa) !== Number(etapa.id_tipo_etapa)
    ) {
      throw new ErroRegra(
        409,
        'A operação em curso não corresponde à próxima operação prevista.'
      );
    }

    const indiceAtual = operacoes.findIndex(
      op => Number(op.id_tipo_etapa) === Number(etapa.id_tipo_etapa)
    );

    const ultimaOperacao =
      indiceAtual === operacoes.length - 1;

    // Não permitir finalizar antes da última operação.
    if (
      acao === ACAO_FECHO.FINALIZAR &&
      !ultimaOperacao
    ) {
      const seguinte = operacoes[indiceAtual + 1];

      throw new ErroRegra(
        409,
        `Ainda existem operações por executar. A próxima é: ${seguinte.nome_etapa}.`
      );
    }

    // Não permitir encaminhar depois da última operação.
    if (
      acao === ACAO_FECHO.ENCAMINHAR &&
      ultimaOperacao
    ) {
      throw new ErroRegra(
        409,
        'Esta é a última operação. Deve finalizar o trabalho.'
      );
    }

    // Validar colaborador de destino.
    if (acao === ACAO_FECHO.ENCAMINHAR) {
      const destino = await ligacao.query(
        `SELECT id_colaborador
           FROM colaborador
          WHERE id_colaborador = $1
            AND ativo = true`,
        [id_colaborador_destino]
      );

      if (!destino.rows.length) {
        throw new ErroRegra(
          400,
          'O colaborador de destino não existe ou está inativo.'
        );
      }
    }

    // Concluir a etapa.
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
        acao === ACAO_FECHO.ENCAMINHAR
          ? id_colaborador_destino
          : null,
        acao === ACAO_FECHO.STANDBY
          ? justificacao
          : null,
        observacoes || null,
        etapa.id_etapa
      ]
    );

    // Determinar novo estado do trabalho.
    const novoEstado = {
      [ACAO_FECHO.ENCAMINHAR]:
        ESTADO_TRABALHO.ENCAMINHADO,

      [ACAO_FECHO.FINALIZAR]:
        ESTADO_TRABALHO.FINALIZADO,

      [ACAO_FECHO.STANDBY]:
        ESTADO_TRABALHO.STANDBY

    }[acao];

    await ligacao.query(
      `UPDATE trabalho
          SET estado_trabalho = $1,
              data_finalizacao =
                CASE
                  WHEN $1 = $2 THEN CURRENT_TIMESTAMP
                  ELSE data_finalizacao
                END
        WHERE id_trabalho = $3`,
      [
        novoEstado,
        ESTADO_TRABALHO.FINALIZADO,
        trabalho.id_trabalho
      ]
    );

    // ==================================================
    // HISTÓRICO
    // ==================================================

    const acaoHistorico = {
      [ACAO_FECHO.ENCAMINHAR]: ACAO.ENCAMINHADO,
      [ACAO_FECHO.FINALIZAR]: ACAO.FINALIZADO,
      [ACAO_FECHO.STANDBY]: ACAO.STANDBY
    }[acao];

    let descricao = `Operação concluída: ${proxima.nome_etapa}`;

    if (acao === ACAO_FECHO.STANDBY) {
      descricao += ` | Justificação: ${justificacao}`;
    }

    if (acao === ACAO_FECHO.ENCAMINHAR) {
      descricao += ` | Encaminhado para o colaborador ${id_colaborador_destino}`;
    }

    await registarHistorico(ligacao, {
      idTrabalho: trabalho.id_trabalho,
      idUtilizador: u.id_utilizador,
      acao: acaoHistorico,
      descricao,
      estadoAnterior: ESTADO_TRABALHO.EM_EXECUCAO,
      estadoNovo: novoEstado
    });

    // ==================================================
    // NOTIFICAÇÕES
    // ==================================================

    if (acao === ACAO_FECHO.ENCAMINHAR) {
      const idUtilizadorDestino =
        await utilizadorDoColaborador(
          ligacao,
          id_colaborador_destino
        );

      if (idUtilizadorDestino) {
        await notificar(ligacao, {
          idUtilizador: idUtilizadorDestino,
          idTrabalho: trabalho.id_trabalho,
          tipo: TIPO_NOTIFICACAO.TRABALHO_ENCAMINHADO,
          mensagem:
            `O trabalho n.º ${trabalho.id_trabalho} foi-lhe encaminhado.`
        });
      }

    } else if (acao === ACAO_FECHO.FINALIZAR) {
      const idUtilizadorCliente =
        await utilizadorDoCliente(
          ligacao,
          trabalho.id_trabalho
        );

      if (idUtilizadorCliente) {
        await notificar(ligacao, {
          idUtilizador: idUtilizadorCliente,
          idTrabalho: trabalho.id_trabalho,
          tipo: TIPO_NOTIFICACAO.TRABALHO_FINALIZADO,
          mensagem:
            `O trabalho n.º ${trabalho.id_trabalho} foi concluído.`
        });
      }

    } else if (acao === ACAO_FECHO.STANDBY) {
      const idUtilizadorCliente =
        await utilizadorDoCliente(
          ligacao,
          trabalho.id_trabalho
        );

      if (idUtilizadorCliente) {
        await notificar(ligacao, {
          idUtilizador: idUtilizadorCliente,
          idTrabalho: trabalho.id_trabalho,
          tipo: TIPO_NOTIFICACAO.TRABALHO_STANDBY,
          mensagem:
            `O trabalho n.º ${trabalho.id_trabalho} está temporariamente em espera.`
        });
      }
    }

    await ligacao.query('COMMIT');

    res.json({
      mensagem: `Operação terminada; trabalho ${novoEstado}.`,
      operacao: proxima.nome_etapa,
      ordem: proxima.ordem,
      proxima_operacao:
        acao === ACAO_FECHO.ENCAMINHAR
          ? operacoes[indiceAtual + 1].nome_etapa
          : null,
      etapa: etapaAtualizada.rows[0]
    });

  } catch (erro) {
    await ligacao.query('ROLLBACK');

    if (erro instanceof ErroRegra) {
      return res.status(erro.codigo).json({
        erro: erro.message
      });
    }

    console.error('Erro ao terminar etapa:', erro);

    res.status(500).json({
      erro: erro.message
    });

  } finally {
    ligacao.release();
  }
});

module.exports = router;
