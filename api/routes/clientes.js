const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');
const { validarConta, criarUtilizador } = require('../utils/utilizadores');

const router = express.Router();
router.use(verificarToken);

// Um "cliente" é a entidade que pede e paga os trabalhos (clínica, médico ou laboratório).
// Cada cliente tem uma conta de utilizador com perfil "cliente" para entrar na plataforma.

const CAMPOS = `c.id_cliente, c.id_utilizador, c.nome_entidade, c.nif, c.telefone, c.email,
                c.cliente_predefinido, c.ativo, u.email AS email_login,
                u.nome AS nome_responsavel`;

function nifValido(nif) {
  return /^\d{9}$/.test(String(nif || ''));
}

// GET /clientes — listar (laboratório)
//   ?pesquisa=texto (nome ou NIF)   ?todos=true inclui os inativos
router.get('/', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  try {
    const pesquisa = req.query.pesquisa ? `%${req.query.pesquisa}%` : null;
    const mostrarTodos = req.query.todos === 'true';
    const { rows } = await pool.query(
      `SELECT ${CAMPOS}
         FROM cliente c
         LEFT JOIN utilizador u ON u.id_utilizador = c.id_utilizador
        WHERE ($1::text IS NULL OR c.nome_entidade ILIKE $1 OR c.nif ILIKE $1)
          ${mostrarTodos ? '' : 'AND c.ativo = true'}
        ORDER BY c.nome_entidade`,
      [pesquisa]
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /clientes/me — os dados do próprio cliente (perfil cliente)
router.get('/me', exigirPerfil('cliente'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT ${CAMPOS} FROM cliente c
         LEFT JOIN utilizador u ON u.id_utilizador = c.id_utilizador
        WHERE c.id_cliente = $1`,
      [req.utilizador.id_cliente]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Cliente não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /clientes/:id — ver um cliente (laboratório)
router.get('/:id', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT ${CAMPOS} FROM cliente c
         LEFT JOIN utilizador u ON u.id_utilizador = c.id_utilizador
        WHERE c.id_cliente = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Cliente não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /clientes — criar cliente e a respetiva conta (só administrador)
//   Body:
//   {
//     "nome_entidade": "Clínica Sorriso", "nif": "123456789",
//     "telefone": "232000000", "email": "geral@sorriso.pt",
//     "nome": "Clínica Sorriso", "email_login": "sorriso@exemplo.pt", "password": "Teste123!"
//   }
//   "nome", "email_login" e "password" são os dados da conta de acesso
router.post('/', exigirPerfil('administrador'), async (req, res) => {
  const b = req.body;
  const erros = validarConta({ nome: b.nome || b.nome_entidade, email: b.email_login, password: b.password });
  if (!b.nome_entidade) erros.push('Indique o nome da entidade');
  if (!nifValido(b.nif)) erros.push('O NIF tem de ter 9 dígitos');
  if (erros.length) return res.status(400).json({ erro: 'Dados inválidos', detalhes: erros });

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');
    const utilizador = await criarUtilizador(ligacao, {
      nome: b.nome || b.nome_entidade, email: b.email_login, password: b.password, perfil: 'cliente'
    });
    const { rows } = await ligacao.query(
      `INSERT INTO cliente (id_utilizador, nome_entidade, nif, telefone, email, ativo)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING *`,
      [utilizador.id_utilizador, b.nome_entidade, String(b.nif), b.telefone || null, b.email || null]
    );
    await ligacao.query('COMMIT');
    res.status(201).json({ ...rows[0], email_login: utilizador.email });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro.code === '23505') {
      const campo = /nif/.test(erro.constraint || '') ? 'NIF' : 'email de acesso';
      return res.status(409).json({ erro: `Já existe um registo com esse ${campo}` });
    }
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// PUT /clientes/me — editar os próprios dados
router.put('/me', exigirPerfil('cliente'), async (req, res) => {

  const { nome, nome_entidade, telefone, email } = req.body;

  // Validar o nome do responsável
  if (
    typeof nome !== 'string' ||
    !nome.trim() ||
    !/^[\p{L}\p{M}\s.'’\-]+$/u.test(nome.trim())
  ) {
    return res.status(400).json({
      erro: 'Introduza um nome de responsável válido.'
    });
  }

  // Validar o nome da entidade
  if (
    typeof nome_entidade !== 'string' ||
    !nome_entidade.trim() ||
    !/^[\p{L}\p{M}\s.'’\-]+$/u.test(nome_entidade.trim())
  ) {
    return res.status(400).json({
      erro: 'Introduza um nome de entidade válido.'
    });
  }

  // Validar o telefone
  if (
    typeof telefone !== 'string' ||
    (telefone.trim() && !/^\+?[0-9\s()-]{9,20}$/.test(telefone.trim()))
  ) {
    return res.status(400).json({
      erro: 'Introduza um número de telefone válido.'
    });
  }

  // Validar o email de contacto
  if (
    typeof email !== 'string' ||
    (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
  ) {
    return res.status(400).json({
      erro: 'Introduza um email de contacto válido.'
    });
  }

  if (
    nome.trim().length > 150 ||
    nome_entidade.trim().length > 150 ||
    email.trim().length > 254
  ) {
    return res.status(400).json({
      erro: 'Um dos campos excede o tamanho permitido.'
    });
  }

  let ligacao;

  try {

    ligacao = await pool.connect();

    await ligacao.query('BEGIN');

    // Atualizar apenas a conta do utilizador autenticado
    const utilizador = await ligacao.query(
      `UPDATE utilizador
          SET nome = $1
        WHERE id_utilizador = $2
          AND perfil = 'cliente'
          AND ativo = true
        RETURNING id_utilizador`,
      [
        nome.trim(),
        req.utilizador.id_utilizador
      ]
    );

    if (!utilizador.rows[0]) {

      await ligacao.query('ROLLBACK');

      return res.status(403).json({
        erro: 'Conta indisponível.'
      });

    }

    // Atualizar apenas a entidade do próprio cliente
    const cliente = await ligacao.query(
      `UPDATE cliente
          SET nome_entidade = $1,
              telefone = $2,
              email = $3
        WHERE id_cliente = $4
          AND id_utilizador = $5
          AND ativo = true
        RETURNING id_cliente`,
      [
        nome_entidade.trim(),
        telefone.trim() || null,
        email.trim().toLowerCase() || null,
        req.utilizador.id_cliente,
        req.utilizador.id_utilizador
      ]
    );

    if (!cliente.rows[0]) {

      await ligacao.query('ROLLBACK');

      return res.status(404).json({
        erro: 'Cliente não encontrado ou inativo.'
      });

    }

    await ligacao.query('COMMIT');

    res.json({
      mensagem: 'Dados atualizados com sucesso!'
    });

  } catch (erro) {

    if (ligacao) {
      await ligacao.query('ROLLBACK');
    }

    console.error('Erro ao atualizar perfil:', erro);

    res.status(500).json({
      erro: 'Não foi possível atualizar os dados.'
    });

  } finally {

    if (ligacao) {
      ligacao.release();
    }

  }

});

// PUT /clientes/:id — editar dados da entidade (só administrador)
//   Body (todos opcionais): { "nome_entidade", "nif", "telefone", "email", "ativo" }
router.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const { nome_entidade, nif, telefone, email, ativo } = req.body;
  if (nif !== undefined && !nifValido(nif)) return res.status(400).json({ erro: 'O NIF tem de ter 9 dígitos' });

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');
    const { rows } = await ligacao.query(
      `UPDATE cliente
          SET nome_entidade = COALESCE($1, nome_entidade),
              nif = COALESCE($2, nif),
              telefone = COALESCE($3, telefone),
              email = COALESCE($4, email),
              ativo = COALESCE($5, ativo)
        WHERE id_cliente = $6
        RETURNING *`,
      [nome_entidade, nif != null ? String(nif) : null, telefone, email, ativo, req.params.id]
    );
    if (!rows[0]) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Cliente não encontrado' });
    }
    // Ativar/desativar o cliente ativa/desativa também a conta de acesso
    if (typeof ativo === 'boolean' && rows[0].id_utilizador) {
      await ligacao.query('UPDATE utilizador SET ativo = $1 WHERE id_utilizador = $2', [ativo, rows[0].id_utilizador]);
    }
    await ligacao.query('COMMIT');
    res.json(rows[0]);
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro.code === '23505') return res.status(409).json({ erro: 'Já existe um cliente com esse NIF' });
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// DELETE /clientes/:id — desativar cliente e conta (só administrador)
//   Não apaga: os trabalhos antigos continuam associados ao cliente
router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');
    const { rows } = await ligacao.query(
      'UPDATE cliente SET ativo = false WHERE id_cliente = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows[0]) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Cliente não encontrado' });
    }
    if (rows[0].id_utilizador) {
      await ligacao.query('UPDATE utilizador SET ativo = false WHERE id_utilizador = $1', [rows[0].id_utilizador]);
    }
    await ligacao.query('COMMIT');
    res.json({ mensagem: 'Cliente desativado', cliente: rows[0] });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

module.exports = router;
