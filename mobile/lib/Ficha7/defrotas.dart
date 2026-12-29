import 'package:go_router/go_router.dart';
import 'pagarea.dart';
import 'paglogin.dart';

// Rotas da app.
// Por agora: o login e a página de cada área depois de entrar.
// As outras páginas são acrescentadas aqui pelos colegas.
final rotas = GoRouter(
  initialLocation: '/',
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const PaginaLogin(),
    ),
    GoRoute(
      path: '/cliente',
      builder: (context, state) => const PaginaArea(colaborador: false),
    ),
    GoRoute(
      path: '/colaborador',
      builder: (context, state) => const PaginaArea(colaborador: true),
    ),
  ],
);
