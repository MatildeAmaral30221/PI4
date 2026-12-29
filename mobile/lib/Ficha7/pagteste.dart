import 'package:flutter/material.dart';
import 'encaminhamento.dart';
import 'fotografias.dart';
import 'tema.dart';

// Página PROVISÓRIA para testar as partes da Rute (fotografias e encaminhamento)
// enquanto a página do detalhe do trabalho (dos colegas) não existe.
// Escreve-se o número do trabalho e aparecem as duas peças.
// Quando a página dos colegas estiver feita, esta página pode ser apagada.
class PaginaTeste extends StatefulWidget {
  const PaginaTeste({super.key, required this.colaborador});

  final bool colaborador;

  @override
  State<PaginaTeste> createState() => _PaginaTesteState();
}

class _PaginaTesteState extends State<PaginaTeste> {
  final TextEditingController _numero = TextEditingController();
  int? _idTrabalho;

  @override
  void dispose() {
    _numero.dispose();
    super.dispose();
  }

  void _abrir() {
    final id = int.tryParse(_numero.text.trim());
    setState(() => _idTrabalho = id);
    FocusScope.of(context).unfocus(); // esconde o teclado
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('Trabalhos',
            style: TextStyle(fontSize: 24, fontWeight: FontWeight.w600, color: Cores.texto)),
        const SizedBox(height: 4),
        const Text('Teste das fotografias e do encaminhamento.',
            style: TextStyle(fontSize: 13, color: Cores.secundaria)),
        const SizedBox(height: 20),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _numero,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Número do trabalho'),
                onSubmitted: (_) => _abrir(),
              ),
            ),
            const SizedBox(width: 10),
            ElevatedButton(onPressed: _abrir, child: const Text('Abrir')),
          ],
        ),
        const SizedBox(height: 20),
        if (_idTrabalho != null) ...[
          Text('Trabalho #$_idTrabalho',
              style: const TextStyle(fontSize: 18, color: Cores.texto)),
          const SizedBox(height: 12),
          // Encaminhar: só para o colaborador
          if (widget.colaborador) BotaoEncaminhar(idTrabalho: _idTrabalho!),
          if (widget.colaborador) const SizedBox(height: 12),
          // key: obriga a recarregar as fotografias quando muda o trabalho
          SeccaoFotografias(key: ValueKey(_idTrabalho), idTrabalho: _idTrabalho!),
        ],
      ],
    );
  }
}
