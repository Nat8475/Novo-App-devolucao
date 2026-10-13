CREATE TABLE `comerciais` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`email` text NOT NULL,
	`ativo` integer DEFAULT true NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	CONSTRAINT "comerciais_email_minusculo" CHECK("comerciais"."email" = lower("comerciais"."email"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `comerciais_email_unico` ON `comerciais` (`email`);--> statement-breakpoint
CREATE TABLE `filiais` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`codigo` text NOT NULL,
	`nome` text NOT NULL,
	`cnpj` text NOT NULL,
	`endereco` text DEFAULT '' NOT NULL,
	`cidade` text NOT NULL,
	`uf` text NOT NULL,
	`emails` text DEFAULT '[]' NOT NULL,
	`matriz` integer DEFAULT false NOT NULL,
	`ativa` integer DEFAULT true NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `filiais_codigo_unico` ON `filiais` (lower("codigo"));--> statement-breakpoint
CREATE UNIQUE INDEX `filiais_cnpj_unico` ON `filiais` (`cnpj`);--> statement-breakpoint
CREATE UNIQUE INDEX `filiais_uma_matriz` ON `filiais` (`matriz`) WHERE "filiais"."matriz" = 1;