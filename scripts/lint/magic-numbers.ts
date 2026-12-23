import type { Linter, Rule } from 'eslint';
import tseslint from 'typescript-eslint';

// ADR 0023. Wraps @typescript-eslint/no-magic-numbers and drops its reports for a number that is the
// only argument of a domain-type constructor whose result is named (a const, an object property, a
// class field or a parameter default). Loaded by eslint.config.js, so: erasable TypeScript only,
// relative imports with `.ts`, no `$` aliases.

const BASE_NAME = 'no-magic-numbers';
const plugin = tseslint.plugin as unknown as { rules?: Record<string, Rule.RuleModule> };
const baseRule = plugin.rules?.[BASE_NAME];

if (baseRule?.meta === undefined) {
  throw new Error(
    `@typescript-eslint/${BASE_NAME} is missing: update scripts/lint/magic-numbers.ts.`,
  );
}

type Options = { constructors?: string[] };
type Parented = Rule.Node & { parent: Rule.Node };

const baseMeta = baseRule.meta;
const baseSchema = baseMeta.schema as [{ properties: object }, ...object[]];

/** The call is the value of a name: a const, an object property, a class field or a parameter default. */
function isNamedValue(call: Parented): boolean {
  const { parent } = call;

  switch (parent.type) {
    case 'VariableDeclarator':
      return parent.init === call && (parent.parent as { kind?: string }).kind === 'const';
    case 'Property':
    case 'PropertyDefinition':
      return parent.value === call;
    case 'AssignmentPattern':
      return parent.right === call;
    default:
      return false;
  }
}

function isNamedConstructorArgument(node: Parented, constructors: readonly string[]): boolean {
  const call = node.parent;

  return (
    call.type === 'CallExpression' &&
    call.arguments.length === 1 &&
    call.callee.type === 'Identifier' &&
    constructors.includes(call.callee.name) &&
    isNamedValue(call)
  );
}

export const magicNumbers: Rule.RuleModule = {
  meta: {
    ...baseMeta,
    docs: {
      description:
        'Numbers need a name; a domain-type constructor around a named number counts as named (ADR 0023).',
    },
    schema: [
      {
        ...baseSchema[0],
        properties: {
          ...baseSchema[0].properties,
          constructors: { type: 'array', items: { type: 'string' } },
        },
      },
      ...baseSchema.slice(1),
    ],
  },
  create(context) {
    const { constructors = [], ...baseOptions } = context.options[0] as Options;

    const report = (descriptor: Rule.ReportDescriptor): void => {
      const node = (descriptor as unknown as { node: Parented }).node;

      if (!isNamedConstructorArgument(node, constructors)) {
        context.report(descriptor);
      }
    };

    const wrapped = Object.create(context, {
      options: { value: [baseOptions] },
      report: { value: report },
    }) as Rule.RuleContext;

    return baseRule.create(wrapped);
  },
};

export const MAGIC_NUMBERS_CONFIG: Linter.Config = {
  files: ['src/**/*.{ts,svelte}', 'scripts/**/*.ts'],
  ignores: ['**/*.test.ts'],
  plugins: { astrochord: { rules: { [BASE_NAME]: magicNumbers } } },
  rules: {
    'astrochord/no-magic-numbers': [
      'error',
      {
        ignore: [-1, 0, 1, 2],
        ignoreEnums: true,
        ignoreNumericLiteralTypes: true,
        ignoreReadonlyClassProperties: true,
        ignoreTypeIndexes: true,
        ignoreDefaultValues: true,
        ignoreClassFieldInitialValues: true,
        enforceConst: true,
        detectObjects: false,
        ignoreArrayIndexes: false,
        constructors: [
          'midi',
          'step',
          'stepCount',
          'bpm',
          'seconds',
          'velocity',
          'duration',
          'position',
          'level',
        ],
      },
    ],
  },
};
