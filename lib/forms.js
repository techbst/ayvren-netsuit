export const FORM_TYPES = ["contact", "request_quote", "spare_parts_quotation", "paint_line_configurator", "roi_calculator_enquiry", "newsletter_subscription", "3d_layout_request"];
export const LANGUAGES = ["es", "en", "pt", "it"];
const ALIASES = {
  name: ["name", "full name", "full_name", "your name", "nombre", "nome", "nome completo"],
  company: ["company", "company name", "empresa", "azienda"],
  email: ["email", "e-mail", "correo electrónico", "correo", "email address"],
  phone: ["phone", "telephone", "teléfono", "telefone", "telefono"],
  country: ["country", "país", "pais", "paese"],
  industry: ["industry", "sector", "industria", "setor", "settore"],
  selectedSolutions: ["selected solutions", "solutions", "soluciones", "soluções", "soluzioni"],
  selectedServices: ["selected services", "services", "servicios", "serviços", "servizi"],
  productName: ["product name", "product", "producto", "produto", "prodotto"],
  productCode: ["product code", "sku", "reference", "referencia", "código de producto", "código do produto", "codice prodotto"],
  comments: ["comments", "message", "details", "comentarios", "mensagem", "commenti"],
  language: ["language", "idioma", "lingua"],
  formType: ["form type", "formtype", "form_type", "formulario", "tipo de formulario"],
  privacyConsent: ["privacy consent", "privacyConsent", "consent", "privacy", "gdpr", "consentimiento", "consenso privacy"],
  sourceUrl: ["source url", "sourceUrl", "page url", "url", "source"],
};

function normalizedKey(value) { return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase().replace(/[_-]+/g, " "); }
function getValue(source, aliases) {
  const entries = Object.entries(source);
  const match = entries.find(([key]) => aliases.map(normalizedKey).includes(normalizedKey(key)));
  return match?.[1];
}
function asString(value, max = 4000) {
  if (typeof value === "string") return value.trim().slice(0, max);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}
function asList(value) {
  if (Array.isArray(value)) return value.map((item) => asString(item, 200)).filter(Boolean).slice(0, 50);
  const text = asString(value, 2000);
  return text ? text.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean).slice(0, 50) : [];
}
function boolValue(value) { return value === true || ["true", "yes", "1", "accepted", "checked", "on"].includes(asString(value).toLowerCase()); }
const FORM_TYPE_ALIASES = {
  "contact form": "contact",
  "contacto": "contact",
  "contatto": "contact",
  "contacto comercial": "contact",
  "request a quote": "request_quote",
  "solicitud de cotizacion": "request_quote",
  "solicitud de presupuesto": "request_quote",
  "pedido de cotacao": "request_quote",
  "pedido de orcamento": "request_quote",
  "richiesta preventivo": "request_quote",
  "richiesta di preventivo": "request_quote",
  "spare parts quotation": "spare_parts_quotation",
  "cotizacion de repuestos": "spare_parts_quotation",
  "cotacao de pecas": "spare_parts_quotation",
  "preventivo ricambi": "spare_parts_quotation",
  "paint line configurator": "paint_line_configurator",
  "configurador de linea de pintura": "paint_line_configurator",
  "configurador de linha de pintura": "paint_line_configurator",
  "configuratore linea di verniciatura": "paint_line_configurator",
  "roi calculator enquiry": "roi_calculator_enquiry",
  "consulta calculadora roi": "roi_calculator_enquiry",
  "consulta sobre calculadora roi": "roi_calculator_enquiry",
  "richiesta calcolatore roi": "roi_calculator_enquiry",
  "newsletter subscription": "newsletter_subscription",
  "suscripcion al boletin": "newsletter_subscription",
  "inscricao na newsletter": "newsletter_subscription",
  "iscrizione newsletter": "newsletter_subscription",
  "3d layout request": "3d_layout_request",
  "solicitud de layout 3d": "3d_layout_request",
  "pedido de layout 3d": "3d_layout_request",
  "richiesta layout 3d": "3d_layout_request",
};

export function normalizeSubmission(input) {
  if (!input || Array.isArray(input) || typeof input !== "object") throw new Error("invalid_payload");
  const nested = input.fields && typeof input.fields === "object" && !Array.isArray(input.fields) ? input.fields : input;
  const value = (key) => getValue(nested, ALIASES[key]);
  const output = {
    name: asString(value("name"), 200),
    company: asString(value("company"), 200),
    email: asString(value("email"), 254).toLowerCase(),
    phone: asString(value("phone"), 80),
    country: asString(value("country"), 120),
    industry: asString(value("industry"), 160),
    selectedSolutions: asList(value("selectedSolutions")),
    selectedServices: asList(value("selectedServices")),
    productName: asString(value("productName"), 200),
    productCode: asString(value("productCode"), 100),
    comments: asString(value("comments"), 4000),
    language: asString(value("language"), 10).toLowerCase().slice(0, 2),
    formType: asString(value("formType"), 100).toLowerCase().replace(/[\s-]+/g, "_"),
    privacyConsent: boolValue(value("privacyConsent")),
    sourceUrl: asString(value("sourceUrl"), 2048),
  };
  output.formType = FORM_TYPE_ALIASES[normalizedKey(output.formType)] || output.formType;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(output.email)) throw new Error("invalid_email");
  if (!LANGUAGES.includes(output.language)) throw new Error("invalid_language");
  if (!FORM_TYPES.includes(output.formType)) throw new Error("invalid_form_type");
  if (!output.privacyConsent) throw new Error("consent_required");
  if (output.sourceUrl) {
    try { if (!["http:", "https:"].includes(new URL(output.sourceUrl).protocol)) throw new Error(); }
    catch { throw new Error("invalid_source_url"); }
  }
  return output;
}
