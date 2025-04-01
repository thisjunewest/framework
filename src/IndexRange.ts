let id = 0;

/** Represents a range of indexes, possibly part of a chain */
export default class IndexRange {
  startIndex = 0;
  count = 0;
  child?: IndexRange;
  id: number;

  constructor() {
    this.id = id++;
  }

  /** Gets next index after this IndexRange */
  nextIndex(): number {
    return this.startIndex + this.count;
  }

  /** Increments the count of this IndexRange */
  increment() {
    this.count++;
    return this;
  }

  /** Updates the value of an IndexRange, and all children in the chain */
  updateChildren() {
    if (this.child) {
      if (this.child.startIndex !== this.nextIndex()) {
        this.child.startIndex = this.nextIndex();
        this.child.updateChildren();
      }
    }
  }

  /** Creates a new IndexRange linked to this one, discarding any previous child */
  createChild() {
    this.child = new IndexRange();
    this.child.startIndex = this.nextIndex();
    return this.child;
  }

  setChild(child: IndexRange) {
    this.child = child;
  }
}
