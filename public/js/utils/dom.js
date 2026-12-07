// DOM lookup and element builder helpers.

// Shorthand for document.getElementById.
export function $(id) {
  return document.getElementById(id);
}

// Create a DOM element with optional classes, content, attributes, dataset, and styles.
export function el(tag, options = {}) {
  const element = document.createElement(tag);

  if (options.className) element.className = options.className;
  if (options.text) element.textContent = options.text;
  if (options.html) element.innerHTML = options.html;

  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      element.setAttribute(key, value);
    }
  }

  if (options.dataset) {
    for (const [key, value] of Object.entries(options.dataset)) {
      element.dataset[key] = value;
    }
  }

  if (options.style) {
    for (const [key, value] of Object.entries(options.style)) {
      element.style[key] = value;
    }
  }

  return element;
}
