/** Controls that use Space themselves. */
const SPACE_USERS = [
  'input',
  'textarea',
  'select',
  'button',
  'a',
  'summary',
  '[contenteditable]',
  ...['switch', 'slider', 'tab', 'radio', 'checkbox'].map((role) => `[role="${role}"]`),
].join(', ');

/** Whether this key press is Space meant for Play: no modifier, and no control that uses it. */
export function spaceTogglesPlay(event: KeyboardEvent): boolean {
  const modified = [event.ctrlKey, event.metaKey, event.altKey, event.shiftKey].includes(true);

  if (event.key !== ' ' || modified) return false;

  const { target } = event;

  return !(target instanceof Element && target.closest(SPACE_USERS) !== null);
}
