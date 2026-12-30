import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeText,
  expandSearchSynonym,
  isValidTabId,
  formatIntBR,
  formatSignedPctBR,
  roundAffinity1
} from "./mho-ui-utils.mjs";

test("normalizeText remove acentos, espaços extras e caixa alta", () => {
  assert.equal(normalizeText("  Lâmina de Carga  "), "lamina de carga");
  assert.equal(normalizeText("ÁGUA"), "agua");
  assert.equal(normalizeText(""), "");
});

test("expandSearchSynonym expande termos EN e abreviações do MHO", () => {
  assert.equal(expandSearchSynonym("fire"), "fogo");
  assert.equal(expandSearchSynonym("LS"), "espada longa");
  assert.equal(expandSearchSynonym("HBG"), "fuzilarco");
  assert.equal(expandSearchSynonym("dragon"), "dragao");
  assert.equal(expandSearchSynonym("Luka"), "Luka");
});

test("isValidTabId aceita apenas as 5 abas oficiais", () => {
  assert.equal(isValidTabId("cacadores"), true);
  assert.equal(isValidTabId("build"), true);
  assert.equal(isValidTabId("presets"), true);
  assert.equal(isValidTabId("time"), true);
  assert.equal(isValidTabId("season"), true);
  assert.equal(isValidTabId("inexistente"), false);
});

test("formatIntBR formata inteiros com ponto de milhar pt-BR", () => {
  assert.equal(formatIntBR(6803), "6.803");
  assert.equal(formatIntBR(944.6), "945");
  assert.equal(formatIntBR(0), "0");
});

test("formatSignedPctBR formata delta percentual com sinal", () => {
  assert.equal(formatSignedPctBR(4306, 5472), "-21,3%");
  assert.equal(formatSignedPctBR(110, 100), "+10,0%");
  assert.equal(formatSignedPctBR(100, 100), "0,0%");
  assert.equal(formatSignedPctBR(100, 0), "0,0%");
});

test("roundAffinity1 elimina ruído de ponto flutuante", () => {
  assert.equal(roundAffinity1(-1.5999999999999996), -1.6);
  assert.equal(roundAffinity1(2.4000000000000004), 2.4);
  assert.equal(roundAffinity1(25.15), 25.2);
});
