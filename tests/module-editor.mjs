import assert from "node:assert/strict";
import { moduleText } from "../shared/module-text.js";
import { editorModules, editableModules, editorFields } from "../src/commerce/moduleEditorConfig.js";

for (const name of editableModules) {
  const config = editorModules[name];
  assert.ok(moduleText[name], `El módulo ${name} no existe en el catálogo de textos`);
  const fields = editorFields(name);
  assert.ok(fields.length > 0, `El módulo ${name} no tiene campos`);
  const keys = fields.map(field => field.key);
  assert.equal(new Set(keys).size, keys.length, `Claves duplicadas en ${name}`);
  for (const field of fields) {
    assert.ok(Object.hasOwn(moduleText[name], field.key),
      `Falta clave ${field.key} en ${name}`);
    assert.ok(field.label.trim() && field.group.trim(),
      `Falta etiqueta comprensible en ${name}/${field.key}`);
  }
  for (const key of Object.values(config.preview).flat()) {
    assert.ok(keys.includes(key), `Vista previa usa un campo oculto o inexistente: ${name}/${key}`);
  }
  assert.ok(config.placement && config.description, `No se explica dónde aparece ${name}`);
}
assert.ok(!editableModules.includes("Mis compras y entradas"),
  "No mostrar módulos obsoletos que ya no aparecen en la tienda");
for (let key = 14; key <= 18; key++) {
  assert.ok(editorFields("Catálogo").some(field => field.key === String(key)),
    `El filtro de catálogo ${key} debe ser editable`);
}
for (const key of ["0", "1"]) {
  assert.ok(!editorFields("Menú").some(field => field.key === key),
    "La marca gráfica actual no se modifica en el editor de textos");
}
console.log("PASS: editor de contenido, secciones, claves, etiquetas y vistas previas coherentes.");
