## Why

A API já registra eventos auditáveis do processo, mas a visibilidade atual entrega conjuntos muito diferentes por perfil e o frontend limita silenciosamente o histórico à primeira página. Proponente, patrocinador, grupo gestor, equipes técnicas e laboratórios precisam acompanhar os mesmos marcos institucionais do processo sem receber detalhes operacionais ou sensíveis que não lhes pertencem.

## What Changes

- Disponibilizar uma linha do tempo institucional do processo para toda pessoa com participação efetiva ou acesso administrativo autorizado ao processo.
- Separar marcos compartilhados do processo de eventos operacionais e de auditoria restritos, mantendo a filtragem e a proteção de dados no backend.
- Incluir entre os marcos compartilhados criação, submissão, decisão de triagem, definição ou alteração dos cargos e laboratórios, conclusão das entregas técnicas, homologação, recebimento de amostras, resolução de não conformidades e encerramento.
- Fornecer em cada evento compartilhado códigos estáveis e referências apresentáveis suficientes para a interface explicar o que aconteceu, sem exigir consultas administrativas nem expor identificadores ou conteúdo restrito desnecessário.
- Generalizar a linha do tempo hoje acoplada à triagem para um componente de processo reutilizável, paginado, localizado em português do Brasil e inglês e acessível nos módulos dos diferentes perfis.
- Padronizar uma página de acompanhamento do processo para proponente, patrocinador, grupo gestor, participantes técnicos, laboratórios e BraCVAM, preservando a mesma hierarquia visual e adaptando somente responsabilidades, ações e conteúdo autorizado de cada cargo.
- Destacar antes do histórico a macroetapa atual, o bloco **Sua vez**, o que outras pessoas estão fazendo e o que falta para o processo avançar, usando mensagens diretas e compreensíveis em vez do grafo operacional completo.
- Apresentar as fases como um percurso linear sem linhas ou bifurcações, com cartões inicialmente recolhidos e de altura equivalente, mantendo a fase atual visualmente dominante e permitindo rolagem quando atividades forem expandidas.
- Tratar a qualidade visual como parte funcional do acompanhamento: usar CSS para construir uma interface institucional contemporânea, expressiva, amigável e refinada, com hierarquia, profundidade, ritmo, estados e responsividade sem sacrificar legibilidade ou intuição.
- Quando a sessão for responsável pela atividade atual, apresentar uma ação destacada que abre o workspace correspondente em modal contextual; para as demais pessoas, explicar que o processo aguarda o cargo ou a pessoa apresentável autorizada concluir a etapa.
- Manter a auditoria detalhada da BraCVAM, permitindo que pessoas autorizadas consultem também eventos operacionais sem poluir a visão institucional padrão.
- Corrigir a rota interna e o serviço para preservar paginação, ordenação, falhas e filtros publicados pela API, sem truncar o histórico na primeira página.

## Capabilities

### New Capabilities

- `process-timeline`: acompanhamento padronizado e linha do tempo institucional e operacional do processo, com etapa atual, responsabilidades, pendências, visibilidade por audiência, paginação, conteúdo seguro, localização e acesso pelos diferentes perfis.

### Modified Capabilities

- `process-kanban`: o histórico aberto a partir do Kanban passa a usar a linha do tempo geral paginada e a distinguir marcos institucionais de auditoria operacional.

## Impact

- Contrato externo `GET /processes/{id}/timeline`, política de visibilidade dos eventos e payloads de contexto do backend.
- Tipos de domínio em `types/`, serviço server-only, Route Handler interno de timeline e componentes reutilizáveis do frontend.
- Página compartilhada de acompanhamento, sistema visual em CSS e telas de proponente, patrocinador, grupo gestor, participantes técnicos, laboratórios e Kanban BraCVAM.
- Dicionários `i18n/locales/pt-BR.json` e `i18n/locales/en.json`, formatação localizada de datas e nomes acessíveis.
- Testes de autorização, paginação, segurança do conteúdo, tradução e navegação com contas de demonstração dos diferentes perfis.
