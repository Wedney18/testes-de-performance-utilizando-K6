import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { SharedArray } from 'k6/data';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

import { BASE_URL } from '../config/env.js';
import { scenarios } from '../config/scenarios.js';
import { generateUniqueUser } from '../helpers/dataGenerator.js';
import {
  checkoutDuration,
  checkoutSuccessRate,
  ordersCreatedCounter,
} from '../helpers/metrics.js';

// Leitura de massa externa em memória compartilhada
const usersData = new SharedArray('seed-users', function () {
  return JSON.parse(open('../data/users.json'));
});

export const options = {
  scenarios,
  thresholds: {
    http_req_duration: ['p(95)<1500'],
    http_req_failed: ['rate<0.10'],
    checkout_duration: ['p(95)<1000'],
    checkout_success_rate: ['rate>0.90'],
  },
};

// Executado uma única vez antes da carga começar
export function setup() {
  const runId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const checkoutScenario = scenarios.jornada_compra_fechado;
  const checkoutMaxVUs = checkoutScenario.stages.reduce(
    (max, stage) => Math.max(max, stage.target),
    checkoutScenario.startVUs
  );
  const catalogMaxVUs = scenarios.catalogo_aberto.maxVUs;
  const maxVUs = checkoutMaxVUs + catalogMaxVUs;
  const usersByVu = [];

  for (let vu = 1; vu <= maxVUs; vu++) {
    const userTemplate = usersData[(vu - 1) % usersData.length];
    const user = generateUniqueUser(`setup_${runId}_vu_${vu}`, userTemplate);
    const regRes = http.post(
      `${BASE_URL}/auth/register`,
      JSON.stringify(user),
      { headers: { 'Content-Type': 'application/json' } }
    );

    if (!check(regRes, { [`setup: usuário do VU ${vu} criado (201)`]: (r) => r.status === 201 })) {
      throw new Error(`Falha ao criar usuário para o VU ${vu}: HTTP ${regRes.status}`);
    }

    usersByVu[vu - 1] = user;
  }

  return { runId, usersByVu };
}

// Cenário 1: Modelo Fechado (VUs)
export function checkoutFlow(data) {
  const jsonHeaders = { 'Content-Type': 'application/json' };
  const user = data.usersByVu[__VU - 1];
  if (!user) {
    throw new Error(`Não há usuário de setup associado ao VU ${__VU}`);
  }
  const userTemplate = usersData[(__VU - 1) % usersData.length];
  const uniqueUser = generateUniqueUser(
    `vu_${data.runId}_${__VU}_${__ITER}`,
    userTemplate
  );
  let token = '';
  let loginSucceeded = false;

  group('01. Login e Cadastro Único', () => {
    // Cadastro dinâmico único para validar endpoint sem conflito 409
    const regRes = http.post(`${BASE_URL}/auth/register`, JSON.stringify(uniqueUser), {
      headers: jsonHeaders,
    });
    check(regRes, { 'cadastro único 201': (r) => r.status === 201 });

    // Login com usuário criado no setup e reaproveitamento do token
    const loginRes = http.post(`${BASE_URL}/auth/login`, JSON.stringify(user), {
      headers: jsonHeaders,
    });
    loginSucceeded = check(loginRes, { 'login 200': (r) => r.status === 200 });
    if (loginSucceeded) token = loginRes.json('token');
  });

  if (!loginSucceeded || !token) {
    checkoutSuccessRate.add(false);
    return;
  }

  sleep(1); // Think time

  let cartAdded = false;
  group('02. Carrinho e Pedido', () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const productId = randomIntBetween(1, 5000);
    const cartRes = http.post(
      `${BASE_URL}/cart/items`,
      JSON.stringify({ productId, quantity: 1 }),
      { headers: authHeaders }
    );
    cartAdded = check(cartRes, { 'item adicionado 201': (r) => r.status === 201 });
    if (!cartAdded) return;

    sleep(1); // Think time antes de fechar pedido

    const orderRes = http.post(`${BASE_URL}/orders`, null, { headers: authHeaders });
    const success = check(orderRes, { 'pedido criado 201': (r) => r.status === 201 });

    // Alimenta métricas customizadas
    checkoutDuration.add(orderRes.timings.duration);
    checkoutSuccessRate.add(success);
    if (success) ordersCreatedCounter.add(1);
  });

  if (!cartAdded) {
    checkoutSuccessRate.add(false);
    return;
  }

  sleep(1);
}

// Cenário 2: Modelo Aberto (Throughput / RPS)
export function catalogBrowseFlow() {
  const res = http.get(`${BASE_URL}/products?page=1&limit=20`);
  check(res, { 'produtos 200': (r) => r.status === 200 });
}