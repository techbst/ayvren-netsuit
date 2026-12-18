import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSubmission, FORM_TYPES, LANGUAGES } from "../lib/forms.js";

const valid = {
  Name: "Ada Example",
  Company: "Example Works",
  Email: "ADA@example.com",
  "Selected solutions": ["Coating", "Conveying"],
  Language: "en",
  "Form type": "Request a quote",
  "Privacy consent": "yes",
  "Source URL": "https://ayrven.example/quote",
};

test("normalizes Framer form fields and preserves supported data", () => {
  const result = normalizeSubmission(valid);
  assert.equal(result.email, "ada@example.com");
  assert.equal(result.formType, "request_quote");
  assert.deepEqual(result.selectedSolutions, ["Coating", "Conveying"]);
  assert.equal(result.privacyConsent, true);
});

test("accepts all supported website form types and languages", () => {
  for (const formType of FORM_TYPES) assert.equal(normalizeSubmission({ ...valid, "Form type": formType }).formType, formType);
  for (const language of LANGUAGES) assert.equal(normalizeSubmission({ ...valid, Language: language }).language, language);
});

test("normalizes translated form types and accented field labels", () => {
  const spanish = normalizeSubmission({ Nombre: "Ana", "Correo electrónico": "ana@example.com", Idioma: "es", "Tipo de formulario": "Solicitud de cotización", Consentimiento: "yes" });
  assert.equal(spanish.formType, "request_quote");
  assert.equal(spanish.name, "Ana");
});

test("rejects bad email, unsupported locale, invalid source and missing privacy consent", () => {
  assert.throws(() => normalizeSubmission({ ...valid, Email: "bad" }), /invalid_email/);
  assert.throws(() => normalizeSubmission({ ...valid, Language: "fr" }), /invalid_language/);
  assert.throws(() => normalizeSubmission({ ...valid, "Source URL": "javascript:alert(1)" }), /invalid_source_url/);
  assert.throws(() => normalizeSubmission({ ...valid, "Privacy consent": false }), /consent_required/);
});

test("accepts the nested Framer fields shape", () => {
  assert.equal(normalizeSubmission({ fields: valid }).company, "Example Works");
});
