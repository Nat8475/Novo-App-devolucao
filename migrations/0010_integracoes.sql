CREATE TABLE `integracoes` (
	`servico` text PRIMARY KEY NOT NULL,
	`valor_cifrado` text NOT NULL,
	`ultimos4` text NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_por` integer,
	FOREIGN KEY (`atualizado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
