// What the lint rules share: the node types they read, typed as typescript-eslint's parser types them, without
// importing the parser's packages at run time (an app's ESLint may parse with another parser that gives the same
// ESTree + JSX shapes), and the casts between those types and ESLint's own listener and report types.
import type { AST_NODE_TYPES, TSESTree } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'

type Read =
  | 'ArrayExpression'
  | 'BinaryExpression'
  | 'CallExpression'
  | 'ChainExpression'
  | 'ConditionalExpression'
  | 'Identifier'
  | 'ImportDeclaration'
  | 'ImportSpecifier'
  | 'JSXAttribute'
  | 'JSXElement'
  | 'JSXEmptyExpression'
  | 'JSXExpressionContainer'
  | 'JSXFragment'
  | 'JSXIdentifier'
  | 'JSXSpreadAttribute'
  | 'JSXText'
  | 'Literal'
  | 'LogicalExpression'
  | 'MemberExpression'
  | 'ObjectExpression'
  | 'SpreadElement'
  | 'TSAsExpression'
  | 'TSNonNullExpression'
  | 'TSSatisfiesExpression'
  | 'TSTypeAssertion'
  | 'TemplateLiteral'
  | 'UnaryExpression'

/** The node types the rules read, as the strings the parser's enum holds. */
export const T = {
  ArrayExpression: 'ArrayExpression',
  BinaryExpression: 'BinaryExpression',
  CallExpression: 'CallExpression',
  ChainExpression: 'ChainExpression',
  ConditionalExpression: 'ConditionalExpression',
  Identifier: 'Identifier',
  ImportDeclaration: 'ImportDeclaration',
  ImportSpecifier: 'ImportSpecifier',
  JSXAttribute: 'JSXAttribute',
  JSXElement: 'JSXElement',
  JSXEmptyExpression: 'JSXEmptyExpression',
  JSXExpressionContainer: 'JSXExpressionContainer',
  JSXFragment: 'JSXFragment',
  JSXIdentifier: 'JSXIdentifier',
  JSXSpreadAttribute: 'JSXSpreadAttribute',
  JSXText: 'JSXText',
  Literal: 'Literal',
  LogicalExpression: 'LogicalExpression',
  MemberExpression: 'MemberExpression',
  ObjectExpression: 'ObjectExpression',
  SpreadElement: 'SpreadElement',
  TSAsExpression: 'TSAsExpression',
  TSNonNullExpression: 'TSNonNullExpression',
  TSSatisfiesExpression: 'TSSatisfiesExpression',
  TSTypeAssertion: 'TSTypeAssertion',
  TemplateLiteral: 'TemplateLiteral',
  UnaryExpression: 'UnaryExpression',
} as unknown as { readonly [Name in Read]: (typeof AST_NODE_TYPES)[Name] }

export type Node = TSESTree.Node

/** A rule's listeners, written against the parser's node types, as ESLint's listener type. */
export function listen(listeners: Record<string, (node: never) => void>): Rule.RuleListener {
  return listeners as unknown as Rule.RuleListener
}

/** A parser node as the node ESLint reports on. */
export function reported(node: Node): Rule.Node {
  return node as unknown as Rule.Node
}

/** The expression a JSX attribute holds, the literal itself, or null for an empty container. */
export function attributeValue(attribute: TSESTree.JSXAttribute): Node | null {
  const value = attribute.value
  if (value === null) return null
  if (value.type === T.JSXExpressionContainer) return value.expression.type === T.JSXEmptyExpression ? null : value.expression
  return value
}

/** The value inside TypeScript's wrappers (value!, value as T, value satisfies T, <T>value), which change only its type. */
export function unwrap(node: Node): Node {
  let inner = node
  while (inner.type === T.TSNonNullExpression || inner.type === T.TSAsExpression || inner.type === T.TSSatisfiesExpression || inner.type === T.TSTypeAssertion) inner = inner.expression
  return inner
}

/** A string written whole, inside any TypeScript wrapper: a literal, or a template with no expression. */
export function textOf(node: Node): string | undefined {
  const inner = unwrap(node)
  if (inner.type === T.Literal && typeof inner.value === 'string') return inner.value
  if (inner.type === T.TemplateLiteral && inner.expressions.length === 0) return inner.quasis[0]?.value.cooked ?? undefined
  return undefined
}
