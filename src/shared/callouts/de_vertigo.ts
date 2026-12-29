import { area, crop, place, spot, type CalloutLevel } from './types'

export const de_vertigo: CalloutLevel[] = [
  {
    radar: 'de_vertigo',
    label: 'Upper',
    area: crop(11.5, 13, 81, 86),
    callouts: [
      area('B Site', 22.4, 23.5),
      area('A Site', 70.2, 58.4),
      area('A Ramp', 60, 69.6),
      area('Mid', 32, 43),
      area('CT Spawn', 54.6, 23.6),
      area('T Spawn', 41.4, 74),
      place('Top Mid', 50.8, 37.8),
      place('Elevator', 58.4, 48.6),
      place('Back of A', 70.4, 39.6),
      place('Back of B', 41, 22.8),
      place('B Platform', 41.4, 30.4),
      place('B Stairs', 19.8, 44.6),
      place('T Corridor', 41.4, 49.6, -90),
      place('Side Hall', 54, 57.8),
      place('A Platform', 61.8, 78.6),
      spot('Scaffolding', 53.7, 70.6, -90),
      spot('Crane', 66, 69.2),
      spot('Top Ladder', 43, 59.8),
      spot('Back Door', 60, 34, -90)
    ]
  },
  {
    radar: 'de_vertigo_lower',
    label: 'Lower',
    area: crop(11.5, 28, 77, 86),
    callouts: [
      area('T Spawn', 41.4, 74),
      area('Bottom Mid', 30.6, 47, -90),
      area('A Ramp', 58.4, 68),
      place('Bridge', 57, 47),
      place('Tunnels', 39.4, 58, -90),
      place('B Stairs', 19.8, 44.6),
      spot('Connector', 35.7, 52.4, -90),
      spot('Ladder', 45.2, 60)
    ]
  }
]
