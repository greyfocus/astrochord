// Finds colours written outside the theme table (ADR 0026): hex values, colour functions and
// named colours, in Svelte styles, style attributes and script strings.
import { parse } from 'svelte/compiler';
import ts from 'typescript';

// The CSS named colours; `transparent` and `currentcolor` are not colours of their own.
const NAMES = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
  blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson
  cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta
  darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray
  darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick
  floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey
  honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon
  lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink
  lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow
  lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple
  mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue
  mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
  powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen
  seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal
  thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(/\s+/);

// A name on its own: not part of `white-space` or `--white-key`, and not the function `tan(`.
const NAMED = String.raw`(?<![\w-])(?:${NAMES.join('|')})(?![\w(-])`;
// Not after a letter, as in the chord name `C#add9`, or `&`, as in `&#123;`. An id selector made
// of hex letters on its own, as in `querySelector('#add')`, is still taken for a colour.
const HEX = /(?<![\w&])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/i;
const COLOUR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const NAMED_IN_CSS = new RegExp(NAMED, 'i');

// In a script string a colour name is often an ordinary word, so it counts only where it can be
// nothing else: alone, in a colour declaration, after a line style, or inside a mix or gradient.
const NAMED_IN_STRING = [
  new RegExp(String.raw`^\s*(?:${NAMES.join('|')})\s*$`, 'i'),
  new RegExp(
    String.raw`(?:color|background|border|outline|fill|stroke|shadow)(?:-[a-z]+)*\s*:[^;]*${NAMED}`,
    'i',
  ),
  new RegExp(String.raw`(?<![\w-])(?:solid|dashed|dotted|double)\s+${NAMED}`, 'i'),
  new RegExp(String.raw`(?:color-mix|gradient)\(.*${NAMED}`, 'i'),
];

const COLOUR_ATTRIBUTES = ['fill', 'stroke', 'color', 'stop-color', 'flood-color'];

/** A CSS value, with its quoted strings and addresses left out. */
function inValue(value: string): boolean {
  const bare = value.replace(/"[^"]*"|'[^']*'|url\([^)]*\)/g, ' ');

  return [HEX, COLOUR_FUNCTION, NAMED_IN_CSS].some((colour) => colour.test(bare));
}

function inString(text: string): boolean {
  return [HEX, COLOUR_FUNCTION, ...NAMED_IN_STRING].some((colour) => colour.test(text));
}

/** The values of a list of declarations, as in a style attribute. */
const declaredValues = (css: string): string[] =>
  css.split(';').map((declaration) => declaration.slice(declaration.indexOf(':') + 1));

const inDeclarations = (css: string): boolean => declaredValues(css).some(inValue);

type Node = Record<string, unknown>;

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null;

/** The fixed text of an attribute's value; its expressions are checked as script strings. */
function textOf(value: unknown): string {
  if (!Array.isArray(value)) return '';

  return value
    .map((part: unknown) => (isNode(part) && part['type'] === 'Text' ? String(part['data']) : ' '))
    .join('');
}

function cssColours(node: Node): string[] {
  const { type, name, value } = node;

  if (type === 'Declaration') return inValue(String(value)) ? [String(value)] : [];

  if (type === 'StyleDirective') return [textOf(value)].filter(inValue);

  if (type !== 'Attribute') return [];

  if (name === 'style') return declaredValues(textOf(value)).filter(inValue);

  return COLOUR_ATTRIBUTES.includes(String(name)) ? [textOf(value)].filter(inValue) : [];
}

function scriptString({ type, value }: Node): string | undefined {
  if (type === 'Literal' && typeof value === 'string') return value;

  if (type === 'TemplateElement' && isNode(value)) return String(value['raw']);

  return undefined;
}

type Rule = (text: string) => boolean;

/** The rule for the strings inside a node that can only hold CSS, if it is one. */
function cssRule({ type, name }: Node): Rule | undefined {
  if (type === 'StyleDirective') return inValue;

  if (type !== 'Attribute') return undefined;

  if (name === 'style') return inDeclarations;

  return COLOUR_ATTRIBUTES.includes(String(name)) ? inValue : undefined;
}

function svelteColours(value: unknown, rule: Rule = inString): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => svelteColours(item, rule));

  if (!isNode(value)) return [];

  const text = scriptString(value);
  const own = text === undefined ? cssColours(value) : [text].filter(rule);
  const inside = cssRule(value) ?? rule;

  // A declaration's value and a literal's value are strings, so the walk ends there.
  return [...own, ...Object.values(value).flatMap((child) => svelteColours(child, inside))];
}

function typescriptColours(path: string, source: string): string[] {
  const found: string[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
      if (inString(node.text)) found.push(node.text);
    }

    ts.forEachChild(node, visit);
  };

  visit(ts.createSourceFile(path, source, ts.ScriptTarget.Latest));

  return found;
}

/** What is wrong with a source file's colours, one message per colour written. */
export function colourProblems(path: string, source: string): string[] {
  const found = path.endsWith('.svelte')
    ? svelteColours(parse(source, { modern: true }))
    : typescriptColours(path, source);

  return found.map((colour) => `${path}: '${colour.trim()}' writes a colour; use a theme token`);
}
