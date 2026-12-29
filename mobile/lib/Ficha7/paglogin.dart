import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'api.dart';
import 'tema.dart';
import 'widgets.dart';

class PaginaLogin extends StatefulWidget {
  const PaginaLogin({super.key});

  @override
  State<PaginaLogin> createState() => _PaginaLoginState();
}

class _PaginaLoginState extends State<PaginaLogin> {
  final TextEditingController _controladorEmail = TextEditingController();
  final TextEditingController _controladorPassword = TextEditingController();
  bool _cliente = true;
  bool _aEntrar = false; // true enquanto espera pela resposta da API
  String? _erro;        // mensagem de erro a mostrar por baixo do formulário

  void _escolherCliente() {
    setState(() {
      _cliente = true;
    });
  }

  void _escolherColaborador() {
    setState(() {
      _cliente = false;
    });
  }

  // AUTENTICAÇÃO: envia o email e a palavra-passe à API (POST /auth/login)
  Future<void> _entrar() async {
    final email = _controladorEmail.text.trim();
    final password = _controladorPassword.text;

    // 1. Confirmar que os campos estão preenchidos
    if (email.isEmpty || password.isEmpty) {
      setState(() => _erro = 'Preencha o email e a palavra-passe.');
      return;
    }

    setState(() {
      _aEntrar = true;
      _erro = null;
    });

    try {
      // 2. Pedir à API para iniciar sessão (guarda o token no telemóvel)
      final utilizador = await iniciarSessao(email, password);
      final perfil = utilizador['perfil'];
      final perfilEscolhido = _cliente ? 'cliente' : 'colaborador';

      // 3. A conta tem de ser do perfil escolhido (Cliente ou Colaborador)
      if (perfil != perfilEscolhido) {
        await Sessao.limpar();
        setState(() => _erro = _cliente
            ? 'Esta conta não é de cliente. Escolha "Colaborador".'
            : 'Esta conta não é de colaborador. Escolha "Cliente".');
        return;
      }

      // 4. Entrar na área do perfil
      if (!mounted) return;
      context.go(_cliente ? '/cliente' : '/colaborador');
    } on ErroApi catch (erro) {
      // 401 = email ou palavra-passe errados; 0 = API desligada
      setState(() => _erro = erro.estado == 401
          ? 'Email ou palavra-passe incorretos.'
          : erro.mensagem);
    } finally {
      if (mounted) setState(() => _aEntrar = false);
    }
  }

  @override
  void dispose() {
    _controladorEmail.dispose();
    _controladorPassword.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(32.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const LogoLab(tamanho: 90),
                const SizedBox(height: 40),
                const Text(
                  'Iniciar sessão',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 28, color: Cores.primaria),
                ),
                const Text(
                  'Aceda à sua conta para gerir e acompanhar os seus trabalhos.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 13, color: Cores.secundaria),
                ),
                const SizedBox(height: 24),
                Row(
                  children: [
                    Expanded(
                      child: _cliente
                          ? ElevatedButton(
                              onPressed: _escolherCliente,
                              child: const Text('Cliente'),
                            )
                          : OutlinedButton(
                              onPressed: _escolherCliente,
                              child: const Text('Cliente'),
                            ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _cliente
                          ? OutlinedButton(
                              onPressed: _escolherColaborador,
                              child: const Text('Colaborador'),
                            )
                          : ElevatedButton(
                              onPressed: _escolherColaborador,
                              child: const Text('Colaborador'),
                            ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                TextField(
                  controller: _controladorEmail,
                  decoration: const InputDecoration(
                    labelText: 'Email',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: _controladorPassword,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Palavra-passe',
                    border: OutlineInputBorder(),
                  ),
                ),
                TextButton(
                  onPressed: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Para recuperar a palavra-passe, contacte o laboratório.'),
                      ),
                    );
                  },
                  child: const Text('Esqueceu-se da palavra-passe?'),
                ),
                // Mensagem de erro (só aparece se houver erro)
                if (_erro != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Text(
                      _erro!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: Colors.red),
                    ),
                  ),
                ElevatedButton(
                  onPressed: _aEntrar ? null : _entrar,
                  child: Text(_aEntrar ? 'A entrar...' : 'Entrar'),
                ),
                const SizedBox(height: 24),
                const Text(
                  'LABORATÓRIO DE PRÓTESE DENTÁRIA',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 10, color: Cores.secundaria),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
