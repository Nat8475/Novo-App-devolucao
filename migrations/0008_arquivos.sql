CREATE TABLE `arquivos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chave_r2` text NOT NULL,
	`categoria` text NOT NULL,
	`nome` text NOT NULL,
	`tipo` text NOT NULL,
	`tamanho` integer NOT NULL,
	`nota_id` integer,
	`enviado_por` integer NOT NULL,
	`enviado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`nota_id`) REFERENCES `notas`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`enviado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `arquivos_chave_r2_unica` ON `arquivos` (`chave_r2`);--> statement-breakpoint
CREATE INDEX `arquivos_nota` ON `arquivos` (`nota_id`);--> statement-breakpoint
CREATE INDEX `arquivos_sem_nota` ON `arquivos` (`enviado_por`,`nota_id`);