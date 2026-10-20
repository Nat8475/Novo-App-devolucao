CREATE TABLE `alertas_envios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tipo` text NOT NULL,
	`referencia` text DEFAULT '' NOT NULL,
	`periodo` text NOT NULL,
	`situacao` text NOT NULL,
	`quantidade` integer DEFAULT 0 NOT NULL,
	`detalhes` text DEFAULT '{}' NOT NULL,
	`email_id` integer,
	`relatorio_id` integer,
	`erro` text,
	`executado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`email_id`) REFERENCES `emails`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`relatorio_id`) REFERENCES `relatorios`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `alertas_envios_periodo_unico` ON `alertas_envios` (`tipo`,`referencia`,`periodo`);--> statement-breakpoint
CREATE INDEX `alertas_envios_data` ON `alertas_envios` (`executado_em`);--> statement-breakpoint
CREATE TABLE `campos_personalizados` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entidade` text NOT NULL,
	`nome` text NOT NULL,
	`tipo` text NOT NULL,
	`opcoes` text DEFAULT '[]' NOT NULL,
	`obrigatorio` integer DEFAULT false NOT NULL,
	`ajuda` text DEFAULT '' NOT NULL,
	`ordem` integer DEFAULT 0 NOT NULL,
	`ativo` integer DEFAULT true NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `campos_personalizados_nome_unico` ON `campos_personalizados` (`entidade`,lower("nome"));--> statement-breakpoint
CREATE INDEX `campos_personalizados_entidade` ON `campos_personalizados` (`entidade`,`ativo`,`ordem`);--> statement-breakpoint
CREATE TABLE `links_tv` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`token_hash` text NOT NULL,
	`token_cifrado` text NOT NULL,
	`aberto_em` integer,
	`revogado_em` integer,
	`revogado_por` integer,
	`criado_por` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`revogado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `links_tv_token_unico` ON `links_tv` (`token_hash`);--> statement-breakpoint
CREATE TABLE `notificacoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`tipo` text NOT NULL,
	`texto` text NOT NULL,
	`link` text,
	`entidade` text,
	`entidade_id` integer,
	`autor_id` integer,
	`dados` text DEFAULT '{}' NOT NULL,
	`lida_em` integer,
	`enviada_por_email_em` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `notificacoes_usuario` ON `notificacoes` (`usuario_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `notificacoes_nao_lidas` ON `notificacoes` (`usuario_id`) WHERE "notificacoes"."lida_em" is null;--> statement-breakpoint
CREATE INDEX `notificacoes_data` ON `notificacoes` (`criado_em`);--> statement-breakpoint
CREATE TABLE `relatorios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tipo` text NOT NULL,
	`titulo` text NOT NULL,
	`filtros` text DEFAULT '{}' NOT NULL,
	`periodo_inicio` integer,
	`periodo_fim` integer,
	`assinatura` text NOT NULL,
	`situacao` text DEFAULT 'gerando' NOT NULL,
	`gerador` text,
	`origem` text NOT NULL,
	`chave_r2` text,
	`tamanho` integer,
	`paginas` integer,
	`duracao_ms` integer,
	`erro` text,
	`criado_por` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`concluido_em` integer,
	`arquivo_apagado_em` integer,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `relatorios_data` ON `relatorios` (`criado_em`);--> statement-breakpoint
CREATE INDEX `relatorios_assinatura` ON `relatorios` (`assinatura`,`situacao`);--> statement-breakpoint
CREATE UNIQUE INDEX `relatorios_chave_r2_unica` ON `relatorios` (`chave_r2`) WHERE "relatorios"."chave_r2" is not null;--> statement-breakpoint
CREATE TABLE `selecoes_exportacao` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`tela` text DEFAULT 'notas' NOT NULL,
	`linha_por` text DEFAULT 'nota' NOT NULL,
	`campos` text DEFAULT '[]' NOT NULL,
	`formato` text,
	`dono_id` integer NOT NULL,
	`alcance` text DEFAULT 'eu' NOT NULL,
	`cargo_id` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`dono_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cargo_id`) REFERENCES `cargos`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `selecoes_exportacao_dono` ON `selecoes_exportacao` (`dono_id`);--> statement-breakpoint
CREATE INDEX `selecoes_exportacao_alcance` ON `selecoes_exportacao` (`alcance`);--> statement-breakpoint
CREATE TABLE `webhooks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`url` text NOT NULL,
	`ligado` integer DEFAULT true NOT NULL,
	`eventos` text DEFAULT '[]' NOT NULL,
	`segredo_cifrado` text NOT NULL,
	`segredo_ultimos4` text NOT NULL,
	`criado_por` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `webhooks_entregas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`webhook_id` integer NOT NULL,
	`evento` text NOT NULL,
	`evento_id` text NOT NULL,
	`mensagem` text NOT NULL,
	`situacao` text DEFAULT 'pendente' NOT NULL,
	`tentativas` integer DEFAULT 0 NOT NULL,
	`proxima_tentativa_em` integer DEFAULT (unixepoch('subsec') * 1000),
	`ultima_tentativa_em` integer,
	`status_http` integer,
	`resposta` text,
	`erro` text,
	`duracao_ms` integer,
	`reenviado_por` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`webhook_id`) REFERENCES `webhooks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reenviado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `webhooks_entregas_evento_unico` ON `webhooks_entregas` (`webhook_id`,`evento_id`);--> statement-breakpoint
CREATE INDEX `webhooks_entregas_historico` ON `webhooks_entregas` (`webhook_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `webhooks_entregas_fila` ON `webhooks_entregas` (`proxima_tentativa_em`) WHERE "webhooks_entregas"."situacao" in ('pendente', 'enviando');--> statement-breakpoint
CREATE INDEX `webhooks_entregas_data` ON `webhooks_entregas` (`criado_em`);--> statement-breakpoint
ALTER TABLE `fornecedores` ADD `campos_personalizados` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `notas` ADD `campos_personalizados` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `transferencias` ADD `campos_personalizados` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
CREATE INDEX `auditoria_acao_data` ON `auditoria` (`acao`,`ocorrido_em`);