# Permissões

Todas as verificações acontecem no **backend**. Esconder botões no frontend é só conveniência. Objetos sem permissão respondem **404**, para não revelar a existência por UUID.

## Contexto da sessão

| Perfis do usuário | Ao entrar |
|---|---|
| ALUNO | Contexto ALUNO |
| DOCENTE | Contexto DOCENTE |
| ADMIN | Contexto ADMIN |
| ADMIN + DOCENTE | Tela “ENTRAR COMO ADMIN / ENTRAR COMO DOCENTE”; troca possível depois |
| Docente pendente ou rejeitado | Somente a página “aguardando aprovação” |

Rotas `/admin/*` exigem o contexto ADMIN; `/docente/*` e `/apresentador/*`, o contexto DOCENTE; `/aluno/*`, o contexto ALUNO. Os perfis são relidos do banco a cada requisição, então uma remoção vale imediatamente.

## Matriz por objeto

| Objeto | ALUNO (autor) | Orientador | Examinador da banca | Apresentador do evento | ADMIN | Público |
|---|---|---|---|---|---|---|
| Título, resumo, artigo e apresentação | ✅ | ✅ | ✅ | ✅ (arquivos e título) | Lista de trabalhos (sem arquivos) | Título na programação |
| Notas individuais | — | ✅ (todas) | Somente a própria | — | — | — |
| ATA (durante o fluxo) | Somente na sua vez | Na sua vez + original e versão parcialmente assinada a qualquer momento | Idem | — | — | — |
| ATA final | ✅ | ✅ | ✅ | — | — | — |
| Declaração gerada | ✅ | ✅ (orientador ativo) | — | — | — | — |
| Parecer do avaliador | ✅ (leitura) | ✅ (próprio + leitura dos demais) | ✅ (próprio + leitura dos demais) | — | — | — |
| Votos de premiação | — | Próprios votos | Próprios votos | Contagem do evento | Contagem e cadastro de premiações | — |
| Declaração assinada | ✅ | ✅ (orientador ativo) | — | — | — | — |
| Anais/apresentações (rascunho) | — | — | — | ✅ conferir/publicar | Situação | — |
| Anais/apresentações publicados | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

O ADMIN **não** recebe acesso automático às ATAs nem às declarações. Um eventual acesso excepcional depende de regra institucional ainda não definida.

## Ações por perfil

- **ADMIN**: eventos, sessões, apresentadores, programação, usuários, aprovação de docentes, redefinição de acesso (exceto da própria conta), perfis ADMIN/DOCENTE (nunca em conta de aluno; o último ADMIN não pode ser removido), vínculos, critérios gerais, dados institucionais, fila de documentos, auditoria, associação de qualquer trabalho a evento e designação da banca de qualquer trabalho e reabertura de qualquer avaliação enviada, em qualquer situação (página “Trabalhos (TCCs)”; se houver ATA, ela é cancelada) e exceção de evento passado.
- **DOCENTE (orientador do trabalho)**: associar evento futuro, definir banca, critérios extras, reabrir avaliação, gerar, regenerar ou reiniciar a ATA e baixar a declaração assinada.
- **DOCENTE (membro da banca)**: avaliar (nota e parecer), baixar a ATA original/parcial e assinar na sua vez.
- **DOCENTE (qualquer)**: votar em até dois trabalhos por premiação dos eventos em votação.
- **APRESENTADOR**: ordenar a programação, gerar apresentações e anais, conferir e publicar (se tiver a permissão `pode_publicar`).
- **ALUNO**: o próprio trabalho, arquivos, orientador, declaração e assinatura da própria ATA.
