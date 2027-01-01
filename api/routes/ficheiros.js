const express = require('express');
const path = require('path');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { obterTrabalhoAcessivel } = require('../utils/acessoTrabalho');
const { VISIBILIDADE } = require('../config/estados');
const { criarRecetor, enviarParaCloudinary, apagarDoCloudinary } = require('../utils/cloudinary');

// mergeParams: permite ler o :idTrabalho definido no server.js
const router = express.Router({ mergeParams: true });
router.use(verificarToken);

// Ficheiros aceites: modelos 3D (STL, PLY, OBJ) e PDF
const EXTENSOES = ['.stl', '.ply', '.obj', '.pdf'];
const extensao = (nome) => path.extname(nome || '').toLowerCase();

const receberFicheiro = criarRecetor(
  (ficheiro) => EXTENSOES.includes(extensao(ficheiro.originalname)),
  'Só são aceites ficheiros STL, PLY, OBJ ou PDF'
);

// GET /trabalhos/:idTrabalho/ficheiros — ficheiros do trabalho
//   Cliente: os visíveis ao cliente e os que ele próprio enviou
//   Laboratório: todos
//   200 = OK · 401 = sem sessão · 404 = trabalho não existe ou sem acesso
router.get('/', async (req, res) => {
  try {
    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });

    const soCliente = req.utilizador.perfil === 'cliente';
    const { rows } = await pool.query(
      `SELECT f.id_ficheiro, f.nome_ficheiro, f.tipo_ficheiro, f.caminho_ficheiro,
              f.visibilidade, f.data_upload, f.id_utilizador, u.nome AS autor
         FROM ficheiro f
         LEFT JOIN utilizador u ON u.id_utilizador = f.id_utilizador
        WHERE f.id_trabalho = $1
          ${soCliente ? 'AND (f.visibilidade = $2 OR f.id_utilizador = $3)' : ''}
        ORDER BY f.data_upload ASC`,
      soCliente
        ? [trabalho.id_trabalho, VISIBILIDADE.CLIENTE, req.utilizador.id_utilizador]
        : [trabalho.id_trabalho]
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /trabalhos/:idTrabalho/ficheiros — enviar um ficheiro (ex.: STL)
//   Formulário (form-data): ficheiro = o ficheiro
//                           visibilidade = "interna" ou "cliente" (só o laboratório escolhe)
//   201 = criado · 400 = falta o ficheiro ou tipo errado · 404 = trabalho não existe
router.post('/', receberFicheiro, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ erro: 'Escolha um ficheiro (campo "ficheiro")' });

    const trabalho = await obterTrabalhoAcessivel(
        req.utilizador,
        req.params.idTrabalho
    );

    if (!trabalho) {
        return res.status(404).json({
            erro: 'Trabalho não encontrado'
        });
    }

    // O cliente só pode enviar modelos 3D para trabalhos digitais.
    const extensaoFicheiro = extensao(req.file.originalname);

    if (
        req.utilizador.perfil === 'cliente' &&
        ['.stl', '.ply', '.obj'].includes(extensaoFicheiro) &&
        trabalho.natureza !== 'digital'
    ) {
        return res.status(400).json({
            erro: 'Só pode enviar modelos 3D para trabalhos digitais.'
        });
    }


    const visibilidade = req.utilizador.perfil === 'cliente'
      ? VISIBILIDADE.CLIENTE
      : (req.body.visibilidade || VISIBILIDADE.INTERNA);
    if (!Object.values(VISIBILIDADE).includes(visibilidade)) {
      return res.status(400).json({ erro: 'A visibilidade deve ser "interna" ou "cliente"' });
    }

    // 1. Enviar para o Cloudinary como ficheiro "raw" (não é imagem)
    const enviado = await enviarParaCloudinary(req.file, `pi4/trabalho_${trabalho.id_trabalho}/ficheiros`, 'raw');

    // 2. Guardar o nome, o tipo e o link na base de dados
    const { rows } = await pool.query(
      `INSERT INTO ficheiro (id_trabalho, id_utilizador, nome_ficheiro, tipo_ficheiro, caminho_ficheiro, data_upload, visibilidade)
       VALUES ($1, $2, $3, $4, $5, NOW(), $6)
       RETURNING *`,
      [trabalho.id_trabalho, req.utilizador.id_utilizador, req.file.originalname,
       extensao(req.file.originalname).slice(1), enviado.secure_url, visibilidade]
    );
    res.status(201).json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /trabalhos/:idTrabalho/ficheiros/:idFicheiro — apagar um ficheiro
//   Só quem o enviou ou o administrador
//   200 = apagado · 403 = sem permissão · 404 = não existe
router.delete('/:idFicheiro', async (req, res) => {
  try {
    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });

    const { rows } = await pool.query(
      'SELECT * FROM ficheiro WHERE id_ficheiro = $1 AND id_trabalho = $2',
      [req.params.idFicheiro, trabalho.id_trabalho]
    );
    const ficheiro = rows[0];
    if (!ficheiro) return res.status(404).json({ erro: 'Ficheiro não encontrado' });

    if (req.utilizador.perfil !== 'administrador' && ficheiro.id_utilizador !== req.utilizador.id_utilizador) {
      return res.status(403).json({ erro: 'Só quem enviou o ficheiro (ou o administrador) o pode apagar' });
    }

    await pool.query('DELETE FROM ficheiro WHERE id_ficheiro = $1', [ficheiro.id_ficheiro]);
    await apagarDoCloudinary(ficheiro.caminho_ficheiro, 'raw');
    res.json({ mensagem: 'Ficheiro apagado' });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;
