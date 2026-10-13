CREATE TABLE `auditoria` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ocorrido_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`usuario_id` integer,
	`usuario_email` text,
	`usuario_nome` text,
	`acao` text NOT NULL,
	`entidade` text,
	`entidade_id` text,
	`antes` text,
	`depois` text,
	`ip` text,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `auditoria_ocorrido` ON `auditoria` (`ocorrido_em`);--> statement-breakpoint
CREATE INDEX `auditoria_usuario` ON `auditoria` (`usuario_id`);--> statement-breakpoint
CREATE INDEX `auditoria_entidade` ON `auditoria` (`entidade`,`entidade_id`);--> statement-breakpoint
CREATE INDEX `auditoria_acao` ON `auditoria` (`acao`);--> statement-breakpoint
CREATE TABLE `cargos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`permissoes` text DEFAULT '[]' NOT NULL,
	`protegido` integer DEFAULT false NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cargos_nome_unico` ON `cargos` (lower("nome"));--> statement-breakpoint
CREATE TABLE `configuracoes` (
	`chave` text PRIMARY KEY NOT NULL,
	`valor` text NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_por` integer,
	FOREIGN KEY (`atualizado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sessoes` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`usuario_id` integer NOT NULL,
	`manter_conectado` integer DEFAULT false NOT NULL,
	`criada_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`ultimo_uso_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`expira_em` integer NOT NULL,
	`user_agent` text,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sessoes_usuario` ON `sessoes` (`usuario_id`);--> statement-breakpoint
CREATE INDEX `sessoes_expira` ON `sessoes` (`expira_em`);--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`nome` text NOT NULL,
	`foto_url` text,
	`cargo_id` integer NOT NULL,
	`ativo` integer DEFAULT true NOT NULL,
	`assinatura_arquivo` text,
	`preferencias` text DEFAULT '{}' NOT NULL,
	`ultimo_acesso_em` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`cargo_id`) REFERENCES `cargos`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "usuarios_email_minusculo" CHECK("usuarios"."email" = lower("usuarios"."email"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_email_unico` ON `usuarios` (`email`);--> statement-breakpoint
CREATE INDEX `usuarios_cargo` ON `usuarios` (`cargo_id`);