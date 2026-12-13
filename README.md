**Trabalho – Desafio de Testes de Performance com K6**

Implemente um projeto de teste de performance utilizando K6.

Você deve utilizar no seu teste os conceitos abaixo:

• Rampup e Rampdown (stages)

• Think Time (sleep)

• Checks

• Thresholds

• Geração dinâmica de dados para cadastros com informações que não podem ser repetidas (exemplo: geração de dados únicos para cadastrar um usuário ou pet)

• Reaproveitamento de dados de outra request (exemplo: utilização de um token de autenticação gerado em outra request)

• Variáveis de ambiente


• Leitura e utilização de massa de dados
de teste de arquivo externo através de shared array (Data Driven Test)

• Uso da função "setup"

• Criação de métricas customizadas

• Aplicação de carga com modelo fechado (carga baseada em quantidade de usuários virtuais)

• Aplicação de carga com modelo aberto (carga baseada em um throughput)

• Modularização de testes

**O README.md do projeto deve conter uma explicação onde cada conceito acima foi aplicado no código.**

**Você pode criar esse teste em uma API sua ou na API de eCommerce a ser disponibilizada. Ou então, você pode criar esse teste na API de PETs que usamos na aula. Mas se fizer na API de PETs, você perde 1 ponto.**

Api de eCommerce: https://github.com/tiagotaq/ecommerce_performance_lab_api

Atenção! Se o conceito tiver sido implementado no teste e não houver a explicação dele no README.md, você perderá pontos!

---------------------------
**Bônus**
---------------------------

Se usar a API de eCommerce disponibilizada, essa API tem alguns endpoints com uma lentidão e erros acima do esperado. Se encontrar pelo menos 2 deles, você ganha 1 ponto.

• SLO (valores esperados para todos os endpoints da API): 

• Latência/Duração média das requests de até 400ms

• 1% de erros (erros da aplicação mesmo, não erros causados pelo teste ao enviar uma requisição inválida)

Se identificar pelo menos 2 endpoints que apresentem latência/duração média superior a 400 ms e/ou taxa de erros superior a 1%, você ganha 1 ponto adicional.

---------------------------
**Entregáveis**
---------------------------

1) URL do repositório do projeto no GitHub
2) Arquivo html do web dashboard de uma execução do teste
3) Um documento com uma explicação, prints, relatórios, trechos do código fonte do teste e/ou outros tipos de evidências que mostrem o endpoint localizado, a request realizada para esse endpoint, e as métricas com valores acima do esperado. Imagine que você tenha encontrado um problema em um teste de carga e quer provar que encontrou esse problema.

**OBS:** É necessário que o professor consiga rodar o teste. Se usar uma API própria, no repositório deve constar o código da API e uma pasta chamada "test" com uma subpasta chamada "k6" contendo toda a estrutura dos testes de carga.

--------------------------------------
**Data e Hora de Entrega**
--------------------------------------
Até o dia 13 de dezembro de 2026 às 23:59:59.

## Explicação onde cada conceito foi aplicado no código

| Conceito | Aplicação no projeto |
|---|---|
| Ramp-up e ramp-down (stages) | `config/scenarios.js` define etapas em `stages` para subir, manter e reduzir a carga nos dois cenários. |
| Think Time (sleep) | `tests/ecommerce.js` usa `sleep(1)` entre ações da jornada de compra. |
| Checks | `tests/ecommerce.js` verifica os status HTTP de cadastro, login, carrinho, pedido e consulta de produtos. |
| Thresholds | `tests/ecommerce.js` define `http_req_duration: p(95)<1500 ms`, `http_req_failed: rate<0.10`, `checkout_duration: p(95)<1000 ms` e `checkout_success_rate: rate>0.90`. |
| Geração dinâmica de dados para cadastros com informações que não podem ser repetidas (exemplo: geração de dados únicos para cadastrar um usuário ou pet) | `helpers/dataGenerator.js` cria e-mails com sufixos da execução, VU e iteração; o cadastro do fluxo também usa esse gerador. |
| Reaproveitamento de dados de outra request (exemplo: utilização de um token de autenticação gerado em outra request) | O token retornado pelo login é enviado como `Bearer` nas requests autenticadas do carrinho e do pedido. |
| Variáveis de ambiente | `config/env.js` lê `BASE_URL` de `__ENV.BASE_URL` e usa `http://localhost:3000` como padrão. |
| Leitura de massa de dados de teste de arquivo externo através de Shared Array (Data Driven Test) | `tests/ecommerce.js` carrega `data/users.json` com `SharedArray` e usa os registros como modelos de usuário. |
| Uso da função setup | `tests/ecommerce.js` cadastra usuários antes do início dos cenários e fornece os dados necessários aos VUs. |
| Criação de métricas customizadas | `helpers/metrics.js` declara `Trend`, `Rate` e `Counter` para duração, sucesso e quantidade de pedidos. |
| Aplicação de carga com modelo fechado (carga baseada em quantidade de usuários virtuais) | `config/scenarios.js` usa `ramping-vus` no cenário `jornada_compra_fechado`. |
| Aplicação de carga com modelo aberto (carga baseada em um throughput) | `config/scenarios.js` usa `ramping-arrival-rate` no cenário `catalogo_aberto`, com taxa de chegada configurada. |
| Modularização de testes | Cenários, URL base, dados e métricas ficam em módulos separados (`config/`, `data/` e `helpers/`) os fluxos de compra e catálogo estão em `tests/ecommerce.js`. |

O enunciado indica latência esperada de até 400 ms. Os thresholds acima são os limites atualmente configurados no teste eles não afirmam, por si só, que esse SLO de 400 ms foi atingido.

## Dashboard da execução principal

O dashboard da execução principal de `tests/ecommerce.js` está em [`dashboard-ecommerce.html`](./dashboard-ecommerce.html). Para reproduzi-lo, inicie a API e execute o teste com a exportação do dashboard habilitada. O arquivo será salvo na raiz do projeto.

Nesta execução, foram registradas 1.699 requests, com duração média de 54,36 ms e p(95) de 86,26 ms. A taxa de falhas HTTP foi de 5,06%. A métrica `checkout_success_rate` ficou em 10,41% (10 de 96), abaixo do threshold configurado de 90%. Portanto a execução terminou com falha de threshold. O relatório deve ser interpretado como evidência dessa execução, não como aprovação de todos os thresholds nem como confirmação isolada de falha da API.

## Bônus: Evidências de performance

O teste dedicado em [`tests/bonus.js`](./tests/bonus.js) avalia um endpoint por execução, com requisições GET válidas e um request por iteração. O cenário usa `ramping-arrival-rate`: começa em 10 iterações/s, sobe até 70 em 20 segundos, mantém 70 por 30 segundos e reduz até zero em 20 segundos (`preAllocatedVUs: 150`, `maxVUs: 200`).

| Endpoint e request | Duração média observada | Checks / falhas HTTP | Relatório |
|---|---:|---|---|
| `GET /products?page=1&limit=20` | 610 ms | HTTP 200: 100%; falhas: 0.0% | [`bonus-products.html`](./bonus-products.html) |
| `GET /search/products?q=Notebook&page=1&limit=20` | 1.000 ms | HTTP 200: 100%; falhas: 0.0% | [`bonus-search.html`](./bonus-search.html) |

As duas médias excedem o SLO de 400 ms e constituem a evidência do bônus. Não foram observados erros HTTP. Portanto, o resultado é baseado em latência, não em taxa de erros. A taxa média de requests reportada ao longo da execução completa foi aproximadamente 51.37 req/s para `/products` e 51.39 req/s para `/search/products` ela inclui ramp-up e ramp-down, enquanto o platô foi configurado para 70 iterações/s.

Para reproduzir, inicie a API em outro terminal e execute os comandos abaixo no Git Bash, a partir da pasta do projeto. Cada execução gera o respectivo dashboard HTML:

```bash
export K6_WEB_DASHBOARD=true
export ENDPOINT=products
export K6_WEB_DASHBOARD_EXPORT=bonus-products.html
k6 run tests/bonus.js

export ENDPOINT=search
export K6_WEB_DASHBOARD_EXPORT=bonus-search.html
k6 run tests/bonus.js
```

O documento que associa cada endpoint, request, carga e métrica está em [`evidencias_bonus_performance_k6.pdf`](./evidencias_bonus_performance_k6.pdf). Mantenha esse documento e os dois relatórios HTML junto ao projeto para entrega.

## Como executar

Inicie a API em um terminal Git Bash, a partir da pasta do projeto:

```bash
npm start
```

Em outro terminal Git Bash, execute o teste k6. A URL é opcional, se não for definida, o teste usa `http://localhost:3000`:

```bash
export BASE_URL=http://localhost:3000
export K6_WEB_DASHBOARD=true
export K6_WEB_DASHBOARD_EXPORT=dashboard-ecommerce.html
k6 run tests/ecommerce.js
```
