## Purpose

Permitir que todas as pessoas vinculadas a um processo acompanhem seus marcos institucionais em uma linha do tempo segura, paginada e compreensível, preservando detalhes operacionais e de auditoria conforme a autorização de cada perfil.

## ADDED Requirements

### Requirement: Linha do tempo institucional para participantes do processo

O sistema SHALL disponibilizar a linha do tempo institucional a toda pessoa com participação efetiva no processo e a pessoas com acesso administrativo autorizado. O backend MUST decidir a visibilidade de cada evento e MUST NOT depender do frontend para ocultar conteúdo restrito.

#### Scenario: Participante consulta o processo
- **WHEN** proponente, patrocinador, grupo gestor, participante técnico ou laboratório com designação efetiva abre a linha do tempo de um processo acessível
- **THEN** o sistema apresenta os marcos institucionais autorizados daquele processo

#### Scenario: Pessoa sem acesso consulta o processo
- **WHEN** uma pessoa sem participação efetiva nem permissão administrativa solicita a linha do tempo
- **THEN** o sistema recusa a consulta sem revelar a existência, os eventos ou os participantes do processo

#### Scenario: Acesso é removido
- **WHEN** a designação que concedia acesso deixa de ser efetiva antes de uma nova consulta
- **THEN** o sistema revalida a autorização e não mantém eventos protegidos acessíveis por estado local ou cache

### Requirement: Marcos compartilhados do ciclo do processo

A linha do tempo institucional SHALL representar, quando ocorrerem, criação do processo, envio da submissão, decisão de triagem, definição ou alteração de cargos e laboratórios, conclusão das entregas técnicas, homologação da estrutura, recebimento de amostras, registro ou resolução de não conformidades e encerramento do processo. Eventos técnicos intermediários MUST NOT substituir o marco de negócio correspondente.

#### Scenario: Patrocinador é definido
- **WHEN** a BraCVAM conclui a definição do patrocinador
- **THEN** os participantes autorizados recebem um marco institucional que identifica a definição do cargo e sua data

#### Scenario: Laboratório é definido
- **WHEN** a BraCVAM define, substitui ou revoga um laboratório líder ou participante
- **THEN** a linha do tempo registra o tipo de alteração, o papel laboratorial e a referência apresentável autorizada do laboratório

#### Scenario: Entrega técnica é concluída
- **WHEN** preparação de amostras, plano estatístico, homologação ou outra entrega relevante é concluída
- **THEN** a linha do tempo apresenta um marco de conclusão com a atividade e a rodada aplicável

### Requirement: Conteúdo seguro e apresentável dos eventos

Cada evento SHALL fornecer código estável, instante inequívoco, contexto de negócio suficiente para gerar uma mensagem localizada e referências apresentáveis autorizadas de ator, pessoa designada, cargo, atividade e laboratório quando aplicáveis. O sistema MUST NOT exigir acesso ao diretório administrativo para explicar um evento e MUST NOT expor e-mail, token de convite, credencial, justificativa restrita ou identificador técnico desnecessário.

#### Scenario: Designação pode revelar a pessoa
- **WHEN** a audiência do evento está autorizada a conhecer a pessoa designada
- **THEN** o evento fornece seu nome apresentável e o cargo sem expor e-mail ou dados administrativos

#### Scenario: Identidade deve permanecer restrita
- **WHEN** a audiência pode conhecer o marco, mas não a identidade ou o detalhe operacional associado
- **THEN** o sistema apresenta uma descrição institucional do acontecimento sem devolver o dado restrito

#### Scenario: Tipo futuro é recebido
- **WHEN** a API devolve um código de evento ainda desconhecido pelo frontend
- **THEN** a interface mantém data e fallback seguro sem mostrar JSON bruto, UUIDs ou chaves técnicas como mensagem principal

### Requirement: Separação entre marcos e auditoria operacional

O sistema SHALL oferecer uma visão institucional concisa como padrão. Eventos operacionais e de auditoria detalhada SHALL ser disponibilizados somente a audiências autorizadas e MUST permanecer separados da sequência principal para não confundir acompanhamento com diagnóstico técnico.

#### Scenario: Participante comum abre a linha do tempo
- **WHEN** a pessoa possui apenas uma participação local no processo
- **THEN** a visão padrão apresenta marcos compartilhados sem eventos internos como desbloqueios técnicos ou salvamentos intermediários

#### Scenario: BraCVAM consulta detalhes operacionais
- **WHEN** uma pessoa autorizada da BraCVAM solicita a auditoria operacional
- **THEN** o sistema permite consultar os eventos adicionais sem remover ou reordenar incorretamente os marcos institucionais

### Requirement: Paginação e ordenação completas

O sistema SHALL preservar a paginação e a ordenação publicadas pela API e MUST permitir alcançar todos os eventos autorizados sem truncamento silencioso. Novas páginas MUST ser conciliadas sem duplicar ou perder eventos.

#### Scenario: Histórico excede uma página
- **WHEN** a API informa que existem páginas adicionais
- **THEN** a interface oferece carregamento da próxima página e mantém os eventos já apresentados na ordem definida

#### Scenario: Página adicional falha
- **WHEN** uma página posterior não pode ser carregada
- **THEN** a interface preserva os eventos já confirmados, informa a falha e oferece nova tentativa sem reiniciar todo o histórico

#### Scenario: Não existem eventos visíveis
- **WHEN** a consulta autorizada retorna uma linha do tempo vazia
- **THEN** a interface apresenta um estado vazio informativo e não trata o resultado como erro

### Requirement: Apresentação reutilizável, localizada e acessível

A linha do tempo SHALL estar disponível a partir das áreas de processo usadas por proponente, patrocinador, grupo gestor, participantes técnicos, laboratórios e BraCVAM. Títulos, estados, ações, datas e nomes acessíveis SHALL respeitar o locale ativo em português do Brasil e inglês, enquanto nomes próprios e conteúdo institucional recebido MUST NOT ser traduzidos automaticamente.

#### Scenario: Perfil acessa seu módulo
- **WHEN** uma pessoa abre um processo por qualquer módulo autorizado
- **THEN** ela encontra uma ação consistente para abrir a mesma linha do tempo institucional daquele processo

#### Scenario: Idioma é alterado
- **WHEN** a pessoa troca o locale com a linha do tempo aberta
- **THEN** rótulos e datas são atualizados sem alterar nomes próprios, códigos ou conteúdo recebido da API

#### Scenario: Navegação por teclado
- **WHEN** a pessoa percorre, pagina ou fecha a linha do tempo usando teclado e tecnologia assistiva
- **THEN** a ordem, os nomes acessíveis, o foco e os anúncios de carregamento ou erro permanecem compreensíveis

### Requirement: Acompanhamento padronizado e compreensível por todos os cargos

O sistema SHALL oferecer uma página de acompanhamento com a mesma hierarquia visual para proponente, patrocinador, grupo gestor, estatístico, avaliador ad hoc, colaborador, laboratórios e BraCVAM. A página SHALL usar `GET /processes/{id}/progress` como fonte autoritativa das fases e atividades correntes, SHALL destacar a fase atual, a responsabilidade da sessão, a atividade em execução e as pendências para avanço. O histórico institucional SHALL ser acessível por um botão ao lado do nome do processo e abrir em modal, separado do percurso principal. A visão padrão MUST apresentar as fases como um percurso linear e MUST NOT reproduzir bifurcações, conectores, paralelismos, junções ou dependências internas do workflow.

#### Scenario: Participante abre o acompanhamento
- **WHEN** uma pessoa com participação efetiva abre um processo autorizado
- **THEN** ela identifica sem consultar outra tela em qual macroetapa o processo está, quem precisa agir e o que falta para avançar

#### Scenario: Participante abre o histórico pelo cabeçalho
- **WHEN** uma pessoa aciona o botão de histórico ao lado do nome do processo
- **THEN** o sistema abre um modal com designações e eventos em seções distintas, preserva a paginação e devolve o foco ao botão ao fechar

#### Scenario: Processo possui várias fases e atividades
- **WHEN** o contrato de progresso devolve fases concluídas, uma fase atual e fases futuras
- **THEN** a interface apresenta uma sequência linear de cartões recolhidos e de altura equivalente, enfatiza a fase atual e mantém fases concluídas e futuras visualmente secundárias

#### Scenario: Pessoa expande atividades de uma fase
- **WHEN** uma fase é expandida para mostrar suas atividades
- **THEN** o cartão cresce conforme o conteúdo e a página permite rolagem sem cortar as demais fases

#### Scenario: Atividades pertencem à mesma fase
- **WHEN** a fase atual contém várias atividades bloqueadas, em andamento, concluídas, canceladas ou condicionais
- **THEN** a interface apresenta cartões ordenados dentro da fase sem desenhar linhas, ramificações ou relações que a API não publica

#### Scenario: Pessoa exerce outro cargo em outro processo
- **WHEN** a mesma pessoa acompanha processos em cargos diferentes
- **THEN** a estrutura e a ordem dos blocos permanecem consistentes enquanto ações, instruções e conteúdo autorizado refletem cada participação efetiva

#### Scenario: BraCVAM precisa de detalhes operacionais
- **WHEN** uma pessoa autorizada da BraCVAM precisa consultar tarefas e dependências internas
- **THEN** o sistema oferece essa visão separadamente sem poluir o acompanhamento institucional padrão

### Requirement: Qualidade visual e hierarquia informacional do acompanhamento

O acompanhamento SHALL possuir acabamento visual institucional contemporâneo, amigável e refinado, implementado na camada de apresentação com CSS/Tailwind. A interface SHALL usar tipografia, espaçamento, proporção, superfícies, bordas, sombras sutis, ícones e cores semânticas para estabelecer hierarquia clara entre resumo, ação da sessão, fase atual, demais fases, atividades e histórico. O refinamento estético MUST preservar leitura rápida, compreensão intuitiva, contraste, foco visível e identificação dos estados sem depender exclusivamente de cor.

#### Scenario: Pessoa identifica a situação atual
- **WHEN** o acompanhamento termina de carregar
- **THEN** a combinação de posição, escala, contraste, espaçamento e tratamento de superfície torna a fase atual e uma eventual ação da sessão os elementos mais evidentes sem ocultar o percurso completo

#### Scenario: Estados diferentes são apresentados
- **WHEN** fases ou atividades concluídas, atuais, futuras, bloqueadas, canceladas ou condicionais aparecem juntas
- **THEN** cada estado possui tratamento visual coerente por cor, ícone, rótulo, borda ou superfície e permanece distinguível sem percepção de cor

#### Scenario: Processo possui conteúdo extenso
- **WHEN** existem muitas fases, atividades, nomes longos ou mais de uma tarefa acionável
- **THEN** a composição mantém ritmo, agrupamento, alinhamento e densidade controlada sem parecer vazia, excessivamente compacta ou visualmente caótica

#### Scenario: Largura ou zoom muda
- **WHEN** a página é usada em desktop, tablet, celular ou com zoom ampliado
- **THEN** a hierarquia visual é preservada, cartões e ações se reorganizam sem rolagem horizontal da página e o modal contextual usa o espaço disponível sem cortar conteúdo ou controles

#### Scenario: Movimento reduzido está ativo
- **WHEN** a pessoa prefere movimento reduzido
- **THEN** transições decorativas são removidas ou reduzidas sem eliminar feedback de estado, foco ou carregamento

### Requirement: Bloco Sua vez orientado pela responsabilidade atual

O acompanhamento SHALL apresentar um bloco **Sua vez** antes da progressão e do histórico. O sistema SHALL consultar as tarefas correntes do processo e SHALL tratar `can_act` ou o filtro autoritativo `actionable=true` como decisão de capacidade da sessão. Quando a sessão for responsável por uma tarefa acionável, o bloco SHALL explicar o que precisa ser feito e SHALL oferecer uma ação destacada para abrir o modal contextual correspondente. Quando não houver pendência da sessão, o bloco SHALL informar isso e SHALL explicar qual cargo ou referência apresentável autorizada está conduzindo a atividade atual.

#### Scenario: Estatístico precisa enviar o plano
- **WHEN** a tarefa de plano estatístico está acionável para a sessão com papel `statistician`
- **THEN** o bloco **Sua vez** explica a entrega esperada e oferece uma ação destacada que abre o modal autorizado do plano estatístico

#### Scenario: Outra pessoa aguarda o estatístico
- **WHEN** o plano estatístico está pendente, mas a sessão não é responsável por essa tarefa
- **THEN** o acompanhamento informa que o processo aguarda o estatístico ou seu nome apresentável autorizado, sem expor dados administrativos

#### Scenario: Sessão não possui pendência atual
- **WHEN** nenhuma tarefa acionável pertence à sessão
- **THEN** o bloco **Sua vez** informa que não há ação pendente e descreve de forma segura a atividade que está avançando

### Requirement: Macroetapas e pendências atuais separadas do histórico

O sistema SHALL condensar o estado corrente nas fases e atividades ordenadas de `GET /processes/{id}/progress` e SHALL apresentar separadamente o que falta para avançar. A fase atual, seus estados, execuções abertas e cargos visíveis SHALL vir do contrato de progresso; a capacidade de agir SHALL vir das tarefas correntes; datas e acontecimentos concluídos SHALL vir exclusivamente da linha do tempo persistida. O frontend MUST NOT fabricar relações entre atividades nem eventos históricos a partir do estado atual.

#### Scenario: Processo aguarda várias entregas
- **WHEN** uma macroetapa depende de atividades de cargos diferentes
- **THEN** a página resume as pendências em linguagem direta, identifica cada cargo autorizado e evita apresentar a matriz técnica completa do workflow

#### Scenario: Contrato não informa responsável apresentável
- **WHEN** a API informa a pendência, mas não fornece uma pessoa que a audiência possa identificar
- **THEN** a interface apresenta o cargo localizado como responsável sem consultar o diretório de usuários

#### Scenario: Histórico ainda não contém a conclusão
- **WHEN** o estado corrente muda, mas o evento institucional correspondente ainda não foi publicado
- **THEN** a interface atualiza o bloco de estado atual sem criar data ou acontecimento histórico inexistente

#### Scenario: Atividade concluída possui data registrada
- **WHEN** o backend publica `completed_at` para uma atividade concluída no progresso
- **THEN** o cartão mostra a data e a hora no locale ativo

#### Scenario: Data de conclusão ainda não foi publicada
- **WHEN** uma atividade está concluída, mas o contrato não informa `completed_at`
- **THEN** o cartão reserva discretamente o lugar da data e anuncia sua ausência de forma acessível, sem usar a data de designação ou um evento não associado à conclusão

#### Scenario: Cargo designado fica sem pessoa ativa
- **WHEN** uma designação concluída perde sua última pessoa ativa e o progresso informa que o cargo não está ocupado
- **THEN** o cartão da atividade mostra **Designação pendente** e mantém a edição autorizada disponível, sem alterar a contagem de tarefas concluídas ou a sequência autoritativa das fases

### Requirement: Edição autorizada de atividades concluídas

O acompanhamento SHALL oferecer **Editar** em uma atividade concluída quando a sessão possui autorização efetiva e o backend publica uma operação de revisão para aquela atividade. O controle SHALL abrir o workspace correspondente com os dados existentes, preservar a rastreabilidade da alteração e reconsultar o processo ao fechar. O frontend MUST NOT tratar o estado `COMPLETED` isoladamente como permissão de edição.

#### Scenario: BraCVAM revisa uma designação concluída
- **WHEN** a sessão possui permissão para manter a designação concluída
- **THEN** o cartão oferece **Editar** e abre a composição daquela atividade

#### Scenario: Atividade concluída não possui operação de revisão
- **WHEN** o backend não publica capacidade de editar ou reabrir a atividade
- **THEN** o cartão não oferece uma ação que levaria a uma mutação rejeitada

#### Scenario: Revisão é concluída
- **WHEN** uma alteração autorizada termina no workspace
- **THEN** o acompanhamento reconsulta progresso, tarefas e histórico e devolve o foco ao controle de edição

### Requirement: Ações específicas em modal contextual

O acompanhamento SHALL adaptar sua ação principal às capacidades efetivas da sessão. Toda ação iniciada pelo bloco **Sua vez** SHALL abrir um modal contextual, sem transformar cartões observacionais em controles. O modal MAY reutilizar um workspace especializado e SHALL preservar suas validações, autorização e estado de entrada. Atividades extensas SHALL usar um modal amplo no desktop e uma apresentação equivalente a tela cheia em viewport estreita.

#### Scenario: Atividade exige formulário complexo
- **WHEN** a tarefa atual exige campos, anexos ou validações próprias do cargo
- **THEN** o acompanhamento apresenta resumo e ação para abrir o workspace autorizado dentro de um modal, preservando dados, validações e regras do fluxo especializado

#### Scenario: Ação é concluída no modal
- **WHEN** a operação acionável termina com sucesso
- **THEN** o sistema fecha ou atualiza o modal conforme o fluxo, restaura o foco de forma previsível e reconsulta progresso, tarefas acionáveis e histórico sem fabricar a próxima etapa no cliente

#### Scenario: Modal é fechado sem concluir
- **WHEN** a pessoa cancela ou fecha uma ação com entrada ainda não enviada
- **THEN** o sistema aplica a política de preservação ou confirmação do workspace correspondente e devolve o foco ao controle que abriu o modal

#### Scenario: Pessoa sem responsabilidade observa a atividade
- **WHEN** a sessão pode acompanhar o processo, mas não executar a tarefa atual
- **THEN** ela recebe a explicação da espera sem controles que sugiram autorização para agir

