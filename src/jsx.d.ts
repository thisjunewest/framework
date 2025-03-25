import { InputValue, AnyValue } from './Value';
import { IntrinsicMathMLElements } from './mathML';
import { IntrinsicSVGElements } from './svg';
import { IntrinsicHTMLElements } from './html';

/** Any primitive value */
export type Primitive = string | number | bigint | boolean | null | undefined;

/** Interface for an ElementNode; a component processed with createElementNode */
export interface ElementNode<Props = {}> {
  type: Component<Props> | string;
  props: Props & { children: ComponentChild[] };
}

/** An element node, Value, or primitive */
export type ComponentChild = ElementNode<any> | AnyValue<any> | Primitive;

/** Optional array of ComponentChild, returned by JSX runtime */
export type ComponentChildren = ComponentChild[] | ComponentChild;

/** Children prop, returned by JSX runtime */
export type ChildrenNodeProps = { children?: ComponentChildren };

/** Interface for createState function */
export type CreateState = <Type>(value: Type) => InputValue<Type>;

/** Interface for a Component function */
export interface Component<Props = {}> {
  (props: Props & ChildrenNodeProps, createState: CreateState): ComponentChild;
}

/** Namespace for automatic typing of JSX elements */
export namespace JSX {
  export type IntrinsicElements = IntrinsicHTMLElements & IntrinsicSVGElements & IntrinsicMathMLElements;

  // See: https://www.typescriptlang.org/docs/handbook/jsx.html#the-jsx-function-return-type
  export type ElementType = keyof IntrinsicElements | Component<any>;
  export type Element = ElementNode<any>;
  export type ElementClass = Component<any>;

  // See: https://www.typescriptlang.org/docs/handbook/jsx.html#attribute-type-checking
  export type IntrinsicAttributes = {};
  export interface ElementAttributesProperty { props: any }

  // See: https://www.typescriptlang.org/docs/handbook/jsx.html#children-type-checking
  export interface ElementChildrenAttribute { children: any }
}
