CREATE TABLE `lancamentos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `lancamentos_data` ON `lancamentos` (`criado_em`);--> statement-breakpoint
CREATE TABLE `notas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`lancamento_id` integer NOT NULL,
	`chave` text,
	`documento` text NOT NULL,
	`tipo` text NOT NULL,
	`status` text NOT NULL,
	`numero` integer NOT NULL,
	`serie` integer NOT NULL,
	`emissao` integer NOT NULL,
	`cnpj_emitente` text NOT NULL,
	`fornecedor_id` integer NOT NULL,
	`nf_origem` text,
	`fornecedor_confere` integer DEFAULT true NOT NULL,
	`motivo` text DEFAULT '' NOT NULL,
	`percentual_devolvido` real,
	`itens` text DEFAULT '[]' NOT NULL,
	`volumes` integer DEFAULT 0 NOT NULL,
	`especie` text DEFAULT '' NOT NULL,
	`peso_bruto` real DEFAULT 0 NOT NULL,
	`peso_liquido` real DEFAULT 0 NOT NULL,
	`modalidade_frete` text DEFAULT '' NOT NULL,
	`valor_centavos` integer NOT NULL,
	`pallets` integer,
	`observacoes` text DEFAULT '' NOT NULL,
	`manual` integer DEFAULT false NOT NULL,
	`criado_por` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`lancamento_id`) REFERENCES `lancamentos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notas_chave_unica` ON `notas` (`chave`) WHERE "notas"."chave" is not null;--> statement-breakpoint
CREATE INDEX `notas_numero` ON `notas` (`cnpj_emitente`,`numero`,`serie`);--> statement-breakpoint
CREATE INDEX `notas_status` ON `notas` (`status`);--> statement-breakpoint
CREATE INDEX `notas_fornecedor` ON `notas` (`fornecedor_id`);--> statement-breakpoint
CREATE INDEX `notas_lancamento` ON `notas` (`lancamento_id`);--> statement-breakpoint
CREATE INDEX `notas_data` ON `notas` (`criado_em`);