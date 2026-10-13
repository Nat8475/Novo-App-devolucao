-- Cargo Administrador, pré-criado e protegido, com todas as permissões (requisitos §5.2).
-- O código trata o cargo protegido como tendo todas as permissões, inclusive as criadas depois.
INSERT INTO `cargos` (`nome`, `permissoes`, `protegido`)
VALUES (
  'Administrador',
  '["lancarNfd","lancamentoManual","consultar","gerenciarTransferencias","registrarEntrega","baixaVenda","conferencia","reabertura","lixeira","cadastrarFornecedores","cadastrarFiliais","publicarVisoes","gerenciarUsuarios","painelAdmin","backup","auditoria"]',
  true
);
