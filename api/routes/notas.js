const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');
const { obterTrabalhoAcessivel } = require('../utils/acessoTrabalho');
const { VISIBILIDADE } = require('../config/estados');
const { ACAO, TIPO_NOTIFICACAO, registarHistorico, notificar, utilizadorDoCliente } = require('../utils/registos');

// mergeParams: permite ler o :idTrabalho definido no server.js
const router = express.Router({ mergeParams: true });

router.use(verificarToken);

// Pode alterar/eliminar a nota? (o autor ou o administrador)
function podeAlterar(utilizador, nota) {
  return utilizador.perfil === 'administrador' ||
    (utilizador.id_colaborador && nota.id_colaborador === utilizador.id_colaborador);
}

// GET /trabalhos/:idTrabalho/notas — notas do trabalho
//   Cliente: só as notas com visibilidade "cliente" (nunca as internas)
//   Laboratório: todas
router.get('/', async (req, res) => {
  try {
    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });

    const soCliente = req.utilizador.perfil === 'cliente';
    const { rows } = await pool.query(
      `SELECT n.id_nota, n.conteudo, n.visibilidade, n.data_criacao, n.data_edicao,
              n.id_colaborador, u.nome AS autor
         FROM nota n
         LEFT JOIN colaborador c ON c.id_colaborador = n.id_colaborador
         LEFT JOIN utilizador u ON u.id_utilizador = c.id_utilizador
        WHERE n.id_trabalho = $1
          ${soCliente ? 'AND n.visibilidade = $2' : ''}
        ORDER BY n.data_criacao ASC`,
      soCliente ? [trabalho.id_trabalho, VISIBILIDADE.CLIENTE] : [trabalho.id_trabalho]
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /trabalhos/:idTrabalho/notas — criar uma nota (laboratório)
//   Body: { "conteudo": "Texto", "visibilidade": "interna" }   ("interna" ou "cliente")
//   Por omissão a nota é interna
router.post('/', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  const { conteudo } = req.body;
  const visibilidade = req.body.visibilidade || VISIBILIDADE.INTERNA;

  if (!conteudo || !conteudo.trim()) return res.status(400).json({ erro: 'A nota não pode estar vazia' });
  if (!Object.values(VISIBILIDADE).includes(visibilidade)) {
    return res.status(400).json({ erro: 'A visibilidade deve ser "interna" ou "cliente"' });
  }

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho, ligacao);
    if (!trabalho) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Trabalho não encontrado' });
    }

    // Autor da nota: a base de dados exige um colaborador (id_colaborador).
    // INTEGRAÇÃO: o administrador também trabalha no laboratório; se a conta dele
    // ainda não tem registo de colaborador, cria-se um (só da primeira vez).
    let idAutor = req.utilizador.id_colaborador || null;
    if (!idAutor && req.utilizador.perfil === 'administrador') {
      const existente = await ligacao.query(
        'SELECT id_colaborador FROM colaborador WHERE id_utilizador = $1',
        [req.utilizador.id_utilizador]
      );
      idAutor = existente.rows[0]
        ? existente.rows[0].id_colaborador
        : (await ligacao.query(
            `INSERT INTO colaborador (id_utilizador, funcao, permissao_recepcionista, ativo)
             VALUES ($1, 'Administração', true, true)
             RETURNING id_colaborador`,
            [req.utilizador.id_utilizador]
          )).rows[0].id_colaborador;
    }

    const { rows } = await ligacao.query(
      `INSERT INTO nota (id_trabalho, id_colaborador, conteudo, visibilidade)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [trabalho.id_trabalho, idAutor, conteudo.trim(), visibilidade]
    );

    await registarHistorico(ligacao, {
      idTrabalho: trabalho.id_trabalho,
      idUtilizador: req.utilizador.id_utilizador,
      acao: ACAO.NOTA_CRIADA,
      descricao: visibilidade === VISIBILIDADE.CLIENTE ? 'Nota visível ao cliente' : 'Nota interna'
    });

    // O cliente é notificado sempre que o laboratório coloca uma nota que lhe é destinada
    if (visibilidade === VISIBILIDADE.CLIENTE) {
      await notificar(ligacao, {
        idUtilizador: await utilizadorDoCliente(ligacao, trabalho.id_trabalho),
        idTrabalho: trabalho.id_trabalho,
        tipo: TIPO_NOTIFICACAO.NOTA_CLIENTE,
        mensagem: `Nova nota do laboratório no trabalho n.º ${trabalho.id_trabalho}.`
      });
    }

    await ligacao.query('COMMIT');
    res.status(201).json(rows[0]);
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro.code === '23502') {
      // A coluna id_colaborador não aceita valores vazios
      return res.status(400).json({ erro: 'Este utilizador não tem registo de colaborador e não pode criar notas' });
    }
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// PUT /trabalhos/:idTrabalho/notas/:idNota — editar (o autor ou o administrador)
//   Body: { "conteudo": "Texto novo", "visibilidade": "cliente" }   (ambos opcionais)

router.put('/:idNota', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  const { conteudo, visibilidade } = req.body;

  if (conteudo !== undefined && !String(conteudo).trim()) {
    return res.status(400).json({ erro: 'A nota não pode estar vazia' });
  }

  if (
    visibilidade !== undefined &&
    !Object.values(VISIBILIDADE).includes(visibilidade)
  ) {
    return res.status(400).json({
      erro: 'A visibilidade deve ser "interna" ou "cliente"'
    });
  }

  const ligacao = await pool.connect();

  try {
    await ligacao.query('BEGIN');

    // Procurar e bloquear a nota durante a alteração.
    const { rows } = await ligacao.query(
      `SELECT *
         FROM nota
        WHERE id_nota = $1 AND id_trabalho = $2
        FOR UPDATE`,
      [req.params.idNota, req.params.idTrabalho]
    );

    const nota = rows[0];

    if (!nota) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Nota não encontrada' });
    }

    if (!podeAlterar(req.utilizador, nota)) {
      await ligacao.query('ROLLBACK');
      return res.status(403).json({
        erro: 'Só o autor pode editar esta nota'
      });
    }

    // Determinar a nova visibilidade.
    const novaVisibilidade = visibilidade ?? nota.visibilidade;

    // Atualizar a nota.
    const atualizada = await ligacao.query(
      `UPDATE nota
          SET conteudo = COALESCE($1, conteudo),
              visibilidade = $2,
              data_edicao = CURRENT_TIMESTAMP
        WHERE id_nota = $3
        RETURNING *`,
      [
        conteudo !== undefined ? String(conteudo).trim() : null,
        novaVisibilidade,
        nota.id_nota
      ]
    );

    // Notificar apenas quando passa de interna para cliente.
    if (
      nota.visibilidade !== VISIBILIDADE.CLIENTE &&
      novaVisibilidade === VISIBILIDADE.CLIENTE
    ) {
      await notificar(ligacao, {
        idUtilizador: await utilizadorDoCliente(
          ligacao,
          req.params.idTrabalho
        ),
        idTrabalho: req.params.idTrabalho,
        tipo: TIPO_NOTIFICACAO.NOTA_CLIENTE,
        mensagem: `Uma nota do laboratório foi disponibilizada no trabalho n.º ${req.params.idTrabalho}.`
      });
    }

    await ligacao.query('COMMIT');

    res.json(atualizada.rows[0]);

  } catch (erro) {
    await ligacao.query('ROLLBACK');

    console.error('Erro ao editar nota:', erro);

    res.status(500).json({ erro: erro.message });

  } finally {
    ligacao.release();
  }
});


// DELETE /trabalhos/:idTrabalho/notas/:idNota — eliminar (o autor ou o administrador)
router.delete('/:idNota', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM nota WHERE id_nota = $1 AND id_trabalho = $2',
      [req.params.idNota, req.params.idTrabalho]
    );
    const nota = rows[0];
    if (!nota) return res.status(404).json({ erro: 'Nota não encontrada' });
    if (!podeAlterar(req.utilizador, nota)) {
      return res.status(403).json({ erro: 'Só o autor pode eliminar esta nota' });
    }

    await pool.query('DELETE FROM nota WHERE id_nota = $1', [nota.id_nota]);
    res.json({ mensagem: 'Nota eliminada' });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;
