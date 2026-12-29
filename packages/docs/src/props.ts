import { parseSync, type TSInterfaceDeclaration, type TSType } from 'oxc-parser';

export interface Property {
  name: string;
  type: string;
  initial: string;
  comment: string;
}

/** Read the component's own props, including local base interfaces. Never import the file. */
export function properties(file: string, source: string, name: string): Property[] {
  const { program, comments, errors } = parseSync(file, source);
  if (errors.length) throw new Error('Fix the TypeScript in ' + file + '.');
  const interfaces = new Map<string, TSInterfaceDeclaration>();
  const aliases = new Map<string, TSType>();
  const defaults = new Map<string, string>();
  function text(span: { start: number; end: number }) {
    return source.slice(span.start, span.end);
  }
  for (const statement of program.body) {
    const item = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
    if (item?.type === 'TSInterfaceDeclaration') interfaces.set(item.id.name, item);
    if (item?.type === 'TSTypeAliasDeclaration') aliases.set(item.id.name, item.typeAnnotation);
    if (item?.type !== 'FunctionDeclaration' || item.id?.name !== name.replace(/Props$/, '')) continue;
    const param = item.params[0];
    if (param?.type !== 'ObjectPattern') continue;
    for (const prop of param.properties) {
      if (
        prop.type === 'Property' &&
        prop.key.type === 'Identifier' &&
        prop.value.type === 'AssignmentPattern'
      )
        defaults.set(prop.key.name, text(prop.value.right));
    }
  }
  const rows = new Map<string, Property>();
  const seen = new Set<string>();
  function collect(key: string): void {
    if (seen.has(key)) return;
    seen.add(key);
    const base = interfaces.get(key);
    const alias = aliases.get(key);
    for (const parent of base?.extends ?? [])
      if (parent.expression.type === 'Identifier') collect(parent.expression.name);
    const fields = base?.body.body ?? (alias?.type === 'TSTypeLiteral' ? alias.members : []);
    for (const field of fields) {
      if (field.type !== 'TSPropertySignature' || !field.typeAnnotation) continue;
      const label = text(field.key);
      const type = field.typeAnnotation.typeAnnotation;
      const expanded = aliases.get(text(type));
      const doc = comments.findLast((c) => c.end <= field.start);
      const comment =
        doc && !source.slice(doc.end, field.start).trim() ? doc.value.replace(/^\s*\*\s?/gm, '').trim() : '';
      rows.set(label, {
        name: label,
        type: text(expanded?.type === 'TSUnionType' ? expanded : type),
        initial: defaults.get(label) ?? '—',
        comment,
      });
    }
  }
  collect(name);
  if (!rows.size) throw new Error('Link to a props interface or object type in ' + file + '.');
  return [...rows.values()];
}
