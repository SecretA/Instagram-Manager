/** Native confirmation inherits the browser's focus trap and keyboard controls. */
export function confirmAction(message) {
  return window.confirm(message);
}
