const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');
const { validarConta, criarUtilizador } = require('../utils/utilizadores');

const router = express.Router();
router.use(verificarToken);

const CAMPOS = `c.id_colaborador, c.id_utilizador, u.nome, u.email, c.funcao,
                c.permissao_recepcionista, c.ativo`;


// ======================================================
// 1. LISTAR COLABORADORES
// ======================================================

router.get('/', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  try {
    const mostrarTodos = req.query.todos === 'true' && req.utilizador.perfil === 'administrador';

    const { rows } = await pool.query(
      `SELECT ${CAMPOS}
         FROM colaborador c
         JOIN utilizador u ON u.id_utilizador = c.id_utilizador
        ${mostrarTodos ? '' : 'WHERE c.ativo = true'}
        ORDER BY u.nome`
    );

    res.json(rows);

  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});


// ======================================================
// 2. CONSULTAR O PRÓPRIO PERFIL
// ======================================================

router.get('/me', exigirPerfil('colaborador'), async (req, res) => {

  try {

    const { rows } = await pool.query(
      `SELECT ${CAMPOS}
         FROM colaborador c
         JOIN utilizador u
           ON u.id_utilizador = c.id_utilizador
        WHERE c.id_utilizador = $1
          AND u.perfil = 'colaborador'
          AND u.ativo = true
          AND c.ativo = true`,
      [req.utilizador.id_utilizador]
    );

    if (!rows[0]) {
      return res.status(403).json({
        erro: 'Perfil de colaborador indisponível'
      });
    }

    res.json(rows[0]);

  } catch (erro) {

    console.error(erro);

    res.status(500).json({
      erro: 'Não foi possível consultar o perfil'
    });

  }

});


// ======================================================
// 3. EDITAR O PRÓPRIO PERFIL
// ======================================================

router.put('/me', exigirPerfil('colaborador'), async (req, res) => {

  const dados = req.body;

  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {

    return res.status(400).json({
      erro: 'Dados inválidos'
    });

  }

  // Apenas o nome pode ser alterado pelo colaborador

  const camposPermitidos = ['nome'];

  const camposBloqueados = Object.keys(dados).filter(
    campo => !camposPermitidos.includes(campo)
  );

  if (camposBloqueados.length > 0) {

    return res.status(403).json({
      erro: 'Não tem permissão para alterar esses campos'
    });

  }

  // Validar o nome

  const nome = typeof dados.nome === 'string'
    ? dados.nome.trim()
    : '';

  const nomeValido = /^[\p{L}\p{M}\s.'’-]+$/u;

  if (
    !nome ||
    nome.length > 150 ||
    !nomeValido.test(nome) ||
    !/\p{L}/u.test(nome)
  ) {

    return res.status(400).json({
      erro: 'Introduza um nome válido'
    });

  }

  try {

    const { rows } = await pool.query(
      `UPDATE utilizador u
          SET nome = $1
        WHERE u.id_utilizador = $2
          AND u.perfil = 'colaborador'
          AND u.ativo = true
          AND EXISTS (
            SELECT 1
              FROM colaborador c
             WHERE c.id_utilizador = u.id_utilizador
               AND c.ativo = true
          )
        RETURNING id_utilizador, nome, email, perfil, ativo`,
      [nome, req.utilizador.id_utilizador]
    );

    if (!rows[0]) {

      return res.status(403).json({
        erro: 'Não foi possível atualizar este perfil'
      });

    }

    res.json({
      mensagem: 'Dados atualizados com sucesso',
      utilizador: rows[0]
    });

  } catch (erro) {

    console.error(erro);

    res.status(500).json({
      erro: 'Não foi possível atualizar os dados'
    });

  }

});


// ======================================================
// 4. CONSULTAR COLABORADOR POR ID
// ======================================================

router.get('/:id', exigirPerfil('administrador', 'colaborador'), async (req, res) => {

  try {

    const { rows } = await pool.query(
      `SELECT ${CAMPOS}
         FROM colaborador c
         JOIN utilizador u ON u.id_utilizador = c.id_utilizador
        WHERE c.id_colaborador = $1`,
      [req.params.id]
    );

    if (!rows[0]) {
      return res.status(404).json({
        erro: 'Colaborador não encontrado'
      });
    }

    res.json(rows[0]);

  } catch (erro) {

    res.status(500).json({ erro: erro.message });

  }

});


// ======================================================
// 5. CRIAR COLABORADOR — APENAS ADMINISTRADOR
// ======================================================

router.post('/', exigirPerfil('administrador'), async (req, res) => {

  const b = req.body;
  const erros = validarConta(b);

  if (erros.length) {
    return res.status(400).json({
      erro: 'Dados inválidos',
      detalhes: erros
    });
  }

  const ligacao = await pool.connect();

  try {

    await ligacao.query('BEGIN');

    const utilizador = await criarUtilizador(ligacao, {
      nome: b.nome,
      email: b.email,
      password: b.password,
      perfil: 'colaborador'
    });

    const { rows } = await ligacao.query(
      `INSERT INTO colaborador (
          id_utilizador,
          funcao,
          permissao_recepcionista,
          ativo
       )
       VALUES ($1, $2, $3, true)
       RETURNING *`,
      [
        utilizador.id_utilizador,
        b.funcao || null,
        b.permissao_recepcionista === true
      ]
    );

    await ligacao.query('COMMIT');

    res.status(201).json({
      ...rows[0],
      nome: utilizador.nome,
      email: utilizador.email
    });

  } catch (erro) {

    await ligacao.query('ROLLBACK');

    if (erro.code === '23505') {
      return res.status(409).json({
        erro: 'Já existe uma conta com esse email'
      });
    }

    res.status(500).json({ erro: erro.message });

  } finally {

    ligacao.release();

  }

});


// ======================================================
// 6. EDITAR COLABORADOR — APENAS ADMINISTRADOR
// ======================================================

router.put('/:id', exigirPerfil('administrador'), async (req, res) => {

  const {
    nome,
    funcao,
    permissao_recepcionista,
    ativo
  } = req.body;

  const ligacao = await pool.connect();

  try {

    await ligacao.query('BEGIN');

    const { rows } = await ligacao.query(
      `UPDATE colaborador
          SET funcao = COALESCE($1, funcao),
              permissao_recepcionista = COALESCE($2, permissao_recepcionista),
              ativo = COALESCE($3, ativo)
        WHERE id_colaborador = $4
        RETURNING *`,
      [
        funcao,
        typeof permissao_recepcionista === 'boolean'
          ? permissao_recepcionista
          : null,

        typeof ativo === 'boolean'
          ? ativo
          : null,

        req.params.id
      ]
    );

    if (!rows[0]) {

      await ligacao.query('ROLLBACK');

      return res.status(404).json({
        erro: 'Colaborador não encontrado'
      });

    }

    if (nome || typeof ativo === 'boolean') {

      await ligacao.query(
        `UPDATE utilizador
            SET nome = COALESCE($1, nome),
                ativo = COALESCE($2, ativo)
          WHERE id_utilizador = $3`,
        [
          nome || null,
          typeof ativo === 'boolean' ? ativo : null,
          rows[0].id_utilizador
        ]
      );

    }

    await ligacao.query('COMMIT');

    res.json({
      ...rows[0],
      aviso: 'As alterações de permissões só se aplicam depois de o colaborador voltar a iniciar sessão'
    });

  } catch (erro) {

    await ligacao.query('ROLLBACK');

    res.status(500).json({
      erro: erro.message
    });

  } finally {

    ligacao.release();

  }

});


// ======================================================
// 7. DESATIVAR COLABORADOR — APENAS ADMINISTRADOR
// ======================================================

router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {

  const ligacao = await pool.connect();

  try {

    await ligacao.query('BEGIN');

    const { rows } = await ligacao.query(
      `UPDATE colaborador
          SET ativo = false
        WHERE id_colaborador = $1
        RETURNING *`,
      [req.params.id]
    );

    if (!rows[0]) {

      await ligacao.query('ROLLBACK');

      return res.status(404).json({
        erro: 'Colaborador não encontrado'
      });

    }

    await ligacao.query(
      `UPDATE utilizador
          SET ativo = false
        WHERE id_utilizador = $1`,
      [rows[0].id_utilizador]
    );

    await ligacao.query('COMMIT');

    res.json({
      mensagem: 'Colaborador desativado',
      colaborador: rows[0]
    });

  } catch (erro) {

    await ligacao.query('ROLLBACK');

    res.status(500).json({
      erro: erro.message
    });

  } finally {

    ligacao.release();

  }

});


// ======================================================
// EXPORTAR ROTAS
// ======================================================

module.exports = router;