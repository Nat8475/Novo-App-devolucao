CREATE TABLE `emails` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tipo` text NOT NULL,
	`lancamento_id` integer,
	`fornecedor_id` integer,
	`principal_id` integer,
	`parte` integer DEFAULT 1 NOT NULL,
	`total_partes` integer DEFAULT 1 NOT NULL,
	`assunto` text NOT NULL,
	`para` text DEFAULT '[]' NOT NULL,
	`copia` text DEFAULT '[]' NOT NULL,
	`destinatarios_reais` text,
	`modo` text NOT NULL,
	`situacao` text NOT NULL,
	`agendado_para` integer,
	`enviado_em` integer,
	`anexos` text DEFAULT '{"fotos":0,"comunicados":0,"danfes":0,"xmls":0}' NOT NULL,
	`tamanho` integer,
	`separador` text NOT NULL,
	`message_id` text NOT NULL,
	`gmail_id` text,
	`gmail_thread_id` text,
	`erro` text,
	`criado_por` integer NOT NULL,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`lancamento_id`) REFERENCES `lancamentos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `emails_lancamento` ON `emails` (`lancamento_id`);--> statement-breakpoint
CREATE INDEX `emails_situacao` ON `emails` (`situacao`,`agendado_para`);--> statement-breakpoint
CREATE INDEX `emails_enviado` ON `emails` (`enviado_em`);--> statement-breakpoint
CREATE INDEX `emails_principal` ON `emails` (`principal_id`);--> statement-breakpoint
CREATE TABLE `emails_notas` (
	`email_id` integer NOT NULL,
	`nota_id` integer NOT NULL,
	PRIMARY KEY(`email_id`, `nota_id`),
	FOREIGN KEY (`email_id`) REFERENCES `emails`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`nota_id`) REFERENCES `notas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `emails_notas_nota` ON `emails_notas` (`nota_id`);