import { area, crop, place, spot, type CalloutLevel } from './types'

export const de_overpass: CalloutLevel[] = [
  {
    radar: 'de_overpass',
    label: 'Overpass',
    area: crop(14, 1, 93, 100),
    callouts: [
      area('A Site', 49.4, 18.4),
      area('A Long', 30.6, 27.4, -62),
      area('A Short', 43.2, 28.6),
      area('Upper Park', 22, 62, -90),
      area('Fountain', 43, 73.4),
      area('B Site', 71.2, 29.8),
      area('Monster', 83.4, 33),
      area('T Spawn', 66, 91.5),
      place('Bank', 44, 9.6),
      place('Back of A', 53.6, 11.2),
      place('CT Spawn', 49.4, 21.6),
      place('Heaven', 57, 22.6),
      place('Toilets', 44.2, 43, -90),
      place('Toilets', 27.6, 47.6),
      place('Lower Park', 48.2, 42.6, -90),
      place('Party', 42.4, 56),
      place('Playground', 41.4, 81.6),
      place('Connector', 55.6, 53.6),
      place('Lower\nTunnels', 56.4, 64.6),
      place('Upper Tunnels', 63.6, 75.2),
      place('Alley', 78.4, 64.6),
      place('Tracks', 84.4, 54),
      place('Water', 63.4, 47),
      place('B Short', 71.2, 42.8),
      place('Walkway', 55.2, 37, -90),
      place('Pit', 62.6, 30),
      spot('Optimus', 42.6, 20.4),
      spot('Rock', 18.6, 58.6),
      spot('Ladder', 59.4, 71),
      spot('Squeaky', 59.6, 50.6),
      spot('Short Tunnel', 73.4, 51.2),
      spot('Bridge', 67.4, 37.8),
      spot('Barrels', 75.6, 26.6),
      spot('Pillar', 73.2, 32.6),
      spot('T Stairs', 74.6, 75)
    ]
  }
]
