const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');
const { obterTrabalhoAcessivel } = require('../utils/acessoTrabalho');

const router = express.Router({ mergeParams: true });
router.use(verificarToken);

// GET /trabalhos/:idTrabalho/historico — tudo o que aconteceu a um trabalho, por ordem
//   Só para o laboratório: o histórico pode conter informação interna
//   (por exemplo, a justificação de um standby)
router.get('/', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  try {
    const trabalho = await obterTrabalhoAcessivel(req.utilizador, req.params.idTrabalho);
    if (!trabalho) return res.status(404).json({ erro: 'Trabalho não encontrado' });

    const { rows } = await pool.query(
      `SELECT h.id_historico, h.acao, h.descricao, h.estado_anterior, h.estado_novo,
              h.data_registo, h.id_utilizador, u.nome AS utilizador
         FROM historico h
         LEFT JOIN utilizador u ON u.id_utilizador = h.id_utilizador
        WHERE h.id_trabalho = $1
        ORDER BY h.data_registo ASC, h.id_historico ASC`,
      [trabalho.id_trabalho]
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;
