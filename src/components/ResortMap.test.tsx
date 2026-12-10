import { render } from '@testing-library/preact';
import { ResortMap } from './ResortMap';

// The map itself needs WebGL, which jsdom lacks: MapLibre never finishes loading here.
vi.mock('maplibre-gl', () => new Promise(() => {}));

describe('ResortMap container', () => {
  it('swaps its size classes without wiping the classes MapLibre adds to the same element', () => {
    const { container, rerender } = render(<ResortMap markers={[]} lang="en" label="Map" class="map--trail" />);
    const box = container.querySelector('[role="region"]')!;
    expect(box.classList.contains('map')).toBe(true);
    expect(box.classList.contains('map--trail')).toBe(true);
    // What MapLibre does when it starts.
    box.classList.add('maplibregl-map');
    rerender(<ResortMap markers={[]} lang="en" label="Map" class="map--trail map--full" />);
    expect([...box.classList].sort()).toEqual(['map', 'map--full', 'map--trail', 'maplibregl-map']);
    rerender(<ResortMap markers={[]} lang="en" label="Map" class="map--trail" />);
    expect([...box.classList].sort()).toEqual(['map', 'map--trail', 'maplibregl-map']);
  });
});
