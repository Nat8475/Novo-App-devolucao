-- Empresas emissoras dos requisitos §6.7 e o uso delas em cada documento (rodada 3b).
-- Inscrição estadual, endereço, telefone e e-mail ficam para o Admin preencher.
INSERT INTO `empresas_emissoras` (`razao_social`, `papel`, `cnpj`, `cidade`, `uf`)
VALUES
  ('Transben Transportes LTDA', 'Matriz financeira', '03523549000159', 'Brusque', 'SC'),
  ('TB Transportes Rodoviários EIRELI', 'Matriz operacional', '12140895000149', 'Barra Velha', 'SC');
--> statement-breakpoint
-- Timbrado: matriz financeira. Carimbo do comunicado e dos documentos de carga: matriz
-- operacional. Local e data: Barra Velha (matriz operacional).
INSERT INTO `configuracoes` (`chave`, `valor`)
SELECT
  'documentosEmpresas',
  json_object(
    'comunicado', json_object('timbrado', f.id, 'carimbo', o.id, 'local', o.id),
    'ficha002', json_object('timbrado', f.id, 'carimbo', NULL, 'local', o.id),
    'protocolo', json_object('timbrado', NULL, 'carimbo', NULL, 'local', o.id),
    'documentosCarga', json_object('timbrado', f.id, 'carimbo', o.id, 'local', o.id),
    'relatorios', json_object('timbrado', f.id, 'carimbo', NULL, 'local', NULL)
  )
FROM `empresas_emissoras` f, `empresas_emissoras` o
WHERE f.`cnpj` = '03523549000159' AND o.`cnpj` = '12140895000149';
