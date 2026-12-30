import { AtRule, Rule, type Container, type Declaration } from 'postcss';
import parser, { type Node } from 'postcss-selector-parser';

/** One element of a selector, and what must be true for it. */
interface Subject {
  /** Its classes, or its name behind the part around it */
  names: readonly string[];
  conditions: ReadonlySet<string>;
}

/** A rule, or an `@media` in a rule, with its own declarations. */
interface Block {
  node: Container;
  subjects: readonly Subject[];
  draws: boolean;
}

/** A picture fills its box, so its corners are cut. */
const pictures = /(?:^|\s)(?:img|video|iframe|canvas|picture)$/;

function read(rule: Rule, parents: readonly Subject[] | undefined, media: readonly string[]): Subject[] {
  const found: Subject[] = [];
  parser((root) => {
    for (const selector of root.nodes) {
      const at = selector.nodes.findLastIndex((node) => node.type === 'combinator');
      const last = selector.nodes.slice(at + 1);
      const isSame = last.some((node) => node.type === 'nesting');
      for (const parent of parents ?? [undefined]) {
        const above = parent?.names[0] ?? '';
        const around =
          selector.nodes
            .slice(0, at + 1)
            .map((node) => String(node).trim())
            .join(' ')
            .replaceAll('&', () => above)
            .trim() || (isSame ? '' : above);
        const conditions = new Set([
          ...media,
          ...(parent?.conditions ?? []),
          ...(isSame || !around || around === above ? [] : [around]),
        ]);
        const own: string[] = [];
        let end = '';
        const take = (nodes: readonly Node[]): void => {
          for (const node of nodes) {
            const text = String(node).trim();
            const isPseudo = node.type === 'pseudo';
            if (node.type === 'class') own.push(text);
            else if (node.type === 'tag') own.push(`${around} ${text}`);
            else if (isPseudo && /^::|^:(?:before|after)$/.test(text)) end = `:${text.replace(/^:+/, ':')}`;
            // `:where(.a)` is a part with this class.
            else if (isPseudo && node.value === ':where' && node.nodes.length === 1)
              take(node.nodes[0]?.nodes ?? []);
            else if (node.type !== 'nesting' && node.type !== 'comment') conditions.add(text);
          }
        };
        take(last);
        const names = [...own, ...(isSame ? (parent?.names ?? []) : [])];
        found.push({
          names: (names.length > 0 ? names : [`${around} *`]).map((name) => name + end),
          conditions,
        });
      }
    }
  }).processSync(rule.selector);
  return found;
}

/** The bundler writes `#0000` for `transparent`. */
const nothing = /^(?:0|none|transparent|revert|initial|unset|inherit)$|(?:\btransparent|#0000)$/;

function draws({ prop, value }: Declaration): boolean {
  if (/^overflow(?:-[xy]|-block|-inline)?$/.test(prop)) return /\b(?:hidden|clip|auto|scroll)\b/.test(value);
  if (/^(?:background(?:-color|-image)?|box-shadow|outline)$/.test(prop)) return !nothing.test(value);
  // A width alone has no color.
  return (
    /^border(?:-(?:block|inline|top|right|bottom|left)(?:-(?:start|end))?)?(?:-color)?$/.test(prop) &&
    !nothing.test(value)
  );
}

function blocksOf(layer: AtRule): Block[] {
  const blocks: Block[] = [];
  const visit = (
    container: Container,
    above: readonly Subject[] | undefined,
    media: readonly string[],
  ): void => {
    for (const node of container.nodes ?? []) {
      if (node instanceof AtRule) {
        if (node.name.endsWith('keyframes') || !node.nodes) continue;
        const name = `@${node.name} ${node.params}`;
        if (above)
          blocks.push(
            blockOf(
              node,
              above.map((one) => ({ names: one.names, conditions: new Set([...one.conditions, name]) })),
            ),
          );
        visit(node, above, [...media, name]);
      } else if (node instanceof Rule) {
        const subjects = read(node, above, media);
        blocks.push(blockOf(node, subjects));
        visit(node, subjects, []);
      }
    }
  };
  visit(layer, undefined, []);
  return blocks;
}

function blockOf(node: Container, subjects: readonly Subject[]): Block {
  const isDrawn = node.nodes?.some((one) => one.type === 'decl' && draws(one)) ?? false;
  return {
    node,
    subjects,
    draws: isDrawn || subjects.some(({ names }) => names.some((name) => pictures.test(name))),
  };
}

const find = (block: Block, prop: string): Declaration | undefined =>
  block.node.nodes?.find((node): node is Declaration => node.type === 'decl' && node.prop === prop);

const isSame = (a: Subject, b: Subject): boolean => a.names.some((name) => b.names.includes(name));

/** It is for the same part, also if the part has a different state. */
const isAbout = (a: Block, b: Block): boolean =>
  a.subjects.some((one) => b.subjects.some((other) => isSame(one, other)));

/** Each time that the first one is true, one of the others is true too. */
const isCovered = (block: Block, others: readonly Block[]): boolean =>
  block.subjects.every((own) =>
    others.some(({ subjects }) =>
      subjects.some(
        (other) =>
          isSame(own, other) &&
          [...other.conditions].every(
            (one) =>
              own.conditions.has(one) ||
              // `[data-chosen]` is also true for `[data-chosen='quiet']`.
              (/^\[[\w-]+\]$/.test(one) &&
                [...own.conditions].some((value) => value.startsWith(`${one.slice(0, -1)}=`))),
          ),
      ),
    ),
  );

/**
 * Each corner with a radius of the look also has the form of the look. A browser that does not know the form draws a normal
 * corner. What is round in each look, for example a dot or a tag, stays round.
 *
 * WHY not each radius: with a different form, a browser draws a path and not a simple box, and it does this also if nobody
 * sees the corner. In a long conversation of an application, that was 12 of the 78 ms of the paint in a scroll (Chromium
 * without a graphics card). So a part that draws nothing at rest has no form, and each of its states that draws something gets it. What the
 * build cannot know, the CSS file says with a `corner-shape` of its own.
 */
export function addCorners(layer: AtRule): void {
  const blocks = blocksOf(layer);
  const drawn = blocks.filter((block) => block.draws);
  const forms = new Map<Block, string>();
  for (const block of blocks) {
    const radius = find(block, 'border-radius')?.value ?? '0';
    if (/^(?:0|revert)$/.test(radius)) continue;
    const own = /var\(--nd-radius-(?!tag)/.test(radius) ? 'var(--nd-corner)' : 'round';
    forms.set(block, radius === 'inherit' ? radius : own);
  }
  const written: Block[] = [];
  const states = new Map<Block, string>();
  for (const [block, form] of forms) {
    const said = find(block, 'corner-shape');
    // Only a different file gives it something to see, together with a form, for example `flash.css`.
    if (said?.value === 'initial') said.remove();
    if (said) continue;
    const about = [...forms].filter(([other]) => isAbout(block, other));
    const isOne = about.every(([, other]) => other === form);
    if (form === 'round' || block.draws || isCovered(block, drawn)) {
      // Without a rule, a corner is round. So a part that is round in each state says nothing, and a state that has the form
      // of its part does not repeat it.
      if (isOne && (form === 'round' || isCovered(block, written))) continue;
      find(block, 'border-radius')?.cloneAfter({ prop: 'corner-shape', value: form });
      written.push(block);
      continue;
    }
    const isState = (other: Block): boolean => isAbout(block, other);
    const later = drawn.filter(isState);
    if (later.length === 0 && !blocks.some((other) => find(other, 'corner-shape') && isState(other)))
      throw block.node.error(
        'This part has a radius, but no rule of this file draws something on it. If a different file does, write ' +
          '"corner-shape: var(--nd-corner)", here or in the state that it draws. If nobody sees the corner, write ' +
          '"corner-shape: initial".',
      );
    for (const state of later) {
      // For example, `:focus-visible` in forced colors is also `:focus-visible`.
      const others = later.filter((other) => other !== state && !forms.has(other));
      // The part above it can have no form at rest, so there is nothing to inherit.
      if (!forms.has(state) && !find(state, 'corner-shape') && !isCovered(state, others))
        states.set(state, 'var(--nd-corner)');
    }
  }
  for (const [{ node }, form] of states) node.append({ prop: 'corner-shape', value: form });
}
