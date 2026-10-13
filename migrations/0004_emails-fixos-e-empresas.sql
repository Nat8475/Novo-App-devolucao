CREATE TABLE `emails_fixos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`descricao` text DEFAULT '' NOT NULL,
	`tipos` text DEFAULT '[]' NOT NULL,
	`ativo` integer DEFAULT true NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	CONSTRAINT "emails_fixos_email_minusculo" CHECK("emails_fixos"."email" = lower("emails_fixos"."email"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `emails_fixos_email_unico` ON `emails_fixos` (`email`);--> statement-breakpoint
CREATE TABLE `empresas_emissoras` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`razao_social` text NOT NULL,
	`papel` text DEFAULT '' NOT NULL,
	`cnpj` text NOT NULL,
	`inscricao_estadual` text DEFAULT '' NOT NULL,
	`endereco` text DEFAULT '' NOT NULL,
	`cidade` text NOT NULL,
	`uf` text NOT NULL,
	`telefone` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `empresas_emissoras_cnpj_unico` ON `empresas_emissoras` (`cnpj`);