import { createRenderer } from "vue";

// For component tests, which run without a DOM.

const remove = (child) => {
  const siblings = child.parent?.children ?? [];
  const at = siblings.indexOf(child);
  if (at >= 0) siblings.splice(at, 1);
};

/**
 * A DOM-less app: a screen's elements become plain objects whose props hold
 * the real event handlers, so a test can click a button.
 * @param {Object} component - The screen
 * @param {Object} [members] - Added to each element, for a screen that calls
 *   browser methods on its elements (a canvas context, focus...)
 * @returns {Object} - The app, to mount on `{ children: [] }`
 */
export function createTestApp(component, members = {}) {
  const { createApp } = createRenderer({
    createElement: (tag) => ({ tag, props: {}, children: [], ...members }),
    createText: (text) => ({ text }),
    createComment: () => ({ text: "" }),
    setText: (node, text) => (node.text = text),
    setElementText: (node, text) => (node.children = [{ text }]),
    insert: (child, parent, anchor) => {
      remove(child); // a move, as in the DOM
      const at = parent.children.indexOf(anchor);
      parent.children.splice(at < 0 ? parent.children.length : at, 0, child);
      child.parent = parent;
    },
    remove,
    patchProp: (node, key, previous, next) => (node.props[key] = next),
    parentNode: (node) => node.parent ?? null,
    nextSibling: (node) =>
      node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  });
  return createApp(component);
}

export const textOf = (node) => node.text ?? node.children.map(textOf).join("");

// The elements with one of these tags, in reading order.
export const findAll = (node, tags) =>
  tags.includes(node.tag)
    ? [node]
    : (node.children ?? []).flatMap((child) => findAll(child, tags));

// The browser's localStorage, for a test: it lasts as long as the object.
export const fakeStorage = () => {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
  };
};
