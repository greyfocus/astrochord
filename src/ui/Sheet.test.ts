import { createRawSnippet, tick } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import Sheet from './Sheet.svelte';
import Theme from './Theme.svelte';

const children = createRawSnippet(() => ({ render: () => '<p>Inside</p>' }));

async function open(onclose = vi.fn()) {
  // The half height is one of the page's custom properties.
  await render(Theme);

  const screen = await render(Sheet, { label: 'Key and tempo', onclose, children });
  const sheet = screen.getByRole('region', { name: 'Key and tempo' });
  const handle = () => screen.getByRole('button', { name: /^(Expand|Shrink) sheet$/ });
  const height = () => sheet.element().getBoundingClientRect().height / window.innerHeight;

  return { screen, sheet, handle, height, onclose };
}

/** A drag of the handle by `down` pixels (negative: upwards), as the pointer events it sends. */
function drag(handle: Element, down: number): void {
  const start = handle.getBoundingClientRect().top;
  const at = (type: string, clientY: number) =>
    handle.dispatchEvent(new PointerEvent(type, { bubbles: true, clientY }));

  at('pointerdown', start);
  at('pointerup', start + down);
  handle.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
}

test('opens at about 60% of the screen height, with its content', async () => {
  const { screen, height } = await open();

  await expect.element(screen.getByText('Inside')).toBeVisible();
  await expect.poll(height).toBeCloseTo(0.6, 1);
});

test('the handle expands the sheet to full height and shrinks it again', async () => {
  const { screen, height } = await open();

  await screen.getByRole('button', { name: 'Expand sheet' }).click();
  await expect.poll(height).toBeCloseTo(1, 1);
  await screen.getByRole('button', { name: 'Shrink sheet' }).click();
  await expect.poll(height).toBeCloseTo(0.6, 1);
});

test('the close button closes', async () => {
  const { screen, onclose } = await open();

  await screen.getByRole('button', { name: 'Close sheet' }).click();
  expect(onclose).toHaveBeenCalledOnce();
});

test('a drag down of 60 pixels from half height closes', async () => {
  const { handle, onclose } = await open();

  drag(handle().element(), 60);
  expect(onclose).toHaveBeenCalledOnce();
});

test('a drag of 30 pixels changes nothing', async () => {
  const { handle, height, onclose } = await open();

  drag(handle().element(), 30);
  drag(handle().element(), -30);
  expect(onclose).not.toHaveBeenCalled();
  await expect.element(handle()).toHaveAccessibleName('Expand sheet');
  await expect.poll(height).toBeCloseTo(0.6, 1);
});

test('a drag goes up or down one height', async () => {
  const { handle, onclose } = await open();

  drag(handle().element(), -60);
  await expect.element(handle()).toHaveAccessibleName('Shrink sheet');
  drag(handle().element(), 60);
  await expect.element(handle()).toHaveAccessibleName('Expand sheet');
  expect(onclose).not.toHaveBeenCalled();
});

test('a cancelled drag is forgotten', async () => {
  const { handle, onclose } = await open();
  const element = handle().element();

  element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientY: 100 }));
  element.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
  element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientY: 300 }));
  expect(onclose).not.toHaveBeenCalled();
});

test('a slightly unsteady tap on the handle still expands the sheet', async () => {
  const { handle } = await open();

  drag(handle().element(), 10);
  await expect.element(handle()).toHaveAccessibleName('Shrink sheet');
});

test.each([
  ['release', 'pointerup'],
  ['cancel', 'pointercancel'],
])('the sheet follows the held handle until %s', async (_, end) => {
  const { sheet, handle } = await open();
  const element = handle().element();
  const top = () => Math.round(sheet.element().getBoundingClientRect().top);
  const resting = Math.round(window.innerHeight * 0.4);
  const at = (type: string, clientY: number) =>
    element.dispatchEvent(new PointerEvent(type, { bubbles: true, clientY }));

  await expect.poll(top).toBe(resting);
  at('pointerdown', 400);
  at('pointermove', 430);
  await expect.poll(top).toBe(resting + 30);
  at('pointermove', 380);
  await expect.poll(top).toBe(resting - 20);
  at(end, 400);
  await expect.poll(top).toBe(resting);
  at('pointermove', 500);
  expect(top()).toBe(resting);
});

test('only its body scrolls, so the handle and the close button stay in view', async () => {
  await render(Theme);

  // A visually hidden label far down the body, as a select has.
  const tall = createRawSnippet(() => ({
    render: () =>
      '<div style="height: 2000px; flex-shrink: 0"><div style="height: 1900px"></div>' +
      '<label style="position: absolute; width: 1px; height: 1px">Far down</label></div>',
  }));
  const screen = await render(Sheet, { label: 'Parts', onclose: vi.fn(), children: tall });
  const sheet = screen.getByRole('region', { name: 'Parts' }).element();

  expect(sheet.scrollHeight).toBe(sheet.clientHeight);
});

test('is not modal: nothing outside it is made inert or hidden', async () => {
  const outside = document.createElement('button');

  document.body.append(outside);
  await open();
  expect(document.querySelectorAll('[inert], [aria-hidden="true"], [aria-modal]')).toHaveLength(0);
  outside.remove();
});

const slides = (sheet: Element) =>
  sheet.getAnimations().some((each) => each instanceof CSSTransition);

test('the sheet slides to another height only when its handle sends it there', async () => {
  const { sheet, handle } = await open();
  const element = sheet.element() as HTMLElement;

  // What is above the sheet changed: its top goes along at once.
  element.style.setProperty('--half-top', '300px');
  expect(slides(element)).toBe(false);
  expect(getComputedStyle(element).top).toBe('300px');

  (handle().element() as HTMLElement).click();
  await tick();
  expect(slides(element)).toBe(true);
  await expect.poll(() => getComputedStyle(element).top).toBe('0px');
  await expect.poll(() => element.classList.contains('sliding')).toBe(false);
});

test('a drag let go where it began leaves nothing to slide later', async () => {
  const { sheet, handle } = await open();

  drag(handle().element(), -30);
  await tick();
  await expect.poll(() => sheet.element().classList.contains('sliding')).toBe(false);
});

test('the sheet does not bounce at its ends', async () => {
  const { screen } = await open();
  const body = screen.getByText('Inside').element().parentElement as HTMLElement;

  expect(getComputedStyle(body).overscrollBehaviorY).toBe('none');
});
