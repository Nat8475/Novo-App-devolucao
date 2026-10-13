CREATE TABLE `visoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`tela` text DEFAULT 'notas' NOT NULL,
	`dono_id` integer NOT NULL,
	`filtros` text NOT NULL,
	`layout` text DEFAULT 'tabela' NOT NULL,
	`alcance` text DEFAULT 'eu' NOT NULL,
	`cargo_id` integer,
	`criado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`dono_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cargo_id`) REFERENCES `cargos`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `visoes_dono` ON `visoes` (`dono_id`);--> statement-breakpoint
CREATE INDEX `visoes_alcance` ON `visoes` (`alcance`);--> statement-breakpoint
CREATE TABLE `visoes_usuarios` (
	`visao_id` integer NOT NULL,
	`usuario_id` integer NOT NULL,
	`ordem` integer,
	`mostrar_como_aba` integer DEFAULT true NOT NULL,
	`favorito` integer DEFAULT false NOT NULL,
	`inicial` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`usuario_id`, `visao_id`),
	FOREIGN KEY (`visao_id`) REFERENCES `visoes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `visoes_usuarios_visao` ON `visoes_usuarios` (`visao_id`);