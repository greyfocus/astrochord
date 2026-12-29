import { afterEach, describe, expect, it, vi } from 'vitest';
import { canRunUnheard, createSilentPlayer, playSilenceBeside } from './silent-player';

afterEach(() => {
  vi.unstubAllGlobals();
});

function fakes(play = () => Promise.resolve()) {
  const order: string[] = [];
  const player = {
    paused: true,
    play: vi.fn(() => {
      order.push('play');
      player.paused = false;

      return play();
    }),
    pause: vi.fn(() => {
      player.paused = true;
    }),
  };
  const controls = {
    wake: vi.fn(() => {
      order.push('wake');

      return Promise.resolve(true);
    }),
    close: vi.fn(),
    running: () => true,
    onRunningChange: vi.fn(),
  };

  return { player, controls, order };
}

describe('canRunUnheard', () => {
  it('is true for Safari on a Mac only', () => {
    expect(canRunUnheard({ audioSession: {}, maxTouchPoints: 0 })).toBe(true);
    // An iPhone or an iPad, which may say that it is a Mac.
    expect(canRunUnheard({ audioSession: {}, maxTouchPoints: 5 })).toBe(false);
    // Another browser on a computer.
    expect(canRunUnheard({ maxTouchPoints: 0 })).toBe(false);
  });
});

describe('createSilentPlayer', () => {
  it('is an audio element with a stream that a source of zeros feeds', () => {
    const element = { srcObject: null };
    const destination = { stream: {} };
    const source = { offset: { value: 1 }, connect: vi.fn(), start: vi.fn() };

    vi.stubGlobal(
      'Audio',
      vi.fn(function FakeAudio() {
        return element;
      }),
    );

    const player = createSilentPlayer({
      createConstantSource: () => source as unknown as ConstantSourceNode,
      createMediaStreamDestination: () => destination as MediaStreamAudioDestinationNode,
    });

    expect(player).toBe(element);
    expect(element.srcObject).toBe(destination.stream);
    expect(source.offset.value).toBe(0);
    expect(source.connect).toHaveBeenCalledWith(destination);
    expect(source.start).toHaveBeenCalledOnce();
  });
});

describe('playSilenceBeside', () => {
  it('starts before it returns, so inside the tap', () => {
    const { player, controls } = fakes();

    playSilenceBeside(controls, () => player);

    expect(player.play).toHaveBeenCalledOnce();
  });

  it('starts again on a wake once it has stopped, and only then', async () => {
    const { player, controls, order } = fakes();
    const both = playSilenceBeside(controls, () => player);

    await expect(both.wake()).resolves.toBe(true);
    expect(player.play).toHaveBeenCalledOnce();

    player.paused = true;
    void both.wake();

    expect(order).toEqual(['play', 'wake', 'play', 'wake']);
  });

  it('leaves a start that fails for the next tap', async () => {
    const { player, controls } = fakes(() => Promise.reject(new Error('blocked')));

    // Vitest fails the run on an unhandled rejection, so reaching the end proves there is none.
    playSilenceBeside(controls, () => player);
    await new Promise((done) => setTimeout(done, 0));

    expect(controls.close).not.toHaveBeenCalled();
  });

  it('stops as the context closes', () => {
    const { player, controls } = fakes();

    playSilenceBeside(controls, () => player).close();

    expect(player.pause).toHaveBeenCalledOnce();
    expect(controls.close).toHaveBeenCalledOnce();
  });

  it('leaves the sound as it is when no player can be made, and tries again on a wake', async () => {
    const { player, controls } = fakes();
    const create = vi.fn(() => player);

    create.mockImplementationOnce(() => {
      throw new Error('no stream');
    });

    const both = playSilenceBeside(controls, create);

    both.close();
    expect(controls.close).toHaveBeenCalledOnce();
    await expect(both.wake()).resolves.toBe(true);
    expect(player.play).toHaveBeenCalledOnce();
  });

  it('wakes and closes the context even when the player throws', async () => {
    const { player, controls } = fakes(() => {
      throw new Error('gone');
    });

    player.pause.mockImplementation(() => {
      throw new Error('gone');
    });

    const both = playSilenceBeside(controls, () => player);

    await expect(both.wake()).resolves.toBe(true);
    both.close();
    expect(controls.close).toHaveBeenCalledOnce();
  });
});
