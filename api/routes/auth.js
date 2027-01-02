const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { validarConta, criarUtilizador } = require('../utils/utilizadores');
const crypto = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const { enviarEmail } = require('../utils/email');
const router = express.Router();

// POST /auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ erro: 'Email e palavra-passe são obrigatórios' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT u.id_utilizador, u.nome, u.email, u.password_hash, u.perfil, u.ativo,
              c.id_cliente,
              col.id_colaborador,
              COALESCE(col.permissao_recepcionista, false) AS rececionista
         FROM utilizador u
         LEFT JOIN cliente c ON c.id_utilizador = u.id_utilizador
         LEFT JOIN colaborador col ON col.id_utilizador = u.id_utilizador
        WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );

    const u = rows[0];
    if (!u || !u.ativo) {
      return res.status(401).json({ erro: 'Credenciais inválidas' });
    }

    const passwordCerta = await bcrypt.compare(password, u.password_hash || '');
    if (!passwordCerta) {
      return res.status(401).json({ erro: 'Credenciais inválidas' });
    }

    const dados = {
      id_utilizador: u.id_utilizador,
      perfil: u.perfil,
      id_cliente: u.id_cliente,
      id_colaborador: u.id_colaborador,
      rececionista: u.rececionista
    };

    const token = jwt.sign(dados, process.env.JWT_SECRET, { expiresIn: '8h' });

    res.json({ token, utilizador: { ...dados, nome: u.nome, email: u.email } });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /auth/registar
router.post('/registar', async (req, res) => {
  const {
    nome,
    nome_entidade,
    nif,
    telefone,
    email,
    password
  } = req.body;

  // Validar os dados da conta
  const erros = validarConta({ nome, email, password });

  if (erros.length > 0) {
    return res.status(400).json({ erros });
  }

  // Validar os dados da entidade
  if (!nome_entidade || !nome_entidade.trim()) {
    return res.status(400).json({
      erro: 'Indique o nome da clínica ou entidade.'
    });
  }

  // O nome da entidade tem de conter pelo menos uma letra
  if (!/^[\p{L}\p{M}\s.'’-]+$/u.test(nome_entidade.trim())) {
  return res.status(400).json({
    erro: 'O nome da clínica ou entidade não pode conter números ou caracteres inválidos.'
  });
}

  const nifLimpo = String(nif || '').replace(/\s/g, '');

  if (!/^\d{9}$/.test(nifLimpo)) {
    return res.status(400).json({
      erro: 'O NIF deve ter exatamente 9 algarismos.'
    });
  }

  const ligacao = await pool.connect();

  try {
    await ligacao.query('BEGIN');

    // Verificar se o email já está registado
    const emailExistente = await ligacao.query(
      `SELECT id_utilizador
         FROM utilizador
        WHERE LOWER(email) = LOWER($1)`,
      [email.trim()]
    );

    if (emailExistente.rows.length > 0) {
      await ligacao.query('ROLLBACK');

      return res.status(409).json({
        erro: 'Este email já está associado a uma conta.'
      });
    }

    // Verificar se o NIF já está registado
    const nifExistente = await ligacao.query(
      `SELECT id_cliente
         FROM cliente
        WHERE nif = $1`,
      [nifLimpo]
    );

    if (nifExistente.rows.length > 0) {
      await ligacao.query('ROLLBACK');

      return res.status(409).json({
        erro: 'Este NIF já está associado a uma entidade.'
      });
    }

    // Criar utilizador com perfil de cliente
    const utilizador = await criarUtilizador(ligacao, {
      nome: nome.trim(),
      email: email.trim(),
      password,
      perfil: 'cliente'
    });

    // Criar a entidade associada ao utilizador
    const resultadoCliente = await ligacao.query(
      `INSERT INTO cliente
        (id_utilizador, nome_entidade, nif, telefone, email)
       VALUES ($1, $2, $3, $4, LOWER($5))
       RETURNING id_cliente, nome_entidade, nif`,
      [
        utilizador.id_utilizador,
        nome_entidade.trim(),
        nifLimpo,
        telefone ? telefone.trim() : null,
        email.trim()
      ]
    );

    await ligacao.query('COMMIT');

    res.status(201).json({
      mensagem: 'Conta criada com sucesso!',
      utilizador: {
        id_utilizador: utilizador.id_utilizador,
        nome: utilizador.nome,
        email: utilizador.email,
        perfil: utilizador.perfil
      },
      cliente: resultadoCliente.rows[0]
    });

  } catch (erro) {
    await ligacao.query('ROLLBACK');

    console.error('Erro ao registar cliente:', erro);

    res.status(500).json({
      erro: 'Não foi possível criar a conta.'
    });

  } finally {
    ligacao.release();
  }
});

// GET /auth/me — devolve quem está com sessão iniciada
//   INTEGRAÇÃO: devolve também o nome e o email (não estão no token),
//   para as páginas mostrarem o nome de quem entrou
router.get('/me', verificarToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT nome, email FROM utilizador WHERE id_utilizador = $1',
      [req.utilizador.id_utilizador]
    );
    res.json({ ...req.utilizador, ...(rows[0] || {}) });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// ==========================================
// PROTEÇÃO DOS PEDIDOS DE RECUPERAÇÃO
// ==========================================

const limiteRecuperacao = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        erro: 'Demasiadas tentativas. Tente novamente mais tarde.'
    }
});

const limiteRedefinicao = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        erro: 'Demasiadas tentativas. Tente novamente mais tarde.'
    }
});


// ==========================================
// RECUPERAR PALAVRA-PASSE
// ==========================================

router.post('/recuperar-password', limiteRecuperacao, async (req, res) => {

    const { email } = req.body || {};

    const mensagem = {
        mensagem: 'Se existir uma conta associada a este email, receberá instruções de recuperação.'
    };

    if (
        typeof email !== 'string' ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            erro: 'Introduza um email válido.'
        });
    }

    let ligacao;

    try {

        const baseUrl = process.env.APP_BASE_URL;

        if (!baseUrl) {
            throw new Error('APP_BASE_URL não configurado.');
        }

        ligacao = await pool.connect();

        await ligacao.query('BEGIN');

        const { rows } = await ligacao.query(
            `SELECT id_utilizador, email
             FROM utilizador
             WHERE LOWER(email) = LOWER($1)
             AND ativo = true
             FOR UPDATE`,
            [email.trim()]
        );

        const utilizador = rows[0];

        if (!utilizador) {
            await ligacao.query('COMMIT');
            return res.json(mensagem);
        }

        // Limitar pedidos por conta
        const pedidos = await ligacao.query(
            `SELECT COUNT(*) AS total
             FROM recuperacao_password
             WHERE id_utilizador = $1
             AND data_criacao > NOW() - INTERVAL '15 minutes'`,
            [utilizador.id_utilizador]
        );

        if (Number(pedidos.rows[0].total) >= 3) {
            await ligacao.query('COMMIT');
            return res.json(mensagem);
        }

        // Gerar um código seguro
        const token = crypto.randomBytes(32).toString('hex');

        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Invalidar pedidos anteriores
        await ligacao.query(
            `UPDATE recuperacao_password
             SET utilizado = true
             WHERE id_utilizador = $1
             AND utilizado = false`,
            [utilizador.id_utilizador]
        );

        // Guardar apenas o hash do código
        await ligacao.query(
            `INSERT INTO recuperacao_password
             (id_utilizador, token_hash, data_expiracao)
             VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
            [utilizador.id_utilizador, tokenHash]
        );

        await ligacao.query('COMMIT');

        ligacao.release();
        ligacao = null;

        const link = new URL(
            'redefinir-password.html',
            baseUrl
        );

        link.hash = `token=${token}`;

        // Enviar o email de recuperação
        await enviarEmail({
            destinatario: utilizador.email,

            assunto: 'Recuperação da palavra-passe | LCD',

            conteudo: `
                <div lang="pt-PT" style="
                    font-family: Arial, sans-serif;
                    max-width: 600px;
                    margin: auto;
                    padding: 30px;
                    color: #252525;
                ">

                    <div style="
                        background: #080808;
                        color: white;
                        padding: 25px;
                        text-align: center;
                        border-radius: 8px;
                    ">
                        <h2>Laboratório Catarina Domingos</h2>
                    </div>

                    <h2>Recuperação da palavra-passe</h2>

                    <p>Recebemos um pedido para redefinir
                    a palavra-passe da sua conta.</p>

                    <p>Para definir uma nova palavra-passe,
                    carregue no botão abaixo.</p>

                    <div style="
                        text-align: center;
                        margin: 35px 0;
                    ">
                        <a href="${link.href}" style="
                            background: #c5a500;
                            color: #080808;
                            padding: 15px 25px;
                            text-decoration: none;
                            border-radius: 6px;
                            font-weight: bold;
                        ">
                            Redefinir palavra-passe
                        </a>
                    </div>

                    <p>Este link é válido durante 30 minutos
                    e só pode ser utilizado uma vez.</p>

                    <p>Se não efetuou este pedido,
                    ignore este email.</p>

                    <hr>

                    <p style="color: #777; font-size: 13px;">
                        Laboratório Catarina Domingos
                    </p>

                </div>
            `
        });

        return res.json(mensagem);

    } catch (erro) {

        if (ligacao) {
            await ligacao.query('ROLLBACK').catch(() => {});
        }

        console.error('Erro na recuperação da palavra-passe.');

        return res.json(mensagem);

    } finally {

        if (ligacao) {
            ligacao.release();
        }
    }
});


// ==========================================
// REDEFINIR PALAVRA-PASSE
// ==========================================

router.post('/redefinir-password', limiteRedefinicao, async (req, res) => {

    const { token, password } = req.body || {};

    if (
        typeof token !== 'string' ||
        !/^[a-f0-9]{64}$/.test(token)
    ) {
        return res.status(400).json({
            erro: 'Link inválido ou expirado.'
        });
    }

    if (
        typeof password !== 'string' ||
        password.length < 8 ||
        Buffer.byteLength(password, 'utf8') > 72
    ) {
        return res.status(400).json({
            erro: 'A palavra-passe deve ter pelo menos 8 caracteres e não ultrapassar 72 bytes.'
        });
    }

    let ligacao;

    try {

        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        ligacao = await pool.connect();

        await ligacao.query('BEGIN');

        const resultado = await ligacao.query(
            `SELECT u.id_utilizador
             FROM utilizador u
             INNER JOIN recuperacao_password r
             ON r.id_utilizador = u.id_utilizador
             WHERE r.token_hash = $1
             AND r.utilizado = false
             AND r.data_expiracao > NOW()
             AND u.ativo = true
             FOR UPDATE OF u`,
            [tokenHash]
        );

        const pedido = resultado.rows[0];

        if (!pedido) {

            await ligacao.query('ROLLBACK');

            return res.status(400).json({
                erro: 'Link inválido ou expirado.'
            });
        }

        // Consumir o código apenas uma vez
        const consumo = await ligacao.query(
            `UPDATE recuperacao_password
             SET utilizado = true
             WHERE token_hash = $1
             AND utilizado = false
             AND data_expiracao > NOW()
             RETURNING id_recuperacao`,
            [tokenHash]
        );

        if (consumo.rowCount !== 1) {

            await ligacao.query('ROLLBACK');

            return res.status(400).json({
                erro: 'Link inválido ou expirado.'
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        await ligacao.query(
            `UPDATE utilizador
             SET password_hash = $1
             WHERE id_utilizador = $2`,
            [passwordHash, pedido.id_utilizador]
        );

        // Invalidar todos os outros pedidos
        await ligacao.query(
            `UPDATE recuperacao_password
             SET utilizado = true
             WHERE id_utilizador = $1`,
            [pedido.id_utilizador]
        );

        await ligacao.query('COMMIT');

        return res.json({
            mensagem: 'Palavra-passe redefinida com sucesso!'
        });

    } catch (erro) {

        if (ligacao) {
            await ligacao.query('ROLLBACK').catch(() => {});
        }

        console.error('Erro ao redefinir palavra-passe.');

        return res.status(500).json({
            erro: 'Não foi possível redefinir a palavra-passe.'
        });

    } finally {

        if (ligacao) {
            ligacao.release();
        }
    }
});

module.exports = router;