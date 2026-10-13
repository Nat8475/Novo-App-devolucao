/** Arquivos importados como texto pelo Vite (ex.: XMLs de exemplo do modo simulado). */
declare module '*?raw' {
  const conteudo: string;
  export default conteudo;
}

/** Arquivos importados como endereço `data:` pelo Vite (ex.: logo embutido nos e-mails). */
declare module '*?inline' {
  const conteudo: string;
  export default conteudo;
}
