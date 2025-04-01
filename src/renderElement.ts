import { insertAtIndex, isPrimitive, primitiveToString, permuteValues, Unrender } from './util';
import { Component, ElementNode, ComponentChild, ChildrenNodeProps, Primitive } from './jsx';
import Value, {
  AnyValue,
  InputValue,
  InputPropertyValue,
  PropertyValue,
  DerivedValue,
  IsEqual,
  ComputedValue,
  InputArrayViewValue,
} from './Value';
import mapProperty from './mapProperty';
import DeriveValueListener from './DeriveValueListener';
import IndexRange from './IndexRange';
import ListIndexManager from './ListIndexManager';
import StateWatcher from './StateWatcher';
import diffList, { ACTIONS } from './diffList';


export function Fragment(props: ChildrenNodeProps) {
  return props.children;
}

interface ConditionProps {
  if: AnyValue<any>,
  then?: (() => ComponentChild) | ComponentChild,
  else?: (() => ComponentChild) | ComponentChild,
}

export function Condition(props: ConditionProps): ElementNode<ConditionProps> {
  // Note: this is never actually called, but needed for types
  return {
    type: Condition,
    props: { ...props, children: [] },
  }
}

interface ComputedListProps<Type> {
  data: ComputedValue<Type[]>,
  itemKey: string,
  itemIsEqual?: IsEqual<Type>,
  each: (item: PropertyValue<Type, any, any>) => ComponentChild,
}

interface InputListProps<Type> {
  data: InputValue<Type[]> | InputPropertyValue<Type[], any, any>,
  itemKey: string,
  itemIsEqual?: IsEqual<Type>,
  each: (item: InputPropertyValue<Type, any, any>) => ComponentChild,
}

interface InputArrayViewListProps<Type> {
  data: InputArrayViewValue<Type>,
  itemKey: string,
  itemIsEqual?: IsEqual<Type>,
  each: (item: InputPropertyValue<Type, any, any>) => ComponentChild,
}

type ListProps<Type> = ComputedListProps<Type> | InputListProps<Type> | InputArrayViewListProps<Type>;
type ListReturn<Type> = ElementNode<ComputedListProps<Type>> | ElementNode<InputListProps<Type>> | ElementNode<InputArrayViewListProps<Type>>;

export function List<Type>(props: ComputedListProps<Type>): ElementNode<ComputedListProps<Type>>;
export function List<Type>(props: InputListProps<Type>): ElementNode<InputListProps<Type>>;
export function List<Type>(props: InputArrayViewListProps<Type>): ElementNode<InputArrayViewListProps<Type>>;
export function List<Type>(props: ListProps<Type>): ListReturn<Type> {
  // Note: this is never actually called, but needed for types
  return {
    type: List,
    props: { ...props, children: [] },
  } as ListReturn<Type>;
}

export default function renderElement(
  element: ComponentChild,
  parentElement: HTMLElement,
  stateWatcher = new StateWatcher(),
  inputRange = new IndexRange(),
  derivedListener?: DeriveValueListener,
): [Unrender, IndexRange] {
  if (isPrimitive(element)) {
    return renderPrimitive(element, parentElement, inputRange);
  }

  if (element instanceof Value) {
    return renderValue(element, parentElement, inputRange);
  }

  if (element.type === Fragment) {
    return renderFragment(element, parentElement, stateWatcher, inputRange, derivedListener);
  }

  if (typeof element.type === 'string') {
    return renderHtmlElement(element.type, element.props, parentElement, stateWatcher, inputRange, derivedListener);
  }

  if (element.type === List) {
    const listManager = new ListIndexManager(inputRange);
    return renderList(element, parentElement, listManager, stateWatcher, derivedListener);
  }

  if (element.type === Condition) {
    return renderCondition(element, parentElement, stateWatcher, inputRange, derivedListener);
  }

  return renderComponent(element.type, element.props, parentElement, stateWatcher, inputRange, derivedListener);
}

function renderPrimitive(
  element: Primitive,
  parentElement: HTMLElement,
  inputRange = new IndexRange(),
): [Unrender, IndexRange] {
  const textNode = document.createTextNode(primitiveToString(element));
  insertAtIndex(parentElement, inputRange.nextIndex(), textNode);
  return [() => textNode.remove(), inputRange.increment()];
}

function renderValue(
  element: Value<any>,
  parentElement: HTMLElement,
  inputRange = new IndexRange(),
): [Unrender, IndexRange] {
  const textNode = document.createTextNode('');
  const updateListener = (value: any) => {
    textNode.textContent = primitiveToString(value);
  }
  element.addUpdateListener(updateListener);
  insertAtIndex(parentElement, inputRange.nextIndex(), textNode);
  const unrender = () => {
    element.removeUpdateListener(updateListener);
    textNode.remove();
  }
  return [unrender, inputRange.increment()];
}

function renderFragment(
  element: ElementNode<any>,
  parentElement: HTMLElement,
  stateWatcher = new StateWatcher(),
  inputRange = new IndexRange(),
  derivedListener?: DeriveValueListener,
): [Unrender, IndexRange] {
  const unrenders: Unrender[] = [];
  let currentRange = inputRange;
  for (const child of element.props.children) {
    const [unrender, inputRange] = renderElement(child, parentElement, stateWatcher, currentRange, derivedListener);
    if (unrender) unrenders.push(unrender);
    currentRange = inputRange;
  }

  return [() => { for (const unrender of unrenders) unrender(); }, currentRange];
}

function renderHtmlElement(
  elementType: string,
  props: any,
  parentElement: HTMLElement,
  stateWatcher = new StateWatcher(),
  inputRange = new IndexRange(),
  derivedListener?: DeriveValueListener,
): [Unrender, IndexRange] {
  const elementNode = document.createElement(elementType);

  const propertyValueListeners: Array<[Value<any>, (value: any) => void]> = []
  for (const property in props) {
    if (property === 'children' || property == 'events') continue;
    const value = props[property];

    if (value instanceof Value) {
      elementNode.setAttribute(property, value.extract());
      const listener = (value: any) => {
        (elementNode as any)[property] = mapProperty(property, value);
      }
      value.addUpdateListener(listener);
      propertyValueListeners.push([value, listener]);
    }
    else {
      elementNode.setAttribute(property, value);
      (elementNode as any)[property] = mapProperty(property, value);
    }
  }


  const events = props.events || {};
  for (const name in events) {
    elementNode.addEventListener(name, events[name]);
  }

  let returnedRange = new IndexRange();
  for (const child of props.children) {
    const [_, inputRange] = renderElement(child, elementNode, stateWatcher, returnedRange, derivedListener);
    returnedRange = inputRange;
  }

  insertAtIndex(parentElement, inputRange.nextIndex(), elementNode);

  const unrender = () => {
    for (const name in events) {
      elementNode.removeEventListener(name, events[name]);
    }
    for (const [value, listener] of propertyValueListeners) {
      value.removeUpdateListener(listener);
    }
    elementNode.remove()
  }

  return [unrender, inputRange.increment()];
}

function renderCondition(
  component: ElementNode<ConditionProps>,
  parentElement: HTMLElement,
  stateWatcher = new StateWatcher(),
  inputRange = new IndexRange(),
  derivedListener?: DeriveValueListener,
): [Unrender, IndexRange]  {
  let conditionRange = inputRange.createChild();
  let outputRange = conditionRange.createChild();
  let unrenderBlock: Unrender | undefined;
  let renderedRange: IndexRange | undefined;
  let lastCondition: boolean | undefined;

  const updateListener = (condition: any) => {
    if (lastCondition === Boolean(condition)) return;
    lastCondition = Boolean(condition);

    const block = condition ? component.props.then : component.props.else;
    if (unrenderBlock) {
      unrenderBlock();
      unrenderBlock = undefined;
    }

    conditionRange.count = 0;
    if (block) {
      const component: ComponentChild = (
        typeof block === 'function' ?
        { type: function ConditionBlock() { return block() }, props: { children: [] }} :
        block
      );

      [unrenderBlock, renderedRange] = renderElement(component, parentElement, stateWatcher, conditionRange, derivedListener);
      renderedRange.setChild(outputRange);
      renderedRange.updateChildren();
    }
    else {
      conditionRange.setChild(outputRange);
      conditionRange.updateChildren();
      if (renderedRange) renderedRange.child = undefined;
    }
  };

  component.props.if.addUpdateListener(updateListener);

  const unrender = () => {
    component.props.if.removeUpdateListener(updateListener);
    if (unrenderBlock) unrenderBlock();
  };

  return [unrender, outputRange];
}

function renderList(
  component: ElementNode<ComputedListProps<unknown>> | ElementNode<InputListProps<unknown>>,
  parentElement: HTMLElement,
  listManager: ListIndexManager,
  stateWatcher = new StateWatcher(),
  derivedListener?: DeriveValueListener,
): [Unrender, IndexRange] {
  let currentData: any[] = [];

  const updateListener = (nextData: any[]) => {
    const actions = diffList(currentData, nextData, component.props.itemKey);
    const endBatch = listManager.startBatch();

    for (const action of actions) {
      if (action[0] === ACTIONS.add) {
        const index = action[1];
        const value = component.props.data.get(index);

        const inputRange = listManager.getOutputRange(index - 1).createChild();
        const childComponent: ElementNode<{}> = {
          type: function ListItem() { return component.props.each(value as any); },
          props: { children: [] },
        };
        const [unrender, outputRange] = renderElement(childComponent, parentElement, stateWatcher, inputRange, derivedListener);

        listManager.addToList(index, { unrender, value, inputRange, outputRange });
        outputRange.updateChildren();
      }

      if (action[0] === ACTIONS.move) {
        const currentIndex = action[1];
        const newIndex = action[2];

        const metadata = listManager.list[currentIndex]!;
        const sourceStartIndex = listManager.getInputRange(currentIndex).startIndex;
        const sourceNextIndex = listManager.getOutputRange(currentIndex).nextIndex();

        if (currentIndex > newIndex) {
          let destinationIndex = listManager.getInputRange(newIndex).startIndex;
          for (let i = sourceStartIndex; i < sourceNextIndex; i++) {
            insertAtIndex(parentElement, destinationIndex++, parentElement.childNodes[i]! as HTMLElement | Text);
          }
        }
        else {
          let destinationIndex = listManager.getInputRange(newIndex + 1).startIndex;
          for (let i = sourceNextIndex - 1; i >= sourceStartIndex; i--) {
            insertAtIndex(parentElement, destinationIndex--, parentElement.childNodes[i]! as HTMLElement | Text);
          }
        }

        listManager.removeFromList(currentIndex);
        listManager.addToList(newIndex, metadata);
        const minIndex = Math.min(currentIndex, newIndex);
        listManager.getOutputRange(minIndex - 1).updateChildren();
      }

      if (action[0] === ACTIONS.remove) {
        const index = action[1];
        const metadata = listManager.list[index]!;
        component.props.data.removePropertyValue(metadata.value as any);

        if (metadata.unrender) metadata.unrender();

        listManager.removeFromList(index);
        listManager.getOutputRange(index - 1).updateChildren();
      }
    }

    endBatch();
    listManager.updateValues();
    currentData = nextData;
  }

  component.props.data.addUpdateListener(updateListener);

  const unrender = () => {
    for (const metadata of listManager.list) if (metadata.unrender) metadata.unrender();
    component.props.data.removeUpdateListener(updateListener);
    for (const metadata of listManager.list) {
      component.props.data.removePropertyValue(metadata.value as any);
    }
  }

  const x = window as any
  x.lists = x.lists || [];
  x.lists.push(listManager);

  return [unrender, listManager.outputRange];
}

function renderComponent(
  component: Component,
  props: any,
  parentElement: HTMLElement,
  stateWatcher = new StateWatcher(),
  inputRange = new IndexRange(),
  derivedListener?: DeriveValueListener,
): [Unrender, IndexRange] {
  const processedElement = component(props, stateWatcher.createState);
  const derivedMapping: Map<Value<any>, DerivedValue<unknown>> = derivedListener ? derivedListener.extract() : new Map();
  const values = permuteValues(Array.from(derivedMapping.values()), stateWatcher.extract());

  const newListener = new DeriveValueListener(values, derivedListener);
  const [unrenderElement, outputRange] = renderElement(processedElement, parentElement, stateWatcher, inputRange, newListener);

  const unrender = () => {
    if (unrenderElement) unrenderElement();

    if (derivedListener) derivedListener.removeChild(newListener);
    for (const [input, derived] of derivedMapping.entries()) {
      input.removeDerivedValue(derived);
    }
  }

  return [unrender, outputRange];
}

export function getIndexRangeList(indexRange: IndexRange): IndexRange[] {
  return [indexRange, ...(indexRange.child ? getIndexRangeList(indexRange.child) : [])];
}
