import type { OutputFile } from 'esbuild';

import { formatMessagesSync } from 'esbuild';
import { Buffer } from 'node:buffer';
import { SourceMap } from 'node:module';
import path from 'node:path';
import ts from 'typescript';

import type { MockValidationError } from '@/utils/validate';

const CALL_SITE = /\n\s+at .*?\.mjs:(\d+):(\d+)/;

const findCall = (node: ts.Node, position: number): ts.CallExpression | undefined => {
  if (position < node.getStart() || position >= node.end) return;
  if (ts.isCallExpression(node) && position < node.expression.end) return node;
  return node.forEachChild((child) => findCall(child, position));
};

const resolveValue = (value: ts.Expression, checker: ts.TypeChecker): ts.Expression => {
  const seen = new Set<ts.Expression>();
  while (!seen.has(value)) {
    seen.add(value);
    if (
      ts.isAsExpression(value) ||
      ts.isSatisfiesExpression(value) ||
      ts.isParenthesizedExpression(value)
    ) {
      value = value.expression;
      continue;
    }

    if (!ts.isIdentifier(value) && !ts.isPropertyAccessExpression(value)) break;
    let symbol = ts.isShorthandPropertyAssignment(value.parent)
      ? checker.getShorthandAssignmentValueSymbol(value.parent)
      : checker.getSymbolAtLocation(value);
    if (!symbol) break;
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);

    const declaration = symbol.valueDeclaration;
    if (!declaration) break;
    if (ts.isExportAssignment(declaration)) {
      value = declaration.expression;
    } else if (ts.isPropertyAssignment(declaration)) {
      value = declaration.initializer;
    } else if (
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer &&
      declaration.parent.flags & ts.NodeFlags.Const
    ) {
      value = declaration.initializer;
    } else {
      break;
    }
  }

  return value;
};

const findElement = (
  elements: readonly ts.Expression[],
  target: number,
  checker: ts.TypeChecker
) => {
  const seen = new Set<ts.Expression>();
  const visit = (items: readonly ts.Expression[]): 'unknown-length' | ts.Expression | undefined => {
    for (const item of items) {
      if (!ts.isSpreadElement(item)) {
        if (target-- === 0) return item;
        continue;
      }

      const array = resolveValue(item.expression, checker);
      if (!ts.isArrayLiteralExpression(array) || seen.has(array)) return 'unknown-length';
      seen.add(array);
      const found = visit(array.elements);
      seen.delete(array);
      if (found) return found;
    }
  };

  const found = visit(elements);
  return found === 'unknown-length' ? undefined : found;
};

const findProperty = (
  object: ts.ObjectLiteralExpression,
  field: string,
  checker: ts.TypeChecker,
  seen = new Set<ts.ObjectLiteralExpression>()
): 'unknown' | ts.ObjectLiteralElementLike | undefined => {
  if (seen.has(object)) return 'unknown';
  seen.add(object);

  for (let index = object.properties.length - 1; index >= 0; index--) {
    const property = object.properties[index];
    if (ts.isSpreadAssignment(property)) {
      const spread = resolveValue(property.expression, checker);
      if (!ts.isObjectLiteralExpression(spread)) return 'unknown';

      const found = findProperty(spread, field, checker, seen);
      if (found) return found;
      continue;
    }

    if (ts.isComputedPropertyName(property.name)) return 'unknown';
    if (property.name.text === field) return property;
  }

  seen.delete(object);
};

const literalText = (value: ts.Expression) => {
  if (ts.isStringLiteralLike(value)) return JSON.stringify(value.text);
  if (ts.isNumericLiteral(value)) return value.text;
  if (
    value.kind === ts.SyntaxKind.TrueKeyword ||
    value.kind === ts.SyntaxKind.FalseKeyword ||
    value.kind === ts.SyntaxKind.NullKeyword
  ) {
    return value.getText();
  }
};

const findValue = (
  call: ts.CallExpression,
  issue: MockValidationError['issue'],
  checker: ts.TypeChecker
) => {
  const [argument, ...fields] = issue.path;
  if (typeof argument !== 'number') return call.expression;
  const source = findElement(call.arguments, argument, checker);
  if (!source) return call.expression;
  let value = source;

  for (const [index, field] of fields.entries()) {
    const object = resolveValue(value, checker);
    if (ts.isArrayLiteralExpression(object) && typeof field === 'number') {
      const element = findElement(object.elements, field, checker);
      if (!element) return object;
      value = element;
      continue;
    }

    if (!ts.isObjectLiteralExpression(object)) return object;
    const property = findProperty(object, String(field), checker);
    if (
      !property ||
      property === 'unknown' ||
      !(ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property))
    ) {
      return object;
    }
    if (issue.code === 'unrecognized_keys' && index === fields.length - 1) return property.name;
    value = ts.isPropertyAssignment(property) ? property.initializer : property.name;
  }

  const resolved = resolveValue(value, checker);
  const literal = literalText(resolved);
  return literal !== undefined && literal !== issue.received ? source : resolved;
};

const locationOf = (value: ts.Node) => {
  const file = value.getSourceFile();
  const start = value.getStart();
  const { line, character } = file.getLineAndCharacterOfPosition(start);
  const lineText = file.text.slice(file.getLineStarts()[line], file.getLineEndOfPosition(start));

  return {
    file: path.relative(process.cwd(), file.fileName),
    line: line + 1,
    column: Buffer.byteLength(lineText.slice(0, character)),
    length: Buffer.byteLength(value.getText().split('\n')[0]),
    lineText
  };
};

export const formatConfigError = (error: MockValidationError, map: OutputFile) => {
  const match = error.stack?.match(CALL_SITE);
  if (!match) return error.message;

  const sourceMap = new SourceMap(JSON.parse(map.text));
  const entry = sourceMap.findEntry(Number(match[1]) - 1, Number(match[2]) - 1);
  if (!('originalSource' in entry)) return error.message;

  const filename = path.resolve(path.dirname(map.path), entry.originalSource);
  const configPath = ts.findConfigFile(path.dirname(filename), ts.sys.fileExists);
  const config = configPath && ts.readConfigFile(configPath, ts.sys.readFile).config;
  const options =
    configPath && config
      ? ts.parseJsonConfigFileContent(
          config,
          { ...ts.sys, readDirectory: () => [] },
          path.dirname(configPath)
        ).options
      : {};
  const program = ts.createProgram([filename], {
    ...options,
    allowJs: true,
    noLib: true,
    types: [],
    module: ts.ModuleKind.Preserve,
    moduleResolution: ts.ModuleResolutionKind.Bundler
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(filename);
  if (!source) return error.message;
  const lineStart = source.getLineStarts()[entry.originalLine];
  if (lineStart === undefined) return error.message;

  const call = findCall(source, lineStart + entry.originalColumn);
  if (!call) return error.message;

  const value = findValue(call, error.issue, checker);
  const location = locationOf(value);
  const notes =
    value.getSourceFile() === source
      ? []
      : [{ text: 'Used here', location: locationOf(call.expression) }];

  return formatMessagesSync([{ text: error.message, location, notes }], {
    kind: 'error',
    color: process.stderr.isTTY
  })[0].trimEnd();
};
