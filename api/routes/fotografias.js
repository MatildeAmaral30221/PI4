const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { obterTrabalhoAcessivel } = require('../utils/acessoTrabalho');
const { VISIBILIDADE } = require('../config/estados');
const { criarRecetor, enviarParaCloudinary, apagarDoCloudinary } = require('../utils/cloudinary');

// mergeParams: permite ler o :idTrabalho definido no server.js
const router = express.Router({ mergeParams: true });
router.use(verificarToken);

// Só aceita imagens JPG, PNG e WEBP
const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];
const receberFotografia = criarRecetor(
  (ficheiro) => TIPOS_IMAGEM.includes(ficheiro.mimetype),
  'Só são aceites imagens JPG, PNG ou WEBP'
);

// GET /trabalhos/:idTrabalho/fotografias — fotografias do trabalho
//   Cliente: as visíveis ao cliente e as que ele próprio enviou
//   Laboratório: todas
//   200 = OK · 401 = sem sessão · 404 = trabalho não existe ou sem acesso
router.get('/', async (req, res) => {
  try {
    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });

    const soCliente = req.utilizador.perfil === 'cliente';
    const { rows } = await pool.query(
      `SELECT f.id_fotografia, f.caminho_ficheiro, f.descricao, f.visibilidade,
              f.data_upload, f.id_utilizador, u.nome AS autor
         FROM fotografia f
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

// POST /trabalhos/:idTrabalho/fotografias — enviar uma fotografia
//   Formulário (form-data): ficheiro = a imagem · descricao = texto (opcional)
//                           visibilidade = "interna" ou "cliente" (só o laboratório escolhe)
//   O cliente envia sempre como "cliente" (o laboratório vê tudo)
//   201 = criada · 400 = falta a imagem ou tipo errado · 404 = trabalho não existe
router.post('/', receberFotografia, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ erro: 'Escolha uma imagem (campo "ficheiro")' });

    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });

    const visibilidade = req.utilizador.perfil === 'cliente'
      ? VISIBILIDADE.CLIENTE
      : (req.body.visibilidade || VISIBILIDADE.INTERNA);
    if (!Object.values(VISIBILIDADE).includes(visibilidade)) {
      return res.status(400).json({ erro: 'A visibilidade deve ser "interna" ou "cliente"' });
    }

    // 1. Enviar a imagem para o Cloudinary (pasta própria de cada trabalho)
    const enviado = await enviarParaCloudinary(req.file, `pi4/trabalho_${trabalho.id_trabalho}/fotografias`, 'image');

    // 2. Guardar o link na base de dados
    const { rows } = await pool.query(
      `INSERT INTO fotografia (id_trabalho, id_utilizador, caminho_ficheiro, descricao, data_upload, visibilidade)
       VALUES ($1, $2, $3, $4, NOW(), $5)
       RETURNING *`,
      [trabalho.id_trabalho, req.utilizador.id_utilizador, enviado.secure_url,
       req.body.descricao ? req.body.descricao.trim() : null, visibilidade]
    );
    res.status(201).json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /trabalhos/:idTrabalho/fotografias/:idFotografia — apagar uma fotografia
//   Só quem a enviou ou o administrador
//   200 = apagada · 403 = sem permissão · 404 = não existe
router.delete('/:idFotografia', async (req, res) => {
  try {
    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });

    const { rows } = await pool.query(
      'SELECT * FROM fotografia WHERE id_fotografia = $1 AND id_trabalho = $2',
      [req.params.idFotografia, trabalho.id_trabalho]
    );
    const foto = rows[0];
    if (!foto) return res.status(404).json({ erro: 'Fotografia não encontrada' });

    if (req.utilizador.perfil !== 'administrador' && foto.id_utilizador !== req.utilizador.id_utilizador) {
      return res.status(403).json({ erro: 'Só quem enviou a fotografia (ou o administrador) a pode apagar' });
    }

    await pool.query('DELETE FROM fotografia WHERE id_fotografia = $1', [foto.id_fotografia]);
    await apagarDoCloudinary(foto.caminho_ficheiro, 'image');
    res.json({ mensagem: 'Fotografia apagada' });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;
