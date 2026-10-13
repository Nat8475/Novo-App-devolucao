CREATE TABLE `comentarios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entidade` text NOT NULL,
	`entidade_id` integer NOT NULL,
	`texto` text NOT NULL,
	`mencoes` text DEFAULT '[]' NOT NULL,
	`autor_id` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`editado_em` integer,
	`excluido_em` integer,
	`excluido_por` integer,
	`motivo_exclusao` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`excluido_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `comentarios_entidade` ON `comentarios` (`entidade`,`entidade_id`,`criado_em`);--> statement-breakpoint
CREATE TABLE `comprovantes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`transferencia_id` integer NOT NULL,
	`confirmacao_id` integer,
	`tipo` text NOT NULL,
	`chave_r2` text NOT NULL,
	`nome` text NOT NULL,
	`mime` text NOT NULL,
	`tamanho` integer NOT NULL,
	`enviado_por` integer,
	`enviado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`transferencia_id`) REFERENCES `transferencias`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`confirmacao_id`) REFERENCES `confirmacoes_filial`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`enviado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `comprovantes_chave_r2_unica` ON `comprovantes` (`chave_r2`);--> statement-breakpoint
CREATE INDEX `comprovantes_transferencia` ON `comprovantes` (`transferencia_id`);--> statement-breakpoint
CREATE INDEX `comprovantes_confirmacao` ON `comprovantes` (`confirmacao_id`);--> statement-breakpoint
CREATE TABLE `conferencias` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`transferencia_id` integer NOT NULL,
	`status` text DEFAULT 'em-andamento' NOT NULL,
	`resultado` text,
	`divergente` integer DEFAULT false NOT NULL,
	`iniciada_por` integer NOT NULL,
	`iniciada_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`concluida_por` integer,
	`concluida_em` integer,
	FOREIGN KEY (`transferencia_id`) REFERENCES `transferencias`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`iniciada_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`concluida_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `conferencias_transferencia` ON `conferencias` (`transferencia_id`);--> statement-breakpoint
CREATE TABLE `conferencias_leituras` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`conferencia_id` integer NOT NULL,
	`id_cliente` text NOT NULL,
	`codigo` text DEFAULT '' NOT NULL,
	`gtin` text,
	`serie` text,
	`produto_id` integer,
	`nota_id` integer,
	`codigo_item` text,
	`pecas` integer DEFAULT 0 NOT NULL,
	`manual` integer DEFAULT false NOT NULL,
	`repetida` integer DEFAULT false NOT NULL,
	`lida_em` integer NOT NULL,
	`usuario_id` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`conferencia_id`) REFERENCES `conferencias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`produto_id`) REFERENCES `produtos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`nota_id`) REFERENCES `notas`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `conferencias_leituras_cliente` ON `conferencias_leituras` (`conferencia_id`,`id_cliente`);--> statement-breakpoint
CREATE INDEX `conferencias_leituras_caixa` ON `conferencias_leituras` (`conferencia_id`,`gtin`,`serie`);--> statement-breakpoint
CREATE TABLE `confirmacoes_filial` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`transferencia_id` integer NOT NULL,
	`link_id` integer NOT NULL,
	`entregue_em` integer NOT NULL,
	`recebedor` text NOT NULL,
	`observacoes` text DEFAULT '' NOT NULL,
	`situacao` text NOT NULL,
	`validado_por` integer,
	`validado_em` integer,
	`motivo_recusa` text DEFAULT '' NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`transferencia_id`) REFERENCES `transferencias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`link_id`) REFERENCES `links_filial`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`validado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `confirmacoes_filial_transferencia` ON `confirmacoes_filial` (`transferencia_id`,`situacao`);--> statement-breakpoint
CREATE TABLE `links_filial` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`transferencia_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`expira_em` integer NOT NULL,
	`revogado_em` integer,
	`revogado_por` integer,
	`aberto_em` integer,
	`lembrete_em` integer,
	`criado_por` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`transferencia_id`) REFERENCES `transferencias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`revogado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `links_filial_token_unico` ON `links_filial` (`token_hash`);--> statement-breakpoint
CREATE INDEX `links_filial_transferencia` ON `links_filial` (`transferencia_id`);--> statement-breakpoint
CREATE TABLE `produtos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fornecedor_id` integer NOT NULL,
	`codigo` text NOT NULL,
	`descricao` text DEFAULT '' NOT NULL,
	`pecas_por_embalagem` integer,
	`categoria` text DEFAULT '' NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `produtos_fornecedor_codigo` ON `produtos` (`fornecedor_id`,`codigo`);--> statement-breakpoint
CREATE TABLE `produtos_gtins` (
	`produto_id` integer NOT NULL,
	`gtin` text NOT NULL,
	`criado_por` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	PRIMARY KEY(`produto_id`, `gtin`),
	FOREIGN KEY (`produto_id`) REFERENCES `produtos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `produtos_gtins_gtin` ON `produtos_gtins` (`gtin`);--> statement-breakpoint
CREATE TABLE `transferencias` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fornecedor_id` integer NOT NULL,
	`status` text DEFAULT 'em-transferencia' NOT NULL,
	`tipo_frete` text NOT NULL,
	`frete_centavos` integer,
	`agendada_para` integer NOT NULL,
	`transportadora` text DEFAULT '' NOT NULL,
	`pedido` text DEFAULT '' NOT NULL,
	`motorista` text DEFAULT '' NOT NULL,
	`frota` text DEFAULT '[]' NOT NULL,
	`pallets` integer,
	`filial_id` integer,
	`observacoes` text DEFAULT '' NOT NULL,
	`entregue_em` integer,
	`recebedor` text DEFAULT '' NOT NULL,
	`cancelada_em` integer,
	`motivo_cancelamento` text DEFAULT '' NOT NULL,
	`criado_por` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`excluido_em` integer,
	`excluido_por` integer,
	`motivo_exclusao` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`filial_id`) REFERENCES `filiais`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`excluido_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `transferencias_fornecedor` ON `transferencias` (`fornecedor_id`);--> statement-breakpoint
CREATE INDEX `transferencias_status` ON `transferencias` (`status`,`agendada_para`);--> statement-breakpoint
CREATE INDEX `transferencias_filial` ON `transferencias` (`filial_id`);--> statement-breakpoint
CREATE INDEX `transferencias_excluido` ON `transferencias` (`excluido_em`);--> statement-breakpoint
CREATE TABLE `transferencias_notas` (
	`transferencia_id` integer NOT NULL,
	`nota_id` integer NOT NULL,
	`reaberta_em` integer,
	PRIMARY KEY(`transferencia_id`, `nota_id`),
	FOREIGN KEY (`transferencia_id`) REFERENCES `transferencias`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`nota_id`) REFERENCES `notas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `transferencias_notas_nota` ON `transferencias_notas` (`nota_id`);--> statement-breakpoint
CREATE TABLE `vendas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`motivo` text NOT NULL,
	`valor_centavos` integer NOT NULL,
	`data` integer NOT NULL,
	`numero_documento` text NOT NULL,
	`observacoes` text DEFAULT '' NOT NULL,
	`criado_por` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `vendas_data` ON `vendas` (`data`);--> statement-breakpoint
ALTER TABLE `arquivos` ADD `excluido_em` integer;--> statement-breakpoint
ALTER TABLE `arquivos` ADD `excluido_por` integer REFERENCES usuarios(id);--> statement-breakpoint
ALTER TABLE `arquivos` ADD `motivo_exclusao` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `emails` ADD `transferencia_id` integer REFERENCES transferencias(id);--> statement-breakpoint
CREATE INDEX `emails_transferencia` ON `emails` (`transferencia_id`);--> statement-breakpoint
ALTER TABLE `notas` ADD `venda_id` integer REFERENCES vendas(id);--> statement-breakpoint
ALTER TABLE `notas` ADD `saida_em` integer;--> statement-breakpoint
ALTER TABLE `notas` ADD `excluido_em` integer;--> statement-breakpoint
ALTER TABLE `notas` ADD `excluido_por` integer REFERENCES usuarios(id);--> statement-breakpoint
ALTER TABLE `notas` ADD `motivo_exclusao` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX `notas_venda` ON `notas` (`venda_id`);--> statement-breakpoint
CREATE INDEX `notas_excluido` ON `notas` (`excluido_em`);