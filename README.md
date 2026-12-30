<meta charset="utf-8">
<img width=100% src="https://capsule-render.vercel.app/api?type=waving&color=6c7086&height=120&section=header"/>
<h1 align="center">
    <img alt="Logo Enem" title="#Happy" src=".github/enem.png" width="200px" />
</h1>

<h4 align="center">
  Quanto tempo falta para o enem?
</h4>

<p align="center">
 <img src="https://img.shields.io/static/v1?label=PRs&message=welcome&color=2AB5D1&labelColor=1C1C1C" alt="PRs welcome!" />

  <img alt="License" src="https://img.shields.io/static/v1?label=license&message=MIT&color=2AB5D1&labelColor=1C1C1C">
</p>
<p align="center">
<!-- <a href="https://github.com/joaobispo2077" target="_blank">
    <img alt="Made by João Bispo" src="https://img.shields.io/static/v1?label=Made%20By&message=Joao%20Bispo&color=1E90FF&labelColor=1C1C1C"">
  </a> -->
  <a href="https://github.com/joaobispo2077" target="_blank" >
    <img alt="Github - João Bispo" src="https://img.shields.io/badge/Github--%4B0082?style=plastic&labelColor=1C1C1C&color=2AB5D1&logo=github">
  </a>
  <a href="https://www.linkedin.com/in/joaobispo2077/" target="_blank" >
    <img alt="Linkedin - João Bispo" src="https://img.shields.io/badge/Linkedin--%23F8952D?style=plastic&labelColor=1C1C1C&color=2AB5D1&logo=linkedin">
  </a>
  <a href="mailto:joaobispo2077@gmail.com" target="_blank" >
    <img alt="Email - João Bispo" src="https://img.shields.io/badge/Email--%23F8952D?style=plastic&labelColor=1C1C1C&color=2AB5D1&logo=gmail">
  </a>
</p>

<p align="center">
  <a href="#rocket-tecnologias">Tecnologias</a>&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="#-projeto">Projeto</a>&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="#-layout">Layout</a>&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="#-como-contribuir">Como contribuir</a>&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;
  <a href="#memo-licença">Licença</a>
</p>

<br>

<p align="center">
  <img alt="Prévia do contador no tema claro com valores de demonstração" src="tests/e2e/golden/hero-light-1440.png" width="85%" />
</p>

## :rocket: Tecnologias

HTML, CSS e JavaScript nativos. O Node 24.10 ou superior gera os documentos e executa os testes. As fontes Cantata One e Roboto são locais. A fonte Motivation contém apenas o glifo 💪 de Noto Color Emoji 6.0.1, distribuído sob a SIL Open Font License.

## 💻 Projeto

O [Quanto tempo falta para o ENEM?](https://www.quantotempofaltaenem.com/) acompanha o fechamento dos portões do primeiro dia no horário de Brasília. No modo `official`, o contador permanece zerado após o fechamento do primeiro dia. No modo `estimate`, ele identifica o prazo como estimativa e volta ao estado de espera quando essa previsão expira. A segunda prova aparece no cronograma e não reinicia o relógio.

Para testar a versão local, use uma cópia de desenvolvimento com Node 24.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run preview
```

Abra [a prévia local](http://127.0.0.1:4173/). A publicação inclui apenas `dist/`. Os nove idiomas usam URLs próprias, com o português na raiz. A preferência de tema fica no navegador. As páginas continuam legíveis sem JavaScript.

## 🔖 Layout

As prévias usam hora simulada apenas nos testes. A matriz inclui cinco temas, nove idiomas e seis tamanhos entre 360 e 1920 px.

<p align="center">
  <img alt="Escuro" src="tests/e2e/golden/hero-dark-360.png" width="23%" />
  <img alt="Japonês" src="tests/e2e/golden/hero-japanese-360.png" width="23%" />
  <img alt="Mecânico" src="tests/e2e/golden/hero-flip-360.png" width="23%" />
  <img alt="Digital" src="tests/e2e/golden/hero-digital-360.png" width="23%" />
</p>

## ♻️ Como contribuir

1. Crie uma branch `feature/**` e use Conventional Commits em inglês, por exemplo `feat(timer): add countdown themes`.
2. Edite `scripts/site.mjs` e `content/`. Ao trocar de edição, confira o [cronograma do Inep](https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/orientacoes/cronograma), registre as fontes em `content/exam.json` e revise horário, mensagem de encerramento, metadados e versões sem scripts nos nove idiomas. Mantenha `mode` em `estimate` até o Inep confirmar a data e a hora. Revise `content/estimate.json` quando mudar a previsão. Ao publicar o calendário oficial, use `official` e confira as datas, as etapas e as referências dos testes. Preserve os testes de 2026 como referência histórica.
3. Rode `npm run update` para sincronizar o HTML em português na raiz e gerar as nove páginas. Execute os comandos abaixo antes de abrir a PR.

```sh
npm run check
npm test
npm run build
npm run check:site
npx playwright install chromium firefox webkit
npm run test:e2e
npm run test:performance
npm run lighthouse
```

O CI distribui o mesmo pacote aos três navegadores. `FULL_MATRIX=1` ativa as 270 combinações e mede todas as aberturas móveis. `VISUAL=1` compara as seis imagens de referência no Chromium para Linux. Revise as imagens manualmente antes de aceitar mudanças. Os testes simulam o Analytics e os destinos comerciais.

O limite de HTML, CSS e JavaScript próprios é de 25 KiB em gzip por idioma. A abertura móvel deve ficar em até 250 KiB de recursos próprios nos primeiros cinco segundos. Os relatórios ficam em `reports/`.

Na revisão da prévia, valide a tradução, o leitor de tela, um aparelho físico, os links comerciais, a próxima data e os cabeçalhos HTTP. Confira o SHA e guarde o pacote anterior para reversão. A promoção do commit de `master` para `release` aciona o semantic-release após os testes. A publicação da hospedagem é independente da GitHub Release.

## :memo: Licença

Esse projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE.md) para mais detalhes.

---

<p align="center">Feito com 💙 e ☕  por <strong><a href="https://www.linkedin.com/in/joaobispo2077/">João Bispo</a>😎 </strong> </p>
