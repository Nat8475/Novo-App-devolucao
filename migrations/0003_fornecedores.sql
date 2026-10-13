CREATE TABLE `fornecedores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cnpj` text NOT NULL,
	`raiz_cnpj` text NOT NULL,
	`razao_social` text NOT NULL,
	`inscricao_estadual` text DEFAULT '' NOT NULL,
	`endereco` text DEFAULT '' NOT NULL,
	`cidade` text DEFAULT '' NOT NULL,
	`uf` text DEFAULT '' NOT NULL,
	`codigo_havan` text DEFAULT '' NOT NULL,
	`filial_id` integer,
	`emails` text DEFAULT '[]' NOT NULL,
	`copia_contatos` integer DEFAULT false NOT NULL,
	`freetime_dias` integer,
	`alerta` text DEFAULT '{"desligado":false,"prazoDias":null,"prazoPorTipo":null,"frequencia":null}' NOT NULL,
	`ativo` integer DEFAULT true NOT NULL,
	`origem` text NOT NULL,
	`criado_por_nfd` text,
	`dados_do_xml` integer DEFAULT false NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`filial_id`) REFERENCES `filiais`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fornecedores_cnpj_unico` ON `fornecedores` (`cnpj`);--> statement-breakpoint
CREATE INDEX `fornecedores_raiz` ON `fornecedores` (`raiz_cnpj`);--> statement-breakpoint
CREATE INDEX `fornecedores_filial` ON `fornecedores` (`filial_id`);--> statement-breakpoint
CREATE INDEX `fornecedores_codigo_havan` ON `fornecedores` (`codigo_havan`);--> statement-breakpoint
CREATE TABLE `fornecedores_comerciais` (
	`fornecedor_id` integer NOT NULL,
	`comercial_id` integer NOT NULL,
	PRIMARY KEY(`fornecedor_id`, `comercial_id`),
	FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`comercial_id`) REFERENCES `comerciais`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `fornecedores_comerciais_comercial` ON `fornecedores_comerciais` (`comercial_id`);