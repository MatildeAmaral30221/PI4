const jwt = require('jsonwebtoken');

// Verifica se o pedido traz um token válido
function verificarToken(req, res, next) {
  const cabecalho = req.headers.authorization || '';
  const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : null;

  if (!token) {
    return res.status(401).json({ erro: 'Sessão não iniciada' });
  }

  try {
    req.utilizador = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ erro: 'Sessão inválida ou expirada' });
  }
}

// Só deixa passar os perfis indicados
function exigirPerfil(...perfis) {
  return (req, res, next) => {
    if (!perfis.includes(req.utilizador.perfil)) {
      return res.status(403).json({ erro: 'Sem permissão' });
    }
    next();
  };
}

module.exports = { verificarToken, exigirPerfil };