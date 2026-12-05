## ADDED Requirements

### Requirement: Linha do tempo geral no detalhe do Kanban

O detalhe de um processo no Kanban SHALL abrir a mesma linha do tempo institucional paginada oferecida aos demais perfis. Pessoas da BraCVAM com autorização adicional SHALL poder consultar a auditoria operacional separadamente, sem que a visão padrão seja limitada à triagem ou à primeira página de eventos.

#### Scenario: BraCVAM abre o histórico pelo Kanban
- **WHEN** uma pessoa autorizada aciona a linha do tempo de um processo no Kanban
- **THEN** o sistema apresenta os marcos institucionais do processo usando o componente compartilhado

#### Scenario: Histórico possui mais de vinte eventos
- **WHEN** a resposta informa páginas posteriores à primeira
- **THEN** o detalhe do Kanban permite carregar todos os eventos sem truncar o histórico

#### Scenario: BraCVAM solicita auditoria operacional
- **WHEN** a pessoa possui autorização para visualizar eventos operacionais e seleciona essa visão
- **THEN** o sistema consulta e apresenta os detalhes adicionais separados da linha do tempo institucional

