## Context

O backend publica `GET /processes/{id}/timeline` com envelope paginado e filtragem por usuário. No processo de demonstração consultado, a BraCVAM recebeu 41 eventos, o grupo gestor 14 e o proponente 5; a visão do grupo gestor continha essencialmente sua própria designação, sem marcos como definição do patrocinador ou de laboratórios. O histórico de participantes é igualmente filtrado e não substitui uma linha do tempo institucional.

No frontend, `services/Triagem.ts` normaliza a resposta paginada em um objeto sem paginação e consulta somente a página padrão. `TriageTimelineView` está acoplado à triagem, exibe poucos campos de contexto e é reutilizado apenas na triagem e no detalhe do Kanban. A rota interna de timeline já aceita qualquer papel local efetivo por meio da autorização de leitura, mas ignora `page`, `per_page` e uma futura seleção de audiência.

O OpenAPI passou a publicar `GET /processes/{id}/progress`, com todas as fases ordenadas, estado de cada fase, atividades, indicação de atividade condicional, execuções abertas, fase atual, cargos efetivos da sessão e ocupantes apresentáveis conforme a audiência. `GET /tasks` também publica o filtro `actionable=true` e `can_act`. O frontend atual ainda sintetiza o acompanhamento combinando tarefas, participantes e eventos e mistura estado corrente com marcos históricos; essa composição deixa de ser a fonte autoritativa.

## Goals / Non-Goals

**Goals:**

- Estabelecer um contrato de marcos institucionais visíveis a todos os participantes efetivos do processo.
- Preservar no servidor a decisão sobre audiência e conteúdo seguro de cada evento.
- Generalizar tipos, integração e apresentação para todos os módulos de processo.
- Oferecer uma página de acompanhamento com estrutura visual estável para todos os cargos e linguagem orientada a pessoas, não ao motor de workflow.
- Explicar de imediato a macroetapa atual, quem precisa agir, o que está sendo feito e o que falta para avançar.
- Apresentar todas as fases como um percurso linear, enfatizando a fase atual sem linhas, bifurcações ou representação do grafo de workflow.
- Abrir toda ação da sessão em modal contextual, reutilizando as regras dos workspaces especializados.
- Entregar uma interface visualmente rica e institucional, com refinamento de CSS proporcional à complexidade do processo e sem reduzir a tela a uma sequência de cartões genéricos.
- Manter paginação completa e permitir auditoria adicional à BraCVAM sem misturá-la à visão padrão.

**Non-Goals:**

- Transformar a linha do tempo em mecanismo de edição, mudança de fase ou execução de tarefas.
- Exibir a definição completa do workflow ou suas dependências como um grafo.
- Desenhar conectores, bifurcações, junções ou relações de dependência entre atividades.
- Expor a participantes comuns cartões de todas as tarefas, junções, execuções paralelas ou dependências internas do processo.
- Traduzir nomes próprios, justificativas escritas por pessoas ou conteúdo científico.
- Reconstruir histórico ausente no navegador a partir do estado atual de tarefas e participantes.

## Decisions

### 1. O backend publicará uma visão institucional explícita

O contrato de timeline será ampliado para distinguir uma visão institucional de uma visão operacional autorizada. A visão institucional será a padrão para participantes e conterá marcos de negócio; a operacional continuará sujeita a permissão específica da BraCVAM.

Isso é preferível a filtrar eventos no frontend porque o navegador não deve receber identidades, justificativas ou eventos que a audiência não pode conhecer. Também evita que cada módulo implemente uma política de segurança diferente.

### 2. Eventos terão contexto apresentável e neutro de idioma

O backend continuará devolvendo códigos estáveis, mas acrescentará referências seguras e estruturadas para ator, sujeito, cargo, atividade e laboratório quando a audiência puder vê-las. O frontend resolverá códigos de evento, cargos e estados nos dicionários pt-BR/en; nomes e textos recebidos serão preservados.

Não será feita consulta posterior ao diretório de usuários para transformar UUIDs em nomes. Essa alternativa falha para designações revogadas, amplia permissões administrativas e produz histórico inconsistente.

### 3. O domínio da timeline será separado da triagem

Os tipos gerais ficarão em `types/ProcessTimeline.ts`, o acesso externo em um serviço server-only próprio e a rota interna preservará o envelope publicado. Tipos específicos de triagem poderão referenciar o domínio compartilhado durante a migração, sem manter dois normalizadores concorrentes.

### 4. Paginação será incremental e estável

A interface solicitará páginas explícitas, preservará metadados e carregará mais eventos sob ação da pessoa. A ordenação visual padrão será do mais recente para o mais antigo, conciliando eventos por ID para impedir duplicidade quando novos eventos surgirem entre páginas.

Foi descartado carregar automaticamente todas as páginas: históricos longos aumentariam latência, uso de memória e custo do backend em qualquer abertura.

### 5. Haverá um componente compartilhado com duas camadas

`ProcessTimeline` apresentará os marcos institucionais com título, data, responsável autorizado e detalhes de negócio. Para a BraCVAM autorizada, um controle separado permitirá abrir a auditoria operacional. Eventos técnicos não serão intercalados por padrão com os marcos.

O componente será incorporado às páginas de processo já existentes de proponente, patrocinador, grupo gestor, composição/kanban e operações laboratoriais. A disponibilidade será determinada pelo acesso ao processo, não pelo nome global do perfil.

### 6. A API será a única fonte do histórico

O frontend não inferirá eventos a partir de `progress`, tarefas atuais, alertas ou participantes ativos. Esses recursos descrevem estado corrente e podem omitir revogações, rodadas e atores; sintetizá-los produziria uma auditoria falsa.

### 7. O acompanhamento terá uma estrutura comum e conteúdo contextual

Todos os módulos usarão a mesma hierarquia: resumo do processo, **Sua vez**, **Onde o processo está** e **O que falta para avançar**. O histórico será aberto por um botão junto ao nome do processo, em modal com designações e eventos separados. Cores, títulos e ordem permanecerão consistentes para reduzir o esforço de interpretação quando uma pessoa exercer cargos diferentes em processos distintos.

O conteúdo será resolvido pelo processo e pelas capacidades efetivas da sessão. A página não será duplicada por perfil e não dependerá do tema visual global para decidir autorização. Proponente, patrocinador, grupo gestor, estatístico, avaliador ad hoc, colaborador e laboratórios verão a mesma estrutura, mas receberão somente contexto e ações autorizados.

### 8. `progress`, tarefas e histórico permanecerão fontes distintas

`GET /processes/{id}/progress` será a fonte autoritativa da fase atual, da sequência completa de fases, do estado das atividades, das execuções abertas e dos cargos apresentáveis. `GET /tasks` com o processo e `actionable=true`, ou o campo `can_act` de uma tarefa corrente, será a fonte autoritativa para decidir se a sessão pode agir. A linha do tempo continuará usando exclusivamente eventos persistidos. A interface não converterá tarefas atuais em eventos históricos nem reconstruirá datas de conclusão ausentes.

Quando a sessão for responsável por uma tarefa acionável, **Sua vez** mostrará a instrução e a ação correspondente. Quando outra pessoa precisar agir, a página informará que aguarda o cargo responsável ou a referência apresentável autorizada pelo backend, sem consultar o diretório administrativo nem expor identidade restrita.

### 9. Toda ação será iniciada em modal contextual

A área **Sua vez** mostrará uma ação apenas quando a tarefa for acionável para a sessão. O clique abrirá um modal contextual registrado por `activity_key`. Formulários científicos, uploads, avaliações, planos estatísticos, composição e recebimento de amostras reutilizarão seus componentes e regras dentro desse contêiner; atividades longas usarão modal amplo no desktop e tela cheia em viewport estreita. Pessoas sem capacidade verão apenas o estado de espera, sem botão desabilitado que sugira uma autorização futura.

Depois de uma mutação bem-sucedida, o cliente reconsultará progresso, tarefas acionáveis e timeline. O frontend não antecipará desbloqueios nem escolherá a próxima atividade. Ao fechar ou cancelar, o modal restaurará o foco ao acionador e respeitará a política de preservação de entrada do workspace incorporado.

Os cartões de atividades concluídas terão **Editar** somente quando a sessão puder revisar aquela execução. As designações já podem reutilizar o workspace de composição e sua autorização server-side; outras atividades dependem de um contrato de capacidade e de uma operação de revisão ou reabertura no backend. O frontend não abrirá formulários concluídos apenas porque existe um `PUT` de rascunho.

### 10. O acompanhamento será um percurso linear sem bifurcações

A visão principal apresentará as fases em ordem linear. Todas começarão recolhidas e terão alturas equivalentes, preenchendo a área disponível da tela; a fase atual terá maior contraste e destaque. Ao expandir uma fase, suas atividades aparecerão em cartões ordenados e a página poderá rolar, sem linhas, conectores, ramificações ou inferência de dependências. Estados condicionais bloqueados serão diferenciados de etapas futuras certas para não prometer um caminho que talvez não ocorra.

A BraCVAM poderá acessar detalhes operacionais e auditoria em controles separados quando autorizada, mas nem essa visão transformará o acompanhamento institucional em diagrama de workflow.

### 11. Chaves técnicas serão resolvidas localmente sem traduzir conteúdo humano

Chaves estáveis de fase, atividade, cargo e estado serão resolvidas nos dicionários `pt-BR` e `en`. Nomes próprios, nomes de laboratórios e conteúdo científico continuarão intactos. O `name` publicado pelo backend servirá apenas como fallback apresentável quando ainda não existir chave conhecida, sem alterar o identificador técnico enviado às operações.

### 12. O CSS formará um sistema visual expressivo, não uma decoração isolada

O acompanhamento adotará uma linguagem institucional contemporânea construída com Tailwind e, quando necessário, tokens ou utilitários em `app/globals.css`. A composição combinará superfícies em camadas, variações controladas de fundo, bordas semânticas, sombras suaves, escala tipográfica, espaçamento generoso e ícones consistentes. O objetivo é produzir profundidade e orientação visual sem recorrer a ornamentos desconectados do estado do processo.

O cabeçalho reunirá identidade e estado geral do processo. **Sua vez** terá o maior peso quando existir ação e uma apresentação tranquila quando a sessão estiver apenas acompanhando. A sequência de fases funcionará como orientação global compacta. A fase atual usará superfície, borda e contraste próprios e exibirá suas atividades com densidade equilibrada; fases concluídas e futuras permanecerão presentes, porém subordinadas. O histórico terá tratamento mais discreto para não competir com a situação corrente.

Estados usarão um vocabulário visual consistente, combinando texto, ícone e estilo de superfície: conclusão, andamento, espera, bloqueio, cancelamento, condição eventual e ação da sessão não dependerão apenas de cor. Cores de perfil ou módulo poderão fornecer acento, mas não alterarão a semântica dos estados nem a autorização.

Transições serão curtas e funcionais, aplicadas a expansão, abertura de modal, foco e atualização de estado. Não haverá animação ornamental contínua. `prefers-reduced-motion` eliminará deslocamentos não essenciais. Em viewport estreita, a mesma hierarquia será reorganizada verticalmente; o modal ocupará a tela quando isso melhorar leitura e operação. O CSS deverá suportar nomes longos, conteúdo variável, zoom e alto contraste sem corte ou rolagem horizontal da página.

## Risks / Trade-offs

- **[Backend não publica marcos para todas as audiências]** -> manter a funcionalidade atrás da resposta autorizada e validar o contrato com cada conta de demonstração antes de declarar a entrega completa.
- **[Payload apresentável expõe dados além do necessário]** -> definir allowlists por tipo de evento e testar respostas com proponente, patrocinador, grupo gestor, laboratórios e perfis técnicos.
- **[Eventos surgem durante a paginação e deslocam páginas]** -> conciliar por ID, ordenar novamente no cliente e permitir atualização explícita da primeira página.
- **[Códigos futuros não possuem tradução]** -> usar fallback seguro e genérico, sem renderizar JSON bruto ou identificadores como texto principal.
- **[Tela fica ruidosa em processos longos]** -> manter marcos como visão padrão, paginação incremental e auditoria operacional separada.
- **[Mensagem de espera revela uma identidade restrita]** -> o backend publica referência apresentável por audiência; na ausência dela, mostrar apenas o cargo localizado.
- **[Estado atual diverge do histórico]** -> apresentar cada fonte em bloco distinto, atualizar o snapshot atual sem fabricar evento e sinalizar indisponibilidade quando o contrato não fornecer contexto suficiente.
- **[Uma atividade acionável não possui modal registrado]** -> manter a tarefa visível, não oferecer destino incorreto e apresentar erro seguro de integração até existir um adaptador explícito por `activity_key`.
- **[Atividades condicionais parecem etapas obrigatórias]** -> usar o indicador `conditional`, linguagem de possibilidade e tratamento visual distinto enquanto estiverem bloqueadas.
- **[Refinamento visual vira excesso decorativo]** -> exigir que cada diferença de escala, cor, sombra ou superfície comunique hierarquia, estado ou possibilidade de ação e remover efeitos que não tenham função informacional.
- **[Tela fica visualmente genérica apesar de correta]** -> validar o conjunto completo em cenários reais de baixa e alta densidade e reservar uma etapa explícita de acabamento CSS após a estrutura funcional estar estável.

## Migration Plan

1. Publicar e validar no backend a audiência institucional, os códigos e os contextos seguros dos eventos.
2. Introduzir o domínio e a integração paginada compartilhados no frontend sem remover o consumo atual da triagem.
3. Migrar Kanban e triagem para o componente compartilhado e comparar os eventos exibidos.
4. Substituir a síntese local do estado corrente pela integração server-only com `GET /processes/{id}/progress` e pela consulta de tarefas acionáveis do processo.
5. Reconstruir a página compartilhada como percurso linear, com fases inicialmente recolhidas e de altura equivalente, atividades ordenadas ao expandir e histórico em modal acessível pelo cabeçalho.
6. Registrar os modais por `activity_key`, incorporar progressivamente os workspaces existentes e revalidar os três contratos após cada mutação.
7. Adicionar o acesso à linha do tempo nos módulos dos demais perfis, condicionado à autorização real do processo.
8. Remover os tipos e normalizadores antigos somente após validar paridade, paginação e autorização com cada cargo.

Em rollback, as entradas dos novos módulos podem ser ocultadas e Kanban/triagem podem retornar temporariamente ao componente anterior, sem alterar os eventos persistidos pelo backend.
