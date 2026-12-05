## 1. Contrato e visibilidade do backend

- [x] 1.1 Ler a documentação instalada do Next.js 16.3.3 aplicável a Route Handlers, parâmetros de busca, cache e navegação antes de alterar a integração da timeline.
- [ ] 1.2 Inventariar com contas de demonstração os eventos e campos atualmente retornados por `GET /processes/{id}/timeline` para BraCVAM, proponente, patrocinador, grupo gestor, perfis técnicos e laboratórios.
- [ ] 1.3 Definir com o backend os códigos dos marcos institucionais, a seleção entre visão institucional e auditoria, a política de audiência e os contextos apresentáveis permitidos por tipo de evento.
- [ ] 1.4 Publicar no backend os marcos compartilhados de criação, submissão, triagem, designações, entregas técnicas, homologação, recebimento, não conformidades e encerramento.
- [ ] 1.5 Garantir no backend que toda participação efetiva possa consultar os marcos do processo e que detalhes operacionais, identidades e justificativas continuem filtrados por autorização.
- [ ] 1.6 Atualizar o OpenAPI com paginação, ordenação, seleção de visão, códigos, referências apresentáveis e respostas seguras de autorização.

## 2. Domínio e integração paginada

- [x] 2.1 Criar `types/ProcessTimeline.ts` para eventos, contexto allowlisted, paginação, ordenação e estados de interface do contrato atualmente publicado; referências apresentáveis e seleção de visão aguardam a API.
- [x] 2.2 Implementar normalizadores estritos para os campos atualmente publicados, timestamps, contexto allowlisted e envelope paginado, recusando estruturas inseguras sem expor JSON bruto.
- [x] 2.3 Criar serviço server-only de timeline que encaminhe página e tamanho e preserve status e códigos seguros do backend; seleção de visão aguarda publicação do contrato.
- [x] 2.4 Atualizar `GET /api/processes/[processId]/timeline` para validar query, sessão e acesso efetivo ao processo e devolver o envelope completo com `Cache-Control: no-store`.
- [x] 2.5 Remover a dependência dos tipos e da consulta não paginada de timeline do snapshot de triagem; Kanban e triagem passam a usar o componente compartilhado com paginação.

## 3. Componente compartilhado da linha do tempo

- [x] 3.1 Criar componente reutilizável com título do evento, data localizada e contexto allowlisted já publicado; ator, cargo e referências de negócio aguardam campos apresentáveis da API.
- [x] 3.2 Manter a visão institucional como padrão; o OpenAPI atual não publica seleção de visão nem capacidade de auditoria, portanto a interface não expõe esse controle.
- [x] 3.3 Implementar carregamento incremental, conciliação por ID, ordenação estável, atualização da primeira página e nova tentativa isolada para páginas posteriores.
- [x] 3.4 Implementar estados de carregamento, vazio, acesso perdido, erro inicial, erro de página posterior e fallback seguro para códigos futuros.
- [x] 3.5 Garantir tipografia legível, contraste, layout estreito, movimento reduzido, ordem de foco nativa e anúncios acessíveis.

## 4. Internacionalização e mensagens

- [x] 4.1 Adicionar chaves equivalentes em `pt-BR` e `en` para títulos, ações, estados, paginação, erros e fallback; códigos institucionais aguardam publicação da API.
- [x] 4.2 Localizar as datas, números e valores de contexto já publicados pelo locale ativo sem traduzir nomes próprios, códigos ou conteúdo recebido.
- [x] 4.3 Cobrir códigos de evento futuros com mensagem genérica segura que não apresente UUIDs, nomes de campos ou JSON bruto como conteúdo principal.

## 5. Integração nos módulos do processo

- [x] 5.1 Migrar a triagem e o detalhe do Kanban para o componente compartilhado e confirmar por contrato que ambos consultam a mesma timeline paginada.
- [x] 5.2 Adicionar acesso à linha do tempo no formulário de processo do proponente e no detalhe do processo do patrocinador.
- [x] 5.3 Adicionar acesso à linha do tempo no detalhe do grupo gestor; as áreas técnicas sem detalhe de processo dedicado aguardam endpoints e telas compatíveis.
- [x] 5.4 Adicionar acesso à linha do tempo na área de operações laboratoriais sem exibir contexto de cegamento ou dados de outros laboratórios.
- [x] 5.5 Preservar o processo selecionado no painel de timeline por meio do identificador local e validar acesso em cada consulta, sem depender do perfil global visual.

## 6. Testes e validação integrada

- [x] 6.1 Testar normalização, códigos conhecidos e futuros, conteúdo restrito, timestamps, ordenação, deduplicação e paginação com mais de vinte eventos.
- [x] 6.2 Testar falha inicial, falha de página posterior, atualização concorrente, acesso revogado e resposta malformada sem perder eventos já confirmados.
- [ ] 6.3 Validar com contas reais de demonstração que todos os perfis efetivos recebem os mesmos marcos institucionais e somente a BraCVAM autorizada recebe a auditoria adicional.
- [ ] 6.4 Confirmar por inspeção de rede que o navegador usa somente rotas internas e não recebe URL externa, cookie, e-mail, token de convite ou detalhe restrito.
- [ ] 6.5 Validar teclado, leitor de tela, foco, contraste, tipografia, telas estreitas, movimento reduzido e troca de idioma com a timeline aberta.
- [x] 6.6 Reexecutar `pnpm i18n:check`, `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, `git diff --check` e `openspec validate add-process-timeline-for-all-roles --strict` após integrar o contrato de progresso e os modais contextuais.

## 7. Acompanhamento padronizado por processo

- [x] 7.1 Confirmar no OpenAPI `GET /processes/{id}/progress` como contrato das fases, atividades, fase atual, execuções abertas e cargos apresentáveis, e `GET /tasks` com `actionable=true`/`can_act` como contrato da capacidade da sessão, sem inferir o grafo do workflow.
- [x] 7.2 Atualizar tipos, normalizadores e serviço server-only para consumir estritamente `ProcessProgress`, mantendo progresso corrente separado dos eventos históricos e recusando fases, atividades, cargos ou execuções malformadas.
- [x] 7.3 Reconstruir a página compartilhada com resumo, **Sua vez**, percurso linear de fases inicialmente recolhidas e de altura equivalente, atividades ordenadas ao expandir e histórico em modal aberto pelo cabeçalho, sem linhas, conectores ou bifurcações, responsiva e localizada em pt-BR/en.
- [x] 7.4 Consultar tarefas acionáveis do processo e resolver **Sua vez** exclusivamente por `actionable=true`/`can_act`, exibindo ação somente ao responsável e mensagem de espera segura aos demais participantes.
- [x] 7.5 Criar o registro explícito `activity_key` -> modal contextual e incorporar os workspaces existentes de submissão, composição, plano estatístico, avaliação ad hoc, amostras e recebimento sem duplicar formulários, autorização ou validações; atividades com formulário publicado pela API usam o adaptador dinâmico compartilhado.
- [x] 7.6 Migrar proponente, patrocinador, grupo gestor, estatístico, avaliador ad hoc, colaborador e laboratórios para a página compartilhada, preservando as restrições de navegação e autorização de cada módulo.
- [x] 7.7 Remover a mistura entre tarefas correntes e eventos no percurso visual, mantendo progresso, ações e auditoria como fontes e blocos separados e autorizados.
- [ ] 7.8 Testar por cargo a fase atual, tarefa própria, espera por outro responsável, atividade condicional, execução por laboratório, ausência de pendência, troca de idioma, telas estreitas e acesso direto revogado.
- [x] 7.9 Ao fechar o modal após uma ação, reconsultar progresso, tarefas acionáveis e timeline sem antecipar desbloqueios ou escolher a próxima atividade no cliente.
- [x] 7.10 Validar abertura e fechamento dos modais, contenção e restauração de foco, Escape, clique externo conforme política, confirmação de descarte, preservação de entrada, modal amplo no desktop e tela cheia em viewport estreita.
- [x] 7.11 Resolver as fases conhecidas pela ordem do fluxo de referência e as atividades, cargos e estados pelos códigos publicados nos dicionários `pt-BR` e `en`; conteúdo sem código conhecido usa o nome publicado como fallback.
- [x] 7.12 Construir o sistema visual do acompanhamento em CSS/Tailwind com superfícies em camadas, escala tipográfica, ritmo de espaçamento, bordas, sombras sutis, ícones e cores semânticas, dando maior peso a **Sua vez** e à fase atual sem transformar a tela em uma coleção de cartões genéricos.
- [x] 7.13 Refinar os estados concluído, atual, futuro, bloqueado, cancelado, condicional e acionável com combinações de rótulo, ícone, borda e superfície que não dependam somente de cor e mantenham contraste e foco visível.
- [ ] 7.14 Validar o acabamento visual com processos de baixa e alta densidade, nomes longos, múltiplas atividades, conteúdo localizado em pt-BR/en, desktop, tablet, celular, zoom ampliado, alto contraste e movimento reduzido, corrigindo cortes, vazios excessivos, compactação e rolagem horizontal.

## 8. Datas de conclusão das atividades

- [x] 8.1 Preparar os tipos, a normalização e os cartões para mostrar `completed_at` localizado quando a API publicar o campo e informar sua ausência de forma explícita.
- [ ] 8.2 Publicar no backend `completed_at` para cada atividade concluída em `GET /processes/{id}/progress`, com timestamp inequívoco e política de audiência compatível com o progresso.
- [ ] 8.3 Validar as datas com processos de demonstração que contenham atividades concluídas, repetidas e reabertas.

## 9. Edição de atividades concluídas

- [x] 9.1 Mostrar **Editar** nas designações concluídas que a sessão pode manter, reutilizar o modal de composição e reconsultar o acompanhamento ao fechar.
- [ ] 9.2 Publicar no backend capacidade de revisão por atividade concluída e operações autorizadas para reabrir ou editar as demais entregas, preservando histórico, rodadas e conflitos.
- [ ] 9.3 Integrar os workspaces de revisão das demais atividades conforme o contrato publicado, sem usar `can_act` de uma tarefa concluída como autorização implícita.
- [ ] 9.4 Validar com contas de demonstração edição permitida, acesso negado, cancelamento, data de conclusão após revisão e preservação do histórico.
