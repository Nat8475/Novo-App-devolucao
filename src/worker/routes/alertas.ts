import { Hono } from 'hono';
import { asc, eq } from 'drizzle-orm';
import { criarDb } from '../db/cliente';
import { cargos, emailsFixos, filiais, fornecedores, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { ultimosEnvios } from '../services/alertas';
import type { AppEnv } from '../tipos';

/**
 * Alertas por tipo (requisitos §11.1 e §11.2): o que a tela Painel Admin › Prazos e alertas
 * precisa além das configurações `alertas` e `alertaNotaParada` (gravadas por
 * `/api/configuracoes`): último envio de cada tipo, regras por fornecedor e as opções de
 * destinatários.
 */
export const rotasAlertas = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))
  .get('/', async (c) => {
    const db = criarDb(c.env.DB);
    const [envios, listaFornecedores, pessoas, listaCargos, fixos, listaFiliais] =
      await Promise.all([
        ultimosEnvios(db),
        db
          .select({
            id: fornecedores.id,
            razaoSocial: fornecedores.razaoSocial,
            cnpj: fornecedores.cnpj,
            raizCnpj: fornecedores.raizCnpj,
            alerta: fornecedores.alerta,
          })
          .from(fornecedores)
          .where(eq(fornecedores.ativo, true))
          .orderBy(asc(fornecedores.razaoSocial))
          .all(),
        db
          .select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email })
          .from(usuarios)
          .where(eq(usuarios.ativo, true))
          .orderBy(asc(usuarios.nome))
          .all(),
        db
          .select({ id: cargos.id, nome: cargos.nome })
          .from(cargos)
          .orderBy(asc(cargos.nome))
          .all(),
        db
          .select({ email: emailsFixos.email })
          .from(emailsFixos)
          .where(eq(emailsFixos.ativo, true))
          .orderBy(asc(emailsFixos.email))
          .all(),
        db
          .select({ id: filiais.id, codigo: filiais.codigo, nome: filiais.nome })
          .from(filiais)
          .orderBy(asc(filiais.codigo))
          .all(),
      ]);
    return c.json({
      envios,
      // Só os fornecedores com regra diferente do padrão (rodada 5, "Regras por fornecedor").
      regras: listaFornecedores.filter(
        (f) =>
          f.alerta.desligado ||
          f.alerta.prazoDias != null ||
          f.alerta.prazoPorTipo != null ||
          f.alerta.frequencia != null,
      ),
      opcoes: { usuarios: pessoas, cargos: listaCargos, fixos: fixos.map((f) => f.email) },
      // Filtro dos relatórios agendados (fornecedor ou empresa e filial).
      filtrosRelatorio: {
        fornecedores: listaFornecedores.map(({ alerta: _, ...f }) => f),
        filiais: listaFiliais,
      },
    });
  });
