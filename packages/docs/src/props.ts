import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  parseSync,
  type Comment,
  type ParamPattern,
  type TSInterfaceDeclaration,
  type TSType,
  type TSTypeParameterInstantiation,
} from 'oxc-parser';
import { inside } from './links.ts';

export interface Property {
  name: string;
  type: string;
  initial: string;
  comment: string;
}

interface Source {
  file: string;
  text: string;
  comments: Comment[];
  interfaces: Map<string, TSInterfaceDeclaration>;
  aliases: Map<string, TSType>;
  /** The type parameters of each type, with the text of their defaults. */
  parameters: Map<string, { name: string; initial: string }[]>;
  /** The types that the file takes from other files: the local name, the file and the name there. */
  imports: Map<string, { file: string; name: string }>;
  /** The default values of each component: the component, the property and the value. */
  defaults: Map<string, Map<string, string>>;
}

function read(file: string, components: string): Source {
  const text = readFileSync(file, 'utf8');
  const { program, comments, errors } = parseSync(file, text);
  if (errors.length) throw new Error('Fix the TypeScript in ' + file + '.');
  const source: Source = {
    file,
    text,
    comments,
    interfaces: new Map(),
    aliases: new Map(),
    parameters: new Map(),
    imports: new Map(),
    defaults: new Map(),
  };
  function component(name: string, props: ParamPattern | undefined) {
    if (props?.type !== 'ObjectPattern') return;
    const values = new Map<string, string>();
    for (const prop of props.properties)
      if (
        prop.type === 'Property' &&
        prop.key.type === 'Identifier' &&
        prop.value.type === 'AssignmentPattern'
      )
        values.set(prop.key.name, text.slice(prop.value.right.start, prop.value.right.end));
    source.defaults.set(name, values);
  }
  for (const statement of program.body) {
    if (statement.type === 'ImportDeclaration' && statement.source.value.startsWith('.')) {
      const from = resolve(dirname(file), statement.source.value);
      // A relative import can point outside the source folder, or to a directory.
      if (!inside(components, from)) continue;
      for (const item of statement.specifiers)
        if (item.type === 'ImportSpecifier' && item.imported.type === 'Identifier')
          source.imports.set(item.local.name, { file: from, name: item.imported.name });
    }
    const item = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
    if (item?.type === 'TSInterfaceDeclaration') source.interfaces.set(item.id.name, item);
    if (item?.type === 'TSTypeAliasDeclaration') source.aliases.set(item.id.name, item.typeAnnotation);
    if (item?.type === 'TSInterfaceDeclaration' || item?.type === 'TSTypeAliasDeclaration')
      source.parameters.set(
        item.id.name,
        (item.typeParameters?.params ?? []).map(({ name, default: initial }) => ({
          name: name.name,
          initial: initial ? text.slice(initial.start, initial.end) : '',
        })),
      );
    if (item?.type === 'FunctionDeclaration' && item.id) component(item.id.name, item.params[0]);
    // `const Button = withRef(function Button(props, ref) { … })`
    if (item?.type === 'VariableDeclaration')
      for (const { id, init } of item.declarations) {
        const inner = init?.type === 'CallExpression' ? init.arguments[0] : init;
        if (
          id.type === 'Identifier' &&
          (inner?.type === 'FunctionExpression' || inner?.type === 'ArrowFunctionExpression')
        )
          component(id.name, inner.params[0]);
      }
  }
  return source;
}

const required = / \(required\)$/;

/** Removes what helps only the compiler. */
function clean(type: string): string {
  return type
    .replaceAll(/\s+/g, ' ')
    .replaceAll(/NoInfer<([\w.]+)>/g, '$1')
    .replaceAll(/\bName<\w+>/g, 'string')
    .replaceAll(/\bTitle<\w+>/g, 'ReactNode');
}

/** The types of one property. `true` or `false` in one part of a union is a `boolean` for the user. */
function join(all: string[]): string {
  const types = [...new Set(all.map((type) => (type === 'true' || type === 'false' ? 'boolean' : type)))];
  if (types.length === 1) return types.join('');
  return types.map((type) => (type.includes('=>') ? `(${type})` : type)).join(' | ');
}

/** Adds the rows of a second type. A comment on a base type stays, because a shared union has none. */
function merge(rows: Map<string, Property>, more: Map<string, Property>): Map<string, Property> {
  for (const [label, row] of more)
    rows.set(label, { ...row, comment: row.comment || (rows.get(label)?.comment ?? '') });
  return rows;
}

/**
 * Reads the own properties of a component from its source, with those that come from other types in
 * the same folder. The file is parsed and never runs. Properties of HTML elements are not in the list.
 */
export function properties(file: string, name: string, components = dirname(file)): Property[] {
  const root = resolve(components);
  const sources = new Map<string, Source>();
  function open(path: string): Source {
    const source = sources.get(path) ?? read(path, root);
    sources.set(path, source);
    return source;
  }

  function fromType(source: Source, type: TSType, depth: number): Map<string, Property> {
    if (type.type === 'TSTypeLiteral') return fromFields(source, type.members);
    if (type.type === 'TSIntersectionType')
      return type.types.reduce(
        (rows, part) => merge(rows, fromType(source, part, depth)),
        new Map<string, Property>(),
      );
    if (type.type === 'TSUnionType') return either(type.types.map((part) => fromType(source, part, depth)));
    if (type.type === 'TSParenthesizedType') return fromType(source, type.typeAnnotation, depth);
    if (type.type === 'TSTypeReference' && type.typeName.type === 'Identifier')
      return filled(source, type.typeName.name, type.typeArguments, depth);
    return new Map();
  }

  /** The rows of a type with its type arguments in the place of its parameters. */
  function filled(
    source: Source,
    key: string,
    given: TSTypeParameterInstantiation | null | undefined,
    depth: number,
  ): Map<string, Property> {
    const rows = named(source, key, given, depth);
    if (!given) return rows;
    const link = source.imports.get(key);
    const parameters = (link ? open(link.file) : source).parameters.get(link?.name ?? key) ?? [];
    const texts = new Map<string, string>();
    for (const [index, { name: label, initial }] of parameters.entries()) {
      const part = given.params[index];
      const text = part ? source.text.slice(part.start, part.end) : (texts.get(initial) ?? initial);
      if (text) texts.set(label, text);
    }
    for (const row of rows.values())
      row.type = clean(row.type.replaceAll(/\b[A-Z]\w*\b/g, (word) => texts.get(word) ?? word));
    return rows;
  }

  /** The properties of a union of object types. One is required only if each type requires it. */
  function either(parts: Map<string, Property>[]): Map<string, Property> {
    const rows = new Map<string, Property>();
    for (const label of new Set(parts.flatMap((part) => [...part.keys()]))) {
      const found = parts.flatMap((part) => part.get(label) ?? []);
      const always = found.length === parts.length && found.every((row) => required.test(row.name));
      rows.set(label, {
        name: label + (always ? ' (required)' : ''),
        type: join(found.map((row) => row.type)),
        initial: '',
        comment: found.find((row) => row.comment)?.comment ?? '',
      });
    }
    return rows;
  }

  function named(
    source: Source,
    key: string,
    parameters: TSTypeParameterInstantiation | null | undefined,
    depth: number,
  ): Map<string, Property> {
    // `NativeProps` has the attributes of the element. They do not belong in the table.
    if (depth > 12 || key === 'NativeProps') return new Map();
    const [first, second] = parameters?.params ?? [];
    if (first && ['Omit', 'Partial', 'Readonly', 'Required'].includes(key)) {
      const rows = fromType(source, first, depth + 1);
      if (key === 'Omit' && second)
        for (const part of second.type === 'TSUnionType' ? second.types : [second])
          if (
            part.type === 'TSLiteralType' &&
            part.literal.type === 'Literal' &&
            typeof part.literal.value === 'string'
          )
            rows.delete(part.literal.value);
      if (key === 'Partial' || key === 'Required')
        for (const [label, row] of rows) row.name = label + (key === 'Required' ? ' (required)' : '');
      return rows;
    }
    const base = source.interfaces.get(key);
    if (base) {
      const rows = new Map<string, Property>();
      for (const parent of base.extends)
        if (parent.expression.type === 'Identifier')
          merge(rows, filled(source, parent.expression.name, parent.typeArguments, depth + 1));
      return merge(rows, fromFields(source, base.body.body));
    }
    const alias = source.aliases.get(key);
    if (alias) return fromType(source, alias, depth + 1);
    const link = source.imports.get(key);
    return link ? named(open(link.file), link.name, undefined, depth + 1) : new Map();
  }

  // Expand each named union, even beside a literal or an explicit undefined.
  function typeText(source: Source, type: TSType): string {
    if (type.type === 'TSUnionType')
      return type.types
        .filter((part) => part.type !== 'TSUndefinedKeyword')
        .map((part) => typeText(source, part))
        .join(' | ');
    const written = source.text.slice(type.start, type.end);
    if (type.type !== 'TSTypeReference' || type.typeName.type !== 'Identifier') return written;
    const link = source.imports.get(type.typeName.name);
    const home = link ? open(link.file) : source;
    const union = home.aliases.get(link?.name ?? type.typeName.name);
    return union?.type === 'TSUnionType'
      ? home.text.slice(union.start, union.end).replace(/^\|\s*/, '')
      : written;
  }

  function fromFields(source: Source, fields: TSInterfaceDeclaration['body']['body']): Map<string, Property> {
    const { text, comments } = source;
    const rows = new Map<string, Property>();
    for (const field of fields) {
      if (field.type !== 'TSPropertySignature' || !field.typeAnnotation) continue;
      // `never` closes a combination. The property is in a different part of the union.
      if (field.typeAnnotation.typeAnnotation.type === 'TSNeverKeyword') continue;
      const label =
        field.key.type === 'Literal' ? String(field.key.value) : text.slice(field.key.start, field.key.end);
      const doc = comments.findLast((comment) => comment.end <= field.start);
      rows.set(label, {
        name: label + (field.optional ? '' : ' (required)'),
        type: clean(typeText(source, field.typeAnnotation.typeAnnotation)),
        initial: '',
        comment:
          doc && !text.slice(doc.end, field.start).trim()
            ? doc.value
                .replaceAll(/^\s*\*\s?/gm, '')
                .replaceAll(/\s+/g, ' ')
                .trim()
            : '',
      });
    }
    return rows;
  }

  const entry = resolve(file);
  if (!inside(root, entry)) throw new Error('Keep the source file inside the component folder.');
  const source = open(entry);
  const rows = named(source, name, undefined, 0);
  if (!rows.size) throw new Error('Link to a props interface or object type in ' + file + '.');
  const defaults = source.defaults.get(name.replace(/Props$/, ''));
  for (const [key, value] of defaults ?? []) {
    const row = rows.get(key);
    if (row) row.initial = value;
  }
  return [...rows.values()];
}
