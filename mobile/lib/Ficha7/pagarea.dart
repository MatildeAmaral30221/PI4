import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'api.dart';
import 'tema.dart';
import 'widgets.dart';
import 'pagtrabalhos.dart';
import 'pagenotificacoes.dart';

// Ecrã principal depois do login, com o menu em baixo
// (Início, Trabalhos, Alertas, Perfil).
// O conteúdo de cada separador vai ser feito pelos colegas do grupo:
// por agora cada um mostra só uma mensagem provisória.
class PaginaArea extends StatefulWidget {
  const PaginaArea({super.key, required this.colaborador});

  final bool colaborador;

  @override
  State<PaginaArea> createState() => _PaginaAreaState();
}

class _PaginaAreaState extends State<PaginaArea> {
  int _selectedIndex = 0;

  void _onItemTapped(int index) {
    setState(() {
      _selectedIndex = index;
    });
  }

  // AUTENTICAÇÃO: apaga o token guardado e volta ao login
  Future<void> _terminarSessao() async {
    await Sessao.limpar();
    if (mounted) context.go('/');
  }

  @override
  Widget build(BuildContext context) {
    final nome = Sessao.utilizador?['nome'] ?? '';
    final area = widget.colaborador ? 'Área do colaborador' : 'Área do cliente';

    final List<Widget> separadores = <Widget>[
      _Provisoria(titulo: 'Olá, $nome', subtitulo: area),
      // Provisório: teste das fotografias e do encaminhamento (partes da Rute)
      PaginaTrabalhos(colaborador: widget.colaborador),
      widget.colaborador
    ? const _Provisoria(
        titulo: 'Alertas',
        subtitulo: 'Página de notificações do cliente.',
      )
    : const PaginaNotificacoes(),
      // Perfil: por agora só o nome e o botão de terminar sessão
      _Provisoria(
        titulo: 'Perfil',
        subtitulo: '$nome · $area',
        botao: ElevatedButton(
          onPressed: _terminarSessao,
          child: const Text('Terminar sessão'),
        ),
      ),
    ];

    return Scaffold(
      body: SafeArea(child: separadores.elementAt(_selectedIndex)),
      bottomNavigationBar: BottomNavigationBar(
        items: const <BottomNavigationBarItem>[
          BottomNavigationBarItem(icon: Icon(Icons.home), label: 'Início'),
          BottomNavigationBarItem(icon: Icon(Icons.description), label: 'Trabalhos'),
          BottomNavigationBarItem(icon: Icon(Icons.notifications), label: 'Alertas'),
          BottomNavigationBarItem(icon: Icon(Icons.person), label: 'Perfil'),
        ],
        currentIndex: _selectedIndex,
        onTap: _onItemTapped,
        // As cores (preto e dourado) vêm do tema, em tema.dart
      ),
    );
  }
}

// Conteúdo provisório de um separador (logótipo, título, texto e um botão opcional)
class _Provisoria extends StatelessWidget {
  const _Provisoria({required this.titulo, required this.subtitulo, this.botao});

  final String titulo;
  final String subtitulo;
  final Widget? botao;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32.0),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const LogoLab(tamanho: 70),
            const SizedBox(height: 32),
            Text(
              titulo,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 22, color: Cores.texto),
            ),
            const SizedBox(height: 8),
            Text(
              subtitulo,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 14, color: Cores.secundaria),
            ),
            if (botao != null) ...[
              const SizedBox(height: 32),
              botao!,
            ],
          ],
        ),
      ),
    );
  }
}
