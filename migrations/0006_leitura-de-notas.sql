CREATE TABLE `consultas_meu_danfe` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chave` text NOT NULL,
	`operacao` text NOT NULL,
	`resultado` text NOT NULL,
	`cobrada` integer DEFAULT false NOT NULL,
	`realizada_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`usuario_id` integer,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `consultas_meu_danfe_chave` ON `consultas_meu_danfe` (`chave`,`realizada_em`);--> statement-breakpoint
CREATE INDEX `consultas_meu_danfe_data` ON `consultas_meu_danfe` (`realizada_em`);--> statement-breakpoint
CREATE TABLE `xmls_notas` (
	`chave` text PRIMARY KEY NOT NULL,
	`xml` text NOT NULL,
	`origem` text NOT NULL,
	`obtido_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`obtido_por` integer,
	FOREIGN KEY (`obtido_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
