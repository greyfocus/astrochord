# 0037. Play silence beside the sound in Safari on a Mac

- **Date:** 2026-12-29
- **Status:** Accepted

## Context

In Safari 27 on a Mac a tab of the app went silent after Stop and stayed
so, through a reload and with Play running. A new tab was heard. The
context said it was running, its clock kept time and the tab was not
muted, so the page has no way to notice.

Tests by the owner in the silent tab, over the MacBook's own speakers:

- A plain beep from a new `AudioContext`, without any code of the app,
  was not heard.
- With an audio element playing a stream of the context at the same
  time, the same kind of beep was heard, and clean: both before anything
  had been sent to that stream and after.
- Sound sent through that element was heard, but it crackled.

The cause lies in Safari and is not known to us.

The owner then tried the decision below in the silent tab: after a reload
the loop was heard, and again after Stop and Play.

## Decision

- **In Safari on a Mac the page plays silence in an audio element while
  its context exists.** The element plays a stream of the context fed
  only zeros. The tests above worked without them; they are a
  precaution, since WebKit takes no samples from a stream that no source
  feeds. It starts in the first tap, is started again on a later one if
  it has stopped, and ends when the context is closed.
- **The sound itself keeps going to the context's destination,** never
  through the element.
- **Safari on a Mac is known by what it has:** the Audio Session API,
  which only WebKit has, and no touch screen. Other browsers, and
  iPhones and iPads, where the fault has not been seen, stay as they
  are.

## Consequences

- Safari may show the tab as playing sound after Stop, until the tab is
  closed or reloaded.
- The fault cannot be made to happen in the automated tests. They pin
  when the element starts and stops, not that it helps.
- It is an aid only: where it cannot be made or started, the sound goes
  on as before.
- Another desktop browser that gains the Audio Session API gets the
  element too, which should do no harm.
- Once Safari no longer needs it, `silent-player.ts`, its tests and its
  use in `src/main.ts` go.

## Alternatives considered

- **All sound through the audio element.** Heard, but it crackled.
- **Noticing the silence and telling the person to open a new tab.** The
  page cannot notice it: state and clock are those of a healthy context.
- **A looped silent sound file.** Not tried in the silent tab, and Safari
  offers its controls for a file (media keys, Now Playing).
- **The same on iPhones and iPads.** Nothing shows that they need it, and
  it could change what happens when the screen is locked.
